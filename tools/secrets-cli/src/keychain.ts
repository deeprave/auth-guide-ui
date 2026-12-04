import type { ProcessRunner } from './process.js';

export async function saveKey(
	runner: ProcessRunner,
	service: string,
	account: string,
	key: string
): Promise<void> {
	const result = await runner(
		'security',
		['add-generic-password', '-a', account, '-s', service, '-U', '-w'],
		`${key}\n`
	);
	if (result.code !== 0) {
		throw new Error('Unable to save the local Keychain entry.');
	}
}

export async function loadKey(
	runner: ProcessRunner,
	service: string,
	account: string
): Promise<string> {
	const result = await runner('security', [
		'find-generic-password',
		'-a',
		account,
		'-s',
		service,
		'-w'
	]);
	if (result.code !== 0 || !/^[a-f0-9]{64}$/i.test(result.stdout.trim())) {
		throw new Error('The local Keychain entry is unavailable. Run restore.');
	}
	return result.stdout.trim();
}

export async function findExistingKey(
	runner: ProcessRunner,
	service: string,
	account: string
): Promise<string | undefined> {
	const result = await runner('security', [
		'find-generic-password',
		'-a',
		account,
		'-s',
		service,
		'-w'
	]);
	if (result.code !== 0 || !result.stdout.trim()) return undefined;
	const key = result.stdout.trim();
	if (!/^[a-f0-9]{64}$/i.test(key)) {
		throw new Error('The existing local Keychain entry is invalid and cannot be safely replaced.');
	}
	return key;
}

export async function deleteKey(
	runner: ProcessRunner,
	service: string,
	account: string
): Promise<void> {
	await runner('security', ['delete-generic-password', '-a', account, '-s', service]);
}
