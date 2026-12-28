import path from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from '@homebridge/node-pty-prebuilt-multiarch';
import { spawn as spawnProcess } from 'node:child_process';
import { access, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import https from 'node:https';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @param {string} rootDirectory */
function pythonRunnerArguments(rootDirectory) {
	const toolPython = process.env.AUTH_GUIDE_UI_TOOL_PYTHON;
	if (toolPython) return ['run', '--no-project', '--python', toolPython, 'python'];
	return [
		'run',
		'--project',
		path.resolve(rootDirectory, '..', 'auth-guide'),
		'--with-editable',
		path.join(rootDirectory, 'backend/keyring'),
		'python'
	];
}

/** @param {string} rootDirectory */
function authGuideWorkingDirectory(rootDirectory) {
	return process.env.AUTH_GUIDE_UI_TOOL_PYTHON
		? rootDirectory
		: path.resolve(rootDirectory, '..', 'auth-guide');
}

const operationCommands = Object.freeze({
	start: ['server', 'start'],
	status: ['server', 'status'],
	stop: ['server', 'stop']
});

export const PROVIDER_IDENTITIES = Object.freeze([
	Object.freeze({
		name: 'ui-dev',
		namespace: 'ui-dev',
		configDirectory: 'backend/providers/ui-dev',
		address: 'https://localhost:9443'
	}),
	Object.freeze({
		name: 'ui-test',
		namespace: 'ui-test',
		configDirectory: 'backend/providers/ui-test',
		address: 'https://localhost:9444'
	})
]);

/** @param {string} output */
export function initialisationCredentials(output) {
	const password = /Initial password:\s*([^\r\n]+)/.exec(output)?.[1]?.trim();
	const token = /Initial token:\s*([^\r\n]+)/.exec(output)?.[1]?.trim();
	if (!password || !token) throw new Error('auth-guide initialisation returned no credentials.');
	return { password, token };
}

/** @param {string} output */
function initialisationFailure(output) {
	if (output.includes('Local encrypted secrets are unavailable.'))
		return 'Unable to store the account database key in the encrypted secrets store. Provider initialisation stopped.';
	for (const reason of [
		'Account database already exists',
		'Account database key already exists',
		'Account database key does not exist',
		'Initial setup cannot run while an operator token is configured',
		'Account email identifier is invalid'
	])
		if (output.includes(reason)) return `auth-guide initialisation failed: ${reason}.`;
	return 'auth-guide initialisation failed.';
}

/**
 * Run auth-guide initialisation in a real terminal without rendering its
 * one-time credentials. The caller must immediately persist required values.
 *
 * @param {string[]} arguments_
 * @param {string} [cwd]
 * @param {Record<string, string | undefined>} [environment]
 */
export async function runAuthGuideInitialisationInPty(
	arguments_,
	cwd = projectRoot,
	environment = process.env
) {
	return await new Promise((resolve, reject) => {
		let output = '';
		const child = spawn(
			'/usr/bin/env',
			['uv', ...pythonRunnerArguments(cwd), '-m', 'auth_guide', ...arguments_],
			{
				name: 'xterm-256color',
				cols: 120,
				rows: 40,
				cwd: authGuideWorkingDirectory(cwd),
				env: Object.fromEntries(
					Object.entries(environment).filter((entry) => typeof entry[1] === 'string')
				)
			}
		);
		child.onData((chunk) => (output += chunk));
		child.onExit(({ exitCode }) => {
			if (exitCode !== 0) return reject(new Error(initialisationFailure(output)));
			try {
				resolve(initialisationCredentials(output));
			} catch (error) {
				reject(error);
			}
		});
	});
}

/**
 * Return one fixed local-provider identity.
 *
 * @param {string} name
 * @param {string} [rootDirectory]
 */
export function providerIdentity(name, rootDirectory = projectRoot) {
	const identity = PROVIDER_IDENTITIES.find((candidate) => candidate.name === name);
	if (identity === undefined) throw new Error('Provider identity must be ui-dev or ui-test.');
	return {
		...identity,
		absoluteConfigDirectory: path.join(path.resolve(rootDirectory), identity.configDirectory)
	};
}

/** @param {string} name @param {string} [rootDirectory] */
export function identitySealPath(name, rootDirectory = projectRoot) {
	return path.join(
		providerIdentity(name, rootDirectory).absoluteConfigDirectory,
		'.local-provider.json'
	);
}

/** @param {string} name @param {string} [rootDirectory] */
export async function ensureProviderIdentitySeal(name, rootDirectory = projectRoot) {
	const identity = providerIdentity(name, rootDirectory);
	const persistedIdentity = {
		namespace: identity.namespace,
		configDirectory: identity.configDirectory,
		address: identity.address
	};
	const seal = identitySealPath(name, rootDirectory);
	try {
		validateIdentityState(name, JSON.parse(await readFile(seal, 'utf8')), rootDirectory);
	} catch (error) {
		if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'))
			throw error;
		await mkdir(identity.absoluteConfigDirectory, { recursive: true });
		await writeFile(seal, `${JSON.stringify(persistedIdentity, null, '\t')}\n`);
	}
	return identity;
}

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Validate one non-secret persisted identity before any provider invocation.
 *
 * @param {string} name
 * @param {unknown} state
 * @param {string} [rootDirectory]
 */
export function validateIdentityState(name, state, rootDirectory = projectRoot) {
	if (!isRecord(state)) throw new TypeError('Local provider state must be an object.');
	const identity = providerIdentity(name, rootDirectory);
	if (state.namespace !== identity.namespace)
		throw new Error('Local provider namespace does not match.');
	if (state.configDirectory !== identity.configDirectory)
		throw new Error('Local provider configuration directory does not match.');
	if (state.address !== identity.address) throw new Error('Local provider address does not match.');
	return state;
}

/** @param {string} name @param {Record<string, string | undefined>} [environment] */
export function providerChildEnvironment(name, environment = process.env) {
	providerIdentity(name);
	const childEnvironment = { ...environment };
	for (const key of Object.keys(childEnvironment))
		if (key.startsWith('AG_') && !(name === 'ui-dev' && key === 'AG_LISTEN'))
			delete childEnvironment[key];
	delete childEnvironment.AUTH_GUIDE_TOKEN;
	if (name === 'ui-test' && environment.AUTH_GUIDE_UI_TEST_LOG_FILE)
		childEnvironment.AG_LOGFILE = environment.AUTH_GUIDE_UI_TEST_LOG_FILE;
	childEnvironment.PYTHON_KEYRING_BACKEND = 'auth_guide_ui_keyring.backend.SqlCipherKeyring';
	return childEnvironment;
}

/**
 * Construct an auth-guide command whose namespace and configuration root are fixed.
 *
 * @param {string} name
 * @param {readonly string[]} command
 * @param {string} [rootDirectory]
 */
export function authGuideArguments(name, command, rootDirectory = projectRoot) {
	const identity = providerIdentity(name);
	return [
		...pythonRunnerArguments(rootDirectory),
		'-m',
		'auth_guide',
		'--configdir',
		path.resolve(rootDirectory, identity.configDirectory),
		'--namespace',
		identity.namespace,
		...command
	];
}

/**
 * Validate state, then invoke auth-guide for the selected provider only.
 *
 * @template T
 * @param {string} name
 * @param {unknown} state
 * @param {(arguments_: readonly string[]) => Promise<T> | T} invoke
 * @param {readonly string[]} command
 * @param {string} [rootDirectory]
 * @returns {Promise<T>}
 */
export async function runAuthGuide(name, state, invoke, command, rootDirectory = projectRoot) {
	validateIdentityState(name, state);
	return await invoke(authGuideArguments(name, command, rootDirectory));
}

/** @param {string} name @param {string} operation @param {string} [rootDirectory] */
export function providerOperationArguments(name, operation, rootDirectory = projectRoot) {
	const command = operationCommands[/** @type {keyof typeof operationCommands} */ (operation)];
	if (command === undefined) throw new Error('Unknown local provider operation.');
	return authGuideArguments(name, command, rootDirectory);
}

/**
 * @template T
 * @param {string} name @param {unknown} state
 * @param {(arguments_: readonly string[]) => Promise<T> | T} invoke
 * @param {string} operation @param {string} [rootDirectory]
 * @returns {Promise<T>}
 */
export async function runProviderOperation(
	name,
	state,
	invoke,
	operation,
	rootDirectory = projectRoot
) {
	validateIdentityState(name, state);
	return await invoke(providerOperationArguments(name, operation, rootDirectory));
}

/** @param {string} namespace @param {string} resolvedConfigDirectory */
export function databaseKeyReference(namespace, resolvedConfigDirectory) {
	const digest = createHash('sha256')
		.update(`${namespace.toLowerCase()}\0${path.resolve(resolvedConfigDirectory)}`)
		.digest('hex');
	return `auth-guide-database-key-${digest}`;
}

/** @param {string} address @param {string} ca @param {string} pathname @param {string} [token] @param {{method?: string, body?: object}} [options] */
export async function providerRequest(address, ca, pathname, token, options = {}) {
	return await new Promise((resolve, reject) => {
		const body = options.body === undefined ? undefined : JSON.stringify(options.body);
		const request = https.request(
			new URL(pathname, address),
			{
				ca,
				method: options.method ?? 'GET',
				headers: {
					...(token ? { authorization: `Bearer ${token}` } : {}),
					...(body
						? {
								'content-type': 'application/json',
								'content-length': String(Buffer.byteLength(body))
							}
						: {})
				}
			},
			(response) => {
				let responseBody = '';
				response.setEncoding('utf8');
				response.on('data', (chunk) => (responseBody += chunk));
				response.on('end', () => resolve({ status: response.statusCode ?? 0, body: responseBody }));
			}
		);
		request.once('error', reject);
		request.end(body);
	});
}

const operations = ['setup', 'start', 'status', 'stop', 'teardown', 'cli'];

export const PROVIDER_HELP = `Usage: npm run provider -- <operation> <provider> [arguments]

Operations: ${operations.join(', ')}
Providers: ui-dev, ui-test

The cli operation is available for ui-dev.`;

/** @param {string} command @param {string[]} arguments_ @param {string} [input] @param {string} [cwd] @param {Record<string, string | undefined>} [environment] */
async function runProcess(
	command,
	arguments_,
	input = '',
	cwd = projectRoot,
	environment = process.env
) {
	return await new Promise((resolve, reject) => {
		const child = spawnProcess(command, arguments_, {
			cwd,
			env: environment,
			stdio: ['pipe', 'pipe', 'pipe']
		});
		let stdout = '';
		let stderr = '';
		child.stdout.on('data', (chunk) => (stdout += chunk));
		child.stderr.on('data', (chunk) => (stderr += chunk));
		child.once('error', reject);
		child.stdin.on('error', (error) => {
			if (!('code' in error) || error.code !== 'EPIPE') reject(error);
		});
		child.once('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
		child.stdin.end(input);
	});
}

/** @param {string} name @param {string[]} arguments_ */
async function runAuthGuideCommand(name, arguments_) {
	return await runProcess(
		'uv',
		arguments_,
		'',
		authGuideWorkingDirectory(projectRoot),
		providerChildEnvironment(name)
	);
}

/** @param {string[]} arguments_ @param {string} [input] */
async function runSecretsCli(arguments_, input = '') {
	return await runProcess(
		path.join(projectRoot, 'tools/secrets-cli/node_modules/.bin/tsx'),
		[path.join(projectRoot, 'tools/secrets-cli/src/bin.ts'), ...arguments_],
		input
	);
}

/** @param {string} name */
async function readProviderToken(name) {
	const result = await runSecretsCli(['get', name, 'operator-token']);
	if (result.code !== 0 || !result.stdout.trim())
		throw new Error('Selected provider credentials are unavailable. Run setup first.');
	return result.stdout.trim();
}

/** @param {string} name @param {string} reference */
async function hasSecret(name, reference) {
	providerIdentity(name);
	const result = await runAuthGuideCommand(name, [
		...pythonRunnerArguments(projectRoot),
		'-c',
		'import keyring,sys; sys.exit(0 if keyring.get_password(sys.argv[1], sys.argv[2]) is not None else 3)',
		name,
		reference
	]);
	if (result.code === 0) return true;
	if (result.code === 3) return false;
	throw new Error('Unable to inspect provider credentials. Check the encrypted store and GPG key.');
}

/** @param {string} name */
async function hasDatabaseKey(name) {
	const identity = providerIdentity(name);
	return await hasSecret(name, databaseKeyReference(name, identity.absoluteConfigDirectory));
}

/** @param {string} target */
async function exists(target) {
	try {
		await access(target);
		return true;
	} catch (error) {
		if (error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT')
			return false;
		throw error;
	}
}

/** @param {string} name */
async function setupProvider(name) {
	const identity = providerIdentity(name);
	const database = path.join(identity.absoluteConfigDirectory, `${name}.sqlite3`);
	const databaseExists = await exists(database);
	const keyExists = await hasDatabaseKey(name);
	if (databaseExists && keyExists) {
		if (!(await hasSecret(name, 'csrf-signing-key'))) {
			const create = await runAuthGuideCommand(name, [
				...pythonRunnerArguments(projectRoot),
				'-c',
				'import asyncio,secrets,sys\nfrom auth_guide.secrets import PlatformSecretProvider,CSRF_SECRET_REFERENCE\nasync def create():\n async with PlatformSecretProvider(sys.argv[1]) as provider:\n  await provider.create(CSRF_SECRET_REFERENCE,secrets.token_urlsafe(32))\nasyncio.run(create())',
				name
			]);
			if (create.code !== 0 && !(await hasSecret(name, 'csrf-signing-key')))
				throw new Error(
					'Unable to create the provider CSRF signing key. Existing data was retained.'
				);
		}
		return;
	}
	if (databaseExists && !keyExists)
		throw new Error('The account database key is unavailable. The database cannot be opened.');
	if (databaseExists !== keyExists)
		throw new Error('Provider database and key are inconsistent. Setup stopped.');
	const certificatePath = path.join(identity.absoluteConfigDirectory, `${name}-certificates.json`);
	if (await exists(certificatePath)) {
		const metadata = JSON.parse(await readFile(certificatePath, 'utf8'));
		for (const reference of [
			metadata.ca?.private_key_reference,
			metadata.active_certificate?.private_key_reference
		]) {
			if (typeof reference !== 'string' || !(await hasSecret(name, reference)))
				throw new Error(
					'Provider TLS credentials are unavailable in the encrypted store. Setup stopped.'
				);
		}
	}
	const ca = await runAuthGuideCommand(name, authGuideArguments(name, ['ca', 'init']));
	if (ca.code !== 0 && !`${ca.stdout} ${ca.stderr}`.includes('already initialised'))
		throw new Error('Unable to initialise the selected provider certificate authority.');
	const credentials = await runAuthGuideInitialisationInPty(
		[
			'--configdir',
			identity.absoluteConfigDirectory,
			'--namespace',
			name,
			'init',
			`${name}-admin@example.com`
		],
		projectRoot,
		providerChildEnvironment(name)
	);
	for (const [key, value] of [
		['operator-token', credentials.token],
		['initial-password', credentials.password]
	]) {
		try {
			const stored = await runSecretsCli(['set', name, key], value);
			if (stored.code !== 0) throw new Error('Credential storage failed.');
		} catch {
			throw new Error(
				'Unable to store the initial administrator credentials. Unstored one-time credentials are lost; setup stopped.'
			);
		}
	}
}

/** @param {string} name */
async function teardownProvider(name) {
	const identity = providerIdentity(name);
	const status = await runAuthGuideCommand(name, providerOperationArguments(name, 'status'));
	let state;
	try {
		state = JSON.parse(status.stdout).state;
	} catch {
		throw new Error('Unable to determine provider status. Database and key were retained.');
	}
	if (state === 'running') {
		const stopped = await runAuthGuideCommand(name, providerOperationArguments(name, 'stop'));
		if (stopped.code !== 0)
			throw new Error('Unable to stop provider. Database and key were retained.');
	}
	const confirmed = await runAuthGuideCommand(name, providerOperationArguments(name, 'status'));
	try {
		state = JSON.parse(confirmed.stdout).state;
	} catch {
		throw new Error('Unable to confirm provider shutdown. Database and key were retained.');
	}
	if (state !== 'stopped' && state !== 'stale')
		throw new Error('Provider has not stopped. Database and key were retained.');
	for (const suffix of ['', '-wal', '-shm', '-journal'])
		await rm(path.join(identity.absoluteConfigDirectory, `${name}.sqlite3${suffix}`), {
			force: true
		});
	if (await hasDatabaseKey(name)) {
		const reference = databaseKeyReference(name, identity.absoluteConfigDirectory);
		const result = await runSecretsCli(['delete', name, reference]);
		if (result.code !== 0) throw new Error('Database removed, but its key could not be removed.');
	}
	if (await hasSecret(name, 'csrf-signing-key')) {
		const result = await runSecretsCli(['delete', name, 'csrf-signing-key']);
		if (result.code !== 0)
			throw new Error('Database removed, but its CSRF key could not be removed.');
	}
}

async function runCommand() {
	const [operation, name, ...arguments_] = process.argv.slice(2);
	if (!operation || !name || !operations.includes(operation)) throw new Error(PROVIDER_HELP);
	if (operation !== 'cli' && arguments_.length) throw new Error(PROVIDER_HELP);
	await ensureProviderIdentitySeal(name);
	if (operation === 'setup') {
		await setupProvider(name);
		return `${name} provider ready.\n`;
	}
	if (operation === 'teardown') {
		await teardownProvider(name);
		return `${name} provider removed.\n`;
	}
	if (operation === 'cli') {
		if (
			name !== 'ui-dev' ||
			arguments_.some(
				(argument) =>
					/^-[CA]/.test(argument) ||
					/^--(?:config|configdir|namespace|address)(?:=|$)/.test(argument)
			)
		)
			throw new Error('The developer CLI is restricted to the ui-dev profile.');
		const environment = providerChildEnvironment(name);
		environment.AUTH_GUIDE_TOKEN = await readProviderToken(name);
		const cliArguments = authGuideArguments(name, arguments_);
		const moduleIndex = cliArguments.indexOf('-m');
		cliArguments.splice(
			moduleIndex,
			2,
			path.join(projectRoot, 'scripts/dev-cli.py'),
			path.join(providerIdentity(name).absoluteConfigDirectory, `${name}-certificates.json`)
		);
		const code = await new Promise((resolve, reject) => {
			const child = spawnProcess('uv', cliArguments, {
				cwd: authGuideWorkingDirectory(projectRoot),
				env: environment,
				stdio: 'inherit'
			});
			child.once('error', reject);
			child.once('close', resolve);
		});
		if (code !== 0) throw new Error('Developer command failed.');
		return '';
	}
	if (operation === 'start') await setupProvider(name);
	const result = await runAuthGuideCommand(name, providerOperationArguments(name, operation));
	if (result.code !== 0) throw new Error(result.stderr || `Selected provider ${operation} failed.`);
	return result.stdout || `${name} provider ${operation} complete.\n`;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
	if (['--help', '-h'].includes(process.argv[2] ?? '')) process.stdout.write(`${PROVIDER_HELP}\n`);
	else
		runCommand()
			.then((output) => process.stdout.write(output))
			.catch((error) => {
				process.stderr.write(
					`${error instanceof Error ? error.message : 'Provider command failed.'}\n`
				);
				process.exitCode = 1;
			});
}
