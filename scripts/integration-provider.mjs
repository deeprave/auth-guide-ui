import net from 'node:net';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const INTEGRATION_NAMESPACE = 'auth-guide-ui-integration';
export const INTEGRATION_STORAGE_DIRECTORY = '.todo/integration-provider/provider';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

/** @type {Readonly<Record<string, readonly string[]>>} */
const operationCommands = Object.freeze({
	bootstrap: ['ca', 'init'],
	start: ['server', 'start'],
	status: ['server', 'status'],
	stop: ['server', 'stop']
});

/**
 * @param {unknown} value
 * @returns {value is Record<string, unknown>}
 */
function isRecord(value) {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

/**
 * Return the fixed local locations used by the integration provider.
 *
 * `rootDirectory` is injectable solely for tests; the executable always uses
 * this repository's root directory.
 *
 * @param {string} [rootDirectory]
 */
export function integrationPaths(rootDirectory = projectRoot) {
	const integrationDirectory = path.resolve(rootDirectory, '.todo/integration-provider');

	return {
		projectRoot: path.resolve(rootDirectory),
		providerDirectory: path.join(integrationDirectory, 'provider'),
		credentialsPath: path.join(integrationDirectory, 'credentials.json'),
		certificatePath: path.join(integrationDirectory, 'ca.pem')
	};
}

/**
 * Validate the non-secret identity fields persisted with local credentials.
 *
 * @param {unknown} localState
 */
export function validateLocalState(localState) {
	if (!isRecord(localState)) {
		throw new TypeError('Integration provider state must be an object.');
	}

	const { namespace, configDirectory, address } = localState;
	if (namespace !== INTEGRATION_NAMESPACE) {
		throw new Error(`Integration provider namespace must be ${INTEGRATION_NAMESPACE}.`);
	}
	if (configDirectory !== INTEGRATION_STORAGE_DIRECTORY) {
		throw new Error(
			`Integration provider configDirectory must be ${INTEGRATION_STORAGE_DIRECTORY}.`
		);
	}
	if (typeof address !== 'string') {
		throw new TypeError('Integration provider address must be an HTTPS URL.');
	}

	let parsedAddress;
	try {
		parsedAddress = new URL(address);
	} catch {
		throw new TypeError('Integration provider address must be an HTTPS URL.');
	}
	if (
		parsedAddress.protocol !== 'https:' ||
		!['127.0.0.1', '::1', 'localhost'].includes(parsedAddress.hostname) ||
		parsedAddress.port === ''
	) {
		throw new TypeError('Integration provider address must be an HTTPS loopback URL with a port.');
	}

	return localState;
}

/**
 * Build an auth-guide command that cannot escape the local provider identity.
 *
 * @param {readonly string[]} command
 * @param {string} [rootDirectory]
 */
export function authGuideArguments(command, rootDirectory = projectRoot) {
	const paths = integrationPaths(rootDirectory);
	return [
		'run',
		'--project',
		path.resolve(paths.projectRoot, '..', 'auth-guide'),
		'auth-guide',
		'--configdir',
		paths.providerDirectory,
		'--namespace',
		INTEGRATION_NAMESPACE,
		...command
	];
}

/**
 * Return the auth-guide command for one named provider operation.
 *
 * @param {string} operation
 * @param {string} [rootDirectory]
 */
export function providerOperationArguments(operation, rootDirectory = projectRoot) {
	const command = operationCommands[operation];
	if (command === undefined) {
		throw new Error(`Unknown integration provider operation: ${operation}.`);
	}
	return authGuideArguments(command, rootDirectory);
}

/**
 * Select an available port on the local loopback interface.
 *
 * The port is persisted during bootstrap and passed directly to auth-guide;
 * callers must not reuse this helper to retarget an existing provider.
 */
async function reserveLoopbackPort() {
	const listener = net.createServer();
	await new Promise((resolve, reject) => {
		listener.once('error', reject);
		listener.listen({ host: '127.0.0.1', port: 0 }, () => resolve(undefined));
	});
	const address = listener.address();
	await new Promise((resolve, reject) =>
		listener.close((error) => (error ? reject(error) : resolve(undefined)))
	);
	if (address === null || typeof address === 'string') {
		throw new Error('Unable to select an integration provider loopback port.');
	}
	return address.port;
}

/**
 * @param {() => Promise<number>} [reservePort]
 */
export async function selectLoopbackAddress(reservePort = reserveLoopbackPort) {
	const port = await reservePort();
	if (!Number.isSafeInteger(port) || port < 1 || port > 65535) {
		throw new Error('Unable to select an integration provider loopback port.');
	}
	return `https://localhost:${port}`;
}

/**
 * Validate persisted identity before allowing a caller to invoke auth-guide.
 *
 * @template T
 * @param {unknown} localState
 * @param {(arguments_: readonly string[]) => Promise<T> | T} invoke
 * @param {readonly string[]} command
 * @param {string} [rootDirectory]
 * @returns {Promise<T>}
 */
export async function runAuthGuide(localState, invoke, command, rootDirectory = projectRoot) {
	validateLocalState(localState);
	return await invoke(authGuideArguments(command, rootDirectory));
}
