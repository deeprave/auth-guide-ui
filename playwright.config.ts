import { defineConfig } from '@playwright/test';

export default defineConfig({
	testDir: './tests/browser',
	use: {
		baseURL: 'https://127.0.0.1:4179',
		ignoreHTTPSErrors: true,
		launchOptions: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE
			? { executablePath: process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE }
			: {}
	},
	webServer: {
		ignoreHTTPSErrors: true,
		command: 'node scripts/browser-test-server.mjs',
		url: 'https://127.0.0.1:4179',
		reuseExistingServer: false
	}
});
