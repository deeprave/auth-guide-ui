import assert from 'node:assert/strict';
import test from 'node:test';

import { saveKey } from '../src/keychain.js';
import { decryptKey, encryptKey } from '../src/gpg.js';
import type { ProcessRunner } from '../src/process.js';

test('writes the Keychain secret through standard input rather than arguments', async () => {
	let received: { args: string[]; input?: string } | undefined;
	const runner: ProcessRunner = async (_command, args, input) => {
		received = { args, input };
		return { code: 0, stdout: '', stderr: '' };
	};

	await saveKey(runner, 'service', 'account', 'secret-value');
	assert.deepEqual(received, {
		args: ['add-generic-password', '-a', 'account', '-s', 'service', '-U', '-w'],
		input: 'secret-value\n'
	});
});

test('GPG transfers key data through process input and redacts failures', async () => {
	const calls: Array<{ args: string[]; input?: string }> = [];
	const runner: ProcessRunner = async (_command, args, input) => {
		calls.push({ args, input });
		return { code: 0, stdout: 'ciphertext', stderr: '' };
	};

	assert.equal(await encryptKey(runner, 'ABCD1234', 'secret-value'), 'ciphertext');
	assert.deepEqual(calls[0], {
		args: ['--batch', '--armor', '--encrypt', '--recipient', 'ABCD1234'],
		input: 'secret-value'
	});
	await assert.rejects(
		() => decryptKey(async () => ({ code: 1, stdout: '', stderr: 'secret-value' }), 'ciphertext'),
		/GPG could not decrypt the recovery envelope/
	);
});
