import { createServer } from 'node:http';
import { randomUUID } from 'node:crypto';
import { once } from 'node:events';

import { describe, expect, it, vi } from 'vitest';

import { AuthApi, AuthError } from './api';

const credentials = {
	access_token: 'access',
	refresh_token: 'refresh',
	account_token: 'account',
	access_expires_at: '2030-01-01T00:00:00Z',
	refresh_expires_at: '2030-01-02T00:00:00Z',
	must_change_password: false
};

describe('auth-guide browser API', () => {
	it('sends login and recognises verification without inventing a session', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(credentials))
			.mockResolvedValueOnce(Response.json({ status: 'verification_requested' }, { status: 202 }));
		const api = new AuthApi(fetcher);
		expect(await api.login('person@example.test', 'x')).toEqual({
			kind: 'authenticated',
			credentials
		});
		expect(fetcher.mock.calls[0][0]).toBe('/v1/sessions/login');
		expect(JSON.parse(fetcher.mock.calls[0][1].body)).toEqual({
			email: 'person@example.test',
			password: 'x'
		});
		expect(await api.login('person@example.test', 'x')).toEqual({
			kind: 'verification-requested'
		});
	});

	it('uses the correct credentials for session and account requests', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(
				Response.json({
					account_id: 'id',
					grants: [],
					notifications: [],
					access_expires_at: credentials.access_expires_at,
					refresh_expires_at: credentials.refresh_expires_at
				})
			)
			.mockResolvedValueOnce(
				Response.json({
					access_token: 'new-access',
					refresh_token: 'new-refresh',
					account_token: 'new-account',
					access_expires_at: credentials.access_expires_at,
					refresh_expires_at: credentials.refresh_expires_at
				})
			)
			.mockResolvedValueOnce(new Response(null, { status: 204 }))
			.mockResolvedValueOnce(Response.json({ id: 'id' }));
		const api = new AuthApi(fetcher);
		await api.inspect('access');
		await api.refresh('refresh');
		await api.logout('access');
		await api.account('account');
		expect(fetcher.mock.calls[0][1].headers.Authorization).toBe('Bearer access');
		expect(JSON.parse(fetcher.mock.calls[1][1].body)).toEqual({ refresh_token: 'refresh' });
		expect(fetcher.mock.calls[2][1].headers.Authorization).toBe('Bearer access');
		expect(fetcher.mock.calls[3][1].headers.Authorization).toBe('Bearer account');
	});

	it('rejects invalid responses and returns safe errors without backend details', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json({ access_token: 'sensitive' }))
			.mockResolvedValueOnce(new Response('private diagnostic', { status: 401 }))
			.mockRejectedValueOnce(new Error('private network detail'));
		const api = new AuthApi(fetcher);
		await expect(api.login('x', 'y')).rejects.toMatchObject({ kind: 'invalid-response' });
		await expect(api.login('x', 'y')).rejects.toMatchObject({ kind: 'unauthorized' });
		await expect(api.login('x', 'y')).rejects.toEqual(new AuthError('unavailable'));
	});
	it('does not forward login or refresh credentials to a redirect target', async () => {
		let forwarded = 0;
		const target = createServer((_request, response) => {
			forwarded++;
			response.end('{}');
		});
		target.listen(0, '127.0.0.1');
		await once(target, 'listening');
		const targetPort = (target.address() as { port: number }).port;
		const origin = createServer((request, response) => {
			response.writeHead(request.url?.endsWith('/login') ? 307 : 308, {
				Location: `http://127.0.0.1:${targetPort}/capture`
			});
			response.end();
		});
		origin.listen(0, '127.0.0.1');
		await once(origin, 'listening');
		try {
			const port = (origin.address() as { port: number }).port;
			const api = new AuthApi((input, init) => fetch(`http://127.0.0.1:${port}${input}`, init));
			await expect(api.login('member@example.test', randomUUID())).rejects.toMatchObject({
				kind: 'unavailable'
			});
			await expect(api.refresh('refresh')).rejects.toMatchObject({ kind: 'unavailable' });
			expect(forwarded).toBe(0);
		} finally {
			origin.closeAllConnections();
			target.closeAllConnections();
			await Promise.all([
				new Promise<void>((r) => origin.close(() => r())),
				new Promise<void>((r) => target.close(() => r()))
			]);
		}
	});
});
