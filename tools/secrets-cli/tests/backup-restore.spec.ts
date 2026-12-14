import assert from 'node:assert/strict';
import { promises as fs } from 'node:fs';
import { access, readFile, realpath, unlink, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import test from 'node:test';

import { runCli } from '../src/cli.js';
import type { ProcessRunner } from '../src/process.js';
import { fixture, fixtureKey } from './shared-fixture.js';

const recipient = 'A'.repeat(40);
const encrypt = (sql: string) => 'encrypted:' + Buffer.from(sql).toString('base64');
const decrypt = (content: string) =>
	Buffer.from(content.slice('encrypted:'.length), 'base64').toString();

const gpg: ProcessRunner = async (_program, args, input = '') => {
	if (args.includes('--encrypt')) {
		assert.equal(args[args.indexOf('--recipient') + 1], recipient);
		assert.ok(!args.includes(input));
		return { code: 0, stdout: encrypt(input), stderr: '' };
	}
	if (input === 'fixture envelope') return { code: 0, stdout: fixtureKey, stderr: '' };
	assert.ok(input.startsWith('encrypted:'));
	return { code: 0, stdout: decrypt(input), stderr: '' };
};

for (const reuseKey of [true, false]) {
	test(`restores schema and records with ${reuseKey ? 'the existing' : 'a fresh'} key`, async (t) => {
		const { root, directory, database, envelope } = await fixture(t);
		const value = "line one\n'quoted'; unicode 🚀";
		await runCli(['set', 'ui-dev', 'sample'], root, gpg, value);
		await runCli(['set', 'ui-test', 'sample'], root, gpg, 'test');
		await runCli(['backup', 'snapshot', '--recipient', recipient], root, gpg);
		const backup = join(directory, 'backups', 'snapshot');
		const schema = await readFile(join(backup, 'schema.sql.gpg'), 'utf8');
		const data = await readFile(join(backup, 'data.sql.gpg'), 'utf8');
		assert.match(decrypt(schema), /CREATE TABLE.*records/is);
		assert.doesNotMatch(decrypt(schema), /INSERT INTO/i);
		assert.match(decrypt(data), /INSERT INTO records/i);
		assert.doesNotMatch(decrypt(data), /CREATE TABLE/i);
		assert.ok(!data.includes(value));
		await unlink(database);
		if (!reuseKey) await unlink(envelope);
		const args = ['restore', 'snapshot', ...(reuseKey ? [] : ['--recipient', recipient])];
		await runCli(args, root, gpg);
		assert.equal(await runCli(['get', 'ui-dev', 'sample'], root, gpg), value);
		assert.equal(await runCli(['get', 'ui-test', 'sample'], root, gpg), 'test');
		const saved = await readFile(envelope, 'utf8');
		if (reuseKey) assert.equal(saved, 'fixture envelope');
		else assert.match(decrypt(saved), /^[a-f0-9]{64}$/);
	});
}

test('restore refuses an existing target and publishes nothing for an invalid backup', async (t) => {
	const { root, directory, database, envelope } = await fixture(t);
	await runCli(['set', 'ui-dev', 'sample'], root, gpg, 'preserve');
	await runCli(['backup', 'snapshot', '--recipient', recipient], root, gpg);
	await assert.rejects(runCli(['restore', 'snapshot'], root, gpg), /already exists/);
	assert.equal(await runCli(['get', 'ui-dev', 'sample'], root, gpg), 'preserve');
	await unlink(database);
	await writeFile(join(directory, 'backups/snapshot/data.sql.gpg'), encrypt('invalid private SQL'));
	await assert.rejects(runCli(['restore', 'snapshot'], root, gpg), {
		message: /Unable to restore/
	});
	await assert.rejects(access(database), { code: 'ENOENT' });
	assert.equal(await readFile(envelope, 'utf8'), 'fixture envelope');
});

test('multiple named backups coexist and a name cannot be overwritten', async (t) => {
	const { root, directory } = await fixture(t);
	await runCli(['set', 'ui-dev', 'sample'], root, gpg, 'first');
	await runCli(['backup', 'first', '--recipient', recipient], root, gpg);
	const first = join(directory, 'backups/first/data.sql.gpg');
	const original = await readFile(first);
	await runCli(['set', 'ui-dev', 'sample'], root, gpg, 'second');
	await runCli(['backup', 'second', '--recipient', recipient], root, gpg);
	await assert.rejects(runCli(['backup', 'first', '--recipient', recipient], root, gpg));
	assert.deepEqual(await readFile(first), original);
	assert.notDeepEqual(await readFile(join(directory, 'backups/second/data.sql.gpg')), original);
});

test('a failed encryption leaves no published backup pair', async (t) => {
	const { root, directory } = await fixture(t);
	const failData: ProcessRunner = async (command, args, input) =>
		args.includes('--encrypt') && input === ''
			? { code: 1, stdout: '', stderr: 'private diagnostic' }
			: gpg(command, args, input);
	await assert.rejects(runCli(['backup', 'snapshot', '--recipient', recipient], root, failData), {
		message: /Unable to back up/
	});
	await assert.rejects(access(join(directory, 'backups/snapshot')), { code: 'ENOENT' });
	await runCli(['backup', 'snapshot', '--recipient', recipient], root, gpg);
});

test('reports when a published backup cannot be synced', async (t) => {
	const { root, directory } = await fixture(t);
	const backupRoot = join(await realpath(directory), 'backups');
	const originalOpen = fs.open;
	t.mock.method(fs, 'open', async (...args: Parameters<typeof fs.open>) => {
		const handle = await originalOpen(...args);
		if (args[0] === backupRoot) {
			handle.sync = async () => {
				throw new Error('simulated directory sync failure');
			};
		}
		return handle;
	});
	const result = await runCli(['backup', 'snapshot', '--recipient', recipient], root, gpg);
	assert.match(result, /backup.*published.*directory sync/i);
	await access(join(backupRoot, 'snapshot/schema.sql.gpg'));
	await access(join(backupRoot, 'snapshot/data.sql.gpg'));
});

test('does not publish a backup when its staging directory cannot be synced', async (t) => {
	const { root, directory } = await fixture(t);
	const backupRoot = join(await realpath(directory), 'backups');
	const originalOpen = fs.open;
	t.mock.method(fs, 'open', async (...args: Parameters<typeof fs.open>) => {
		const handle = await originalOpen(...args);
		if (typeof args[0] === 'string' && args[0].startsWith(join(backupRoot, '.backup-'))) {
			if (args[0].slice(backupRoot.length + 1).includes('/')) return handle;
			handle.sync = async () => {
				throw new Error('simulated staging directory sync failure');
			};
		}
		return handle;
	});
	await assert.rejects(runCli(['backup', 'snapshot', '--recipient', recipient], root, gpg), {
		message: /Unable to back up/
	});
	await assert.rejects(access(join(backupRoot, 'snapshot')), { code: 'ENOENT' });
});

test('a late database collision preserves the competing file and rolls back the new envelope', async (t) => {
	const { root, database, envelope } = await fixture(t);
	await runCli(['set', 'ui-dev', 'sample'], root, gpg, 'recoverable');
	await runCli(['backup', 'snapshot', '--recipient', recipient], root, gpg);
	await unlink(database);
	await unlink(envelope);

	const competingFile = 'created after restore started';
	const collideDuringRestore: ProcessRunner = async (command, args, input) => {
		if (args.includes('--encrypt')) {
			await writeFile(database, competingFile, { flag: 'wx' });
		}
		return gpg(command, args, input);
	};
	const restore = ['restore', 'snapshot', '--recipient', recipient];
	await assert.rejects(runCli(restore, root, collideDuringRestore), /Unable to restore/);
	assert.equal(await readFile(database, 'utf8'), competingFile);
	await assert.rejects(access(envelope), { code: 'ENOENT' });

	await unlink(database);
	await runCli(restore, root, gpg);
	assert.equal(await runCli(['get', 'ui-dev', 'sample'], root, gpg), 'recoverable');
});
