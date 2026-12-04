import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { runCli } from '../src/cli.js';
import type { ProcessRunner } from '../src/process.js';

test('stores isolated values and renders metadata without the value', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	let key = '';
	const runner: ProcessRunner = async (_command, args, input) => {
		if (args[0] === 'find-generic-password') return { code: 0, stdout: key, stderr: '' };
		if (args[0] === 'add-generic-password') {
			key = input?.trim() ?? '';
			return { code: 0, stdout: '', stderr: '' };
		}
		if (args.includes('--encrypt')) return { code: 0, stdout: 'envelope', stderr: '' };
		return { code: 0, stdout: '', stderr: '' };
	};
	await runCli(['init', '--recipient', 'ABC'], root, runner);
	await runCli(['set', 'ui-dev', 'token'], root, runner, 'development-value');
	await runCli(['set', 'ui-test', 'token'], root, runner, 'test-value');
	assert.equal(await runCli(['get', 'ui-dev', 'token'], root, runner), 'development-value');
	assert.equal(await runCli(['get', 'ui-test', 'token'], root, runner), 'test-value');
	const firstMetadata = await runCli(['metadata', 'ui-dev', 'token'], root, runner);
	await new Promise((resolve) => setTimeout(resolve, 1));
	await runCli(['set', 'ui-dev', 'token'], root, runner, 'replacement-value');
	const replacementMetadata = await runCli(['metadata', 'ui-dev', 'token'], root, runner);
	assert.notEqual(replacementMetadata, firstMetadata);
	assert.doesNotMatch(replacementMetadata, /development-value/);
	assert.equal(await runCli(['get', 'ui-dev', 'token'], root, runner), 'replacement-value');
	assert.equal(await runCli(['delete', 'ui-dev', 'token'], root, runner), 'Value deleted.\n');
	await assert.rejects(() => runCli(['get', 'ui-dev', 'token'], root, runner), /No value exists/);
});

test('guides a missing Keychain entry to restore without opening the store', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	const runner: ProcessRunner = async (_command, args) => {
		if (args[0] === 'find-generic-password') return { code: 1, stdout: '', stderr: '' };
		if (args[0] === 'add-generic-password') return { code: 0, stdout: '', stderr: '' };
		if (args.includes('--encrypt')) return { code: 0, stdout: 'envelope', stderr: '' };
		return { code: 0, stdout: '', stderr: '' };
	};
	await runCli(['init', '--recipient', 'ABC'], root, runner);

	await assert.rejects(() => runCli(['get', 'ui-dev', 'token'], root, runner), /Run restore/);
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

	await assert.rejects(() => runCli(['get', 'ui-dev', 'token'], root, runner), /Run init/);
	await assert.rejects(
		async () =>
			await import('node:fs/promises').then(({ access }) =>
				access(join(root, 'private', 'secrets.sqlite3'))
			)
	);
});
