import { describe, expect, it } from 'vitest';

import { backupProviderSecrets, restoreProviderSecrets } from '../../../scripts/local-provider.mjs';

describe('provider secret backup and restore', () => {
	it('moves selected values through stdin and stdout without placing them in command arguments', async () => {
		const keychainCalls: Array<{ service: string; account: string; value?: string }> = [];
		const secretsCalls: Array<{ arguments_: string[]; input?: string }> = [];
		const keychain = {
			getPassword: async (service: string, account: string) => {
				keychainCalls.push({ service, account });
				return 'private-value';
			},
			setPassword: async (service: string, account: string, value: string) => {
				keychainCalls.push({ service, account, value });
			},
			deletePassword: async () => false
		};
		const secrets = async (_command: string, arguments_: string[], input?: string) => {
			secretsCalls.push({ arguments_, input });
			return { code: 0, stdout: input ? '' : 'private-value\n', stderr: '' };
		};

		await backupProviderSecrets('ui-dev', ['known-reference'], keychain, secrets);
		await restoreProviderSecrets('ui-dev', ['known-reference'], keychain, secrets);

		expect(secretsCalls.map((call) => call.arguments_)).not.toContainEqual(
			expect.arrayContaining(['private-value'])
		);
		expect(secretsCalls[0]?.input).toBe('private-value\n');
		expect(keychainCalls[1]?.value).toBe('private-value');
	});
});
