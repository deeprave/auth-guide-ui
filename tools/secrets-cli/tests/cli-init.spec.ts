import assert from 'node:assert/strict';
import { access, mkdtemp, mkdir, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { initialise } from '../src/main.js';

test('initialise creates private state only when the repository ignores /private/', async () => {
	const repository = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(repository, '.git'));
	await writeFile(join(repository, '.gitignore'), '/private/\n', 'utf8');

	await assert.doesNotReject(() => initialise(repository));
});

test('initialise rejects a repository that does not ignore /private/', async () => {
	const repository = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(repository, '.git'));
	await writeFile(join(repository, '.gitignore'), 'node_modules\n', 'utf8');

	await assert.rejects(() => initialise(repository), /ignore \/private\//);
});

test('initialise does not replace an existing store', async () => {
	const repository = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(repository, '.git'));
	await mkdir(join(repository, 'private'));
	await writeFile(join(repository, '.gitignore'), '/private/\n', 'utf8');
	await writeFile(join(repository, 'private', 'secrets.sqlite3'), 'existing', 'utf8');

	await assert.rejects(
		() => initialise(repository, async () => ({ code: 0, stdout: '', stderr: '' }), 'ABC'),
		/already initialised/
	);
});

test('initialise removes invocation-owned state if recovery-envelope creation fails', async () => {
	const repository = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(repository, '.git'));
	await writeFile(join(repository, '.gitignore'), '/private/\n', 'utf8');
	const runner = async (_command: string, args: string[]) => {
		if (args.includes('--encrypt')) return { code: 1, stdout: '', stderr: 'failure' };
		return { code: 0, stdout: '', stderr: '' };
	};

	await assert.rejects(() => initialise(repository, runner, 'ABC'), /could not encrypt/);
	await assert.rejects(() => access(join(repository, 'private', 'secrets.sqlite3')));
});

test('initialise creates an encrypted store and non-secret recovery material', async () => {
	const repository = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(repository, '.git'));
	await writeFile(join(repository, '.gitignore'), '/private/\n', 'utf8');
	let key = '';
	const runner = async (_command: string, args: string[], input?: string) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: 'encrypted-envelope', stderr: '' };
		if (args[0] === 'add-generic-password') key = input?.trim() ?? '';
		return { code: 0, stdout: '', stderr: '' };
	};

	await initialise(repository, runner, 'ABC');
	assert.match(key, /^[a-f0-9]{64}$/);
	assert.equal(
		await readFile(join(repository, 'private', 'secrets-key.gpg'), 'utf8'),
		'encrypted-envelope'
	);
	assert.deepEqual(
		JSON.parse(await readFile(join(repository, 'private', 'secrets-manifest.json'), 'utf8')),
		{
			version: 1,
			recipient: 'ABC'
		}
	);
	await assert.doesNotReject(() => access(join(repository, 'private', 'secrets.sqlite3')));
});

test('initialise restores a pre-existing Keychain entry when later setup fails', async () => {
	const repository = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(repository, '.git'));
	await writeFile(join(repository, '.gitignore'), '/private/\n', 'utf8');
	const originalKey = 'a'.repeat(64);
	let keychainKey = originalKey;
	const runner = async (_command: string, args: string[], input?: string) => {
		if (args[0] === 'find-generic-password') return { code: 0, stdout: keychainKey, stderr: '' };
		if (args[0] === 'add-generic-password') keychainKey = input?.trim() ?? '';
		if (args.includes('--encrypt')) return { code: 1, stdout: '', stderr: 'failure' };
		return { code: 0, stdout: '', stderr: '' };
	};

	await assert.rejects(() => initialise(repository, runner, 'ABC'), /could not encrypt/);
	assert.equal(keychainKey, originalKey);
});

test('initialise removes recovery material published before a later failure', async () => {
	const repository = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(repository, '.git'));
	await writeFile(join(repository, '.gitignore'), '/private/\n', 'utf8');
	const publish = async (directory: string) => {
		await writeFile(join(directory, 'secrets-key.gpg'), 'partial-envelope', 'utf8');
		throw new Error('manifest publication failed');
	};
	const runner = async (_command: string, args: string[]) => {
		if (args[0] === 'add-generic-password' || args.includes('--encrypt')) {
			return { code: 0, stdout: 'envelope', stderr: '' };
		}
		return { code: 1, stdout: '', stderr: '' };
	};

	await assert.rejects(
		() => initialise(repository, runner, 'ABC', publish),
		/manifest publication failed/
	);
	await assert.rejects(() => access(join(repository, 'private', 'secrets-key.gpg')));
});
