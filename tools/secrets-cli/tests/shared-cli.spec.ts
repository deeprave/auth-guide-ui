import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { access, readFile, unlink, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

import { runCli } from '../src/cli.js';
import { createStore, recordSchema } from '../src/store.js';
import { fixture, fixtureKey } from './shared-fixture.js';

test('a record command cannot create a missing database', async (t) => {
	const { root, database, runner } = await fixture(t, false);
	await assert.rejects(runCli(['set', 'ui-test', 'key'], root, runner, 'value'), /Python keyring/);
	await assert.rejects(access(database), { code: 'ENOENT' });
});

test('rejects unavailable or unusable key material without modifying the store', async (t) => {
	const { root, database, envelope, runner } = await fixture(t);
	const original = await readFile(database);
	for (const result of [
		{ code: 1, stdout: '', stderr: 'sensitive diagnostic' },
		{ code: 0, stdout: 'invalid-key', stderr: '' },
		{ code: 0, stdout: 'b'.repeat(64), stderr: '' }
	]) {
		await assert.rejects(
			runCli(['set', 'ui-test', 'key'], root, async () => result, 'value'),
			{
				message: /Check the database and GPG envelope/
			}
		);
	}
	await unlink(envelope);
	await assert.rejects(runCli(['get', 'ui-test', 'key'], root, runner), /GPG envelope/);
	assert.deepEqual(await readFile(database), original);
});

test('rejects an invalid database without replacing it', async (t) => {
	const { root, database, runner } = await fixture(t, false);
	await writeFile(database, 'not a database');
	await assert.rejects(runCli(['get', 'ui-test', 'key'], root, runner), /GPG envelope/);
	assert.equal(await readFile(database, 'utf8'), 'not a database');
});

test('record commands preserve service and account isolation', async (t) => {
	const { root, runner } = await fixture(t);
	await runCli(['set', 'ui-dev', 'token'], root, runner, 'dev\n');
	await runCli(['set', 'ui-test', 'token'], root, runner, 'test');
	await runCli(['set', 'ui-test', 'other'], root, runner, 'other');
	assert.equal(await runCli(['get', 'ui-dev', 'token'], root, runner), 'dev\n');
	assert.deepEqual(
		Object.keys(JSON.parse(await runCli(['metadata', 'ui-test', 'token'], root, runner))).sort(),
		['environment', 'key', 'updatedAt']
	);
	assert.equal(await runCli(['delete', 'ui-test', 'token'], root, runner), 'Value deleted.\n');
	await assert.rejects(runCli(['get', 'ui-test', 'token'], root, runner), /No value exists/);
	assert.equal(await runCli(['get', 'ui-test', 'other'], root, runner), 'other');
	assert.equal(await runCli(['get', 'ui-dev', 'token'], root, runner), 'dev\n');
});

test('rejects the retired init command', async (t) => {
	const { root, runner, database } = await fixture(t, false);
	await assert.rejects(
		runCli(['init', '--recipient', 'A'.repeat(40)], root, runner),
		/Unknown command/
	);
	await assert.rejects(access(database), { code: 'ENOENT' });
});

test('record commands and backup reject an incompatible encrypted schema', async (t) => {
	const { root, database, runner } = await fixture(t, false);
	const incompatible = recordSchema.replace('PRIMARY KEY', 'extra TEXT NOT NULL, PRIMARY KEY');
	const store = await createStore(database, fixtureKey, incompatible);
	await store.close();
	const original = await readFile(database);

	await assert.rejects(runCli(['delete', 'ui-dev', 'token'], root, runner), /GPG envelope/);
	await assert.rejects(
		runCli(['backup', 'snapshot', '--recipient', 'A'.repeat(40)], root, runner),
		/GPG envelope/
	);
	assert.deepEqual(await readFile(database), original);
});

test('the executable retrieves exactly the UTF-8 value supplied on stdin', async (t) => {
	const { root } = await fixture(t);
	const gpg = join(root, 'gpg');
	await writeFile(gpg, `#!/bin/sh\ncat >/dev/null\nprintf '%s' '${fixtureKey}'\n`, { mode: 0o700 });
	const entrypoint = fileURLToPath(new URL('../src/bin.ts', import.meta.url));
	const loader = import.meta.resolve('tsx');
	const env = { ...process.env, PATH: [root, process.env.PATH].filter(Boolean).join(delimiter) };
	const invoke = (command: string, value?: Buffer) =>
		new Promise<{ stdout: Buffer; stderr: Buffer }>((resolve, reject) => {
			const child = execFile(
				process.execPath,
				['--import', loader, entrypoint, command, 'ui-dev', 'token'],
				{ cwd: root, env, encoding: 'buffer', timeout: 5_000 },
				(error, stdout, stderr) => (error ? reject(error) : resolve({ stdout, stderr }))
			);
			child.stdin?.end(value);
		});

	const value = Buffer.from('démo 🚀\n');
	const saved = await invoke('set', value);
	assert.equal(saved.stderr.length, 0);
	const retrieved = await invoke('get');
	assert.equal(retrieved.stderr.length, 0);
	assert.deepEqual(retrieved.stdout, value);
});
