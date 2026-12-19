import { expect, test } from '@playwright/test';

test.beforeEach(async ({ context }) => {
	await context.route('**/tests/browser/fixtures/session.html', (route) =>
		route.fulfill({ contentType: 'text/html', body: '<!doctype html><title>Session test</title>' })
	);
});

const initial = {
	access_token: 'access-1',
	refresh_token: 'refresh-1',
	account_token: 'account-1',
	access_expires_at: '2099-01-01T00:00:00Z',
	refresh_expires_at: '2099-01-02T00:00:00Z',
	must_change_password: false
};

test('duplicated tabs coordinate refresh without replaying a rotated credential', async ({
	page,
	context
}) => {
	let rotations = 0;
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) =>
		route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await context.route('**/v1/sessions/refresh', async (route) => {
		rotations++;
		const request = route.request().postDataJSON();
		if (request.refresh_token !== `refresh-${rotations}`) return route.fulfill({ status: 401 });
		await new Promise((resolve) => setTimeout(resolve, 100));
		return route.fulfill({
			json: {
				...initial,
				access_token: `access-${rotations + 1}`,
				refresh_token: `refresh-${rotations + 1}`,
				account_token: `account-${rotations + 1}`
			}
		});
	});
	await page.goto('/tests/browser/fixtures/session.html');
	await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.login('member@example.test', 'x');
	});
	const popupPromise = page.waitForEvent('popup');
	await page.evaluate(() => window.open('/tests/browser/fixtures/session.html', '_blank'));
	const popup = await popupPromise;
	await popup.waitForLoadState();
	await popup.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.restore();
	});
	await Promise.all([
		page.evaluate(() =>
			(
				window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
			).testSession.refresh()
		),
		popup.evaluate(() =>
			(
				window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
			).testSession.refresh()
		)
	]);
	expect(rotations).toBe(2);
	await expect
		.poll(() =>
			page.evaluate(
				() =>
					(
						window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
					).testSession.current()?.refresh_token
			)
		)
		.toBe('refresh-3');
	await expect
		.poll(() =>
			popup.evaluate(
				() =>
					(
						window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
					).testSession.current()?.refresh_token
			)
		)
		.toBe('refresh-3');
	const durable = await page.evaluate(() => JSON.stringify(localStorage));
	expect(durable.includes('refresh-')).toBe(false);
	expect(durable.includes('account-')).toBe(false);
});

test('an interrupted rotation prevents reuse of the previous refresh token', async ({
	page,
	context
}) => {
	let refreshes = 0;
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/refresh', (route) => {
		refreshes++;
		return route.fulfill({ json: initial });
	});
	await page.goto('/tests/browser/fixtures/session.html');
	const result = await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		await manager.login('member@example.test', 'x');
		const key = Object.keys(localStorage).find((entry) =>
			entry.startsWith('auth-guide.coordination.')
		)!;
		localStorage.setItem(key, JSON.stringify({ state: 'rotating', revision: 0 }));
		try {
			await manager.refresh();
		} catch {
			/* Expected fail-closed result. */
		}
		return {
			active: manager.current() !== null,
			stored: sessionStorage.getItem('auth-guide.session') !== null
		};
	});
	expect(result).toEqual({ active: false, stored: false });
	expect(refreshes).toBe(0);
});

test('a browser without coordination primitives does not retain credentials for unsafe refresh', async ({
	page,
	context
}) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
	await page.goto('/tests/browser/fixtures/session.html');
	const result = await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		try {
			await manager.login('member@example.test', 'x');
		} catch {
			/* No unsafe session. */
		}
		return {
			active: manager.current() !== null,
			stored: sessionStorage.getItem('auth-guide.session') !== null
		};
	});
	expect(result).toEqual({ active: false, stored: false });
});

