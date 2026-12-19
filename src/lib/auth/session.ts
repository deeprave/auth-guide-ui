import { AuthApi, AuthError, validTokens, type LoginTokens } from './api';

const storageKey = 'auth-guide.session';

export interface BrowserSession extends LoginTokens {
	lineage: string;
	revision: number;
}

function validSession(value: unknown): value is BrowserSession {
	if (!validTokens(value)) return false;
	const session = value as unknown as Record<string, unknown>;
	return (
		typeof session.must_change_password === 'boolean' &&
		typeof session.lineage === 'string' &&
		session.lineage.length > 0 &&
		Number.isSafeInteger(session.revision) &&
		(session.revision as number) >= 0
	);
}

export class SessionManager {
	private session: BrowserSession | null = null;
	private refreshPromise: Promise<void> | null = null;
	private channel: BroadcastChannel | null = null;
	private waiting = new Map<string, (session: BrowserSession) => void>();
	private generation = 0;
	private listeners = new Set<() => void>();

	constructor(
		private readonly storage: Storage,
		private readonly api: AuthApi = new AuthApi()
	) {}

	current(): Readonly<BrowserSession> | null {
		return this.session;
	}

	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	private notify(): void {
		for (const listener of this.listeners) listener();
	}

	private clear(): void {
		this.session = null;
		try {
			this.storage.removeItem(storageKey);
		} catch {
			// Storage may be unavailable; never retain credentials in memory.
		}
		this.channel?.close();
		this.channel = null;
		this.notify();
	}

	private markerKey(lineage: string): string {
		return `auth-guide.coordination.${lineage}`;
	}

	private openChannel(session: BrowserSession, initialise: boolean): void {
		if (typeof window === 'undefined') return;
		if (!navigator.locks || typeof BroadcastChannel === 'undefined')
			throw new AuthError('unavailable');
		if (initialise)
			localStorage.setItem(
				this.markerKey(session.lineage),
				JSON.stringify({ state: 'ready', revision: session.revision })
			);
		this.channel?.close();
		const channel = new BroadcastChannel(`auth-guide.session.${session.lineage}`);
		this.channel = channel;
		channel.onmessage = (event: MessageEvent<unknown>) => {
			const message = event.data;
			if (!message || typeof message !== 'object') return;
			const data = message as Record<string, unknown>;
			if (data.type === 'invalidated' && this.session?.lineage === session.lineage) {
				this.generation++;
				this.clear();
			} else if (
				data.type === 'request' &&
				typeof data.id === 'string' &&
				this.session?.lineage === session.lineage
			) {
				channel.postMessage({ type: 'response', id: data.id, session: this.session });
			} else if (
				data.type === 'response' &&
				typeof data.id === 'string' &&
				validSession(data.session) &&
				data.session.lineage === session.lineage
			) {
				this.waiting.get(data.id)?.(data.session);
			} else if (
				data.type === 'updated' &&
				validSession(data.session) &&
				this.session?.lineage === data.session.lineage &&
				data.session.revision > this.session.revision
			) {
				try {
					this.storage.setItem(storageKey, JSON.stringify(data.session));
					this.session = data.session;
					this.notify();
				} catch {
					this.generation++;
					this.clear();
				}
			}
		};
	}

	private async synchronise(current: BrowserSession): Promise<BrowserSession> {
		const generation = this.generation;
		const marker = JSON.parse(localStorage.getItem(this.markerKey(current.lineage)) ?? 'null') as {
			state?: string;
			revision?: number;
		} | null;
		if (
			!marker ||
			marker.state !== 'ready' ||
			!Number.isSafeInteger(marker.revision) ||
			(marker.revision as number) < current.revision
		)
			throw new AuthError('unauthorized');
		if (marker.revision === current.revision) return current;
		if (this.session?.lineage === current.lineage && this.session.revision === marker.revision)
			return this.session;
		const id = crypto.randomUUID();
		return await new Promise<BrowserSession>((resolve, reject) => {
			const timeout = setTimeout(() => {
				this.waiting.delete(id);
				reject(new AuthError('unauthorized'));
			}, 1000);
			this.waiting.set(id, (fresh) => {
				if (fresh.revision !== marker.revision) return;
				if (generation !== this.generation || this.session?.lineage !== current.lineage) {
					clearTimeout(timeout);
					this.waiting.delete(id);
					reject(new AuthError('unauthorized'));
					return;
				}
				clearTimeout(timeout);
				this.waiting.delete(id);
				try {
					this.storage.setItem(storageKey, JSON.stringify(fresh));
					this.session = fresh;
					this.notify();
					resolve(fresh);
				} catch {
					reject(new AuthError('unavailable'));
				}
			});
			this.channel?.postMessage({ type: 'request', id });
		});
	}

