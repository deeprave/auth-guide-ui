import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { runCli } from '../src/cli.js';
import type { ProcessRunner } from '../src/process.js';
import { MemoryCredentialStore, storeAccount, storeService } from './credential-store.js';

test('restores a Keychain entry from the portable envelope', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	const runner: ProcessRunner = async (_command, args, input) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		if (args.includes('--decrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		return { code: 0, stdout: '', stderr: '' };
	};
	const credentialStore = new MemoryCredentialStore();
	await runCli(['init', '--recipient', 'ABC'], root, runner, '', credentialStore);
	await credentialStore.deletePassword(storeService, storeAccount);
	assert.equal(
		await runCli(['restore'], root, runner, '', credentialStore),
		'Credential-store entry restored.\n'
	);
	assert.equal(await credentialStore.getPassword('different-service', 'different-account'), null);
	await runCli(['set', 'ui-test', 'post-restore'], root, runner, 'restored-value', credentialStore);
	assert.equal(
		await runCli(['get', 'ui-test', 'post-restore'], root, runner, '', credentialStore),
		'restored-value'
	);
});

test('does not change Keychain state when recovery fails validation', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	const runner: ProcessRunner = async (_command, args, input) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		if (args.includes('--decrypt')) return { code: 0, stdout: 'b'.repeat(64), stderr: '' };
		return { code: 0, stdout: '', stderr: '' };
	};
	const credentialStore = new MemoryCredentialStore();
	await runCli(['init', '--recipient', 'ABC'], root, runner, '', credentialStore);
	const initialWrites = credentialStore.writes;

	await assert.rejects(() => runCli(['restore'], root, runner, '', credentialStore));
	assert.equal(credentialStore.writes, initialWrites);
});

test('does not change Keychain state when GPG cannot decrypt the envelope', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	const runner: ProcessRunner = async (_command, args, input) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		if (args.includes('--decrypt')) return { code: 1, stdout: '', stderr: 'failure' };
		return { code: 0, stdout: '', stderr: '' };
	};
	const credentialStore = new MemoryCredentialStore();
	await runCli(['init', '--recipient', 'ABC'], root, runner, '', credentialStore);
	const initialWrites = credentialStore.writes;

	await assert.rejects(
		() => runCli(['restore'], root, runner, '', credentialStore),
		/could not decrypt/
	);
	assert.equal(credentialStore.writes, initialWrites);
});
