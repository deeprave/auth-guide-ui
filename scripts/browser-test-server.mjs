import { execFileSync, spawn } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';

const directory = mkdtempSync(path.join(tmpdir(), 'auth-guide-ui-browser-'));
const key = path.join(directory, 'key.pem');
const certificate = path.join(directory, 'certificate.pem');
try {
	execFileSync(
		'openssl',
		[
			'req',
			'-x509',
			'-newkey',
			'rsa:2048',
			'-nodes',
			'-keyout',
			key,
			'-out',
			certificate,
			'-days',
			'1',
			'-subj',
			'/CN=localhost',
			'-addext',
			'subjectAltName=DNS:localhost,IP:127.0.0.1'
		],
		{ stdio: 'ignore' }
	);
	const child = spawn(
		'npm',
		['run', 'dev', '--', '--host', '127.0.0.1', '--port', '4179', '--strictPort'],
		{
			stdio: 'inherit',
			env: { ...process.env, AUTH_GUIDE_UI_HTTPS_KEY: key, AUTH_GUIDE_UI_HTTPS_CERT: certificate }
		}
	);
	for (const signal of ['SIGTERM', 'SIGINT']) process.on(signal, () => child.kill(signal));
	child.on('exit', (code) => {
		rmSync(directory, { recursive: true, force: true });
		process.exitCode = code ?? 1;
	});
	child.on('error', () => {
		rmSync(directory, { recursive: true, force: true });
		process.exitCode = 1;
	});
} catch (error) {
	rmSync(directory, { recursive: true, force: true });
	throw error;
}
