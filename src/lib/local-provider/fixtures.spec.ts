import { describe, expect, it, vi } from 'vitest';

import { resetTestProvider, retireTestProviderSecrets } from '../../../scripts/local-provider.mjs';

describe('test-provider reset', () => {
	it('removes only ui-test generated paths then reapplies fixtures', async () => {
		const removed: string[] = [];
		const invoke = vi.fn();
		const fixtures = vi.fn();
		const state = {
			namespace: 'ui-test',
			configDirectory: 'backend/providers/ui-test',
			address: 'https://localhost:9444'
		};

		await resetTestProvider(
			state,
			invoke,
			async (target) => {
				removed.push(target);
			},
			fixtures
		);

		expect(removed.every((target) => target.includes('backend/providers/ui-test'))).toBe(true);
		expect(removed).toEqual(
			expect.arrayContaining([
				expect.stringMatching(/ui-test\.sqlite3$/),
				expect.stringMatching(/ui-test\.sqlite3-wal$/),
				expect.stringMatching(/ui-test\.sqlite3-shm$/)
			])
		);
		expect(invoke).toHaveBeenCalledTimes(2);
		expect(fixtures).toHaveBeenCalledOnce();
	});

	it('rejects resetting development state', async () => {
		await expect(
			resetTestProvider(
				{
					namespace: 'ui-dev',
					configDirectory: 'backend/providers/ui-dev',
					address: 'https://localhost:9443'
				},
				vi.fn(),
				vi.fn(),
				vi.fn()
			)
		).rejects.toThrow('ui-test');
	});

	it('retires old selected database and TLS material on every reset', async () => {
		const removedFromKeychain: string[] = [];
		const removedFromPortableStore: string[] = [];
		const state = {
			namespace: 'ui-test',
			configDirectory: 'backend/providers/ui-test',
			address: 'https://localhost:9444'
		};
		const metadata = {
			ca: { private_key_reference: 'old-ca-private-key' },
			active_certificate: { private_key_reference: 'old-server-private-key' }
		};

		for (let reset = 0; reset < 2; reset += 1)
			await retireTestProviderSecrets(
				state,
				metadata,
				{
					getPassword: async () => null,
					setPassword: async () => undefined,
					deletePassword: async (_service, account) => {
						removedFromKeychain.push(account);
						return true;
					}
				},
				async (_command, arguments_) => {
					removedFromPortableStore.push(arguments_.at(-1) ?? '');
					return { code: 0, stdout: '', stderr: '' };
				}
			);

		for (const reference of ['old-ca-private-key', 'old-server-private-key']) {
			expect(removedFromKeychain.filter((item) => item === reference)).toHaveLength(2);
			expect(removedFromPortableStore.filter((item) => item === reference)).toHaveLength(2);
		}
		expect(removedFromPortableStore).toContain('operator-token');
		expect(removedFromPortableStore).toContain('fixture-member-token');
	});
});
