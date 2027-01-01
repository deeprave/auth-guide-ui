import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vite-plus/test';
import { AuthApi } from './api';

describe('browser cookie API', () => {
	it('prepares CSRF immediately before login and sends no bearer', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json({ authenticated: false }))
			.mockResolvedValueOnce(Response.json({ must_change_password: true }));
		const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=token');
		expect(await api.login('member@example.test', randomUUID())).toEqual({
			kind: 'authenticated',
			mustChangePassword: true
		});
		expect(fetcher.mock.calls.map(([url]) => url)).toEqual([
			'/rest/v1/session',
			'/rest/v1/session/login'
		]);
		expect(fetcher.mock.calls[1][1].headers).toEqual({
			'Content-Type': 'application/json',
			'X-CSRF-Token': 'token'
		});
	});
	it('does not submit login when session is already authenticated', async () => {
		const fetcher = vi.fn().mockResolvedValueOnce(
			Response.json({
				authenticated: true,
				account_id: '1',
				grants: [],
				notifications: [],
				access_expires_at: '2030-01-01T00:00:00Z'
			})
		);
		const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=token');
		expect(await api.login('a', 'b')).toEqual({ kind: 'already-authenticated' });
		expect(fetcher).toHaveBeenCalledTimes(1);
	});
	it('reports verification without treating it as a session', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json({ authenticated: false }))
			.mockResolvedValueOnce(Response.json({ status: 'verification_requested' }, { status: 202 }));
		const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=token');
		expect(await api.login('a', 'b')).toEqual({ kind: 'verification-requested' });
	});
	it('uses the current CSRF value for logout and distinguishes invalid CSRF', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(new Response(null, { status: 204 }))
			.mockResolvedValueOnce(new Response(null, { status: 403 }));
		const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=token');
		await api.logout();
		expect(fetcher.mock.calls[0][0]).toBe('/rest/v1/session/logout');
		expect(fetcher.mock.calls[0][1].headers['X-CSRF-Token']).toBe('token');
		await expect(api.logout()).rejects.toMatchObject({ kind: 'csrf' });
	});
});

it('distinguishes expired login CSRF and leaves retry to the caller', async () => {
	const fetcher = vi
		.fn()
		.mockResolvedValueOnce(Response.json({ authenticated: false }))
		.mockResolvedValueOnce(Response.json({ detail: 'CSRF token expired' }, { status: 403 }));
	const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture');
	await expect(api.login('member@example.test', randomUUID())).rejects.toMatchObject({
		kind: 'csrf-expired'
	});
	expect(fetcher).toHaveBeenCalledTimes(2);
});

it('bounds a stalled response body', async () => {
	const stream = new ReadableStream<Uint8Array>({
		start(controller) {
			controller.enqueue(new TextEncoder().encode('{'));
		}
	});
	const api = new AuthApi(async () => new Response(stream), 20);
	await expect(api.inspect()).rejects.toMatchObject({ kind: 'unavailable' });
});

it('rejects credential-bearing redirects', async () => {
	const fetcher = vi
		.fn()
		.mockResolvedValueOnce(Response.json({ authenticated: false }))
		.mockImplementationOnce(async (_url, init) => {
			expect(init.redirect).toBe('error');
			throw new TypeError('redirect rejected');
		});
	const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture');
	await expect(api.login('member@example.test', randomUUID())).rejects.toMatchObject({
		kind: 'unavailable'
	});
});

it('distinguishes invalid credentials and provider unavailability', async () => {
	const fetcher = vi
		.fn()
		.mockResolvedValueOnce(Response.json({ authenticated: false }))
		.mockResolvedValueOnce(new Response(null, { status: 401 }))
		.mockResolvedValueOnce(new Response(null, { status: 503 }));
	const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture');
	await expect(api.login('member@example.test', randomUUID())).rejects.toMatchObject({
		kind: 'unauthorized'
	});
	await expect(api.inspect()).rejects.toMatchObject({ kind: 'unavailable' });
});

it.each([200, 202, 204])('accepts a %s logout response', async (status) => {
	const fetcher = vi.fn().mockResolvedValueOnce(new Response(null, { status }));
	const api = new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture');
	await expect(api.logout()).resolves.toBeUndefined();
});
