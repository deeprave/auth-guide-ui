import assert from 'node:assert/strict';
import { mkdtemp } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { createStore } from '../src/store.js';

test('creates a SQLCipher record store with a 32-byte key', async () => {
	const path = join(await mkdtemp(join(tmpdir(), 'secrets-store-')), 'secrets.sqlite3');
	const store = await createStore(path, 'a'.repeat(64));
	await store.run('INSERT INTO records (environment, key, value, updated_at) VALUES (?, ?, ?, ?)', [
		'ui-dev',
		'issuer-key',
		'value',
		'2026-12-04T00:00:00.000Z'
	]);
	assert.deepEqual(await store.get('SELECT value FROM records WHERE environment = ?', ['ui-dev']), {
		value: 'value'
	});
	await store.close();
});
