import { readFile } from 'node:fs/promises';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const defaultTargets = { 'ui-dev': 'https://localhost:9443', 'ui-test': 'https://localhost:9444' };

/**
 * @param {{root?: string, profile?: string, targets?: Record<string, string>, timeoutMs?: number}} [options]
 * @returns {import('vite').Plugin}
 */
export function browserProviderProxy(options = {}) {
	const root = options.root ?? projectRoot;
	const profile = options.profile ?? process.env.AUTH_GUIDE_UI_BROWSER_PROVIDER ?? 'ui-dev';
	if (profile !== 'ui-dev' && profile !== 'ui-test')
		throw new Error('Invalid browser provider profile.');
	const targets = options.targets ?? defaultTargets;
	const target = new URL(targets[profile]);
	if (target.protocol !== 'https:' || target.hostname !== 'localhost')
		throw new Error('Browser provider must use HTTPS on localhost.');
	const metadata = path.join(root, 'backend/providers', profile, `${profile}-certificates.json`);
	return {
		name: 'auth-guide-browser-provider',
		configureServer(server) {
			server.middlewares.use(async (req, res, next) => {
				if (!req.url || !(req.url === '/rest/v1' || req.url.startsWith('/rest/v1/'))) return next();
				try {
					const value = JSON.parse(await readFile(metadata, 'utf8'));
					const ca = value?.ca?.certificate_pem;
					if (typeof ca !== 'string' || !ca) throw new Error('Missing provider CA');
					const headers = Object.fromEntries(
						Object.entries(req.headers).filter(([name]) => !name.startsWith(':'))
					);
					const upstream = https.request(
						target,
						{
							method: req.method,
							path: req.url,
							headers: { ...headers, host: target.host },
							ca,
							timeout: options.timeoutMs ?? 10_000
						},
						(reply) => {
							res.writeHead(reply.statusCode ?? 502, reply.headers);
							reply.on('error', () => res.destroy());
							reply.on('aborted', () => res.destroy());
							reply.pipe(res);
						}
					);
					const fail = () => {
						if (res.headersSent) {
							if (!res.writableEnded) res.destroy();
							return;
						}
						res.writeHead(502, { 'content-type': 'text/plain' });
						res.end('Local provider unavailable or certificate not trusted.');
					};
					upstream.on('timeout', () => {
						fail();
						upstream.destroy();
					});
					upstream.on('error', fail);
					req.on('aborted', () => upstream.destroy());
					req.pipe(upstream);
				} catch {
					res.writeHead(502, { 'content-type': 'text/plain' });
					res.end('Local provider unavailable or certificate not trusted.');
				}
			});
		}
	};
}
