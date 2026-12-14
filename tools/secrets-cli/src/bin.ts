#!/usr/bin/env node
import { runCli } from './cli.js';
import { runProcess } from './process.js';

let input = '';
if (process.argv[2] === 'set') {
	process.stdin.setEncoding('utf8');
	for await (const chunk of process.stdin) input += chunk;
}
try {
	process.stdout.write(await runCli(process.argv.slice(2), process.cwd(), runProcess, input));
} catch (error) {
	process.stderr.write(`${error instanceof Error ? error.message : 'Secrets command failed.'}\n`);
	process.exitCode = 1;
}
