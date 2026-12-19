<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { page } from '$app/state';
	import { AuthError } from '../../lib/auth/api';
	import { browserSession } from '../../lib/auth/browser';

	let email = $state('');
	let password = $state('');
	let busy = $state(false);
	let initializing = $state(true);
	let storageUnavailable = $state(false);
	let error = $state('');
	let notice = $state('');

	function recoveryMessage(kind: string): string {
		if (kind === 'storage-unavailable')
			return 'Enable browser session storage and reload this page to sign in.';
		if (kind === 'coordination-unavailable')
			return 'Browser session coordination is unavailable. Enable browser storage and use a supported browser, then reload.';
		return 'The authentication service is unavailable; try again.';
	}

	function destination(): '/account' {
		const requested = page.url.searchParams.get('returnTo');
		return requested === '/account' ? requested : '/account';
	}

	onMount(() => {
		const recovery = page.url.searchParams.get('recovery');
		if (
			recovery &&
			['unavailable', 'storage-unavailable', 'coordination-unavailable'].includes(recovery)
		)
			error = recoveryMessage(recovery);
		if (page.url.searchParams.get('logout') === 'unconfirmed')
			notice = 'Signed out locally. Server sign-out could not be confirmed.';
		try {
			void browserSession()
				.restore()
				.then((result) => {
					if (result === 'authenticated') void goto(resolve(destination()), { replace: true });
					else if (result !== 'signed-out') error = recoveryMessage(result);
				})
				.finally(() => {
					initializing = false;
				});
		} catch {
			storageUnavailable = true;
			initializing = false;
			error = 'Enable browser session storage and reload this page to sign in.';
		}
	});

	async function submit(event: SubmitEvent) {
		event.preventDefault();
		if (busy) return;
		busy = true;
		error = '';
		notice = '';
		try {
			const result = await browserSession().login(email.trim(), password);
			password = '';
			if (result === 'verification-requested') {
				notice = 'Verification was requested. Email delivery is not confirmed.';
			} else {
				await goto(resolve(destination()), { replace: true });
			}
		} catch (cause) {
			password = '';
			error =
				cause instanceof AuthError && cause.kind === 'unauthorized'
					? 'Unable to sign in. Check your credentials and try again.'
					: cause instanceof AuthError
						? recoveryMessage(cause.kind)
						: recoveryMessage('unavailable');
		} finally {
			busy = false;
		}
	}
</script>

<svelte:head><title>Sign in · auth-guide</title></svelte:head>
<main class="page">
	<section class="panel" aria-labelledby="login-title">
		<p class="eyebrow">auth-guide</p>
		<h1 id="login-title">Sign in</h1>
		<form onsubmit={submit}>
			<label for="email">Email</label>
			<input
				id="email"
				type="email"
				autocomplete="username"
				bind:value={email}
				disabled={initializing || storageUnavailable}
				required
			/>
			<label for="password">Password</label>
			<input
				id="password"
				type="password"
				autocomplete="current-password"
				bind:value={password}
				disabled={initializing || storageUnavailable}
				required
			/>
			<button type="submit" disabled={busy || initializing || storageUnavailable}
				>{busy ? 'Signing in…' : 'Sign in'}</button
			>
		</form>
		{#if error}<p role="alert">{error}</p>{/if}
		{#if notice}<p role="status">{notice}</p>{/if}
	</section>
</main>

<style>
	.page {
		display: grid;
		place-items: start center;
		padding: var(--space-12) var(--space-4);
	}
	.panel {
		display: grid;
		gap: var(--space-4);
		width: min(100%, 28rem);
		padding: var(--space-6);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}
	.eyebrow {
		color: var(--color-muted);
		font-weight: 600;
	}
	form {
		display: grid;
		gap: var(--space-3);
	}
	input,
	button {
		font: inherit;
		padding: var(--space-3);
		border-radius: var(--radius);
		border: 1px solid var(--color-border);
	}
	button {
		cursor: pointer;
		font-weight: 600;
	}
	button:disabled {
		cursor: wait;
	}
</style>
