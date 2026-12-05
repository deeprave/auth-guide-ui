import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { runCli } from '../src/cli.js';
import type { ProcessRunner } from '../src/process.js';
import { MemoryCredentialStore, storeAccount, storeService } from './credential-store.js';

test('stores isolated values and renders metadata without the value', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	const runner: ProcessRunner = async (_command, args) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: 'envelope', stderr: '' };
		return { code: 0, stdout: '', stderr: '' };
	};
	const credentialStore = new MemoryCredentialStore();
	await runCli(['init', '--recipient', 'ABC'], root, runner, '', credentialStore);
	await runCli(['set', 'ui-dev', 'token'], root, runner, 'development-value', credentialStore);
	await runCli(['set', 'ui-test', 'token'], root, runner, 'test-value', credentialStore);
	assert.equal(
		await runCli(['get', 'ui-dev', 'token'], root, runner, '', credentialStore),
		'development-value'
	);
	assert.equal(
		await runCli(['get', 'ui-test', 'token'], root, runner, '', credentialStore),
		'test-value'
	);
	const firstMetadata = await runCli(
		['metadata', 'ui-dev', 'token'],
		root,
		runner,
		'',
		credentialStore
	);
	await new Promise((resolve) => setTimeout(resolve, 1));
	await runCli(['set', 'ui-dev', 'token'], root, runner, 'replacement-value', credentialStore);
	const replacementMetadata = await runCli(
		['metadata', 'ui-dev', 'token'],
		root,
		runner,
		'',
		credentialStore
	);
	assert.notEqual(replacementMetadata, firstMetadata);
	assert.doesNotMatch(replacementMetadata, /development-value/);
	assert.equal(
		await runCli(['get', 'ui-dev', 'token'], root, runner, '', credentialStore),
		'replacement-value'
	);
	assert.equal(
		await runCli(['delete', 'ui-dev', 'token'], root, runner, '', credentialStore),
		'Value deleted.\n'
	);
	await assert.rejects(
		() => runCli(['get', 'ui-dev', 'token'], root, runner, '', credentialStore),
		/No value exists/
	);
});

test('guides a missing Keychain entry to restore without opening the store', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	const runner: ProcessRunner = async (_command, args) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: 'envelope', stderr: '' };
		return { code: 0, stdout: '', stderr: '' };
	};
	const credentialStore = new MemoryCredentialStore();
	await runCli(['init', '--recipient', 'ABC'], root, runner, '', credentialStore);
	await credentialStore.deletePassword(storeService, storeAccount);

	await assert.rejects(
		() => runCli(['get', 'ui-dev', 'token'], root, runner, '', credentialStore),
		/Run restore/
	);
});

test('does not create a store when a record command is used before init', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	const runner: ProcessRunner = async () => ({
		code: 0,
		stdout: 'a'.repeat(64),
		stderr: ''
	});
	const credentialStore = new MemoryCredentialStore('a'.repeat(64));

	await assert.rejects(
		() => runCli(['get', 'ui-dev', 'token'], root, runner, '', credentialStore),
		/Run init/
	);
	await assert.rejects(
		async () =>
			await import('node:fs/promises').then(({ access }) =>
				access(join(root, 'private', 'secrets.sqlite3'))
			)
	);
});
