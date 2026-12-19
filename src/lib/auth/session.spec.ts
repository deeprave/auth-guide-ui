import { describe, expect, it, vi } from 'vitest';

import { AuthApi } from './api';
import { SessionManager } from './session';

function storage(): Storage {
	const entries = new Map<string, string>();
	return {
		get length() {
			return entries.size;
		},
		clear: () => entries.clear(),
		getItem: (key) => entries.get(key) ?? null,
		key: (index) => [...entries.keys()][index] ?? null,
		removeItem: (key) => {
			entries.delete(key);
		},
		setItem: (key, value) => {
			entries.set(key, value);
		}
	};
}

const credentials = {
	access_token: 'access',
	refresh_token: 'refresh',
	account_token: 'account',
	access_expires_at: '2099-01-01T00:00:00Z',
	refresh_expires_at: '2099-01-02T00:00:00Z',
	must_change_password: true
};

describe('browser session persistence', () => {
	it('stores a successful session only in the supplied session storage and validates it on reload', async () => {
		const saved = storage();
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(credentials))
			.mockResolvedValueOnce(
				Response.json({
					account_id: 'id',
					grants: [],
					notifications: [],
					access_expires_at: credentials.access_expires_at,
					refresh_expires_at: credentials.refresh_expires_at
				})
			);
		const api = new AuthApi(fetcher);
		const first = new SessionManager(saved, api);
		expect(await first.login('member@example.test', 'x')).toBe('authenticated');
		expect(first.current()?.must_change_password).toBe(true);
		const reloaded = new SessionManager(saved, api);
		expect(await reloaded.restore()).toBe('authenticated');
		expect(fetcher.mock.calls[1][1].headers.Authorization).toBe('Bearer access');
	});

	it('clears malformed, expired and revoked stored sessions', async () => {
		const saved = storage();
		const api = new AuthApi(vi.fn().mockResolvedValue(new Response(null, { status: 401 })));
		const manager = new SessionManager(saved, api);
		saved.setItem('auth-guide.session', '{broken');
		expect(await manager.restore()).toBe('signed-out');
		expect(saved.getItem('auth-guide.session')).toBeNull();
		saved.setItem(
			'auth-guide.session',
			JSON.stringify({
				...credentials,
				lineage: 'id',
				channelKey: 'key',
				revision: 0,
				refresh_expires_at: '2000-01-01T00:00:00Z'
			})
		);
		expect(await manager.restore()).toBe('signed-out');
		saved.setItem(
			'auth-guide.session',
			JSON.stringify({ ...credentials, lineage: 'id', channelKey: 'key', revision: 0 })
		);
		expect(await manager.restore()).toBe('signed-out');
		expect(saved.getItem('auth-guide.session')).toBeNull();
	});

	it('refreshes an expired access credential before inspecting the session', async () => {
		const saved = storage();
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(credentials))
			.mockResolvedValueOnce(Response.json({ account_id: 'id', grants: [], notifications: [] }));
		saved.setItem(
			'auth-guide.session',
			JSON.stringify({
				...credentials,
				lineage: 'id',
				channelKey: 'key',
				revision: 0,
				access_expires_at: '2000-01-01T00:00:00Z'
			})
		);
		expect(await new SessionManager(saved, new AuthApi(fetcher)).restore()).toBe('authenticated');
		expect(fetcher.mock.calls[0][0]).toBe('/v1/sessions/refresh');
		expect(fetcher.mock.calls[1][0]).toBe('/v1/sessions/me');
	});

	it('shares one refresh between concurrent callers and replaces all credentials', async () => {
		const saved = storage();
		let finish!: (response: Response) => void;
		const pending = new Promise<Response>((resolve) => {
			finish = resolve;
		});
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(credentials))
			.mockReturnValueOnce(pending);
		const manager = new SessionManager(saved, new AuthApi(fetcher));
		await manager.login('member@example.test', 'x');
		const first = manager.refresh();
		const second = manager.refresh();
		finish(
			Response.json({
				...credentials,
				access_token: 'new-access',
				refresh_token: 'new-refresh',
				account_token: 'new-account'
			})
		);
		await Promise.all([first, second]);
		expect(fetcher).toHaveBeenCalledTimes(2);
		expect(manager.current()).toMatchObject({
			access_token: 'new-access',
			refresh_token: 'new-refresh',
			account_token: 'new-account',
			must_change_password: true
		});
	});

	it('clears the session after an ambiguous refresh without replaying it', async () => {
		const saved = storage();
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(credentials))
			.mockRejectedValueOnce(new Error('network'));
		const manager = new SessionManager(saved, new AuthApi(fetcher));
		await manager.login('member@example.test', 'x');
		await expect(manager.refresh()).rejects.toThrow();
		expect(manager.current()).toBeNull();
		await expect(manager.refresh()).rejects.toThrow();
		expect(fetcher).toHaveBeenCalledTimes(2);
		expect(saved.getItem('auth-guide.session')).toBeNull();
	});

	it('does not restore a session when login completes after logout', async () => {
		const saved = storage();
		let finish!: (response: Response) => void;
		const fetcher = vi.fn().mockReturnValue(
			new Promise<Response>((resolve) => {
				finish = resolve;
			})
		);
		const manager = new SessionManager(saved, new AuthApi(fetcher));
		const pending = manager.login('member@example.test', 'x');
		await manager.logout();
		finish(Response.json(credentials));
		await expect(pending).rejects.toThrow();
		expect(manager.current()).toBeNull();
		expect(saved.getItem('auth-guide.session')).toBeNull();
	});

	it('does not restore a session when an earlier refresh completes after logout', async () => {
		const saved = storage();
		let finish!: (response: Response) => void;
		const pending = new Promise<Response>((resolve) => {
			finish = resolve;
		});
		const fetcher = vi
			.fn()
			.mockResolvedValueOnce(Response.json(credentials))
			.mockReturnValueOnce(pending)
			.mockResolvedValueOnce(new Response(null, { status: 204 }));
		const manager = new SessionManager(saved, new AuthApi(fetcher));
		await manager.login('member@example.test', 'x');
		const refresh = manager.refresh();
		await manager.logout();
		finish(Response.json(credentials));
		await expect(refresh).rejects.toThrow();
		expect(manager.current()).toBeNull();
		expect(saved.getItem('auth-guide.session')).toBeNull();
	});
	it('preserves a valid session and reports an outage when inspection is unavailable', async () => {
		const saved = storage();
		saved.setItem(
			'auth-guide.session',
			JSON.stringify({ ...credentials, lineage: 'id', channelKey: 'key', revision: 0 })
		);
		const manager = new SessionManager(
			saved,
			new AuthApi(vi.fn().mockRejectedValue(new Error('offline')))
		);
		expect(await manager.restore()).toBe('unavailable');
		expect(saved.getItem('auth-guide.session')).not.toBeNull();
	});

	it('reports a browser storage failure rather than a service outage', async () => {
		const saved = storage();
		saved.setItem = () => {
			throw new Error('blocked');
		};
		const manager = new SessionManager(
			saved,
			new AuthApi(vi.fn().mockResolvedValue(Response.json(credentials)))
		);
		await expect(manager.login('member@example.test', 'x')).rejects.toMatchObject({
			kind: 'storage-unavailable'
		});
	});
});
