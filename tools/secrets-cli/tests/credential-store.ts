import type { CredentialStore } from '../src/keychain.js';

export const storeService = 'auth-guide-ui.secrets-cli';
export const storeAccount = 'store-key';

export class MemoryCredentialStore implements CredentialStore {
	private readonly values = new Map<string, string>();
	writes = 0;

	constructor(value: string | null = null) {
		if (value) this.values.set(this.entry(storeService, storeAccount), value);
	}

	async getPassword(service: string, account: string): Promise<string | null> {
		return this.values.get(this.entry(service, account)) ?? null;
	}

	async setPassword(service: string, account: string, value: string): Promise<void> {
		this.values.set(this.entry(service, account), value);
		this.writes += 1;
	}

	async deletePassword(service: string, account: string): Promise<boolean> {
		return this.values.delete(this.entry(service, account));
	}

	private entry(service: string, account: string): string {
		return `${service}\u0000${account}`;
	}
}
