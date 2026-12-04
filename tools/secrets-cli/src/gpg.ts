import type { ProcessRunner } from './process.js';

export async function encryptKey(
	runner: ProcessRunner,
	recipient: string,
	key: string
): Promise<string> {
	const result = await runner(
		'gpg',
		['--batch', '--armor', '--encrypt', '--recipient', recipient],
		key
	);
	if (result.code !== 0) {
		throw new Error('GPG could not encrypt the recovery envelope.');
	}
	return result.stdout;
}

export async function decryptKey(runner: ProcessRunner, envelope: string): Promise<string> {
	const result = await runner('gpg', ['--batch', '--decrypt'], envelope);
	if (result.code !== 0) {
		throw new Error('GPG could not decrypt the recovery envelope.');
	}
	return result.stdout;
}
