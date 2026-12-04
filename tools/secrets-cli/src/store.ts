import { access } from 'node:fs/promises';

import sqlite3 from '@journeyapps/sqlcipher';

type Row = Record<string, unknown>;

export interface Store {
	run(sql: string, parameters?: unknown[]): Promise<void>;
	get(sql: string, parameters?: unknown[]): Promise<Row | undefined>;
	close(): Promise<void>;
}

async function connect(path: string, key: string): Promise<Store> {
	if (!/^[a-f0-9]{64}$/i.test(key)) {
		throw new Error('The SQLCipher key must be 32 bytes encoded as hexadecimal.');
	}
	const database = await new Promise<sqlite3.Database>((resolve, reject) => {
		const opened = new sqlite3.Database(path, (error) => (error ? reject(error) : resolve(opened)));
	});
	const run = (sql: string, parameters: unknown[] = []) =>
		new Promise<void>((resolve, reject) =>
			database.run(sql, parameters, (error) => (error ? reject(error) : resolve()))
		);
	const get = (sql: string, parameters: unknown[] = []) =>
		new Promise<Row | undefined>((resolve, reject) =>
			database.get(sql, parameters, (error, row) =>
				error ? reject(error) : resolve(row as Row | undefined)
			)
		);
	await run('PRAGMA cipher_compatibility = 4');
	await run(`PRAGMA key = "x'${key}'"`);
	return {
		run,
		get,
		close: () =>
			new Promise((resolve, reject) =>
				database.close((error) => (error ? reject(error) : resolve()))
			)
	};
}

const schema =
	'CREATE TABLE IF NOT EXISTS records (environment TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (environment, key))';

export async function createStore(path: string, key: string): Promise<Store> {
	const store = await connect(path, key);
	await store.run(schema);
	return store;
}

export async function openStore(path: string, key: string): Promise<Store> {
	try {
		await access(path);
	} catch {
		throw new Error('Secrets storage is unavailable. Run init before using this command.');
	}
	const store = await connect(path, key);
	try {
		const record = await store.get(
			"SELECT name FROM sqlite_master WHERE type = 'table' AND name = 'records'"
		);
		if (!record) throw new Error('Secrets storage is invalid. Restore a valid private directory.');
		return store;
	} catch (error) {
		await store.close();
		throw error;
	}
}
