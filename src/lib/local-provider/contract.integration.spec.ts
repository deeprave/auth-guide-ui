import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { access, readFile, rename, writeFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

import { providerRequest } from '../../../scripts/local-provider.mjs';

const enabled = process.env.LOCAL_PROVIDER_INTEGRATION === '1';

async function command(executable: string, arguments_: string[], input?: string) {
	return await new Promise<{ code: number | null; stdout: string; stderr: string }>(
		(resolve, reject) => {
			const child = spawn(executable, arguments_, {
				cwd: process.cwd(),
				stdio: ['pipe', 'pipe', 'pipe']
			});
			let stdout = '';
			let stderr = '';
			child.stdout.on('data', (chunk) => (stdout += chunk));
			child.stderr.on('data', (chunk) => (stderr += chunk));
			child.once('error', reject);
			child.once('close', (code) => resolve({ code, stdout, stderr }));
			child.stdin.end(input);
		}
	);
}

async function provider(...arguments_: string[]) {
	const result = await command(process.execPath, ['scripts/local-provider.mjs', ...arguments_]);
	expect(result.code, result.stderr).toBe(0);
	return result.stdout;
}

async function secret(key: string) {
	const result = await command('tools/secrets-cli/node_modules/.bin/tsx', [
		'tools/secrets-cli/src/bin.ts',
		'get',
		'ui-test',
		key
	]);
	expect(result.code, result.stderr).toBe(0);
	return result.stdout;
}

describe.skipIf(!enabled)('ui-test provider contract', () => {
	it('removes the selected provider rollback journal on teardown', async () => {
		const journal = 'backend/providers/ui-test/ui-test.sqlite3-journal';
		await provider('teardown', 'ui-test');
		await writeFile(journal, 'synthetic sidecar');
		await provider('teardown', 'ui-test');
		await expect(access(journal)).rejects.toMatchObject({ code: 'ENOENT' });
	}, 30_000);

	it('sets up an isolated provider and exercises authenticated access', async () => {
		const marker = `integration-${randomBytes(12).toString('hex')}`;
		const cli = 'tools/secrets-cli/node_modules/.bin/tsx';
		const entry = ['tools/secrets-cli/src/bin.ts'];
		const stored = await command(cli, [...entry, 'set', 'ui-dev', marker], 'test-marker');
		expect(stored.code, stored.stderr).toBe(0);
		try {
			await provider('teardown', 'ui-test');
			await provider('start', 'ui-test');
			const token = await secret('operator-token');
			expect(await secret('initial-password')).toBeTruthy();
			const metadata = JSON.parse(
				await readFile('backend/providers/ui-test/ui-test-certificates.json', 'utf8')
			);
			const address = 'https://localhost:9444';
			const ca = metadata.ca.certificate_pem;
			const request = async (pathname: string, bearer?: string, options = {}) =>
				(await providerRequest(address, ca, pathname, bearer, options)) as {
					status: number;
					body: string;
				};
			expect((await request('/openapi.json')).status).toBe(200);
			expect((await request('/v1/authenticate', token, { method: 'POST' })).status).toBe(200);
			expect((await request('/v1/accounts', token)).status).toBe(200);
			const created = await request('/v1/accounts', token, {
				method: 'POST',
				body: {
					email: 'ui-test-member@example.com',
					grants: [],
					password: randomBytes(24).toString('base64url')
				}
			});
			expect(created.status).toBe(201);
			const issued = await request('/v1/tokens', token, {
				method: 'POST',
				body: { label: 'ui-test-member', scopes: [], account_id: JSON.parse(created.body).id }
			});
			expect(issued.status).toBe(201);
			expect((await request('/v1/accounts', JSON.parse(issued.body).token)).status).toBe(403);
			await provider('setup', 'ui-test');
			expect((await secret('operator-token')) === token).toBe(true);
			await provider('stop', 'ui-test');
			const database = 'backend/providers/ui-test/ui-test.sqlite3';
			const savedDatabase = `${database}-test-saved`;
			await rename(database, savedDatabase);
			try {
				const rejected = await command(process.execPath, [
					'scripts/local-provider.mjs',
					'setup',
					'ui-test'
				]);
				expect(rejected.code).not.toBe(0);
				expect(rejected.stderr).toContain('database and key are inconsistent');
			} finally {
				await rename(savedDatabase, database);
			}
			await provider('start', 'ui-test');
			expect((await request('/v1/accounts', token)).status).toBe(200);
		} finally {
			try {
				await provider('teardown', 'ui-test');
			} finally {
				try {
					const retained = await command(cli, [...entry, 'get', 'ui-dev', marker]);
					expect(retained.code, retained.stderr).toBe(0);
					expect(retained.stdout).toBe('test-marker');
				} finally {
					await command(cli, [...entry, 'delete', 'ui-dev', marker]);
				}
			}
		}
	}, 120_000);
});
