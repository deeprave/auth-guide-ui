import { spawn } from 'node:child_process';

export interface ProcessResult {
	code: number;
	stdout: string;
	stderr: string;
}

export type ProcessRunner = (
	command: string,
	args: string[],
	input?: string
) => Promise<ProcessResult>;

/** Run a local command without a shell and capture non-secret diagnostic output. */
export const runProcess: ProcessRunner = async (command, args, input) =>
	new Promise((resolve, reject) => {
		const child = spawn(command, args, {
			stdio: ['pipe', 'pipe', 'pipe'],
			timeout: 300_000,
			killSignal: 'SIGKILL'
		});
		let stdout = '';
		let stderr = '';
		child.stdout.setEncoding('utf8').on('data', (chunk: string) => (stdout += chunk));
		child.stderr.setEncoding('utf8').on('data', (chunk: string) => (stderr += chunk));
		child.once('error', reject);
		child.stdin.on('error', reject);
		child.once('close', (code) => resolve({ code: code ?? 1, stdout, stderr }));
		child.stdin.end(input);
	});
