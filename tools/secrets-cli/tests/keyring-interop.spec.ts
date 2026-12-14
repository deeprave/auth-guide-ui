import assert from 'node:assert/strict';
import { execFile } from 'node:child_process';
import { mkdir, unlink, writeFile } from 'node:fs/promises';
import { delimiter, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';

import { runCli } from '../src/cli.js';
import { runProcess } from '../src/process.js';
import { fixture } from './shared-fixture.js';

const execute = promisify(execFile);
const project = fileURLToPath(new URL('../../../backend/keyring/', import.meta.url));
const recipient = 'A'.repeat(40);
const testScript = [
	'import sys; import keyring; from pathlib import Path',
	'from auth_guide_ui_keyring.backend import SqlCipherKeyring',
	'keyring.set_keyring(SqlCipherKeyring(Path(sys.argv[1])))'
].join('\n');

test(
	'Python-created and CLI-restored stores interoperate',
	{
		skip: process.env.LOCAL_KEYRING_INTEROP !== '1',
		timeout: 60_000
	},
	async (t) => {
		const { root, database, envelope } = await fixture(t, false);
		await unlink(envelope);
		const commands = join(root, 'bin');
		await mkdir(commands);
		await writeFile(
			join(commands, 'gpg'),
			'#!/usr/bin/env node\nconst stdin = require("node:fs").readFileSync(0);\n' +
				'process.stdout.write(process.argv.includes("--encrypt") ? stdin.toString("base64") : Buffer.from(stdin.toString(), "base64"));\n',
			{ mode: 0o700 }
		);
		const oldPath = process.env.PATH;
		process.env.PATH = [commands, oldPath].filter(Boolean).join(delimiter);
		t.after(() => {
			if (oldPath === undefined) delete process.env.PATH;
			else process.env.PATH = oldPath;
		});
		const python = (code: string) =>
			execute(
				'uv',
				[
					'run',
					'--locked',
					'--project',
					project,
					'python',
					'-c',
					testScript + '\n' + code,
					database
				],
				{ env: { ...process.env, AUTH_GUIDE_UI_GPG_RECIPIENT: recipient }, timeout: 30_000 }
			);

		await python('keyring.set_password("ui-dev", "python-record", "python-value")');
		assert.equal(
			await runCli(['get', 'ui-dev', 'python-record'], root, runProcess),
			'python-value'
		);
		await runCli(['set', 'ui-dev', 'cli-record'], root, runProcess, 'cli-value');
		await runCli(['backup', 'test', '--recipient', recipient], root, runProcess);
		await unlink(database);
		await unlink(envelope);
		await runCli(['restore', 'test', '--recipient', recipient], root, runProcess);
		await python(
			'assert keyring.get_password("ui-dev", "python-record") == "python-value"\n' +
				'assert keyring.get_password("ui-dev", "cli-record") == "cli-value"'
		);
	}
);