test('a stale tab obtains the latest revision or signs out if no peer can provide it', async ({
	page,
	context
}) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) =>
		route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await context.route('**/v1/sessions/refresh', (route) =>
		route.fulfill({
			json: {
				...initial,
				access_token: 'access-2',
				refresh_token: 'refresh-2',
				account_token: 'account-2'
			}
		})
	);
	await page.goto('/tests/browser/fixtures/session.html');
	const oldSession = await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		await manager.login('member@example.test', 'x');
		const old = sessionStorage.getItem('auth-guide.session');
		await manager.refresh();
		Object.assign(window, { testSession: manager });
		return old!;
	});
	const stale = await context.newPage();
	await stale.goto('/tests/browser/fixtures/session.html');
	const recovered = await stale.evaluate(async (old) => {
		sessionStorage.setItem('auth-guide.session', old);
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		const result = await manager.restore();
		return { result, latest: manager.current()?.refresh_token === 'refresh-2' };
	}, oldSession);
	expect(recovered).toEqual({ result: 'authenticated', latest: true });
	await stale.close();
	await page.close();
	const isolated = await context.newPage();
	await isolated.goto('/tests/browser/fixtures/session.html');
	const unavailable = await isolated.evaluate(async (old) => {
		sessionStorage.setItem('auth-guide.session', old);
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		return {
			result: await manager.restore(),
			stored: sessionStorage.getItem('auth-guide.session') !== null
		};
	}, oldSession);
	expect(unavailable).toEqual({ result: 'signed-out', stored: false });
});

test('logging out invalidates the shared session in another tab', async ({ page, context }) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) =>
		route.request().method() === 'DELETE'
			? route.fulfill({ status: 204 })
			: route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await page.goto('/tests/browser/fixtures/session.html');
	await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.login('member@example.test', 'x');
	});
	const popupPromise = page.waitForEvent('popup');
	await page.evaluate(() => window.open('/tests/browser/fixtures/session.html', '_blank'));
	const popup = await popupPromise;
	await popup.waitForLoadState();
	await popup.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.restore();
	});
	expect(
		await page.evaluate(() =>
			(
				window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
			).testSession.logout()
		)
	).toBe(true);
	await expect
		.poll(() =>
			popup.evaluate(() =>
				(
					window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
				).testSession.current()
			)
		)
		.toBeNull();
	expect(await popup.evaluate(() => sessionStorage.getItem('auth-guide.session'))).toBeNull();
});

test('logout during refresh invalidates another tab even when the refresh fails', async ({
	page,
	context
}) => {
	let releaseRefresh: () => void = () => {};
	let refreshStarted: () => void = () => {};
	const started = new Promise<void>((resolve) => {
		refreshStarted = resolve;
	});
	const release = new Promise<void>((resolve) => {
		releaseRefresh = resolve;
	});
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) =>
		route.request().method() === 'DELETE'
			? route.fulfill({ status: 204 })
			: route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await context.route('**/v1/sessions/refresh', async (route) => {
		refreshStarted();
		await release;
		await route.fulfill({ status: 503 });
	});
	await page.goto('/tests/browser/fixtures/session.html');
	await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.login('member@example.test', 'x');
	});
	const popupPromise = page.waitForEvent('popup');
	await page.evaluate(() => window.open('/tests/browser/fixtures/session.html', '_blank'));
	const popup = await popupPromise;
	await popup.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.restore();
	});
	await page.evaluate(() => {
		const manager = (
			window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
		).testSession;
		void manager.refresh().catch(() => {});
	});
	await started;
	const logout = page.evaluate(() =>
		(
			window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
		).testSession.logout()
	);
	releaseRefresh();
	await logout;
	await expect
		.poll(() =>
			popup.evaluate(() =>
				(
					window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
				).testSession.current()
			)
		)
		.toBeNull();
});

test('a waiting logout cannot clear a newer login', async ({ page, context }) => {
	const revoked: string[] = [];
	await context.route('**/v1/sessions/login', (route) => {
		const email = route.request().postDataJSON().email;
		return route.fulfill({
			json:
				email === 'new@example.test'
					? {
							...initial,
							access_token: 'new-access',
							refresh_token: 'new-refresh',
							account_token: 'new-account'
						}
					: initial
		});
	});
	await context.route('**/v1/sessions/me', (route) => {
		if (route.request().method() === 'DELETE') {
			revoked.push(route.request().headers().authorization);
			return route.fulfill({ status: 204 });
		}
		return route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } });
	});
	await page.goto('/tests/browser/fixtures/session.html');
	const result = await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		await manager.login('old@example.test', 'x');
		const oldLineage = manager.current()!.lineage;
		let unlock!: () => void;
		let acquired!: () => void;
		const ready = new Promise<void>((resolve) => {
			acquired = resolve;
		});
		const hold = new Promise<void>((resolve) => {
			unlock = resolve;
		});
		const lock = navigator.locks.request(`auth-guide.session.${oldLineage}`, async () => {
			acquired();
			await hold;
		});
		await ready;
		const logout = manager.logout();
		await manager.login('new@example.test', 'x');
		unlock();
		await lock;
		await logout;
		return {
			current: manager.current()?.access_token,
			stored: JSON.parse(sessionStorage.getItem('auth-guide.session') ?? 'null')?.access_token
		};
	});
	expect(result).toEqual({ current: 'new-access', stored: 'new-access' });
	expect(revoked).toEqual(['Bearer access-1']);
});

