import { copyFile, writeFile } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { execFile as execFileCallback } from 'node:child_process';

const execFile = promisify(execFileCallback);
const nullSha = '0'.repeat(40);
const fullPipelineTemplate = fileURLToPath(
	new URL('../.gitlab/ci/node-quality.yml', import.meta.url)
);

function parseArguments(argumentsList) {
	const paths = [];
	let output = 'generated-node-pipeline.yml';

	for (let index = 0; index < argumentsList.length; index += 1) {
		const argument = argumentsList[index];
		const value = argumentsList[index + 1];

		if (argument === '--output' && value) {
			output = value;
			index += 1;
		} else if (argument === '--path' && value) {
			paths.push(value);
			index += 1;
		} else {
			throw new Error(`Unsupported routing argument: ${argument}`);
		}
	}

	return { output, paths };
}

function baseSha(environment) {
	if (environment.CI_PIPELINE_SOURCE === 'merge_request_event')
		return (
			environment.CI_MERGE_REQUEST_TARGET_BRANCH_SHA ||
			environment.CI_MERGE_REQUEST_DIFF_BASE_SHA ||
			null
		);

	return environment.CI_COMMIT_BEFORE_SHA === nullSha
		? null
		: environment.CI_COMMIT_BEFORE_SHA || null;
}

async function changedPaths(environment) {
	const base = baseSha(environment);

	if (!base) return null;

	try {
		await execFile('git', ['cat-file', '-e', `${base}^{commit}`]);
	} catch {
		try {
			await execFile('git', ['fetch', '--depth=1', 'origin', base]);
		} catch {
			return null;
		}
	}

	const { stdout } = await execFile('git', [
		'diff',
		'--name-only',
		base,
		environment.CI_COMMIT_SHA || 'HEAD'
	]);
	return stdout.split('\n').filter(Boolean);
}

function isSpecleOnly(paths) {
	return paths.every((path) => path.startsWith('.specle/'));
}

async function generatePipeline({ output, paths }) {
	if (isSpecleOnly(paths)) {
		await writeFile(
			output,
			"workflow:\n  rules:\n    - when: always\n\nstages:\n  - verify\n\nspecle-finalisation:\n  image: alpine:3.22\n  stage: verify\n  script:\n    - echo 'Specle-only update; Node quality jobs are not required.'\n"
		);
		return 'specle';
	}

	await copyFile(fullPipelineTemplate, output);
	return 'full';
}

const { output, paths: suppliedPaths } = parseArguments(process.argv.slice(2));
const paths = suppliedPaths.length > 0 ? suppliedPaths : await changedPaths(process.env);
const mode = await generatePipeline({ output, paths: paths ?? ['unknown-change'] });

console.log(`Generated ${mode} Node child pipeline at ${output}.`);
