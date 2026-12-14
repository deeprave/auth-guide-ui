import { mkdtemp, mkdir, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import type { TestContext } from 'node:test';

import type { ProcessRunner } from '../src/process.js';
import { createStore } from '../src/store.js';

export const fixtureKey = 'a'.repeat(64);

export async function fixture(t: TestContext, withStore = true) {
	const root = await mkdtemp(join(tmpdir(), 'secrets-cli-'));
	t.after(() => rm(root, { recursive: true, force: true }));
	await mkdir(join(root, '.git'));
	const directory = join(root, 'backend', 'private');
	await mkdir(directory, { recursive: true });
	const database = join(directory, 'secrets.sqlite3');
	const envelope = join(directory, 'secrets-key.gpg');
	if (withStore) {
		const store = await createStore(database, fixtureKey);
		await store.close();
	}
	await writeFile(envelope, 'fixture envelope');
	const runner: ProcessRunner = async () => ({ code: 0, stdout: fixtureKey, stderr: '' });
	return { root, directory, database, envelope, runner };
}
