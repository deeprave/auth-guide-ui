import { expect, test } from '@playwright/test';

const active = {
	authenticated: true,
	account_id: 'id',
	grants: [],
	notifications: [],
	access_expires_at: '2099-01-01T00:00:00Z'
};

test('signs in, restores the session, and retries unconfirmed logout', async ({
	page,
	context
}) => {
	let signedIn = false;
	let logoutAttempts = 0;
	await context.addCookies([
		{ name: '__Host-csrf', value: 'fixture', url: 'https://127.0.0.1:4179', secure: true }
	]);
	await page.route('**/rest/v1/session', (route) =>
		route.fulfill({ json: signedIn ? active : { authenticated: false } })
	);
	await page.route('**/rest/v1/session/login', (route) => {
		expect(route.request().headers()['x-csrf-token']).toBe('fixture');
		signedIn = true;
		return route.fulfill({ json: { must_change_password: true } });
	});
	await page.route('**/rest/v1/accounts/me', (route) =>
		route.fulfill({ json: { must_change_password: true } })
	);
	await page.route('**/rest/v1/session/logout', (route) => {
		logoutAttempts++;
		if (logoutAttempts === 1) return route.fulfill({ status: 503 });
		signedIn = false;
		return route.fulfill({ status: 204 });
	});
	await page.goto('/login');
	await page.getByLabel('Email').fill('member@example.test');
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
	await expect(page.getByText(/change your password/i)).toBeVisible();
	await page.reload();
	await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page.getByRole('alert')).toContainText('could not be confirmed');
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page).toHaveURL(/\/login/);
});

test('reports verification requested and invalid credentials', async ({ page, context }) => {
	let calls = 0;
	await context.addCookies([
		{ name: '__Host-csrf', value: 'fixture', url: 'https://127.0.0.1:4179', secure: true }
	]);
	await page.route('**/rest/v1/session', (route) =>
		route.fulfill({ json: { authenticated: false } })
	);
	await page.route('**/rest/v1/session/login', (route) =>
		++calls === 1
			? route.fulfill({ status: 202, json: { status: 'verification_requested' } })
			: route.fulfill({ status: 401 })
	);
	await page.goto('/login');
	await page.getByLabel('Email').fill('member@example.test');
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('status')).toContainText(/verification.*requested/i);
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('alert')).toContainText(/unable to sign in/i);
});

test('preserves form values when the pre-login CSRF token has expired', async ({
	page,
	context
}) => {
	await context.addCookies([
		{ name: '__Host-csrf', value: 'fixture', url: 'https://127.0.0.1:4179', secure: true }
	]);
	await page.route('**/rest/v1/session', (route) =>
		route.fulfill({ json: { authenticated: false } })
	);
	await page.route('**/rest/v1/session/login', (route) =>
		route.fulfill({ status: 403, json: { detail: 'CSRF token expired' } })
	);
	await page.goto('/login');
	await page.getByLabel('Email').fill('member@example.test');
	await page.getByLabel('Password').fill('password');
	await page.getByRole('button', { name: 'Sign in' }).click();
	await expect(page.getByRole('alert')).toContainText('expired');
	await expect(page.getByLabel('Email')).toHaveValue('member@example.test');
	await expect(page.getByLabel('Password')).toHaveValue('password');
});
