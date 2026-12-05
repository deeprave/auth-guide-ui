import { readFile } from 'node:fs/promises';
import { join } from 'node:path';

import { decryptKey } from './gpg.js';
import { validateIdentifier } from './identifiers.js';
import { loadKey, saveKey, systemCredentialStore, type CredentialStore } from './keychain.js';
import { initialise } from './main.js';
import { findRepositoryRoot, privateDirectory } from './paths.js';
import type { ProcessRunner } from './process.js';
import { openStore } from './store.js';

const service = 'auth-guide-ui.secrets-cli';
const account = 'store-key';

export async function runCli(
	args: string[],
	cwd: string,
	runner: ProcessRunner,
	value = '',
	credentialStore: CredentialStore = systemCredentialStore
): Promise<string> {
	const root = await findRepositoryRoot(cwd);
	const privatePath = privateDirectory(root);
	const databasePath = join(privatePath, 'secrets.sqlite3');
	const command = args[0];
	if (command === '--help' || command === '-h') {
		return 'Usage: secrets-cli <init|set|get|metadata|delete|restore> ...\n';
	}
	if (!['init', 'set', 'get', 'metadata', 'delete', 'restore'].includes(command ?? '')) {
		throw new Error('Unknown command.');
	}
	if (command === 'init') {
		const recipient = args[2];
		if (args[1] !== '--recipient' || !recipient)
			throw new Error('Usage: init --recipient <fingerprint>.');
		await initialise(root, runner, recipient, undefined, credentialStore);
		return 'Secrets storage initialised.\n';
	}
	if (command === 'restore') {
		const envelope = await readFile(join(privatePath, 'secrets-key.gpg'), 'utf8');
		const key = (await decryptKey(runner, envelope)).trim();
		const store = await openStore(databasePath, key);
		await store.close();
		await saveKey(credentialStore, service, account, key);
		return 'Credential-store entry restored.\n';
	}
	const environment = validateIdentifier(args[1] ?? '', 'environment');
	const keyName = validateIdentifier(args[2] ?? '', 'key');
	const key = await loadKey(credentialStore, service, account);
	const store = await openStore(databasePath, key);
	try {
		if (command === 'set') {
			await store.run(
				'INSERT INTO records (environment, key, value, updated_at) VALUES (?, ?, ?, ?) ON CONFLICT(environment, key) DO UPDATE SET value = excluded.value, updated_at = excluded.updated_at',
				[environment, keyName, value, new Date().toISOString()]
			);
			return 'Value stored.\n';
		}
		if (command === 'get') {
			const row = await store.get('SELECT value FROM records WHERE environment = ? AND key = ?', [
				environment,
				keyName
			]);
			if (!row) throw new Error('No value exists for that environment and key.');
			return String(row.value);
		}
		if (command === 'metadata') {
			const row = await store.get(
				'SELECT environment, key, updated_at AS updatedAt FROM records WHERE environment = ? AND key = ?',
				[environment, keyName]
			);
			if (!row) throw new Error('No value exists for that environment and key.');
			return `${JSON.stringify(row)}\n`;
		}
		if (command === 'delete') {
			await store.run('DELETE FROM records WHERE environment = ? AND key = ?', [
				environment,
				keyName
			]);
			return 'Value deleted.\n';
		}
		throw new Error('Unknown command.');
	} finally {
		await store.close();
	}
}
