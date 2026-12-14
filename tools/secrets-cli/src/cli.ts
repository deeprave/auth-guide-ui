import { readFile } from 'node:fs/promises';

import { backupArguments, backupStore, restoreStore } from './backup.js';
import { recoverKey } from './gpg.js';
import { validateIdentifier } from './identifiers.js';
import { findRepositoryRoot, safePath, statIfPresent } from './paths.js';
import type { ProcessRunner } from './process.js';
import { openStore } from './store.js';

const recoveryError =
	'Secrets storage is unavailable. Check the database and GPG envelope in backend/private/.';

async function openExistingStore(root: string, runner: ProcessRunner) {
	try {
		const database = await safePath(root, 'backend', 'private', 'secrets.sqlite3');
		if (!(await statIfPresent(database))) return null;
		const envelope = await safePath(root, 'backend', 'private', 'secrets-key.gpg');
		const key = await recoverKey(runner, await readFile(envelope, 'utf8'));
		return await openStore(database, key);
	} catch {
		throw new Error(recoveryError);
	}
}

export async function runCli(
	args: string[],
	cwd: string,
	runner: ProcessRunner,
	value = ''
): Promise<string> {
	const command = args[0];
	if (command === '--help' || command === '-h') {
		return (
			'Usage: secrets-cli <set|get|metadata|delete> <environment> <key>\n' +
			'       secrets-cli <backup|restore> <name> [--recipient <fingerprint>]\n'
		);
	}
	if (command === 'backup' || command === 'restore') {
		const { name, recipient } = backupArguments(args);
		const root = await findRepositoryRoot(cwd);
		if (command === 'restore') {
			const result = await restoreStore(root, runner, name, recipient);
			if (result === 'exists')
				throw new Error('Secrets database already exists. Restore requires a missing database.');
			if (result === 'restored-unsynced')
				return 'Secrets backup restored. Directory sync failed. Verify the store after a restart.\n';
			return 'Secrets backup restored.\n';
		}
		const store = await requireExistingStore(root, runner);
		try {
			const result = await backupStore(root, store, runner, name, recipient);
			if (result === 'published-unsynced')
				return 'Secrets backup published. Directory sync failed; durability could not be confirmed.\n';
			return 'Secrets backup created.\n';
		} finally {
			await store.close();
		}
	}
	if (!['set', 'get', 'metadata', 'delete'].includes(command ?? '')) {
		throw new Error('Unknown command.');
	}
	const environment = validateIdentifier(args[1] ?? '', 'environment');
	const keyName = validateIdentifier(args[2] ?? '', 'key');
	const root = await findRepositoryRoot(cwd);
	const store = await requireExistingStore(root, runner);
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
	} catch (error) {
		if (error instanceof Error && error.message === 'No value exists for that environment and key.')
			throw error;
		throw new Error(recoveryError, { cause: error });
	} finally {
		await store.close();
	}
}

async function requireExistingStore(root: string, runner: ProcessRunner) {
	const store = await openExistingStore(root, runner);
	if (!store)
		throw new Error(
			'Secrets database is missing. Run the Python keyring or restore a backup first.'
		);
	return store;
}
