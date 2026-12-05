import keytar from 'keytar';

export interface CredentialStore {
	getPassword(service: string, account: string): Promise<string | null>;
	setPassword(service: string, account: string, password: string): Promise<void>;
	deletePassword(service: string, account: string): Promise<boolean>;
}

export const systemCredentialStore: CredentialStore = keytar;

export async function saveKey(
	credentialStore: CredentialStore,
	service: string,
	account: string,
	key: string
): Promise<void> {
	await credentialStore.setPassword(service, account, key);
}

export async function loadKey(
	credentialStore: CredentialStore,
	service: string,
	account: string
): Promise<string> {
	const value = await credentialStore.getPassword(service, account);
	if (!value || !/^[a-f0-9]{64}$/i.test(value)) {
		throw new Error('The local credential-store entry is unavailable. Run restore.');
	}
	return value;
}

export async function findExistingKey(
	credentialStore: CredentialStore,
	service: string,
	account: string
): Promise<string | undefined> {
	const key = await credentialStore.getPassword(service, account);
	if (!key) return undefined;
	if (!/^[a-f0-9]{64}$/i.test(key)) {
		throw new Error(
			'The existing local credential-store entry is invalid and cannot be safely replaced.'
		);
	}
	return key;
}

export async function deleteKey(
	credentialStore: CredentialStore,
	service: string,
	account: string
): Promise<void> {
	await credentialStore.deletePassword(service, account);
}
