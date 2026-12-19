import { SessionManager } from './session';

let instance: SessionManager | undefined;

export function browserSession(): SessionManager {
	if (typeof window === 'undefined') throw new Error('Browser session is unavailable.');
	instance ??= new SessionManager(window.sessionStorage);
	return instance;
}
