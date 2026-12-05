import { spawn } from 'node:child_process';

import { describe, expect, it } from 'vitest';

const enabled = process.env.LOCAL_PROVIDER_INTEGRATION === '1';

async function provider(...arguments_: string[]) {
	return await new Promise<{ code: number | null; stderr: string }>((resolve, reject) => {
		const child = spawn(process.execPath, ['scripts/local-provider.mjs', ...arguments_], {
			cwd: process.cwd(),
			stdio: ['ignore', 'ignore', 'pipe']
		});
		let stderr = '';
		child.stderr.on('data', (chunk) => (stderr += chunk));
		child.once('error', reject);
		child.once('close', (code) => resolve({ code, stderr }));
	});
}

describe.skipIf(!enabled)('ui-test provider contract', () => {
	it('resets its isolated provider then verifies OpenAPI, authentication, permitted, and denied operations', async () => {
		const reset = await provider('reset', 'ui-test');
		expect(reset, reset.stderr).toMatchObject({ code: 0 });

		const contract = await provider('contract', 'ui-test');
		expect(contract, contract.stderr).toMatchObject({ code: 0 });
	}, 30_000);
});
