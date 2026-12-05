import { access, mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { describe, expect, it, vi } from 'vitest';

import {
	backupDatasetSecrets,
	datasetSecretEnvironment,
	exportDevelopmentDataset,
	importDevelopmentDataset,
	restoreDatasetSecrets,
	withTransientDatasetFile
} from '../../../scripts/local-provider.mjs';

describe('development datasets', () => {
	it('exports and imports only ui-dev data', async () => {
		const transfer = vi.fn();
		const state = {
			namespace: 'ui-dev',
			configDirectory: 'backend/providers/ui-dev',
			address: 'https://localhost:9443'
		};

		await exportDevelopmentDataset(state, 'sample', transfer);
		await importDevelopmentDataset(state, 'sample', transfer);
		expect(transfer).toHaveBeenCalledWith(
			'export',
			'sample',
			expect.stringContaining('ui-dev'),
			'sql'
		);
		expect(transfer).toHaveBeenCalledWith(
			'import',
			'sample',
			expect.stringContaining('ui-dev'),
			'sql'
		);
	});

	it('rejects dataset work outside ui-dev before transfer', async () => {
		await expect(
			exportDevelopmentDataset(
				{
					namespace: 'ui-test',
					configDirectory: 'backend/providers/ui-test',
					address: 'https://localhost:9444'
				},
				'sample',
				vi.fn()
			)
		).rejects.toThrow('ui-dev');
	});

	it('keeps portable secrets independent across sequential named dataset exports', async () => {
		const calls: string[][] = [];
		const keychain = {
			getPassword: async () => 'private-value',
			setPassword: async () => undefined,
			deletePassword: async () => false
		};
		const secrets = async (_command: string, arguments_: string[]) => {
			calls.push(arguments_);
			return { code: 0, stdout: 'private-value\n', stderr: '' };
		};

		await backupDatasetSecrets('first', ['database-key'], keychain, secrets);
		await backupDatasetSecrets('second', ['database-key'], keychain, secrets);
		await restoreDatasetSecrets('first', ['database-key'], keychain, secrets);

		expect(datasetSecretEnvironment('first')).toBe('ui-dev-dataset-first');
		expect(calls[0]).toContain('ui-dev-dataset-first');
		expect(calls[1]).toContain('ui-dev-dataset-second');
		expect(calls[2]).toContain('ui-dev-dataset-first');
	});

	it('removes plaintext SQL after a controlled encrypted-dataset transfer', async () => {
		const root = await mkdtemp(path.join(tmpdir(), 'auth-guide-ui-dataset-'));
		let transient = '';
		try {
			await withTransientDatasetFile(root, async (file) => {
				transient = file;
				await writeFile(file, 'decrypted dataset');
			});
			await expect(access(transient)).rejects.toMatchObject({ code: 'ENOENT' });
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});
});
