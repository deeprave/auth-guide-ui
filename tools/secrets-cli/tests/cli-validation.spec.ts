import assert from 'node:assert/strict';
import test from 'node:test';

import { validateIdentifier } from '../src/identifiers.js';
import { runCli } from '../src/cli.js';

test('accepts portable environment and key identifiers', () => {
	assert.equal(validateIdentifier('ui-dev', 'environment'), 'ui-dev');
	assert.equal(validateIdentifier('issuer_key', 'key'), 'issuer_key');
});

test('rejects unsafe identifiers before storage access', () => {
	for (const identifier of ['../private', 'ui/dev', '', 'has space']) {
		assert.throws(() => validateIdentifier(identifier, 'environment'), /Invalid environment/);
	}
});

test('renders CLI help without accessing local secret state', async () => {
	assert.match(
		await runCli(['--help'], process.cwd(), async () => {
			throw new Error('The runner must not be called for help.');
		}),
		/Usage: secrets-cli/
	);
});
