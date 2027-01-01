import { execFileSync } from 'node:child_process';
import { createServer as createHttpsServer } from 'node:https';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { createServer } from 'vite';
import { describe, expect, it } from 'vite-plus/test';

import { browserProviderProxy } from '../../../scripts/browser-provider-proxy.mjs';

describe('same-origin provider proxy', () => {
	it('verifies the selected provider CA and forwards the request without touching the other profile', async () => {
		const root = await mkdtemp(path.join(tmpdir(), 'browser-proxy-'));
		const key = path.join(root, 'key.pem');
		const cert = path.join(root, 'cert.pem');
		execFileSync(
			'openssl',
			[
				'req',
				'-x509',
				'-newkey',
				'rsa:2048',
				'-nodes',
				'-keyout',
				key,
				'-out',
				cert,
				'-days',
				'1',
				'-subj',
				'/CN=localhost',
				'-addext',
				'subjectAltName=DNS:localhost'
			],
			{ stdio: 'ignore' }
		);
		const upstream = createHttpsServer(
			{ key: await readFile(key), cert: await readFile(cert) },
			(req, res) => {
				if (req.url === '/rest/v1/stall') return;
				if (req.url === '/rest/v1/partial') {
					res.writeHead(200, { 'content-type': 'text/plain' });
					res.write('partial');
					return;
				}
				res.writeHead(200, { 'content-type': 'application/json' });
				res.end(JSON.stringify({ path: req.url, authorization: req.headers.authorization }));
			}
		);
		await new Promise<void>((resolve) => upstream.listen(0, '127.0.0.1', resolve));
		const address = upstream.address();
		if (!address || typeof address === 'string') throw new Error('No test port');
		const testDir = path.join(root, 'backend/providers/ui-test');
		const devDir = path.join(root, 'backend/providers/ui-dev');
		await mkdir(testDir, { recursive: true });
		await mkdir(devDir, { recursive: true });
		await writeFile(
			path.join(testDir, 'ui-test-certificates.json'),
			JSON.stringify({ ca: { certificate_pem: await readFile(cert, 'utf8') } })
		);
		await writeFile(path.join(devDir, 'marker'), 'untouched');
		const server = await createServer({
			configFile: false,
			plugins: [
				browserProviderProxy({
					root,
					timeoutMs: 150,
					profile: 'ui-test',
					targets: {
						'ui-test': `https://localhost:${address.port}`,
						'ui-dev': 'https://localhost:1'
					}
				})
			],
			server: { host: '127.0.0.1', port: 0 }
		});
		try {
			await server.listen();
			const port = server.httpServer?.address();
			if (!port || typeof port === 'string') throw new Error('No proxy port');
			const url = `http://127.0.0.1:${port.port}/rest/v1/sessions/me`;
			const response = await fetch(url, { headers: { Authorization: 'Bearer fixture' } });
			expect(response.status).toBe(200);
			expect(await response.json()).toEqual({
				path: '/rest/v1/sessions/me',
				authorization: 'Bearer fixture'
			});
			const stalled = await fetch(`http://127.0.0.1:${port.port}/rest/v1/stall`, {
				signal: AbortSignal.timeout(2000)
			});
			expect(stalled.status).toBe(502);
			const partial = await fetch(`http://127.0.0.1:${port.port}/rest/v1/partial`, {
				signal: AbortSignal.timeout(2000)
			});
			await expect(partial.text()).rejects.toThrow();
			await writeFile(
				path.join(testDir, 'ui-test-certificates.json'),
				JSON.stringify({ ca: { certificate_pem: 'invalid CA' } })
			);
			expect((await fetch(url)).status).toBe(502);
			expect(await readFile(path.join(devDir, 'marker'), 'utf8')).toBe('untouched');
		} finally {
			await server.close();
			await new Promise<void>((resolve, reject) =>
				upstream.close((error) => (error ? reject(error) : resolve()))
			);
			await rm(root, { recursive: true, force: true });
		}
	}, 30_000);
});
