import { AuthApi, AuthError } from './api';

type CurrentSession = { must_change_password: boolean };
type RestoreResult = 'authenticated' | 'signed-out' | 'unavailable';

export class SessionManager {
	private session: CurrentSession | null = null;
	private generation = 0;
	private listeners = new Set<() => void>();
	constructor(private readonly api = new AuthApi()) {}
	current(): CurrentSession | null {
		return this.session;
	}
	subscribe(listener: () => void): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}
	private publish(session: CurrentSession | null): void {
		this.session = session;
		this.listeners.forEach((listener) => listener());
	}
	async restore(): Promise<RestoreResult> {
		const generation = this.generation;
		if (!this.api.hasCsrf()) {
			this.publish(null);
			return 'signed-out';
		}
		try {
			const status = await this.api.inspect();
			if (generation !== this.generation) return this.session ? 'authenticated' : 'signed-out';
			if (!status.authenticated) {
				if (generation === this.generation) this.publish(null);
				return 'signed-out';
			}
			const account = await this.api.account();
			if (generation !== this.generation) return this.session ? 'authenticated' : 'signed-out';
			this.publish(account);
			return 'authenticated';
		} catch (error) {
			if (generation !== this.generation) return this.session ? 'authenticated' : 'signed-out';
			if (error instanceof AuthError && error.kind === 'unauthorized') {
				if (generation === this.generation) this.publish(null);
				return 'signed-out';
			}
			return 'unavailable';
		}
	}
	async login(
		email: string,
		password: string
	): Promise<'authenticated' | 'verification-requested'> {
		const generation = ++this.generation;
		const result = await this.api.login(email, password);
		if (generation !== this.generation) throw new AuthError('unavailable');
		if (result.kind === 'verification-requested') return result.kind;
		if (result.kind === 'already-authenticated') {
			const restored = await this.restore();
			if (restored !== 'authenticated') throw new AuthError('unavailable');
		} else if (generation === this.generation)
			this.publish({ must_change_password: result.mustChangePassword });
		return 'authenticated';
	}
	async logout(): Promise<boolean> {
		const generation = ++this.generation;
		try {
			await this.api.logout();
		} catch (error) {
			if (!(
				error instanceof AuthError &&
				(error.kind === 'unauthorized' || error.kind === 'csrf-missing')
			))
				return false;
		}
		if (generation === this.generation) this.publish(null);
		return true;
	}
}
