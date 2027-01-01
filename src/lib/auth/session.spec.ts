import { randomUUID } from 'node:crypto';
import { describe, expect, it, vi } from 'vite-plus/test';
import { AuthApi } from './api';
import { SessionManager } from './session';

const active = {
	authenticated: true,
	account_id: 'id',
	grants: [],
	notifications: [],
	access_expires_at: '2030-01-01T00:00:00Z'
};
describe('cookie-backed session', () => {
	it('restores an authenticated session and reads account state', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(active))
			.mockResolvedValueOnce(Response.json({ must_change_password: true }));
		const manager = new SessionManager(new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture'));
		expect(await manager.restore()).toBe('authenticated');
		expect(manager.current()?.must_change_password).toBe(true);
	});
	it('does not report an outage as sign-out', async () => {
		const manager = new SessionManager(
			new AuthApi(
				async () => new Response(null, { status: 503 }),
				1000,
				() => '__Host-csrf=fixture'
			)
		);
		expect(await manager.restore()).toBe('unavailable');
	});
	it('keeps the session available for retry when logout fails', async () => {
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(active))
			.mockResolvedValueOnce(Response.json({ must_change_password: false }))
			.mockResolvedValueOnce(new Response(null, { status: 503 }));
		const manager = new SessionManager(new AuthApi(fetcher, 1000, () => '__Host-csrf=token'));
		await manager.restore();
		expect(await manager.logout()).toBe(false);
		expect(manager.current()).not.toBeNull();
	});
});

it('does not restore a stale inspection after logout', async () => {
	let finish!: (response: Response) => void;
	const fetcher = vi
		.fn()
		.mockImplementationOnce(
			() =>
				new Promise<Response>((resolve) => {
					finish = resolve;
				})
		)
		.mockResolvedValueOnce(new Response(null, { status: 204 }))
		.mockResolvedValueOnce(Response.json({ must_change_password: false }));
	const manager = new SessionManager(new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture'));
	const restoring = manager.restore();
	await manager.logout();
	finish(Response.json(active));
	await restoring;
	expect(manager.current()).toBeNull();
});

it('preserves a newer login when an older session inspection finishes late', async () => {
	let finish!: (response: Response) => void;
	const fetcher = vi
		.fn()
		.mockImplementationOnce(
			() =>
				new Promise<Response>((resolve) => {
					finish = resolve;
				})
		)
		.mockResolvedValueOnce(Response.json({ authenticated: false }))
		.mockResolvedValueOnce(Response.json({ must_change_password: false }));
	const manager = new SessionManager(new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture'));
	const restoring = manager.restore();
	await manager.login('member@example.test', randomUUID());
	finish(Response.json({ authenticated: false }));
	expect(await restoring).toBe('authenticated');
	expect(manager.current()).not.toBeNull();
});

it('does not report an earlier login as successful after a newer logout', async () => {
	let finish!: (response: Response) => void;
	const fetcher = vi
		.fn()
		.mockResolvedValueOnce(Response.json({ authenticated: false }))
		.mockImplementationOnce(
			() =>
				new Promise<Response>((resolve) => {
					finish = resolve;
				})
		)
		.mockResolvedValueOnce(new Response(null, { status: 204 }));
	const manager = new SessionManager(new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture'));
	const login = manager.login('member@example.test', randomUUID());
	await vi.waitFor(() => expect(fetcher).toHaveBeenCalledTimes(2));
	await manager.logout();
	finish(Response.json({ must_change_password: false }));
	await expect(login).rejects.toMatchObject({ kind: 'unavailable' });
	expect(manager.current()).toBeNull();
});

it('treats a protected account 401 as signed out', async () => {
	const fetcher = vi
		.fn()
		.mockResolvedValueOnce(Response.json(active))
		.mockResolvedValueOnce(new Response(null, { status: 401 }));
	const manager = new SessionManager(new AuthApi(fetcher, 1000, () => '__Host-csrf=fixture'));
	expect(await manager.restore()).toBe('signed-out');
	expect(manager.current()).toBeNull();
});

it('ends local authentication without any request when the CSRF cookie is missing', async () => {
	let cookies = '__Host-csrf=fixture';
	const fetcher = vi
		.fn()
		.mockResolvedValueOnce(Response.json(active))
		.mockResolvedValueOnce(Response.json({ must_change_password: false }));
	const manager = new SessionManager(new AuthApi(fetcher, 1000, () => cookies));
	expect(await manager.restore()).toBe('authenticated');
	cookies = '';
	expect(await manager.logout()).toBe(true);
	expect(manager.current()).toBeNull();
	expect(fetcher).toHaveBeenCalledTimes(2);
	expect(await manager.restore()).toBe('signed-out');
	expect(fetcher).toHaveBeenCalledTimes(2);
});

it('does not treat a retained backend session as a completed login when CSRF is missing', async () => {
	const fetcher = vi.fn().mockResolvedValueOnce(Response.json(active));
	const manager = new SessionManager(new AuthApi(fetcher, 1000, () => ''));
	await expect(manager.login('member@example.test', randomUUID())).rejects.toMatchObject({
		kind: 'csrf-missing'
	});
	expect(manager.current()).toBeNull();
	expect(fetcher).toHaveBeenCalledTimes(1);
});
