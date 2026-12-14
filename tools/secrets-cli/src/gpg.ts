import type { ProcessRunner } from './process.js';

export async function encrypt(
	runner: ProcessRunner,
	recipient: string,
	data: string
): Promise<string> {
	const result = await runner(
		'gpg',
		['--batch', '--armor', '--encrypt', '--recipient', recipient],
		data
	);
	if (result.code !== 0 || !result.stdout.trim()) {
		throw new Error('GPG encryption failed.');
	}
	return result.stdout;
}

export async function decrypt(runner: ProcessRunner, envelope: string): Promise<string> {
	const result = await runner('gpg', ['--batch', '--decrypt'], envelope);
	if (result.code !== 0) {
		throw new Error('GPG decryption failed.');
	}
	return result.stdout;
}

export async function recoverKey(runner: ProcessRunner, envelope: string): Promise<string> {
	const key = (await decrypt(runner, envelope)).trim();
	if (!/^[a-f0-9]{64}$/i.test(key)) throw new Error('Invalid database key.');
	return key;
}
