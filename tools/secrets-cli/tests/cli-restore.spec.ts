import assert from 'node:assert/strict';
import { mkdtemp, mkdir, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import test from 'node:test';

import { runCli } from '../src/cli.js';
import type { ProcessRunner } from '../src/process.js';

test('restores a Keychain entry from the portable envelope', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	let key = '';
	const runner: ProcessRunner = async (_command, args, input) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		if (args.includes('--decrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		if (args[0] === 'add-generic-password') {
			key = input?.trim() ?? '';
			return { code: 0, stdout: '', stderr: '' };
		}
		if (args[0] === 'find-generic-password') return { code: key ? 0 : 1, stdout: key, stderr: '' };
		return { code: 0, stdout: '', stderr: '' };
	};
	await runCli(['init', '--recipient', 'ABC'], root, runner);
	key = '';
	assert.equal(await runCli(['restore'], root, runner), 'Keychain entry restored.\n');
	assert.match(key, /^[a-f0-9]{64}$/);
});

test('does not change Keychain state when recovery fails validation', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	let writes = 0;
	const runner: ProcessRunner = async (_command, args, input) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		if (args.includes('--decrypt')) return { code: 0, stdout: 'b'.repeat(64), stderr: '' };
		if (args[0] === 'add-generic-password') {
			writes += 1;
			return { code: 0, stdout: '', stderr: '' };
		}
		return { code: 0, stdout: '', stderr: '' };
	};
	await runCli(['init', '--recipient', 'ABC'], root, runner);
	const initialWrites = writes;

	await assert.rejects(() => runCli(['restore'], root, runner));
	assert.equal(writes, initialWrites);
});

test('does not change Keychain state when GPG cannot decrypt the envelope', async () => {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	await mkdir(join(root, '.git'));
	await writeFile(join(root, '.gitignore'), '/private/\n');
	let writes = 0;
	const runner: ProcessRunner = async (_command, args, input) => {
		if (args.includes('--encrypt')) return { code: 0, stdout: input ?? '', stderr: '' };
		if (args.includes('--decrypt')) return { code: 1, stdout: '', stderr: 'failure' };
		if (args[0] === 'add-generic-password') {
			writes += 1;
			return { code: 0, stdout: '', stderr: '' };
		}
		return { code: 0, stdout: '', stderr: '' };
	};
	await runCli(['init', '--recipient', 'ABC'], root, runner);
	const initialWrites = writes;

	await assert.rejects(() => runCli(['restore'], root, runner), /could not decrypt/);
	assert.equal(writes, initialWrites);
});
