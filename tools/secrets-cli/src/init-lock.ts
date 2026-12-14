import { spawn } from 'node:child_process';
import { join } from 'node:path';

// Use the same POSIX lock as the Python keyring. The helper receives only the lock path.
const lockProgram = [
	'import fcntl, os, sys',
	'with os.fdopen(os.open(sys.argv[1], os.O_RDWR | os.O_CREAT | os.O_NOFOLLOW, 0o600), "r+b") as lock:',
	'    fcntl.flock(lock, fcntl.LOCK_EX)',
	'    print("ready", flush=True)',
	'    sys.stdin.buffer.read()'
].join('\n');

export async function withInitialisationLock<T>(
	directory: string,
	operation: () => Promise<T>
): Promise<T> {
	const child = spawn('python3', ['-c', lockProgram, join(directory, '.keyring-init.lock')], {
		stdio: ['pipe', 'pipe', 'ignore']
	});
	child.stdin.on('error', () => {});
	const closed = new Promise<void>((resolve) => child.once('close', () => resolve()));
	try {
		await new Promise<void>((resolve, reject) => {
			const fail = () => reject(new Error('Unable to lock the encrypted store.'));
			const deadline = setTimeout(() => {
				child.kill('SIGKILL');
				fail();
			}, 300_000);
			child.stdout.once('data', () => {
				clearTimeout(deadline);
				resolve();
			});
			child.once('error', () => {
				clearTimeout(deadline);
				fail();
			});
			child.once('close', () => {
				clearTimeout(deadline);
				fail();
			});
		});
		return await operation();
	} finally {
		child.stdin.end();
		await closed;
	}
}
