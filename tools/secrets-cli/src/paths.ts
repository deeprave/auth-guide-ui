import { access } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/** Locate the repository root without accepting a caller-selected private path. */
export async function findRepositoryRoot(startDirectory: string): Promise<string> {
	let currentDirectory = resolve(startDirectory);

	while (true) {
		try {
			await access(join(currentDirectory, '.git'));
			return currentDirectory;
		} catch {
			const parentDirectory = dirname(currentDirectory);
			if (parentDirectory === currentDirectory) {
				throw new Error('Unable to locate the repository root.');
			}
			currentDirectory = parentDirectory;
		}
	}
}

export function privateDirectory(repositoryRoot: string): string {
	return join(repositoryRoot, 'private');
}
