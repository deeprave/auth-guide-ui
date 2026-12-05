import { readFile } from 'node:fs/promises';

import { describe, expect, it } from 'vitest';

describe('GitLab Keytar environment', () => {
	it('pins the local Node jobs to Trixie and provides Keytar prerequisites', async () => {
		const pipeline = await readFile('.gitlab-ci.yml', 'utf8');

		expect(pipeline).toContain('node:26.14.0-trixie');
		for (const packageName of ['libsecret-1-dev', 'pkg-config', 'python3', 'make', 'g++'])
			expect(pipeline).toContain(packageName);
	});
});
