export type AuthErrorKind =
	| 'unauthorized'
	| 'unavailable'
	| 'invalid-response'
	| 'csrf'
	| 'csrf-missing'
	| 'csrf-expired';

export class AuthError extends Error {
	constructor(readonly kind: AuthErrorKind) {
		super(
			kind === 'unauthorized' ? 'Authentication failed.' : 'Authentication service unavailable.'
		);
		this.name = 'AuthError';
	}
}

export type BrowserSession =
	| { authenticated: false }
	| {
			authenticated: true;
			account_id: string;
			grants: string[];
			notifications: unknown[];
			access_expires_at: string;
	  };
export type LoginResult =
	| { kind: 'authenticated'; mustChangePassword: boolean }
	| { kind: 'already-authenticated' }
	| { kind: 'verification-requested' };

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export class AuthApi {
	constructor(
		private readonly fetcher: typeof fetch = (...args) => globalThis.fetch(...args),
		private readonly timeoutMs = 10_000,
		private readonly cookies: () => string = () => document.cookie
	) {}

	hasCsrf(): boolean {
		return this.cookies()
			.split(';')
			.map((part) => part.trim())
			.some((part) => part.startsWith('__Host-csrf=') && part.length > '__Host-csrf='.length);
	}

	private csrf(): string {
		const pair = this.cookies()
			.split(';')
			.map((part) => part.trim())
			.find((part) => part.startsWith('__Host-csrf='));
		const token = pair?.slice('__Host-csrf='.length);
		if (!token) throw new AuthError('csrf-missing');
		return token;
	}

	private async request(
		path: string,
		options: RequestInit,
		parseJson = false
	): Promise<{ response: Response; value: unknown }> {
		const controller = new AbortController();
		let timer: ReturnType<typeof setTimeout> | undefined;
		const deadline = new Promise<never>((_resolve, reject) => {
			timer = setTimeout(() => {
				controller.abort();
				reject(new AuthError('unavailable'));
			}, this.timeoutMs);
		});
		const operation = async () => {
			let response: Response;
			try {
				response = await this.fetcher(path, {
					...options,
					credentials: 'same-origin',
					cache: 'no-store',
					redirect: 'error',
					signal: controller.signal
				});
			} catch {
				throw new AuthError('unavailable');
			}
			if (response.status === 401) throw new AuthError('unauthorized');
			if (response.status === 403) {
				let detail: unknown;
				try {
					detail = await response.json();
				} catch {
					/* invalid error response */
				}
				throw new AuthError(
					isRecord(detail) && detail.detail === 'CSRF token expired' ? 'csrf-expired' : 'csrf'
				);
			}
			if (!response.ok) throw new AuthError('unavailable');
			let value: unknown;
			if (parseJson) {
				try {
					value = await response.json();
				} catch {
					throw new AuthError(controller.signal.aborted ? 'unavailable' : 'invalid-response');
				}
			}
			return { response, value };
		};
		try {
			return await Promise.race([operation(), deadline]);
		} finally {
			clearTimeout(timer);
		}
	}

	async inspect(): Promise<BrowserSession> {
		const { value } = await this.request('/rest/v1/session', { method: 'GET' }, true);
		if (!isRecord(value) || typeof value.authenticated !== 'boolean')
			throw new AuthError('invalid-response');
		if (!value.authenticated) return { authenticated: false };
		if (
			typeof value.account_id !== 'string' ||
			!Array.isArray(value.grants) ||
			!value.grants.every((g) => typeof g === 'string') ||
			!Array.isArray(value.notifications) ||
			typeof value.access_expires_at !== 'string'
		)
			throw new AuthError('invalid-response');
		return value as BrowserSession;
	}

	async login(email: string, password: string): Promise<LoginResult> {
		const hadCsrf = this.hasCsrf();
		if ((await this.inspect()).authenticated) {
			if (!hadCsrf) throw new AuthError('csrf-missing');
			return { kind: 'already-authenticated' };
		}
		const { response, value } = await this.request(
			'/rest/v1/session/login',
			{
				method: 'POST',
				headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': this.csrf() },
				body: JSON.stringify({ email, password })
			},
			true
		);
		if (response.status === 202 && isRecord(value) && value.status === 'verification_requested')
			return { kind: 'verification-requested' };
		if (
			response.status !== 200 ||
			!isRecord(value) ||
			typeof value.must_change_password !== 'boolean'
		)
			throw new AuthError('invalid-response');
		return { kind: 'authenticated', mustChangePassword: value.must_change_password };
	}

	async logout(): Promise<void> {
		await this.request('/rest/v1/session/logout', {
			method: 'POST',
			headers: { 'X-CSRF-Token': this.csrf() }
		});
	}

	async account(): Promise<{ must_change_password: boolean }> {
		const { value } = await this.request('/rest/v1/accounts/me', { method: 'GET' }, true);
		if (!isRecord(value) || typeof value.must_change_password !== 'boolean')
			throw new AuthError('invalid-response');
		return { must_change_password: value.must_change_password };
	}
}
