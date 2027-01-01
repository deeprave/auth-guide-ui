import { execFile } from 'node:child_process';
import { mkdtemp, mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import { describe, expect, it } from 'vite-plus/test';

const run = promisify(execFile);
const generator = path.resolve('scripts/generate-palette.mjs');

describe('shared palette generation', () => {
	it('uses the same edited colours in browser and email styles, and detects stale output', async () => {
		const root = await mkdtemp(path.join(tmpdir(), 'palette-'));
		try {
			await mkdir(path.join(root, 'src/lib/styles'), { recursive: true });
			await mkdir(path.join(root, 'backend/email-templates'), { recursive: true });
			const palette = {
				light: {
					background: '#123456',
					surface: '#234567',
					text: '#345678',
					muted: '#456789',
					accent: '#56789a',
					border: '#6789ab',
					'button-text': '#ffffff'
				},
				dark: {
					background: '#123456',
					surface: '#234567',
					text: '#345678',
					muted: '#456789',
					accent: '#56789a',
					border: '#6789ab',
					'button-text': '#ffffff'
				}
			};
			await writeFile(path.join(root, 'palette.json'), JSON.stringify(palette));
			await run('node', [generator, '--root', root]);
			const browser = await readFile(path.join(root, 'src/lib/styles/palette.css'), 'utf8');
			const email = await readFile(path.join(root, 'backend/email-templates/email.css'), 'utf8');
			expect(browser).toContain('--color-accent: #56789a');
			expect(email).toContain('#56789a');
			palette.light.accent = '#abcdef';
			await writeFile(path.join(root, 'palette.json'), JSON.stringify(palette));
			await expect(run('node', [generator, '--root', root, '--check'])).rejects.toThrow();
			await run('node', [generator, '--root', root]);
			expect(await readFile(path.join(root, 'src/lib/styles/palette.css'), 'utf8')).toContain(
				'#abcdef'
			);
			expect(
				await readFile(path.join(root, 'backend/email-templates/email.css'), 'utf8')
			).toContain('#abcdef');
			await expect(run('node', [generator, '--root', root, '--check'])).resolves.toBeDefined();
		} finally {
			await rm(root, { recursive: true, force: true });
		}
	});
});
