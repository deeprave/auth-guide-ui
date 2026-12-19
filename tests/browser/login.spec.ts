import { expect, test } from '@playwright/test';

const credentials = {
	access_token: 'access',
	refresh_token: 'refresh',
	account_token: 'account',
	access_expires_at: '2099-01-01T00:00:00Z',
	refresh_expires_at: '2099-01-02T00:00:00Z',
	must_change_password: true
};

test('logs in, shows the authenticated destination and logs out', async ({ page }) => {
	await page.route('**/v1/sessions/login', (route) => route.fulfill({ json: credentials }));
	await page.route('**/v1/sessions/me', (route) =>
		route.request().method() === 'DELETE'
			? route.fulfill({ status: 204 })
			: route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await page.goto('/');
	await expect(page).toHaveURL(/\/login/);
	await page.getByLabel('Email').fill('member@example.test');
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
	await expect(page.getByText(/change your password/i)).toBeVisible();
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login/);
	expect(await page.evaluate(() => sessionStorage.getItem('auth-guide.session'))).toBeNull();
});

test('handles verification-requested and invalid credentials without creating a session', async ({
	page
}) => {
	let calls = 0;
	await page.route('**/v1/sessions/login', (route) => {
		calls++;
		return calls === 1
			? route.fulfill({ status: 202, json: { status: 'verification_requested' } })
			: route.fulfill({ status: 401 });
	});
	await page.goto('/login');
	await page.getByLabel('Email').fill('member@example.test');
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('status')).toContainText(/verification.*requested/i);
	expect(await page.evaluate(() => sessionStorage.getItem('auth-guide.session'))).toBeNull();
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('alert')).toContainText(/unable to sign in/i);
	await expect(page).toHaveURL(/\/login/);
});

test('ignores an external return destination and reports unconfirmed logout', async ({ page }) => {
	await page.route('**/v1/sessions/login', (route) => route.fulfill({ json: credentials }));
	await page.route('**/v1/sessions/me', (route) =>
		route.request().method() === 'DELETE'
			? route.fulfill({ status: 503 })
			: route.fulfill({ json: { account_id: 'id', grants: [], notifications: [] } })
	);
	await page.goto('/login?returnTo=https%3A%2F%2Fexample.test');
	await page.getByLabel('Email').fill('member@example.test');
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page).toHaveURL(/\/account$/);
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page.getByRole('status')).toContainText(/server sign-out could not be confirmed/i);
	expect(await page.evaluate(() => sessionStorage.getItem('auth-guide.session'))).toBeNull();
});

test('returns an unauthenticated visitor to sign in without displaying account content', async ({
	page
}) => {
	await page.goto('/account');
	await expect(page).toHaveURL(/\/login/);
	await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
	await expect(page.getByText('You are signed in.')).toHaveCount(0);
});

for (const initialPath of ['/login', '/account']) {
	test(`explains blocked session storage when opening ${initialPath}`, async ({ page }) => {
		await page.addInitScript(() => {
			Object.defineProperty(window, 'sessionStorage', {
				configurable: true,
				get: () => {
					throw new DOMException('blocked', 'SecurityError');
				}
			});
		});
		await page.goto(initialPath);
		await expect(page).toHaveURL(/\/login/);
		await expect(page.getByRole('alert')).toContainText(/enable.*storage.*reload/i);
		await expect(page.getByText('You are signed in.')).toHaveCount(0);
	});
}

test('reports a provider outage and retains a valid stored session', async ({ page }) => {
	await page.addInitScript(
		(saved) => {
			sessionStorage.setItem('auth-guide.session', JSON.stringify(saved));
			localStorage.setItem(
				'auth-guide.coordination.id',
				JSON.stringify({ state: 'ready', revision: 0 })
			);
		},
		{ ...credentials, lineage: 'id', channelKey: 'key', revision: 0 }
	);
	await page.route('**/v1/sessions/me', (route) => route.fulfill({ status: 503 }));
	await page.goto('/login');
	await expect(page.getByRole('alert')).toContainText(/service.*unavailable/i);
	expect(await page.evaluate(() => sessionStorage.getItem('auth-guide.session'))).not.toBeNull();
});

test('explains when browser storage writes are blocked during login', async ({ page }) => {
	await page.route('**/v1/sessions/login', (route) => route.fulfill({ json: credentials }));
	await page.addInitScript(() => {
		const original = Storage.prototype.setItem;
		Storage.prototype.setItem = function (key, value) {
			if (this === sessionStorage && key === 'auth-guide.session')
				throw new DOMException('blocked', 'SecurityError');
			return original.call(this, key, value);
		};
	});
	await page.goto('/login');
	await page.getByLabel('Email').fill('member@example.test');
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('alert')).toContainText(/browser.*storage/i);
});
