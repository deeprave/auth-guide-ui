import { access, mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';

import { encryptKey } from './gpg.js';
import {
	deleteKey,
	findExistingKey,
	saveKey,
	systemCredentialStore,
	type CredentialStore
} from './keychain.js';
import { runProcess, type ProcessRunner } from './process.js';
import { createStore } from './store.js';

const privateDirectoryIgnoreRule = '/private/';

type RecoveryPublisher = (directory: string, recipient: string, envelope: string) => Promise<void>;

async function publishRecoveryMaterial(
	directory: string,
	recipient: string,
	envelope: string
): Promise<void> {
	const envelopePath = join(directory, 'secrets-key.gpg');
	const manifestPath = join(directory, 'secrets-manifest.json');
	await writeFile(`${envelopePath}.tmp`, envelope, 'utf8');
	await writeFile(
		`${manifestPath}.tmp`,
		JSON.stringify({ version: 1, recipient }, null, 2) + '\n',
		'utf8'
	);
	await rename(`${envelopePath}.tmp`, envelopePath);
	await rename(`${manifestPath}.tmp`, manifestPath);
}

/**
 * Establish the project-local private directory after verifying its Git boundary.
 */
export async function initialise(
	repositoryRoot: string,
	runner: ProcessRunner = runProcess,
	recipient?: string,
	publish: RecoveryPublisher = publishRecoveryMaterial,
	credentialStore: CredentialStore = systemCredentialStore
): Promise<void> {
	const ignoreFile = join(repositoryRoot, '.gitignore');
	const ignoreRules = await readFile(ignoreFile, 'utf8');

	if (!ignoreRules.split(/\r?\n/).includes(privateDirectoryIgnoreRule)) {
		throw new Error('The repository must ignore /private/ before initialising secrets storage.');
	}

	const privateDirectory = join(repositoryRoot, 'private');
	const databasePath = join(privateDirectory, 'secrets.sqlite3');
	try {
		await access(databasePath);
		throw new Error('Secrets storage is already initialised.');
	} catch (error) {
		if (error instanceof Error && error.message === 'Secrets storage is already initialised.')
			throw error;
	}
	if (!recipient) {
		await mkdir(privateDirectory, { recursive: true });
		return;
	}
	await mkdir(privateDirectory, { recursive: true });
	const key = randomBytes(32).toString('hex');
	const envelopePath = join(privateDirectory, 'secrets-key.gpg');
	const manifestPath = join(privateDirectory, 'secrets-manifest.json');
	const previousKey = await findExistingKey(
		credentialStore,
		'auth-guide-ui.secrets-cli',
		'store-key'
	);
	let keyWritten = false;
	try {
		await saveKey(credentialStore, 'auth-guide-ui.secrets-cli', 'store-key', key);
		keyWritten = true;
		const store = await createStore(databasePath, key);
		await store.close();
		const envelope = await encryptKey(runner, recipient, key);
		await publish(privateDirectory, recipient, envelope);
	} catch (error) {
		await Promise.allSettled([
			rm(databasePath, { force: true }),
			rm(envelopePath, { force: true }),
			rm(manifestPath, { force: true }),
			rm(`${envelopePath}.tmp`, { force: true }),
			rm(`${manifestPath}.tmp`, { force: true }),
			...(keyWritten
				? previousKey
					? [saveKey(credentialStore, 'auth-guide-ui.secrets-cli', 'store-key', previousKey)]
					: [deleteKey(credentialStore, 'auth-guide-ui.secrets-cli', 'store-key')]
				: [])
		]);
		throw error;
	}
}
