import { mkdir, readFile, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const args = process.argv.slice(2);
const rootIndex = args.indexOf('--root');
const root =
	rootIndex < 0 ? path.resolve(import.meta.dirname, '..') : path.resolve(args[rootIndex + 1]);
const check = args.includes('--check');
const names = ['background', 'surface', 'text', 'muted', 'accent', 'border', 'button-text'];
const palette = JSON.parse(await readFile(path.join(root, 'palette.json'), 'utf8'));
for (const theme of ['light', 'dark']) {
	for (const name of names) {
		if (!/^#[0-9a-f]{6}$/i.test(palette[theme]?.[name] ?? ''))
			throw new Error(`Invalid ${theme} palette colour: ${name}`);
	}
}
const properties = (theme) =>
	names.map((name) => `\t\t--color-${name}: ${palette[theme][name]};`).join('\n');
const browser = `/* Generated from palette.json. Do not edit. */\n:root {\n${properties('light').replaceAll('\n\t\t', '\n\t').replace(/^\t\t/, '\t')}\n}\n\n@media (prefers-color-scheme: dark) {\n\t:root {\n${properties('dark')}\n\t}\n}\n`;
const template = await readFile(
	path.join(path.dirname(fileURLToPath(import.meta.url)), 'email.css.template'),
	'utf8'
);
const email = `/* Generated from palette.json. Do not edit. */\n${template.replace(
	/\{\{(light|dark)\.([a-z-]+)\}\}/g,
	(_, theme, name) => {
		if (!names.includes(name)) throw new Error(`Unknown palette colour: ${name}`);
		return palette[theme][name];
	}
)}`;
for (const [target, content] of [
	['src/lib/styles/palette.css', browser],
	['backend/email-templates/email.css', email]
]) {
	const destination = path.join(root, target);
	if (check) {
		let existing;
		try {
			existing = await readFile(destination, 'utf8');
		} catch (error) {
			if (error.code !== 'ENOENT') throw error;
		}
		if (existing !== content) throw new Error(`${target} is out of date; run npm run palette.`);
	} else {
		await mkdir(path.dirname(destination), { recursive: true });
		await writeFile(destination, content);
	}
}