	async refresh(): Promise<void> {
		if (this.refreshPromise) return this.refreshPromise;
		const current = this.session;
		if (!current) throw new AuthError('unauthorized');
		const generation = this.generation;
		const work = (async () => {
			try {
				const rotate = async () => {
					let latest = this.session;
					if (!latest || latest.lineage !== current.lineage) throw new AuthError('unauthorized');
					if (typeof window !== 'undefined') {
						latest = await this.synchronise(latest);
						localStorage.setItem(
							this.markerKey(latest.lineage),
							JSON.stringify({ state: 'rotating', revision: latest.revision })
						);
					}
					const tokens = await this.api.refresh(latest.refresh_token);
					if (this.session !== latest || this.generation !== generation)
						throw new AuthError('unauthorized');
					this.session = { ...latest, ...tokens, revision: latest.revision + 1 };
					this.storage.setItem(storageKey, JSON.stringify(this.session));
					this.notify();
					if (typeof window !== 'undefined') {
						localStorage.setItem(
							this.markerKey(latest.lineage),
							JSON.stringify({ state: 'ready', revision: this.session.revision })
						);
						this.channel?.postMessage({ type: 'updated', session: this.session });
					}
				};
				if (typeof window === 'undefined') await rotate();
				else {
					if (!navigator.locks || !this.channel) throw new AuthError('unavailable');
					await navigator.locks.request(`auth-guide.session.${current.lineage}`, rotate);
				}
			} catch (error) {
				if (this.session === current || this.session?.lineage === current.lineage) this.clear();
				throw error;
			}
		})();
		this.refreshPromise = work;
		try {
			await work;
		} finally {
			if (this.refreshPromise === work) this.refreshPromise = null;
		}
	}

	async login(
		email: string,
		password: string
	): Promise<'authenticated' | 'verification-requested'> {
		const generation = ++this.generation;
		const result = await this.api.login(email, password);
		if (generation !== this.generation) throw new AuthError('unauthorized');
		if (result.kind === 'verification-requested') {
			this.clear();
			return result.kind;
		}
		this.session = { ...result.credentials, lineage: crypto.randomUUID(), revision: 0 };
		try {
			this.storage.setItem(storageKey, JSON.stringify(this.session));
			this.openChannel(this.session, true);
			this.notify();
		} catch {
			this.clear();
			throw new AuthError('unavailable');
		}
		return 'authenticated';
	}

	async logout(): Promise<boolean> {
		const generation = ++this.generation;
		const current = this.session;
		if (!current) {
			this.clear();
			return true;
		}
		const clearCurrent = () => {
			if (this.generation === generation && this.session?.lineage === current.lineage) this.clear();
		};
		const revoke = async () => {
			let latest = this.session?.lineage === current.lineage ? this.session : current;
			if (typeof window !== 'undefined') {
				try {
					if (this.generation === generation && this.session?.lineage === current.lineage)
						latest = await this.synchronise(latest);
				} catch {
					// Revoke the last known credential if no newer one can be obtained.
				}
				try {
					localStorage.setItem(
						this.markerKey(current.lineage),
						JSON.stringify({ state: 'invalidated', revision: latest.revision })
					);
					const existing = this.session?.lineage === current.lineage ? this.channel : null;
					const channel = existing ?? new BroadcastChannel(`auth-guide.session.${current.lineage}`);
					channel.postMessage({ type: 'invalidated' });
					if (!existing) channel.close();
				} catch {
					clearCurrent();
					return false;
				}
			}
			clearCurrent();
			if (Date.parse(latest.access_expires_at) <= Date.now()) return false;
			try {
				await this.api.logout(latest.access_token);
				return true;
			} catch {
				return false;
			}
		};
		if (typeof window === 'undefined') return revoke();
		if (!navigator.locks) {
			this.clear();
			return false;
		}
		return navigator.locks.request(`auth-guide.session.${current.lineage}`, revoke);
	}

	async restore(): Promise<'authenticated' | 'signed-out'> {
		const generation = this.generation;
		let value: unknown;
		try {
			value = JSON.parse(this.storage.getItem(storageKey) ?? 'null');
		} catch {
			this.clear();
			return 'signed-out';
		}
		if (!validSession(value) || Date.parse(value.refresh_expires_at) <= Date.now()) {
			this.clear();
			return 'signed-out';
		}
		const saved = value;
		this.session = saved;
		try {
			this.openChannel(saved, false);
			if (typeof window !== 'undefined') {
				const restored = await navigator.locks.request(`auth-guide.session.${saved.lineage}`, () =>
					this.synchronise(saved)
				);
				if (generation !== this.generation) return 'signed-out';
				this.session = restored;
			}
		} catch {
			if (generation === this.generation) this.clear();
			return 'signed-out';
		}
		const current = this.session;
		if (!current) return 'signed-out';
		try {
			if (Date.parse(current.access_expires_at) <= Date.now()) await this.refresh();
			const active = this.session;
			if (!active || generation !== this.generation) return 'signed-out';
			await this.api.inspect(active.access_token);
			if (generation !== this.generation || this.session?.lineage !== active.lineage)
				return 'signed-out';
			this.notify();
			return 'authenticated';
		} catch {
			if (generation === this.generation) this.clear();
			return 'signed-out';
		}
	}
}
