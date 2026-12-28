import { defineConfig } from 'vitest/config';
import { readFileSync } from 'node:fs';
import adapter from '@sveltejs/adapter-auto';
import { sveltekit } from '@sveltejs/kit/vite';
import { browserProviderProxy } from './scripts/browser-provider-proxy.mjs';

const key = process.env.AUTH_GUIDE_UI_HTTPS_KEY;
const certificate = process.env.AUTH_GUIDE_UI_HTTPS_CERT;
if (Boolean(key) !== Boolean(certificate))
	throw new Error('Both HTTPS key and certificate are required.');

export default defineConfig({
	server:
		key && certificate
			? { https: { key: readFileSync(key), cert: readFileSync(certificate) } }
			: undefined,
	plugins: [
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
	],
	test: {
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
