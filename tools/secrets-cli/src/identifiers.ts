const identifierPattern = /^[A-Za-z0-9][A-Za-z0-9_-]*$/;

/** Validate an environment or key without admitting path-like values. */
export function validateIdentifier(value: string, label: 'environment' | 'key'): string {
	if (!identifierPattern.test(value)) {
		throw new Error(`Invalid ${label}. Use letters, numbers, hyphens, and underscores only.`);
	}

	return value;
}
