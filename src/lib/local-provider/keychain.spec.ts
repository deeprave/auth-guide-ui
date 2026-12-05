import { createHash } from 'node:crypto';

import { describe, expect, it } from 'vitest';

import {
	databaseKeyReference,
	readKeychainValue,
	tlsKeyReferences,
	writeKeychainValue
} from '../../../scripts/local-provider.mjs';

describe('selected provider Keychain references', () => {
	it('derives the auth-guide database key reference from a selected provider root', () => {
		const root = '/project/backend/providers/ui-dev';
		const digest = createHash('sha256').update(`ui-dev\0${root}`).digest('hex');

		expect(databaseKeyReference('ui-dev', root)).toBe(`auth-guide-database-key-${digest}`);
	});

	it('reads TLS references from public provider metadata without enumerating Keychain entries', () => {
		expect(
			tlsKeyReferences({
				ca: { private_key_reference: 'tls-ca-private-key-ca' },
				active_certificate: { private_key_reference: 'tls-server-private-key-server' }
			})
		).toEqual(['tls-ca-private-key-ca', 'tls-server-private-key-server']);
	});

	it('addresses only a supplied Keychain service and account', async () => {
		const calls: Array<{ operation: string; service: string; account: string; value?: string }> =
			[];
		const credentialStore = {
			getPassword: async (service: string, account: string) => {
				calls.push({ operation: 'get', service, account });
				return 'secret';
			},
			setPassword: async (service: string, account: string, value: string) => {
				calls.push({ operation: 'set', service, account, value });
			},
			deletePassword: async () => false
		};

		await expect(readKeychainValue(credentialStore, 'ui-dev', 'known-reference')).resolves.toBe(
			'secret'
		);
		await writeKeychainValue(credentialStore, 'ui-dev', 'known-reference', 'secret');
		expect(calls).toEqual([
			{ operation: 'get', service: 'ui-dev', account: 'known-reference' },
			{ operation: 'set', service: 'ui-dev', account: 'known-reference', value: 'secret' }
		]);
	});
});
