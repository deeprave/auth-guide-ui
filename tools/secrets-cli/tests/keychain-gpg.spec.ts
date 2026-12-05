import assert from 'node:assert/strict';
import test from 'node:test';

import { loadKey, saveKey } from '../src/keychain.js';
import { decryptKey, encryptKey } from '../src/gpg.js';
import type { ProcessRunner } from '../src/process.js';
import { MemoryCredentialStore } from './credential-store.js';

test('retains a saved local store key through the credential-store interface', async () => {
	const credentialStore = new MemoryCredentialStore();

	await saveKey(credentialStore, 'service', 'account', 'a'.repeat(64));
	assert.equal(await loadKey(credentialStore, 'service', 'account'), 'a'.repeat(64));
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
