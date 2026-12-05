import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
	authGuideArguments,
	providerOperationArguments,
	initialisationCredentials,
	storeProviderOperatorToken,
	bootstrapTestProvider,
	ensureProviderIdentitySeal,
	identitySealPath,
	providerChildEnvironment,
	PROVIDER_HELP,
	providerIdentity,
	PROVIDER_IDENTITIES,
	runAuthGuide,
	runProviderOperation,
	validateIdentityState
} from '../../../scripts/local-provider.mjs';

describe('local provider identities', () => {
	it('accepts complete one-time credentials from a PTY without rendering them', () => {
		expect(
			initialisationCredentials('Initial password: private-password\r\nInitial token: bearer\r\n')
		).toEqual({ password: 'private-password', token: 'bearer' });
		expect(() => initialisationCredentials('Initial token: bearer')).toThrow(/no credentials/);
	});

	it('stores a PTY-issued operator token through secrets-cli input only', async () => {
		const secrets = vi.fn().mockResolvedValue({ code: 0, stdout: '', stderr: '' });
		await storeProviderOperatorToken('ui-test', 'bearer-token', secrets);
		expect(secrets).toHaveBeenCalledWith(
			'npm',
			expect.not.arrayContaining(['bearer-token']),
			'bearer-token\n'
		);
	});

	it('bootstraps only ui-test and stores its issued token', async () => {
		const invoke = vi.fn();
		const initialise = vi.fn().mockResolvedValue({ password: 'private', token: 'bearer' });
		const secrets = vi.fn().mockResolvedValue({ code: 0, stdout: '', stderr: '' });
		await bootstrapTestProvider(
			{
				namespace: 'ui-test',
				configDirectory: 'backend/providers/ui-test',
				address: 'https://localhost:9444'
			},
			invoke,
			initialise,
			secrets
		);
		expect(invoke).toHaveBeenCalledWith(
			expect.arrayContaining(['--namespace', 'ui-test', 'ca', 'init'])
		);
		expect(secrets).toHaveBeenCalledWith('npm', expect.any(Array), 'bearer\n');
	});
	it.each([
		['ui-dev', 'backend/providers/ui-dev', 'https://localhost:9443'],
		['ui-test', 'backend/providers/ui-test', 'https://localhost:9444']
	])('uses a fixed project-controlled identity for %s', (name, configDirectory, address) => {
		const identity = providerIdentity(name);

		expect(identity).toMatchObject({ name, namespace: name, configDirectory, address });
	});

	it('exposes only the two local provider identities', () => {
		expect(PROVIDER_IDENTITIES.map((identity) => identity.name)).toEqual(['ui-dev', 'ui-test']);
	});

	it('creates then validates a selected non-secret identity seal before provider work', async () => {
		const root = await mkdtemp(path.join(tmpdir(), 'auth-guide-ui-provider-'));
		try {
			const identity = await ensureProviderIdentitySeal('ui-test', root);
			const seal = identitySealPath('ui-test', root);

			expect(identity).toMatchObject({
				namespace: 'ui-test',
				configDirectory: 'backend/providers/ui-test',
				address: 'https://localhost:9444'
			});
			expect(JSON.parse(await (await import('node:fs/promises')).readFile(seal, 'utf8'))).toEqual({
				namespace: 'ui-test',
				configDirectory: 'backend/providers/ui-test',
				address: 'https://localhost:9444'
			});

			await writeFile(seal, JSON.stringify({ ...identity, address: 'https://example.test:9444' }));
			await expect(ensureProviderIdentitySeal('ui-test', root)).rejects.toThrow(
				'address does not match'
			);
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it('keeps development overrides but removes every auth-guide override from test-provider children', () => {
		const inherited = {
			PATH: '/usr/bin',
			AG_CONFIG: '/tmp/external.toml',
			AG_CONFIGDIR: '/tmp/external-provider',
			AG_LISTEN: '0.0.0.0:9444',
			AG_NAMESPACE: 'external'
		};

		expect(providerChildEnvironment('ui-dev', inherited)).toMatchObject(inherited);
		expect(providerChildEnvironment('ui-test', inherited)).toEqual({ PATH: '/usr/bin' });
	});

	it('documents every public lifecycle operation', () => {
		for (const operation of [
			'bootstrap',
			'start',
			'status',
			'stop',
			'reset',
			'backup',
			'restore',
			'export',
			'import',
			'contract'
		])
			expect(PROVIDER_HELP).toContain(operation);
	});

	it.each([
		[
			{
				namespace: 'other',
				configDirectory: 'backend/providers/ui-dev',
				address: 'https://localhost:9443'
			}
		],
		[
			{
				namespace: 'ui-dev',
				configDirectory: 'backend/providers/other',
				address: 'https://localhost:9443'
			}
		],
		[
			{
				namespace: 'ui-dev',
				configDirectory: 'backend/providers/ui-dev',
				address: 'https://example.test:9443'
			}
		]
	])('rejects a mismatched persisted identity before invoking auth-guide', async (state) => {
		const invoke = vi.fn();

		expect(() => validateIdentityState('ui-dev', state)).toThrow();
		await expect(runAuthGuide('ui-dev', state, invoke, ['server', 'status'])).rejects.toThrow();
		expect(invoke).not.toHaveBeenCalled();
	});

	it('builds auth-guide commands with only the selected identity', () => {
		const arguments_ = authGuideArguments('ui-test', ['server', 'status']);

		expect(arguments_).toContain('--configdir');
		expect(arguments_[arguments_.indexOf('--configdir') + 1]).toContain(
			'backend/providers/ui-test'
		);
		expect(arguments_[arguments_.indexOf('--namespace') + 1]).toBe('ui-test');
		expect(arguments_.slice(-2)).toEqual(['server', 'status']);
	});

	it.each([
		['bootstrap', ['ca', 'init']],
		['start', ['server', 'start']],
		['status', ['server', 'status']],
		['stop', ['server', 'stop']]
	])('routes %s to only the selected provider', async (operation, command) => {
		const state = {
			namespace: 'ui-test',
			configDirectory: 'backend/providers/ui-test',
			address: 'https://localhost:9444'
		};
		const invoke = vi.fn();

		expect(providerOperationArguments('ui-test', operation).slice(-command.length)).toEqual(
			command
		);
		await runProviderOperation('ui-test', state, invoke, operation);
		expect(invoke).toHaveBeenCalledWith(
			expect.arrayContaining(['--namespace', 'ui-test', '--configdir'])
		);
	});
});
