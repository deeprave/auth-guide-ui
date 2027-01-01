import { spawn } from 'node:child_process';
import { access } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @param {string} executable @param {string[]} args @param {import('node:child_process').SpawnOptions} options */
async function run(executable, args, options) {
	return await new Promise((resolve, reject) => {
		const child = spawn(executable, args, options);
		let stderr = '';
		child.stderr?.on('data', (chunk) => (stderr += chunk));
		child.once('error', reject);
		child.once('close', (code) => resolve({ code, stderr }));
	});
}

try {
	await access(path.join(root, 'backend/private/secrets.sqlite3'));
	await access(path.join(root, 'backend/private/secrets-key.gpg'));
	// A missing record still proves that the store was opened and decrypted.
	const check = /** @type {{code: number | null, stderr: string}} */ (
		await run(
			path.join(root, 'tools/secrets-cli/node_modules/.bin/tsx'),
			[path.join(root, 'tools/secrets-cli/src/bin.ts'), 'get', 'ui-test', 'integration-preflight'],
			{ cwd: root, stdio: ['ignore', 'ignore', 'pipe'] }
		)
	);
	if (check.code !== 0 && check.stderr.trim() !== 'No value exists for that environment and key.')
		throw new Error('Store unavailable.');
	const result = /** @type {{code: number | null}} */ (
		await run(
			path.join(root, 'node_modules/.bin/vp'),
			['test', '--run', 'src/lib/local-provider/contract.integration.spec.ts'],
			{
				cwd: root,
				env: { ...process.env, LOCAL_PROVIDER_INTEGRATION: '1' },
				stdio: 'inherit'
			}
		)
	);
	if (result.code !== 0) process.exitCode = result.code ?? 1;
} catch {
	process.stderr.write(
		'Unable to open the shared secrets store. Check backend/private/ and the GPG key.\n'
	);
	process.exitCode = 1;
}
