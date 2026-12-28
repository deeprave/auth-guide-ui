import { expect, test } from '@playwright/test';

test('does not show account content for an unauthenticated session', async ({ page }) => {
	await page.route('**/rest/v1/session', (route) =>
		route.fulfill({ json: { authenticated: false } })
	);
	await page.goto('/account');
	await expect(page).toHaveURL(/\/login/);
	await expect(page.getByText('You are signed in.')).toHaveCount(0);
});

test('reports a provider outage rather than treating it as invalid credentials', async ({
	page,
	context
}) => {
	await context.addCookies([
		{ name: '__Host-csrf', value: 'fixture', url: 'https://127.0.0.1:4179', secure: true }
	]);
	await page.route('**/rest/v1/session', (route) => route.fulfill({ status: 503 }));
	await page.goto('/login');
	await expect(page.getByRole('alert')).toContainText(/service is unavailable/i);
});

test('another tab observes logout when it checks the shared session', async ({ context }) => {
	let signedIn = true;
	await context.addCookies([
		{ name: '__Host-csrf', value: 'fixture', url: 'https://127.0.0.1:4179', secure: true }
	]);
	await context.route('**/rest/v1/session', (route) =>
		route.fulfill({
			json: signedIn
				? {
						authenticated: true,
						account_id: 'id',
						grants: [],
						notifications: [],
						access_expires_at: '2099-01-01T00:00:00Z'
					}
				: { authenticated: false }
		})
	);
	await context.route('**/rest/v1/accounts/me', (route) =>
		route.fulfill({ json: { must_change_password: false } })
	);
	await context.route('**/rest/v1/session/logout', (route) => {
		signedIn = false;
		return route.fulfill({ status: 204 });
	});
	const first = await context.newPage();
	const second = await context.newPage();
	await first.goto('/account');
	await second.goto('/account');
	await expect(second.getByRole('heading', { name: 'Account' })).toBeVisible();
	await first.getByRole('button', { name: 'Sign out' }).click();
	await second.reload();
	await expect(second).toHaveURL(/\/login/);
});

test('missing CSRF during logout returns to login without a session request', async ({
	context
}) => {
	let inspections = 0;
	let logoutRequests = 0;
	await context.addCookies([
		{ name: '__Host-csrf', value: 'fixture', url: 'https://127.0.0.1:4179', secure: true }
	]);
	await context.route('**/rest/v1/session', (route) => {
		inspections++;
		return route.fulfill({
			json: {
				authenticated: true,
				account_id: 'id',
				grants: [],
				notifications: [],
				access_expires_at: '2099-01-01T00:00:00Z'
			}
		});
	});
	await context.route('**/rest/v1/accounts/me', (route) =>
		route.fulfill({ json: { must_change_password: false } })
	);
	await context.route('**/rest/v1/session/logout', (route) => {
		logoutRequests++;
		return route.fulfill({ status: 204 });
	});
	const page = await context.newPage();
	await page.goto('/account');
	await expect(page.getByRole('heading', { name: 'Account' })).toBeVisible();
	await context.clearCookies({ name: '__Host-csrf' });
	const beforeLogout = inspections;
	await page.getByRole('button', { name: 'Sign out' }).click();
	await expect(page.getByRole('heading', { name: 'Sign in' })).toBeVisible();
	expect(logoutRequests).toBe(0);
	expect(inspections).toBe(beforeLogout);
});
