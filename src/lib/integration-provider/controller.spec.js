import { describe, expect, it, vi } from 'vitest';

import {
	INTEGRATION_NAMESPACE,
	INTEGRATION_STORAGE_DIRECTORY,
	providerOperationArguments,
	runAuthGuide,
	selectLoopbackAddress,
	validateLocalState
} from '../../../scripts/integration-provider.mjs';

describe('integration provider local state', () => {
	it('uses the dedicated namespace and storage directory', () => {
		expect(INTEGRATION_NAMESPACE).toBe('auth-guide-ui-integration');
		expect(INTEGRATION_STORAGE_DIRECTORY).toBe('.todo/integration-provider/provider');
	});

	it('rejects a mismatched identity before invoking auth-guide', async () => {
		const invoke = vi.fn();
		const localState = {
			namespace: 'another-provider',
			configDirectory: '.todo/integration-provider/provider',
			address: 'https://127.0.0.1:8443'
		};

		expect(() => validateLocalState(localState)).toThrow('namespace');
		await expect(runAuthGuide(localState, invoke, ['server', 'status'])).rejects.toThrow(
			'namespace'
		);
		expect(invoke).not.toHaveBeenCalled();
	});

	it('rejects a mismatched storage directory before invoking auth-guide', async () => {
		const invoke = vi.fn();
		const localState = {
			namespace: INTEGRATION_NAMESPACE,
			configDirectory: '.todo/another-provider',
			address: 'https://127.0.0.1:8443'
		};

		expect(() => validateLocalState(localState)).toThrow('configDirectory');
		await expect(runAuthGuide(localState, invoke, ['server', 'status'])).rejects.toThrow(
			'configDirectory'
		);
		expect(invoke).not.toHaveBeenCalled();
	});

	it.each([
		['bootstrap', ['ca', 'init']],
		['start', ['server', 'start']],
		['status', ['server', 'status']],
		['stop', ['server', 'stop']]
	])('builds an isolated auth-guide command for %s', (operation, expectedCommand) => {
		const arguments_ = providerOperationArguments(operation);

		expect(arguments_).toContain('--configdir');
		expect(arguments_[arguments_.indexOf('--configdir') + 1]).toContain(
			INTEGRATION_STORAGE_DIRECTORY
		);
		expect(arguments_).toContain('--namespace');
		expect(arguments_[arguments_.indexOf('--namespace') + 1]).toBe(INTEGRATION_NAMESPACE);
		expect(arguments_.slice(-expectedCommand.length)).toEqual(expectedCommand);
	});

	it('selects an HTTPS loopback address with an ephemeral port', async () => {
		await expect(selectLoopbackAddress(async () => 8443)).resolves.toBe('https://localhost:8443');
	});
});