test('a failed cross-tab credential write rejects the restore and releases the lock', async ({
	page,
	context
}) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) =>
		route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await context.route('**/v1/sessions/refresh', (route) =>
		route.fulfill({
			json: {
				...initial,
				access_token: 'access-2',
				refresh_token: 'refresh-2',
				account_token: 'account-2'
			}
		})
	);
	await page.goto('/tests/browser/fixtures/session.html');
	const old = await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		await manager.login('member@example.test', 'x');
		const saved = sessionStorage.getItem('auth-guide.session')!;
		await manager.refresh();
		Object.assign(window, { testSession: manager });
		return saved;
	});
	const stale = await context.newPage();
	await stale.goto('/tests/browser/fixtures/session.html');
	const outcome = await stale.evaluate(async (saved) => {
		sessionStorage.setItem('auth-guide.session', saved);
		const lineage = JSON.parse(saved).lineage;
		const storage: Storage = {
			get length() {
				return sessionStorage.length;
			},
			clear: () => sessionStorage.clear(),
			getItem: (key) => sessionStorage.getItem(key),
			key: (index) => sessionStorage.key(index),
			removeItem: (key) => sessionStorage.removeItem(key),
			setItem: () => {
				throw new DOMException('storage unavailable', 'QuotaExceededError');
			}
		};
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(storage);
		const result = await Promise.race([
			manager.restore(),
			new Promise<string>((resolve) => setTimeout(() => resolve('timed-out'), 2000))
		]);
		const lockAvailable = await navigator.locks.request(
			`auth-guide.session.${lineage}`,
			{ ifAvailable: true },
			(lock) => Boolean(lock)
		);
		return {
			result,
			lockAvailable,
			active: manager.current() !== null,
			stored: sessionStorage.getItem('auth-guide.session') !== null
		};
	}, old);
	expect(outcome).toEqual({
		result: 'storage-unavailable',
		lockAvailable: true,
		active: false,
		stored: false
	});
});

test('a failed broadcast update signs out the affected tab and notifies its subscribers', async ({
	page,
	context
}) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) =>
		route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await context.route('**/v1/sessions/refresh', (route) =>
		route.fulfill({
			json: {
				...initial,
				access_token: 'access-2',
				refresh_token: 'refresh-2',
				account_token: 'account-2'
			}
		})
	);
	await page.goto('/tests/browser/fixtures/session.html');
	await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		await manager.login('member@example.test', 'x');
		Object.assign(window, { testSession: manager });
	});
	const popupPromise = page.waitForEvent('popup');
	await page.evaluate(() => window.open('/tests/browser/fixtures/session.html', '_blank'));
	const popup = await popupPromise;
	await popup.evaluate(async () => {
		let failWrites = false;
		const storage: Storage = {
			get length() {
				return sessionStorage.length;
			},
			clear: () => sessionStorage.clear(),
			getItem: (key) => sessionStorage.getItem(key),
			key: (index) => sessionStorage.key(index),
			removeItem: (key) => sessionStorage.removeItem(key),
			setItem: (key, value) => {
				if (failWrites) throw new DOMException('storage unavailable', 'QuotaExceededError');
				sessionStorage.setItem(key, value);
			}
		};
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(storage);
		await manager.restore();
		Object.assign(window, { testSession: manager, notifications: 0 });
		manager.subscribe(() => {
			const state = window as Window & { notifications: number };
			state.notifications++;
		});
		failWrites = true;
	});
	await page.evaluate(() =>
		(
			window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
		).testSession.refresh()
	);
	await expect
		.poll(() =>
			popup.evaluate(() => ({
				active:
					(
						window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
					).testSession.current() !== null,
				stored: sessionStorage.getItem('auth-guide.session') !== null,
				notifications: (window as Window & { notifications: number }).notifications
			}))
		)
		.toEqual({ active: false, stored: false, notifications: 1 });
});

