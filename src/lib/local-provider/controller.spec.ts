import { spawn } from 'node:child_process';
import { copyFile, mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vite-plus/test';

import {
	authGuideArguments,
	providerOperationArguments,
	initialisationCredentials,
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
	it('reports a keyring initialisation failure without disclosing process output', async () => {
		const root = await mkdtemp(path.join(tmpdir(), 'provider-diagnostic-'));
		try {
			const project = path.join(root, 'project');
			await mkdir(path.join(project, 'scripts'), { recursive: true });
			await mkdir(path.join(root, 'auth-guide'));
			await mkdir(path.join(root, 'bin'));
			await copyFile(
				'scripts/local-provider.mjs',
				path.join(project, 'scripts/local-provider.mjs')
			);
			await symlink(path.resolve('node_modules'), path.join(project, 'node_modules'));
			await writeFile(
				path.join(root, 'bin/uv'),
				'#!/bin/sh\ncase "$*" in *"python -c"*) exit 3;; *"ca init"*) exit 0;; *) echo "Local encrypted secrets are unavailable. private-value"; exit 1;; esac\n',
				{ mode: 0o755 }
			);
			const result = await new Promise<{ code: number | null; stderr: string }>(
				(resolve, reject) => {
					const child = spawn(
						process.execPath,
						['scripts/local-provider.mjs', 'setup', 'ui-test'],
						{
							cwd: project,
							env: { ...process.env, PATH: `${path.join(root, 'bin')}:${process.env.PATH}` },
							stdio: ['ignore', 'ignore', 'pipe']
						}
					);
					let stderr = '';
					child.stderr.on('data', (chunk) => (stderr += chunk));
					child.once('error', reject);
					child.once('close', (code) => resolve({ code, stderr }));
				}
			);
			expect(result.code).not.toBe(0);
			expect(result.stderr).toContain('Unable to store the account database key');
			expect(result.stderr).not.toContain('private-value');
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});

	it('accepts complete one-time credentials from a PTY without rendering them', () => {
		expect(
			initialisationCredentials('Initial password: private-password\r\nInitial token: bearer\r\n')
		).toEqual({ password: 'private-password', token: 'bearer' });
		expect(() => initialisationCredentials('Initial token: bearer')).toThrow(/no credentials/);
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

		expect(providerChildEnvironment('ui-dev', inherited)).toMatchObject({
			PATH: '/usr/bin',
			AG_LISTEN: '0.0.0.0:9444'
		});
		expect(providerChildEnvironment('ui-test', inherited)).toEqual({
			PATH: '/usr/bin',
			PYTHON_KEYRING_BACKEND: 'auth_guide_ui_keyring.backend.SqlCipherKeyring'
		});
		expect(providerChildEnvironment('ui-dev', inherited).PYTHON_KEYRING_BACKEND).toBe(
			'auth_guide_ui_keyring.backend.SqlCipherKeyring'
		);
	});

	it('permits a dedicated integration log only for the test provider', () => {
		const inherited = { AUTH_GUIDE_UI_TEST_LOG_FILE: '/tmp/ui-test/provider.log' };
		expect(providerChildEnvironment('ui-test', inherited).AG_LOGFILE).toBe(
			'/tmp/ui-test/provider.log'
		);
		expect(providerChildEnvironment('ui-dev', inherited).AG_LOGFILE).toBeUndefined();
	});

	it('documents setup and teardown and rejects retired recovery operations', () => {
		expect(PROVIDER_HELP).toContain('setup');
		expect(PROVIDER_HELP).toContain('teardown');
		expect(PROVIDER_HELP).not.toContain('backup');
		expect(PROVIDER_HELP).not.toContain('restore');
	});

	it('rejects a mismatched provider identity before invoking auth-guide', async () => {
		const state = {
			namespace: 'ui-test',
			configDirectory: 'backend/providers/ui-dev',
			address: 'https://localhost:9443'
		};
		const invoke = vi.fn();
		expect(() => validateIdentityState('ui-dev', state)).toThrow();
		await expect(runAuthGuide('ui-dev', state, invoke, ['server', 'status'])).rejects.toThrow();
		expect(invoke).not.toHaveBeenCalled();
	});

	it('builds auth-guide commands with only the selected identity', () => {
		const arguments_ = authGuideArguments('ui-test', ['server', 'status']);
		expect(arguments_).toContain('--with-editable');

		expect(arguments_).toContain('--configdir');
		expect(arguments_[arguments_.indexOf('--configdir') + 1]).toContain(
			'backend/providers/ui-test'
		);
		expect(arguments_[arguments_.indexOf('--namespace') + 1]).toBe('ui-test');
		expect(arguments_.slice(-2)).toEqual(['server', 'status']);
	});

	it.each([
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
