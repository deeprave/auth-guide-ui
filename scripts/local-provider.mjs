import path from 'node:path';
import { createHash, randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { spawn } from '@homebridge/node-pty-prebuilt-multiarch';
import { spawn as spawnProcess } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import https from 'node:https';
import keytar from 'keytar';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

const operationCommands = Object.freeze({
	bootstrap: ['ca', 'init'],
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
		const child = spawn('/usr/bin/env', ['uv', 'run', 'auth-guide', ...arguments_], {
			name: 'xterm-256color',
			cols: 120,
			rows: 40,
			cwd: path.resolve(cwd, '..', 'auth-guide'),
			env: Object.fromEntries(
				Object.entries(environment).filter((entry) => typeof entry[1] === 'string')
			)
		});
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
	if (name === 'ui-test')
		for (const key of Object.keys(childEnvironment))
			if (key.startsWith('AG_')) delete childEnvironment[key];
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
		'run',
		'--project',
		path.resolve(rootDirectory, '..', 'auth-guide'),
		'auth-guide',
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

/**
 * Reset only the disposable test provider, then recreate its fixtures.
 *
 * @param {unknown} state
 * @param {(arguments_: readonly string[]) => Promise<unknown> | unknown} invoke
 * @param {(target: string) => Promise<void> | void} remove
 * @param {() => Promise<void> | void} fixtures
 */
export async function resetTestProvider(state, invoke, remove, fixtures) {
	if (!isRecord(state) || state.namespace !== 'ui-test')
		throw new Error('Only ui-test may be reset.');
	validateIdentityState('ui-test', state);
	await invoke(providerOperationArguments('ui-test', 'stop'));
	const identity = providerIdentity('ui-test');
	for (const suffix of [
		'ui-test.sqlite3',
		'ui-test.sqlite3-wal',
		'ui-test.sqlite3-shm',
		'ui-test.pid',
		'ui-test.meta.json',
		'ui-test-certificates.json'
	])
		await remove(path.join(identity.absoluteConfigDirectory, suffix));
	await invoke(providerOperationArguments('ui-test', 'bootstrap'));
	await fixtures();
}

/** @param {unknown} state @param {string} dataset @param {(operation: string, dataset: string, directory: string, format: 'sql') => Promise<void> | void} transfer @param {'export' | 'import'} operation */
async function transferDevelopmentDataset(state, dataset, transfer, operation) {
	if (!isRecord(state) || state.namespace !== 'ui-dev')
		throw new Error('Only ui-dev datasets may be transferred.');
	validateIdentityState('ui-dev', state);
	if (!/^[a-z0-9-]+$/i.test(dataset)) throw new Error('Dataset name is invalid.');
	await transfer(operation, dataset, providerIdentity('ui-dev').absoluteConfigDirectory, 'sql');
}

/** @param {unknown} state @param {string} dataset @param {(operation: string, dataset: string, directory: string, format: 'sql') => Promise<void> | void} transfer */
export async function exportDevelopmentDataset(state, dataset, transfer) {
	await transferDevelopmentDataset(state, dataset, transfer, 'export');
}

/** @param {unknown} state @param {string} dataset @param {(operation: string, dataset: string, directory: string, format: 'sql') => Promise<void> | void} transfer */
export async function importDevelopmentDataset(state, dataset, transfer) {
	await transferDevelopmentDataset(state, dataset, transfer, 'import');
}

/** @template T @param {string} root @param {(file: string) => Promise<T>} operation */
export async function withTransientDatasetFile(root, operation) {
	const directory = await mkdtemp(path.join(root, '.dataset-'));
	const file = path.join(directory, 'dataset.sql');
	try {
		return await operation(file);
	} finally {
		await rm(directory, { recursive: true, force: true });
	}
}

/** @param {string} namespace @param {string} resolvedConfigDirectory */
export function databaseKeyReference(namespace, resolvedConfigDirectory) {
	const digest = createHash('sha256')
		.update(`${namespace.toLowerCase()}\0${path.resolve(resolvedConfigDirectory)}`)
		.digest('hex');
	return `auth-guide-database-key-${digest}`;
}

/** @param {unknown} document @returns {string[]} */
export function tlsKeyReferences(document) {
	if (!isRecord(document) || !isRecord(document.ca) || !isRecord(document.active_certificate))
		throw new Error('Provider certificate metadata is invalid.');
	const references = [
		document.ca.private_key_reference,
		document.active_certificate.private_key_reference
	];
	if (!references.every((reference) => typeof reference === 'string' && reference.length > 0))
		throw new Error('Provider certificate metadata is invalid.');
	return /** @type {string[]} */ (references);
}

/**
 * @typedef {{ code: number, stdout: string, stderr: string }} ProcessResult
 * @typedef {(command: string, arguments_: string[], input?: string) => Promise<ProcessResult>} ProcessRunner
 */

/** @typedef {{ getPassword(service: string, account: string): Promise<string | null>, setPassword(service: string, account: string, value: string): Promise<void>, deletePassword(service: string, account: string): Promise<boolean> }} CredentialStore */

/** @param {CredentialStore} credentialStore @param {string} service @param {string} account */
export async function readKeychainValue(credentialStore, service, account) {
	const value = await credentialStore.getPassword(service, account);
	if (!value)
		throw new Error('Selected provider Keychain entry is unavailable. Run restore first.');
	return value;
}

/** @param {CredentialStore} credentialStore @param {string} service @param {string} account @param {string} value */
export async function writeKeychainValue(credentialStore, service, account, value) {
	await credentialStore.setPassword(service, account, value);
}

/** @param {string} environment @param {string} key */
function secretsCliSetArguments(environment, key) {
	return ['--prefix', 'tools/secrets-cli', 'run', 'start', '--', 'set', environment, key];
}

/** @param {string} provider @param {string} token @param {ProcessRunner} secrets */
export async function storeProviderOperatorToken(provider, token, secrets) {
	const result = await secrets(
		'npm',
		secretsCliSetArguments(provider, 'operator-token'),
		`${token}\n`
	);
	if (result.code !== 0) throw new Error('Unable to store selected provider credentials.');
}

/**
 * Bootstrap only the disposable test provider and retain its issued token
 * through the encrypted local secret store.
 * @param {unknown} state @param {(arguments_: readonly string[]) => Promise<unknown> | unknown} invoke
 * @param {(arguments_: string[]) => Promise<{password: string, token: string}>} initialise
 * @param {ProcessRunner} secrets
 */
export async function bootstrapTestProvider(state, invoke, initialise, secrets) {
	validateIdentityState('ui-test', state);
	const ca = await invoke(authGuideArguments('ui-test', ['ca', 'init']));
	if (ca && typeof ca === 'object' && 'code' in ca && ca.code !== 0) {
		const caResult = /** @type {ProcessResult} */ (ca);
		// An existing CA is the stable trust anchor for repeated test resets.
		if (!caResult.stderr.includes('already initialised'))
			throw new Error('Unable to initialise the ui-test certificate authority.');
	}
	await rm(path.join(providerIdentity('ui-test').absoluteConfigDirectory, 'ui-test.sqlite3'), {
		force: true
	});
	const credentials = await initialise([
		'--configdir',
		providerIdentity('ui-test').absoluteConfigDirectory,
		'--namespace',
		'ui-test',
		'init',
		'--remove-orphan-key',
		'ui-test-admin@example.com'
	]);
	await storeProviderOperatorToken('ui-test', credentials.token, secrets);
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

/** @param {string} environment @param {string} key */
function secretsCliGetArguments(environment, key) {
	return ['--prefix', 'tools/secrets-cli', 'run', 'start', '--', 'get', environment, key];
}

/** @param {string} environment @param {string} key */
function secretsCliDeleteArguments(environment, key) {
	return ['--prefix', 'tools/secrets-cli', 'run', 'start', '--', 'delete', environment, key];
}

/**
 * @param {string} keychainService @param {string[]} references @param {CredentialStore} keychain @param {ProcessRunner} secrets @param {string} [portableEnvironment]
 */
export async function backupProviderSecrets(
	keychainService,
	references,
	keychain,
	secrets,
	portableEnvironment = keychainService
) {
	for (const reference of references) {
		const value = await readKeychainValue(keychain, keychainService, reference);
		const result = await secrets(
			'npm',
			secretsCliSetArguments(portableEnvironment, reference),
			`${value}\n`
		);
		if (result.code !== 0) throw new Error('Unable to back up selected provider material.');
	}
}

/**
 * @param {string} keychainService @param {string[]} references @param {CredentialStore} keychain @param {ProcessRunner} secrets @param {string} [portableEnvironment]
 */
export async function restoreProviderSecrets(
	keychainService,
	references,
	keychain,
	secrets,
	portableEnvironment = keychainService
) {
	for (const reference of references) {
		const result = await secrets('npm', secretsCliGetArguments(portableEnvironment, reference));
		if (result.code !== 0 || !result.stdout.trim())
			throw new Error(
				'Selected provider recovery material is unavailable. Run backup on an authorised machine.'
			);
		await writeKeychainValue(keychain, keychainService, reference, result.stdout.trim());
	}
}

/** @param {string} dataset */
export function datasetSecretEnvironment(dataset) {
	if (!/^[a-z0-9-]+$/i.test(dataset)) throw new Error('Dataset name is invalid.');
	return `ui-dev-dataset-${dataset}`;
}

/** @param {string} dataset @param {string[]} references @param {CredentialStore} keychain @param {ProcessRunner} secrets */
export async function backupDatasetSecrets(dataset, references, keychain, secrets) {
	await backupProviderSecrets(
		'ui-dev',
		references,
		keychain,
		secrets,
		datasetSecretEnvironment(dataset)
	);
}

/** @param {string} dataset @param {string[]} references @param {CredentialStore} keychain @param {ProcessRunner} secrets */
export async function restoreDatasetSecrets(dataset, references, keychain, secrets) {
	await restoreProviderSecrets(
		'ui-dev',
		references,
		keychain,
		secrets,
		datasetSecretEnvironment(dataset)
	);
}

/**
 * Remove only the selected test provider's previous Keychain and portable
 * credentials. Certificate metadata is deliberately read before this call.
 *
 * @param {unknown} state
 * @param {unknown | null} certificateMetadata
 * @param {CredentialStore} credentialStore
 * @param {ProcessRunner} secrets
 */
export async function retireTestProviderSecrets(
	state,
	certificateMetadata,
	credentialStore,
	secrets
) {
	validateIdentityState('ui-test', state);
	const identity = providerIdentity('ui-test');
	const references = [
		databaseKeyReference(identity.namespace, identity.absoluteConfigDirectory),
		...(certificateMetadata === null ? [] : tlsKeyReferences(certificateMetadata))
	];
	for (const reference of references)
		await credentialStore.deletePassword(identity.namespace, reference);
	for (const reference of [...references, 'operator-token', 'fixture-member-token']) {
		const result = await secrets('npm', secretsCliDeleteArguments('ui-test', reference));
		if (result.code !== 0) throw new Error('Unable to retire selected provider credentials.');
	}
}

export const PROVIDER_HELP = `Usage: npm run provider -- <operation> <provider>

Operations: bootstrap, start, status, stop, reset, backup, restore, export, import, contract
Providers: ui-dev, ui-test

Only ui-dev supports dataset export and import. Only ui-test supports reset and contract checks.
Provider recovery uses tools/secrets-cli and the ignored private/ store.`;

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
		path.resolve(projectRoot, '..', 'auth-guide'),
		providerChildEnvironment(name)
	);
}

/** @param {'export' | 'import'} operation @param {ReturnType<typeof providerIdentity>} identity @param {string} dump */
async function transferSqlDataset(operation, identity, dump) {
	const result = await runProcess(
		'uv',
		[
			'run',
			'--project',
			path.resolve(projectRoot, '..', 'auth-guide'),
			'python',
			path.join(projectRoot, 'scripts', 'local-provider-dataset.py'),
			operation,
			'--database',
			path.join(identity.absoluteConfigDirectory, `${identity.name}.sqlite3`),
			'--dump',
			dump,
			'--namespace',
			identity.namespace,
			'--key-reference',
			databaseKeyReference(identity.namespace, identity.absoluteConfigDirectory)
		],
		'',
		path.resolve(projectRoot, '..', 'auth-guide'),
		providerChildEnvironment(identity.name)
	);
	if (result.code !== 0) throw new Error(`Unable to ${operation} the selected ui-dev SQL dataset.`);
}

async function datasetGpgRecipient() {
	const manifest = JSON.parse(
		await readFile(path.join(projectRoot, 'private', 'secrets-manifest.json'), 'utf8')
	);
	if (!isRecord(manifest) || typeof manifest.recipient !== 'string' || !manifest.recipient)
		throw new Error('The secrets-cli GPG recipient is unavailable. Initialise secrets-cli first.');
	return manifest.recipient;
}

/** @param {'encrypt' | 'decrypt'} operation @param {string} source @param {string} destination @param {string} [recipient] */
async function transferDatasetGpg(operation, source, destination, recipient) {
	const input = await readFile(source, 'utf8');
	const result = await runProcess(
		'gpg',
		operation === 'encrypt'
			? ['--batch', '--armor', '--encrypt', '--recipient', recipient ?? '']
			: ['--batch', '--decrypt'],
		input
	);
	if (result.code !== 0)
		throw new Error(`Unable to ${operation} the selected ui-dev SQL dataset with GPG.`);
	await writeFile(destination, result.stdout, { mode: 0o600 });
}

/** @param {string[]} arguments_ @param {string} [input] */
async function runSecretsCli(arguments_, input = '') {
	return await runProcess(
		path.join(projectRoot, 'tools/secrets-cli/node_modules/.bin/tsx'),
		[path.join(projectRoot, 'tools/secrets-cli/src/bin.ts'), ...arguments_],
		input
	);
}

/** @type {ProcessRunner} */
async function secretsCliRunner(_command, arguments_, input = '') {
	const command = arguments_.includes('set')
		? 'set'
		: arguments_.includes('get')
			? 'get'
			: arguments_.includes('delete')
				? 'delete'
				: undefined;
	const environment = arguments_.at(-2);
	const key = arguments_.at(-1);
	if (!command || !environment || !key) throw new Error('Invalid local secrets-cli operation.');
	return await runSecretsCli([command, environment, key], input);
}

/** @param {string} name */
/** @param {string} name @returns {Promise<string[]>} */
async function selectedSecretReferences(name) {
	const identity = providerIdentity(name);
	const metadata = /** @type {unknown} */ (
		JSON.parse(
			await readFile(
				path.join(identity.absoluteConfigDirectory, `${name}-certificates.json`),
				'utf8'
			)
		)
	);
	return [
		databaseKeyReference(identity.namespace, identity.absoluteConfigDirectory),
		...tlsKeyReferences(metadata)
	];
}

/** @param {string} name */
async function backupSelectedProviderSecrets(name) {
	await backupProviderSecrets(name, await selectedSecretReferences(name), keytar, secretsCliRunner);
}

/** @param {string} name */
async function restoreSelectedProviderSecrets(name) {
	await restoreProviderSecrets(
		name,
		await selectedSecretReferences(name),
		keytar,
		secretsCliRunner
	);
}

/** @param {string} name */
async function readProviderToken(name) {
	const result = await runSecretsCli(['get', name, 'operator-token']);
	if (result.code !== 0 || !result.stdout.trim())
		throw new Error(
			'Selected provider credentials are unavailable. Run restore or bootstrap first.'
		);
	return result.stdout.trim();
}

/** @param {string} name */
async function bootstrapProvider(name) {
	const identity = providerIdentity(name);
	const ca = await runAuthGuideCommand(name, authGuideArguments(name, ['ca', 'init']));
	if (ca.code !== 0 && !ca.stderr.includes('already initialised'))
		throw new Error('Unable to initialise the selected provider certificate authority.');
	await rm(path.join(identity.absoluteConfigDirectory, `${name}.sqlite3`), { force: true });
	const databaseReference = databaseKeyReference(
		identity.namespace,
		identity.absoluteConfigDirectory
	);
	const orphanedDatabaseKey = await keytar.getPassword(identity.namespace, databaseReference);
	const initialiseArguments = [
		'--configdir',
		identity.absoluteConfigDirectory,
		'--namespace',
		identity.namespace,
		'init',
		...(orphanedDatabaseKey ? ['--remove-orphan-key'] : []),
		`${name}-admin@example.com`
	];
	const credentials = await runAuthGuideInitialisationInPty(
		initialiseArguments,
		projectRoot,
		providerChildEnvironment(name)
	);
	const stored = await runSecretsCli(['set', name, 'operator-token'], `${credentials.token}\n`);
	if (stored.code !== 0) throw new Error('Unable to store selected provider credentials.');
	await backupSelectedProviderSecrets(name);
}

/** @param {string} name @param {string} token */
async function createTestFixtures(name, token) {
	const identity = providerIdentity(name);
	const metadata = JSON.parse(
		await readFile(path.join(identity.absoluteConfigDirectory, `${name}-certificates.json`), 'utf8')
	);
	const password = randomBytes(24).toString('base64url');
	const created = await providerRequest(
		identity.address,
		metadata.ca.certificate_pem,
		'/v1/accounts',
		token,
		{
			method: 'POST',
			body: { email: 'ui-test-member@example.com', grants: [], password }
		}
	);
	if (created.status !== 201)
		throw new Error('Unable to create the ui-test non-administrator fixture.');
	const account = JSON.parse(created.body);
	const issued = await providerRequest(
		identity.address,
		metadata.ca.certificate_pem,
		'/v1/tokens',
		token,
		{
			method: 'POST',
			body: { label: 'ui-test-member', scopes: [], account_id: account.id }
		}
	);
	if (issued.status !== 201) throw new Error('Unable to issue the ui-test fixture token.');
	const fixtureToken = JSON.parse(issued.body).token;
	const stored = await runSecretsCli(
		['set', 'ui-test', 'fixture-member-token'],
		`${fixtureToken}\n`
	);
	if (stored.code !== 0) throw new Error('Unable to retain the ui-test fixture token.');
}

/** @param {string} name */
async function resetProvider(name) {
	if (name !== 'ui-test') throw new Error('Only ui-test may be reset.');
	const identity = providerIdentity(name);
	const certificatePath = path.join(identity.absoluteConfigDirectory, `${name}-certificates.json`);
	let certificateMetadata = null;
	try {
		certificateMetadata = JSON.parse(await readFile(certificatePath, 'utf8'));
	} catch (error) {
		if (!(error && typeof error === 'object' && 'code' in error && error.code === 'ENOENT'))
			throw error;
	}
	const stopped = await runAuthGuideCommand(name, providerOperationArguments(name, 'stop'));
	if (stopped.code !== 0 && !stopped.stderr.includes('not running'))
		throw new Error('Unable to stop ui-test before reset.');
	for (const suffix of [
		`${name}.sqlite3`,
		`${name}.sqlite3-wal`,
		`${name}.sqlite3-shm`,
		`${name}.pid`,
		`${name}.meta.json`,
		`${name}-certificates.json`
	])
		await rm(path.join(identity.absoluteConfigDirectory, suffix), { force: true });
	await retireTestProviderSecrets(
		{
			namespace: identity.namespace,
			configDirectory: identity.configDirectory,
			address: identity.address
		},
		certificateMetadata,
		keytar,
		secretsCliRunner
	);
	await bootstrapProvider(name);
	await runAuthGuideCommand(name, providerOperationArguments(name, 'start'));
	await createTestFixtures(name, await readProviderToken(name));
}

if (
	process.argv[1] === fileURLToPath(import.meta.url) &&
	['--help', '-h'].includes(process.argv[2] ?? '')
)
	process.stdout.write(`${PROVIDER_HELP}\n`);
/** @param {string} name */
async function verifyProviderContract(name) {
	if (name !== 'ui-test') throw new Error('Only ui-test supports contract verification.');
	const identity = providerIdentity(name);
	const metadata = JSON.parse(
		await readFile(path.join(identity.absoluteConfigDirectory, `${name}-certificates.json`), 'utf8')
	);
	const administratorToken = await readProviderToken(name);
	const fixtureToken = (await runSecretsCli(['get', name, 'fixture-member-token'])).stdout.trim();
	if (!fixtureToken)
		throw new Error('The ui-test fixture token is unavailable. Run reset ui-test.');
	const openapi = await providerRequest(
		identity.address,
		metadata.ca.certificate_pem,
		'/openapi.json'
	);
	const authenticated = await providerRequest(
		identity.address,
		metadata.ca.certificate_pem,
		'/v1/authenticate',
		administratorToken,
		{ method: 'POST' }
	);
	const permitted = await providerRequest(
		identity.address,
		metadata.ca.certificate_pem,
		'/v1/accounts',
		administratorToken
	);
	const denied = await providerRequest(
		identity.address,
		metadata.ca.certificate_pem,
		'/v1/accounts',
		fixtureToken
	);
	if (
		openapi.status !== 200 ||
		authenticated.status !== 200 ||
		permitted.status !== 200 ||
		denied.status !== 403
	)
		throw new Error('The ui-test provider contract did not produce the expected responses.');
}

/** @param {'export' | 'import'} operation @param {string} name @param {string} dataset */
async function transferDataset(operation, name, dataset) {
	if (name !== 'ui-dev') throw new Error('Only ui-dev supports dataset transfer.');
	if (!/^[a-z0-9-]+$/i.test(dataset)) throw new Error('Dataset name is invalid.');
	const identity = providerIdentity(name);
	const privateDirectory = path.join(projectRoot, 'private');
	const directory = path.join(projectRoot, 'private', 'provider-datasets', dataset);
	const certificates = path.join(identity.absoluteConfigDirectory, `${name}-certificates.json`);
	const dump = path.join(directory, `${name}.sql.gpg`);
	if (operation === 'export') {
		const stopped = await runAuthGuideCommand(name, providerOperationArguments(name, 'stop'));
		if (stopped.code !== 0 && !stopped.stderr.includes('not running'))
			throw new Error('Unable to stop ui-dev before exporting a dataset.');
		await mkdir(privateDirectory, { recursive: true, mode: 0o700 });
		await mkdir(directory, { recursive: true, mode: 0o700 });
		await withTransientDatasetFile(privateDirectory, async (plaintext) => {
			await transferSqlDataset('export', identity, plaintext);
			await transferDatasetGpg('encrypt', plaintext, dump, await datasetGpgRecipient());
		});
		await copyFile(certificates, path.join(directory, `${name}-certificates.json`));
		await backupDatasetSecrets(
			dataset,
			await selectedSecretReferences(name),
			keytar,
			secretsCliRunner
		);
		return;
	}
	const stopped = await runAuthGuideCommand(name, providerOperationArguments(name, 'stop'));
	if (stopped.code !== 0 && !stopped.stderr.includes('not running'))
		throw new Error('Unable to stop ui-dev before importing a dataset.');
	const datasetMetadata = JSON.parse(
		await readFile(path.join(directory, `${name}-certificates.json`), 'utf8')
	);
	await restoreDatasetSecrets(
		dataset,
		[
			databaseKeyReference(identity.namespace, identity.absoluteConfigDirectory),
			...tlsKeyReferences(datasetMetadata)
		],
		keytar,
		secretsCliRunner
	);
	await withTransientDatasetFile(privateDirectory, async (plaintext) => {
		await transferDatasetGpg('decrypt', dump, plaintext);
		await transferSqlDataset('import', identity, plaintext);
	});
	await copyFile(path.join(directory, `${name}-certificates.json`), certificates);
}

async function runCommand() {
	const [operation, name, dataset] = process.argv.slice(2);
	if (!operation || !name) throw new Error(PROVIDER_HELP);
	await ensureProviderIdentitySeal(name);
	if (operation === 'bootstrap') {
		await bootstrapProvider(name);
		return `${name} provider bootstrapped.\n`;
	}
	if (['start', 'stop', 'status'].includes(operation)) {
		const result = await runAuthGuideCommand(name, providerOperationArguments(name, operation));
		if (result.code !== 0) throw new Error(`Selected provider ${operation} failed.`);
		const completedOperation = operation === 'stop' ? 'stopped' : 'started';
		return operation === 'status' ? result.stdout : `${name} provider ${completedOperation}.\n`;
	}
	if (operation === 'reset') {
		await resetProvider(name);
		return 'ui-test provider reset and fixtures applied.\n';
	}
	if (operation === 'backup') {
		await backupSelectedProviderSecrets(name);
		return `${name} provider recovery material backed up.\n`;
	}
	if (operation === 'restore') {
		await restoreSelectedProviderSecrets(name);
		return `${name} provider recovery material restored.\n`;
	}
	if (operation === 'contract') {
		await verifyProviderContract(name);
		return 'ui-test provider contract passed.\n';
	}
	if (operation === 'export' || operation === 'import') {
		if (!dataset) throw new Error('Dataset name is required.');
		await transferDataset(operation, name, dataset);
		return `${name} dataset ${operation}ed.\n`;
	}
	throw new Error(PROVIDER_HELP);
}

if (
	process.argv[1] === fileURLToPath(import.meta.url) &&
	!['--help', '-h'].includes(process.argv[2] ?? '')
)
	runCommand()
		.then((output) => process.stdout.write(output))
		.catch((error) => {
			process.stderr.write(
				`${error instanceof Error ? error.message : 'Provider command failed.'}\n`
			);
			process.exitCode = 1;
		});
