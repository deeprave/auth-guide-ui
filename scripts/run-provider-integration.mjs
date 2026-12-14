import { spawn } from 'node:child_process';
import { cp, mkdir, mkdtemp, rm, symlink } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const temporary = await mkdtemp(path.join('/tmp', 'ag-ui-test-'));
const project = path.join(temporary, 'project');
const gpgHome = path.join(temporary, 'gnupg');

/** @param {string} executable @param {string[]} args @param {import('node:child_process').SpawnOptions} options */
async function run(executable, args, options) {
	return await new Promise((resolve, reject) => {
		const child = spawn(executable, args, options);
		let stdout = '';
		let stderr = '';
		child.stdout?.on('data', (chunk) => (stdout += chunk));
		child.stderr?.on('data', (chunk) => (stderr += chunk));
		child.once('error', reject);
		child.once('close', (code) => resolve({ code, stdout, stderr }));
	});
}

/** @param {string} executable @param {string[]} args @param {import('node:child_process').SpawnOptions} options */
async function requireSuccess(executable, args, options) {
	const result = /** @type {{code: number | null, stdout: string, stderr: string}} */ (
		await run(executable, args, options)
	);
	if (result.code !== 0) throw new Error(`${executable} failed: ${result.stderr.trim()}`);
	return result.stdout;
}

let testEnvironment;
try {
	await mkdir(path.join(project, '.git'), { recursive: true });
	await mkdir(path.join(project, 'backend/providers/ui-test'), { recursive: true });
	await mkdir(path.join(project, 'tools/secrets-cli'), { recursive: true });
	await mkdir(gpgHome, { mode: 0o700 });
	for (const name of ['package.json', 'vite.config.ts', 'tsconfig.json', 'src', 'scripts'])
		await cp(path.join(root, name), path.join(project, name), { recursive: true });
	await cp(path.join(root, 'backend/keyring'), path.join(project, 'backend/keyring'), {
		recursive: true,
		filter: (source) =>
			!source.split(path.sep).includes('.venv') &&
			!source.split(path.sep).includes('__pycache__') &&
			!source.split(path.sep).includes('.pytest_cache') &&
			!source.split(path.sep).includes('.ruff_cache')
	});
	await cp(
		path.join(root, 'backend/providers/ui-test/ui-test-config.toml'),
		path.join(project, 'backend/providers/ui-test/ui-test-config.toml')
	);
	await cp(path.join(root, 'tools/secrets-cli/src'), path.join(project, 'tools/secrets-cli/src'), {
		recursive: true
	});
	for (const name of ['package.json', 'tsconfig.json'])
		await cp(
			path.join(root, 'tools/secrets-cli', name),
			path.join(project, 'tools/secrets-cli', name)
		);
	await symlink(path.join(root, 'node_modules'), path.join(project, 'node_modules'));
	await symlink(
		path.join(root, 'tools/secrets-cli/node_modules'),
		path.join(project, 'tools/secrets-cli/node_modules')
	);
	await symlink(path.resolve(root, '..', 'auth-guide'), path.join(temporary, 'auth-guide'));
	const environment = { ...process.env, GNUPGHOME: gpgHome };
	await requireSuccess(
		'gpg',
		[
			'--batch',
			'--pinentry-mode',
			'loopback',
			'--passphrase',
			'',
			'--quick-generate-key',
			'UI integration test <ui-test@example.test>',
			'default',
			'default',
			'1d'
		],
		{ cwd: project, env: environment }
	);
	const keys = await requireSuccess('gpg', ['--batch', '--list-secret-keys', '--with-colons'], {
		cwd: project,
		env: environment
	});
	const fingerprint = keys
		.split('\n')
		.map((line) => line.split(':'))
		.find((fields) => fields[0] === 'fpr')?.[9];
	if (!fingerprint) throw new Error('Unable to create the integration test GPG identity.');
	testEnvironment = {
		...environment,
		AUTH_GUIDE_UI_GPG_RECIPIENT: fingerprint,
		LOCAL_PROVIDER_INTEGRATION: '1'
	};
	const result = /** @type {{code: number | null}} */ (
		await run(
			path.join(root, 'node_modules/.bin/vitest'),
			['--run', 'src/lib/local-provider/contract.integration.spec.ts'],
			{ cwd: project, env: testEnvironment, stdio: 'inherit' }
		)
	);
	if (result.code !== 0) process.exitCode = result.code ?? 1;
} catch (error) {
	process.stderr.write(`${error instanceof Error ? error.message : 'Integration setup failed.'}\n`);
	process.exitCode = 1;
} finally {
	let retain = false;
	if (testEnvironment) {
		try {
			const args = [
				'run',
				'--project',
				path.join(temporary, 'auth-guide'),
				'--with-editable',
				path.join(project, 'backend/keyring'),
				'python',
				'-m',
				'auth_guide',
				'--configdir',
				path.join(project, 'backend/providers/ui-test'),
				'--namespace',
				'ui-test',
				'server'
			];
			const options = {
				cwd: project,
				env: {
					...testEnvironment,
					PYTHON_KEYRING_BACKEND: 'auth_guide_ui_keyring.backend.SqlCipherKeyring'
				}
			};
			const status = /** @type {{code: number | null, stdout: string}} */ (
				await run('uv', [...args, 'status'], options)
			);
			const state = JSON.parse(status.stdout).state;
			if (state === 'running') {
				await requireSuccess('uv', [...args, 'stop'], options);
			} else if (state !== 'stopped' && state !== 'stale') {
				retain = true;
			}
		} catch {
			retain = true;
		}
		if (retain) {
			process.stderr.write(
				`Unable to confirm test provider shutdown. Temporary state retained at ${temporary}.\n`
			);
			process.exitCode = 1;
		}
	}
	if (!retain) {
		await run('gpgconf', ['--kill', 'gpg-agent'], {
			env: { ...process.env, GNUPGHOME: gpgHome }
		}).catch(() => {});
		await rm(temporary, { recursive: true, force: true });
	}
}
