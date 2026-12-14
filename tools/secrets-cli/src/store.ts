import sqlite3 from '@journeyapps/sqlcipher';

type Row = Record<string, unknown>;

export interface Store {
	run(sql: string, parameters?: unknown[]): Promise<void>;
	get(sql: string, parameters?: unknown[]): Promise<Row | undefined>;
	all(sql: string): Promise<Row[]>;
	close(): Promise<void>;
}

async function connect(path: string, key: string, mode: number): Promise<Store> {
	if (!/^[a-f0-9]{64}$/i.test(key)) {
		throw new Error('The SQLCipher key must be 32 bytes encoded as hexadecimal.');
	}
	const database = await new Promise<sqlite3.Database>((resolve, reject) => {
		const opened = new sqlite3.Database(path, mode, (error) =>
			error ? reject(error) : resolve(opened)
		);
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
	const store: Store = {
		run,
		get,
		all: (sql) =>
			new Promise((resolve, reject) =>
				database.all(sql, (error, rows: Row[]) => (error ? reject(error) : resolve(rows)))
			),
		close: () =>
			new Promise((resolve, reject) =>
				database.close((error) => (error ? reject(error) : resolve()))
			)
	};
	try {
		await run('PRAGMA cipher_compatibility = 4');
		await run(`PRAGMA key = "x'${key}'"`);
		await run('PRAGMA busy_timeout = 5000');
		return store;
	} catch (error) {
		await store.close();
		throw error;
	}
}

export const recordSchema =
	'CREATE TABLE records (environment TEXT NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, updated_at TEXT NOT NULL, PRIMARY KEY (environment, key))';

function normaliseSchema(sql: string): string {
	return sql
		.trim()
		.replace(/;$/, '')
		.replace(/[ \t\r\n\f]+/g, ' ')
		.replace(/ *([(),]) */g, '$1')
		.replace(/[A-Z]/g, (letter) => letter.toLowerCase())
		.replace(/^create table if not exists /, 'create table ');
}

export function requireSupportedSchema(sql: string) {
	if (normaliseSchema(sql) !== normaliseSchema(recordSchema))
		throw new Error('Secrets storage schema is invalid.');
}

export async function readSupportedSchema(store: Store): Promise<string> {
	const row = await store.get(
		"SELECT sql FROM sqlite_master WHERE type = 'table' AND name = 'records'"
	);
	const schema = String(row?.sql ?? '');
	requireSupportedSchema(schema);
	return schema;
}

export async function createStore(
	path: string,
	key: string,
	schema = recordSchema
): Promise<Store> {
	const store = await connect(path, key, sqlite3.OPEN_READWRITE | sqlite3.OPEN_CREATE);
	try {
		await store.run(schema);
		return store;
	} catch (error) {
		await store.close();
		throw error;
	}
}

export async function openStore(path: string, key: string): Promise<Store> {
	const store = await connect(path, key, sqlite3.OPEN_READWRITE);
	try {
		await readSupportedSchema(store);
		return store;
	} catch (error) {
		await store.close();
		throw error;
	}
}
