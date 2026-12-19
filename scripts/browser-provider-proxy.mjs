import { readFile } from 'node:fs/promises';
import https from 'node:https';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const defaultTargets = { 'ui-dev': 'https://localhost:9443', 'ui-test': 'https://localhost:9444' };

/**
 * @param {{root?: string, profile?: string, targets?: Record<string, string>}} [options]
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
				if (!req.url || !(req.url === '/v1' || req.url.startsWith('/v1/'))) return next();
				try {
					const value = JSON.parse(await readFile(metadata, 'utf8'));
					const ca = value?.ca?.certificate_pem;
					if (typeof ca !== 'string' || !ca) throw new Error('Missing provider CA');
					const upstream = https.request(
						target,
						{
							method: req.method,
							path: req.url,
							headers: { ...req.headers, host: target.host },
							ca,
							timeout: 10_000
						},
						(reply) => {
							res.writeHead(reply.statusCode ?? 502, reply.headers);
							reply.pipe(res);
						}
					);
					const fail = () => {
						if (!res.headersSent) res.writeHead(502, { 'content-type': 'text/plain' });
						if (!res.writableEnded)
							res.end('Local provider unavailable or certificate not trusted.');
					};
					upstream.on('timeout', () => upstream.destroy());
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
