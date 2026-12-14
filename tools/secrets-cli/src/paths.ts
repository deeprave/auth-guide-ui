import { access, lstat, realpath } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';

/** Locate the repository root without accepting a caller-selected private path. */
export async function findRepositoryRoot(startDirectory: string): Promise<string> {
	let currentDirectory = resolve(startDirectory);

	while (true) {
		try {
			await access(join(currentDirectory, '.git'));
			return realpath(currentDirectory);
		} catch {
			const parentDirectory = dirname(currentDirectory);
			if (parentDirectory === currentDirectory) {
				throw new Error('Unable to locate the repository root.');
			}
			currentDirectory = parentDirectory;
		}
	}
}

export async function statIfPresent(target: string) {
	try {
		return await lstat(target);
	} catch (error) {
		if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw error;
	}
}

/** Check each existing component so a missing leaf cannot hide a redirected parent. */
export async function safePath(root: string, ...components: string[]): Promise<string> {
	let target = root;
	for (const component of components) {
		target = join(target, component);
		const entry = await statIfPresent(target);
		if (entry?.isSymbolicLink()) throw new Error('Private storage path redirects.');
	}
	return target;
}
