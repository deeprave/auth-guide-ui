export type AuthErrorKind =
	| 'unauthorized'
	| 'unavailable'
	| 'invalid-response'
	| 'storage-unavailable'
	| 'coordination-unavailable';

export class AuthError extends Error {
	constructor(readonly kind: AuthErrorKind) {
		super(
			kind === 'unauthorized' ? 'Authentication failed.' : 'Authentication service unavailable.'
		);
		this.name = 'AuthError';
	}
}

export interface SessionTokens {
	access_token: string;
	refresh_token: string;
	account_token: string;
	access_expires_at: string;
	refresh_expires_at: string;
}

export interface LoginTokens extends SessionTokens {
	must_change_password: boolean;
}

export type LoginResult =
	{ kind: 'authenticated'; credentials: LoginTokens } | { kind: 'verification-requested' };

function isRecord(value: unknown): value is Record<string, unknown> {
	return value !== null && typeof value === 'object' && !Array.isArray(value);
}

export function validTokens(value: unknown): value is SessionTokens {
	if (!isRecord(value)) return false;
	for (const name of ['access_token', 'refresh_token', 'account_token'])
		if (typeof value[name] !== 'string' || value[name].length === 0) return false;
	for (const name of ['access_expires_at', 'refresh_expires_at'])
		if (typeof value[name] !== 'string' || !Number.isFinite(Date.parse(value[name]))) return false;
	return true;
}

export class AuthApi {
	constructor(private readonly fetcher: typeof fetch = (...args) => globalThis.fetch(...args)) {}

	private async request(path: string, options: RequestInit): Promise<Response> {
		let response: Response;
		try {
			response = await this.fetcher(path, { ...options, cache: 'no-store', redirect: 'error' });
		} catch {
			throw new AuthError('unavailable');
		}
		if (response.status === 401) throw new AuthError('unauthorized');
		if (!response.ok) throw new AuthError('unavailable');
		return response;
	}

	private async json(response: Response): Promise<unknown> {
		try {
			return await response.json();
		} catch {
			throw new AuthError('invalid-response');
		}
	}

	async login(email: string, password: string): Promise<LoginResult> {
		const response = await this.request('/v1/sessions/login', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ email, password })
		});
		const value = await this.json(response);
		if (response.status === 202 && isRecord(value) && value.status === 'verification_requested')
			return { kind: 'verification-requested' };
		if (
			response.status !== 200 ||
			!validTokens(value) ||
			!isRecord(value) ||
			typeof value.must_change_password !== 'boolean'
		)
			throw new AuthError('invalid-response');
		return { kind: 'authenticated', credentials: value as unknown as LoginTokens };
	}

	async inspect(access: string): Promise<unknown> {
		const value = await this.json(
			await this.request('/v1/sessions/me', {
				method: 'GET',
				headers: { Authorization: `Bearer ${access}` }
			})
		);
		if (
			!isRecord(value) ||
			typeof value.account_id !== 'string' ||
			!Array.isArray(value.grants) ||
			!Array.isArray(value.notifications)
		)
			throw new AuthError('invalid-response');
		return value;
	}

	async refresh(refresh: string): Promise<SessionTokens> {
		const response = await this.request('/v1/sessions/refresh', {
			method: 'POST',
			headers: { 'Content-Type': 'application/json' },
			body: JSON.stringify({ refresh_token: refresh })
		});
		const value = await this.json(response);
		if (!validTokens(value)) throw new AuthError('invalid-response');
		return value;
	}

	async logout(access: string): Promise<void> {
		await this.request('/v1/sessions/me', {
			method: 'DELETE',
			headers: { Authorization: `Bearer ${access}` }
		});
	}

	async account(account: string): Promise<unknown> {
		return this.json(
			await this.request('/v1/accounts/me', {
				method: 'GET',
				headers: { Authorization: `Bearer ${account}` }
			})
		);
	}
}
