import { spawn } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { access, mkdtemp, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it } from 'vitest';
import { createServer } from 'vite';

import { AuthApi } from '../auth/api';
import { browserProviderProxy } from '../../../scripts/browser-provider-proxy.mjs';

import { providerRequest } from '../../../scripts/local-provider.mjs';

const enabled = process.env.LOCAL_PROVIDER_INTEGRATION === '1';

async function command(
	executable: string,
	arguments_: string[],
	input?: string,
	env = process.env
) {
	return await new Promise<{ code: number | null; stdout: string; stderr: string }>(
		(resolve, reject) => {
			const child = spawn(executable, arguments_, {
				cwd: process.cwd(),
				env,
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

async function waitForFailure(logFile: string, offset = 0) {
	for (let attempt = 0; attempt < 100; attempt++) {
		const log = await readFile(logFile, 'utf8');
		const output = log.slice(offset);
		if (output.includes('Background email operation failed')) return { output, offset: log.length };
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error('Timed out waiting for the backend email failure signal');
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

async function smtp(...arguments_: string[]) {
	const result = await command('uv', [
		'run',
		'--locked',
		'--project',
		'backend/smtp-receiver',
		'local-smtp-profile',
		...arguments_
	]);
	expect(result.code, result.stderr).toBe(0);
	return result.stdout;
}

async function waitForOutcome(recipient: string) {
	for (let attempt = 0; attempt < 100; attempt++) {
		const results = JSON.parse(await smtp('list', 'ui-test', '--recipient', recipient));
		if (results.length) return results[0];
		await new Promise((resolve) => setTimeout(resolve, 100));
	}
	throw new Error('Timed out waiting for the SMTP attempt');
}

describe.skipIf(!enabled)('ui-test provider contract', () => {
	it('removes the selected provider rollback journal on teardown', async () => {
		const journal = 'backend/providers/ui-test/ui-test.sqlite3-journal';
		await provider('teardown', 'ui-test');
		await writeFile(journal, 'synthetic sidecar');
		await provider('teardown', 'ui-test');
		await expect(access(journal)).rejects.toMatchObject({ code: 'ENOENT' });
	}, 30_000);

	it('exercises browser login through the isolated provider proxy', async () => {
		const unavailableRecipient = `login-${randomBytes(12).toString('hex')}@example.com`;
		const fixturePassword = randomBytes(24).toString('base64url');
		await provider('teardown', 'ui-test');
		try {
			await provider('start', 'ui-test');
			const token = await secret('operator-token');
			const initialPassword = await secret('initial-password');
			const metadata = JSON.parse(
				await readFile('backend/providers/ui-test/ui-test-certificates.json', 'utf8')
			);
			const request = async (pathname: string, bearer?: string, options = {}) =>
				(await providerRequest(
					'https://localhost:9444',
					metadata.ca.certificate_pem,
					pathname,
					bearer,
					options
				)) as { status: number; body: string };
			const proxy = await createServer({
				configFile: false,
				plugins: [browserProviderProxy({ profile: 'ui-test' })],
				server: { host: '127.0.0.1', port: 0 }
			});
			try {
				await proxy.listen();
				const bound = proxy.httpServer?.address();
				if (!bound || typeof bound === 'string') throw new Error('Proxy did not listen');
				const base = `http://127.0.0.1:${bound.port}`;
				const api = new AuthApi((input, init) => fetch(new URL(String(input), base), init));
				const login = await api.login('ui-test-admin@example.com', initialPassword);
				expect(login.kind).toBe('authenticated');
				if (login.kind !== 'authenticated') throw new Error('Admin login failed');
				await api.inspect(login.credentials.access_token);
				const refreshed = await api.refresh(login.credentials.refresh_token);
				await api.inspect(refreshed.access_token);
				await api.logout(refreshed.access_token);
				await expect(api.inspect(refreshed.access_token)).rejects.toMatchObject({
					kind: 'unauthorized'
				});
				const pending = await request('/v1/accounts', token, {
					method: 'POST',
					body: { email: unavailableRecipient, grants: [], password: fixturePassword }
				});
				expect(pending.status).toBe(201);
				expect((await api.login(unavailableRecipient, fixturePassword)).kind).toBe(
					'verification-requested'
				);
			} finally {
				await proxy.close();
			}
		} finally {
			await provider('teardown', 'ui-test');
		}
	}, 120_000);

	it('sets up an isolated provider and exercises authenticated access', async () => {
		const marker = `integration-${randomBytes(12).toString('hex')}`;
		const acceptedRecipient = `accepted-${randomBytes(12).toString('hex')}@example.com`;
		const rejectedRecipient = `rejected-${randomBytes(12).toString('hex')}@example.com`;
		const unavailableRecipient = `unavailable-${randomBytes(12).toString('hex')}@example.com`;
		const fixturePassword = randomBytes(24).toString('base64url');
		const logDirectory = await mkdtemp(path.join(tmpdir(), 'auth-guide-ui-test-log-'));
		const logFile = path.join(logDirectory, 'provider.log');
		let receiverStarted = false;
		const cli = 'tools/secrets-cli/node_modules/.bin/tsx';
		const entry = ['tools/secrets-cli/src/bin.ts'];
		const stored = await command(cli, [...entry, 'set', 'ui-dev', marker], 'test-marker');
		expect(stored.code, stored.stderr).toBe(0);
		try {
			await smtp('start', 'ui-test', '--reject', rejectedRecipient);
			receiverStarted = true;
			await provider('teardown', 'ui-test');
			const started = await command(
				process.execPath,
				['scripts/local-provider.mjs', 'start', 'ui-test'],
				undefined,
				{
					...process.env,
					AUTH_GUIDE_UI_TEST_LOG_FILE: logFile
				}
			);
			expect(started.code, started.stderr).toBe(0);
			const token = await secret('operator-token');
			const initialPassword = await secret('initial-password');
			expect(Boolean(initialPassword)).toBe(true);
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
			for (const email of [acceptedRecipient, rejectedRecipient]) {
				const account = await request('/v1/accounts', token, {
					method: 'POST',
					body: { email, grants: [], password: randomBytes(24).toString('base64url') }
				});
				expect(account.status).toBe(201);
				const recovery = await request('/v1/password-recovery', undefined, {
					method: 'POST',
					body: { email }
				});
				expect(recovery.status).toBe(202);
			}
			const accepted = await waitForOutcome(acceptedRecipient);
			const rejected = await waitForOutcome(rejectedRecipient);
			expect(accepted).toMatchObject({ outcome: 'accepted', status_code: 250 });
			expect(rejected).toMatchObject({ outcome: 'rejected', status_code: 550 });
			const acceptedMessage = await readFile(accepted.message_path, 'utf8');
			const rejectedMessage = await readFile(rejected.message_path, 'utf8');
			expect(acceptedMessage.includes(acceptedRecipient)).toBe(true);
			expect(rejectedMessage.includes(rejectedRecipient)).toBe(true);
			const firstFailure = await waitForFailure(logFile);
			const unavailableAccount = await request('/v1/accounts', token, {
				method: 'POST',
				body: { email: unavailableRecipient, grants: [], password: fixturePassword }
			});
			expect(unavailableAccount.status).toBe(201);
			await smtp('stop', 'ui-test');
			receiverStarted = false;
			expect(
				(
					await request('/v1/password-recovery', undefined, {
						method: 'POST',
						body: { email: unavailableRecipient }
					})
				).status
			).toBe(202);
			const failure = await waitForFailure(logFile, firstFailure.offset);
			const message = acceptedMessage.replace(/=\r?\n/g, '').replace(/=3D/gi, '=');
			const nonce = /[?&]nonce=([A-Za-z0-9_.%~-]+)/.exec(message)?.[1];
			expect(Boolean(nonce)).toBe(true);
			for (const sensitive of [
				token,
				initialPassword,
				fixturePassword,
				unavailableRecipient,
				nonce!
			])
				expect(failure.output.includes(sensitive)).toBe(false);
			expect(/[?&]nonce(?:=|%3d|=3d)/i.test(failure.output)).toBe(false);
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
				if (receiverStarted) await smtp('stop', 'ui-test');
				await smtp('clear', 'ui-test', '--recipient', acceptedRecipient);
				await smtp('clear', 'ui-test', '--recipient', rejectedRecipient);
				await provider('teardown', 'ui-test');
			} finally {
				try {
					const retained = await command(cli, [...entry, 'get', 'ui-dev', marker]);
					expect(retained.code, retained.stderr).toBe(0);
					expect(retained.stdout).toBe('test-marker');
				} finally {
					await command(cli, [...entry, 'delete', 'ui-dev', marker]);
					await rm(logDirectory, { recursive: true, force: true });
				}
			}
		}
	}, 120_000);
});
