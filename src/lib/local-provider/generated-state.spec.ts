import { execFile } from 'node:child_process';
import { promisify } from 'node:util';

import { describe, expect, it } from 'vite-plus/test';

const execFileAsync = promisify(execFile);

async function isIgnored(target: string): Promise<boolean> {
	try {
		await execFileAsync('git', ['check-ignore', '--no-index', '-q', target]);
		return true;
	} catch {
		return false;
	}
}

describe('generated provider state', () => {
	it('keeps SQLite databases and their sidecars outside Git', async () => {
		for (const name of ['ui-test.sqlite3', 'ui-test.sqlite3-wal', 'ui-test.sqlite3-shm'])
			expect(await isIgnored(`backend/providers/ui-test/${name}`)).toBe(true);
	});
});