test('a same-origin page cannot obtain tokens using a discovered lineage', async ({
	page,
	context
}) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await page.goto('/tests/browser/fixtures/session.html');
	await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.login('member@example.test', 'x');
	});
	const other = await context.newPage();
	await other.goto('/tests/browser/fixtures/session.html');
	const response = await other.evaluate(async () => {
		const key = Object.keys(localStorage).find((entry) =>
			entry.startsWith('auth-guide.coordination.')
		)!;
		const lineage = key.slice('auth-guide.coordination.'.length);
		const channel = new BroadcastChannel(`auth-guide.session.${lineage}`);
		return await new Promise((resolve) => {
			const timer = setTimeout(() => {
				channel.close();
				resolve(null);
			}, 300);
			channel.onmessage = (event) => {
				clearTimeout(timer);
				channel.close();
				resolve(event.data);
			};
			channel.postMessage({ type: 'request', id: 'probe' });
		});
	});
	expect(response).toBeNull();
});

test('logout still revokes the server session when the coordination marker cannot be written', async ({
	page,
	context
}) => {
	let revocations = 0;
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) => {
		if (route.request().method() === 'DELETE') revocations++;
		return route.fulfill({ status: 204 });
	});
	await page.goto('/tests/browser/fixtures/session.html');
	const result = await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		await manager.login('member@example.test', 'x');
		const original = Storage.prototype.setItem;
		Storage.prototype.setItem = function (key, value) {
			if (this === localStorage && key.startsWith('auth-guide.coordination.'))
				throw new Error('storage unavailable');
			return original.call(this, key, value);
		};
		try {
			return { confirmed: await manager.logout(), active: manager.current() !== null };
		} finally {
			Storage.prototype.setItem = original;
		}
	});
	expect(result).toEqual({ confirmed: false, active: false });
	expect(revocations).toBe(1);
});

test('logout clears local credentials if the browser rejects the lock request', async ({
	page,
	context
}) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await page.goto('/tests/browser/fixtures/session.html');
	const result = await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		await manager.login('member@example.test', 'x');
		const original = navigator.locks.request;
		navigator.locks.request = (() =>
			Promise.reject(new Error('lock rejected'))) as typeof navigator.locks.request;
		try {
			return {
				confirmed: await manager.logout(),
				active: manager.current() !== null,
				stored: sessionStorage.getItem('auth-guide.session')
			};
		} finally {
			navigator.locks.request = original;
		}
	});
	expect(result).toEqual({ confirmed: false, active: false, stored: null });
});

test('an invalid refresh signs out participating tabs', async ({ page, context }) => {
	await context.route('**/v1/sessions/login', (route) => route.fulfill({ json: initial }));
	await context.route('**/v1/sessions/me', (route) =>
		route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await context.route('**/v1/sessions/refresh', (route) => route.fulfill({ status: 401 }));
	await page.goto('/tests/browser/fixtures/session.html');
	await page.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.login('member@example.test', 'x');
	});
	const popupPromise = page.waitForEvent('popup');
	await page.evaluate(() => window.open('/tests/browser/fixtures/session.html', '_blank'));
	const popup = await popupPromise;
	await popup.waitForLoadState();
	await popup.evaluate(async () => {
		const { SessionManager } = await import('/src/lib/auth/session.ts');
		const manager = new SessionManager(sessionStorage);
		Object.assign(window, { testSession: manager });
		await manager.restore();
	});
	await page.evaluate(async () => {
		const manager = (
			window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
		).testSession;
		try {
			await manager.refresh();
		} catch {
			/* expected */
		}
	});
	await expect
		.poll(() =>
			popup.evaluate(() =>
				(
					window as Window & { testSession: import('../../src/lib/auth/session').SessionManager }
				).testSession.current()
			)
		)
		.toBeNull();
});
