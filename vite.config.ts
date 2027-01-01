import { defineConfig, lazyPlugins } from 'vite-plus';
import { readFileSync } from 'node:fs';
import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { browserProviderProxy } from './scripts/browser-provider-proxy.mjs';

const key = process.env.AUTH_GUIDE_UI_HTTPS_KEY;
const certificate = process.env.AUTH_GUIDE_UI_HTTPS_CERT;
if (Boolean(key) !== Boolean(certificate))
	throw new Error('Both HTTPS key and certificate are required.');

export default defineConfig({
	lint: {
		rules: {
			'unicorn/no-empty-file': 'off',
			'vite-plus/prefer-vite-plus-imports': 'error',
			'vite-plus/vitest-matcher-types': 'error'
		},
		jsPlugins: [{ name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' }],
		options: { typeAware: false, typeCheck: false }
	},
	fmt: {
		useTabs: true,
		singleQuote: true,
		trailingComma: 'none',
		printWidth: 100,
		sortPackageJson: false,
		svelte: {},
		associations: [
			{
				files: ['*.svelte'],
				language: 'svelte'
			}
		],
		ignorePatterns: [
			'package-lock.json',
			'pnpm-lock.yaml',
			'yarn.lock',
			'bun.lock',
			'bun.lockb',
			'**/*.toml',
			'/static/',
			'.agents/',
			'/src/lib/styles/palette.css',
			'/backend/email-templates/email.css'
		]
	},
	server:
		key && certificate
			? { https: { key: readFileSync(key), cert: readFileSync(certificate) } }
			: undefined,
	plugins: lazyPlugins(() => [
		browserProviderProxy(),
		sveltekit({
			compilerOptions: {
				// Force runes mode for the project, except for libraries. Can be removed in svelte 6.
				runes: ({ filename }) =>
					filename.split(/[/\\]/).includes('node_modules') ? undefined : true
			},

			// adapter-auto only supports some environments, see https://svelte.dev/docs/kit/adapter-auto for a list.
			// If your environment is not supported, or you settled on a specific environment, switch out the adapter.
			// See https://svelte.dev/docs/kit/adapters for more information about adapters.
			adapter: adapter()
		})
	]),
	test: {
		// Vitest v4 compatibility: preserve mock call history.
		// Remove after tests no longer rely on calls from setup or earlier tests.
		// https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
		// https://vitest.dev/guide/migration/#clearmocks-is-enabled-by-default
		clearMocks: false,
		// Vitest v4 compatibility: keep separate Vite servers for inline projects.
		// Remove when plugins and config hooks can run once for shared projects.
		// https://viteplus.dev/guide/vitest-v5#remove-unneeded-compatibility-settings
		// https://vitest.dev/guide/migration/#inline-projects-share-the-vite-server-by-default
		sharedViteServer: false,
		expect: { requireAssertions: true },
		projects: [
			{
				extends: './vite.config.ts',
				test: {
					name: 'server',
					environment: 'node',
					include: ['src/**/*.{test,spec}.{js,ts}'],
					exclude: ['src/**/*.svelte.{test,spec}.{js,ts}']
				}
			}
		]
	}
});
