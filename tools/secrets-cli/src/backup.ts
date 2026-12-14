import { randomBytes } from 'node:crypto';
import fs from 'node:fs/promises';
import { link, mkdir, mkdtemp, readFile, rename, rm } from 'node:fs/promises';
import { join } from 'node:path';

import { decrypt, encrypt, recoverKey } from './gpg.js';
import { withInitialisationLock } from './init-lock.js';
import { safePath, statIfPresent } from './paths.js';
import type { ProcessRunner } from './process.js';
import {
	createStore,
	openStore,
	readSupportedSchema,
	requireSupportedSchema,
	type Store
} from './store.js';

const columns = ['environment', 'key', 'value', 'updated_at'];
const insert = 'INSERT INTO records (environment, key, value, updated_at) VALUES ';
const hexText = "CAST\\(X'[a-fA-F0-9]*' AS TEXT\\)";
const dataStatement = new RegExp(
	'^INSERT INTO records \\(environment, key, value, updated_at\\) VALUES \\(' +
		Array<string>(4).fill(hexText).join(', ') +
		'\\);$'
);

async function syncPath(path: string) {
	const handle = await fs.open(path, 'r');
	try {
		await handle.sync();
	} finally {
		await handle.close();
	}
}

async function writePrivate(path: string, content: string) {
	const file = await fs.open(path, 'wx', 0o600);
	try {
		await file.writeFile(content);
		await file.sync();
	} finally {
		await file.close();
	}
}

export function backupArguments(args: string[]): { name: string; recipient?: string } {
	const [, name, flag, value] = args;
	const recipient = value ?? process.env.AUTH_GUIDE_UI_GPG_RECIPIENT;
	if (
		!name ||
		!/^[a-zA-Z0-9][a-zA-Z0-9_-]*$/.test(name) ||
		(args.length !== 2 && (args.length !== 4 || flag !== '--recipient'))
	)
		throw new Error('Supply a backup name and optional --recipient <fingerprint>.');
	if (recipient !== undefined && !/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/i.test(recipient))
		throw new Error('Supply a valid GPG recipient fingerprint.');
	return { name, recipient };
}

export async function backupStore(
	root: string,
	store: Store,
	runner: ProcessRunner,
	name: string,
	recipient?: string
) {
	if (!recipient)
		throw new Error('Supply a GPG recipient with --recipient or AUTH_GUIDE_UI_GPG_RECIPIENT.');
	try {
		const destination = await safePath(root, 'backend', 'private', 'backups', name);
		if (await statIfPresent(destination)) throw new Error('Backup already exists.');
		await store.run('BEGIN');
		const schema = await readSupportedSchema(store);
		const result = await store.all(
			`SELECT ${columns.map((column) => `hex(${column}) AS ${column}`).join(', ')} FROM records ORDER BY environment, key`
		);
		await store.run('COMMIT');
		const data = result
			.map(
				(row) =>
					insert +
					'(' +
					columns.map((column) => `CAST(X'${String(row[column])}' AS TEXT)`).join(', ') +
					');'
			)
			.join('\n');
		const backupRoot = await safePath(root, 'backend', 'private', 'backups');
		await mkdir(backupRoot, { mode: 0o700, recursive: true });
		const staging = await mkdtemp(join(backupRoot, '.backup-'));
		try {
			await writePrivate(
				join(staging, 'schema.sql.gpg'),
				await encrypt(runner, recipient, schema + ';\n')
			);
			await writePrivate(
				join(staging, 'data.sql.gpg'),
				await encrypt(runner, recipient, data ? data + '\n' : '')
			);
			await syncPath(staging);
			await rename(staging, destination);
			try {
				await syncPath(backupRoot);
			} catch {
				return 'published-unsynced';
			}
		} finally {
			await rm(staging, { force: true, recursive: true });
		}
	} catch {
		throw new Error(
			'Unable to back up the secrets database. Check the backup name, store and GPG recipient.'
		);
	}
}

export async function restoreStore(
	root: string,
	runner: ProcessRunner,
	name: string,
	recipient?: string
) {
	try {
		const directory = await safePath(root, 'backend', 'private');
		const database = await safePath(root, 'backend', 'private', 'secrets.sqlite3');
		const envelope = await safePath(root, 'backend', 'private', 'secrets-key.gpg');
		if (await statIfPresent(database)) return 'exists';
		const backupFile = (file: string) =>
			safePath(root, 'backend', 'private', 'backups', name, file);
		const schema = await decrypt(
			runner,
			await readFile(await backupFile('schema.sql.gpg'), 'utf8')
		);
		requireSupportedSchema(schema);
		const data = await decrypt(runner, await readFile(await backupFile('data.sql.gpg'), 'utf8'));
		const statements = data === '' ? [] : data.trimEnd().split('\n');
		if (statements.some((line) => !dataStatement.test(line)))
			throw new Error('Invalid backup data.');

		return await withInitialisationLock(directory, async () => {
			await safePath(root, 'backend', 'private', 'secrets.sqlite3');
			await safePath(root, 'backend', 'private', 'secrets-key.gpg');
			if (await statIfPresent(database)) return 'exists';
			const staging = await mkdtemp(join(directory, '.restore-'));
			let publishedEnvelope = false;
			try {
				const existing = await statIfPresent(envelope);
				const key = existing
					? await recoverKey(runner, await readFile(envelope, 'utf8'))
					: randomBytes(32).toString('hex');
				const stagedEnvelope = join(staging, 'envelope');
				if (!existing) {
					if (!recipient) throw new Error('A recipient is required to create a recovery envelope.');
					const encrypted = await encrypt(runner, recipient, key);
					if ((await recoverKey(runner, encrypted)) !== key)
						throw new Error('Recovery key mismatch.');
					await writePrivate(stagedEnvelope, encrypted);
				}

				const stagedDatabase = join(staging, 'database');
				const file = await fs.open(stagedDatabase, 'wx', 0o600);
				await file.close();
				const store = await createStore(stagedDatabase, key, schema);
				try {
					await store.run('BEGIN');
					for (const statement of statements) await store.run(statement);
					await store.run('COMMIT');
				} finally {
					await store.close();
				}
				const validated = await openStore(stagedDatabase, key);
				await validated.close();
				await syncPath(stagedDatabase);
				if (!existing) {
					await link(stagedEnvelope, envelope);
					publishedEnvelope = true;
					await syncPath(directory);
				}
				await link(stagedDatabase, database);
			} catch (error) {
				if (publishedEnvelope) {
					await rm(envelope);
					await syncPath(directory);
				}
				throw error;
			} finally {
				await rm(staging, { force: true, recursive: true }).catch(() => {});
			}

			// Once linked, the database can be opened by the Python keyring.
			return syncPath(directory).then(
				() => 'restored' as const,
				() => 'restored-unsynced' as const
			);
		});
	} catch {
		throw new Error(
			'Unable to restore the secrets database. Check the backup files, GPG envelope and recipient.'
		);
	}
}
