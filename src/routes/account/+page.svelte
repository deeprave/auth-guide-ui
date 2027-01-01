<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';
	import { browserSession } from '../../lib/auth/browser';

	let ready = $state(false);
	let passwordChange = $state(false);
	let busy = $state(false);
	let logoutError = $state('');

	onMount(() => {
		let manager;
		try {
			manager = browserSession();
		} catch {
			void goto(resolve('/login'), { replace: true });
			return;
		}
		const unsubscribe = manager.subscribe(() => {
			if (ready && !busy && !manager.current()) void goto(resolve('/login'), { replace: true });
		});
		void manager.restore().then((result) => {
			if (result !== 'authenticated') {
				void goto(resolve(result === 'signed-out' ? '/login' : `/login?recovery=${result}`), {
					replace: true
				});
				return;
			}
			passwordChange = manager.current()?.must_change_password ?? false;
			ready = true;
		});
		return unsubscribe;
	});

	async function signOut() {
		if (busy) return;
		busy = true;
		logoutError = '';
		const confirmed = await browserSession().logout();
		if (confirmed) await goto(resolve('/login'), { replace: true });
		else {
			logoutError = 'Sign-out could not be confirmed. Please try again.';
			busy = false;
		}
	}
</script>

<svelte:head>
	<title>Account · auth-guide</title>
</svelte:head>
<main class="page">
	{#if ready}
		<section class="panel" aria-labelledby="account-title">
			<h1 id="account-title">Account</h1>
			<p>You are signed in.</p>
			{#if passwordChange}<p role="status">Please change your password when you can.</p>{/if}
			{#if logoutError}<p role="alert">{logoutError}</p>{/if}
			<button type="button" onclick={signOut} disabled={busy}>
				{busy ? 'Signing out…' : 'Sign out'}
			</button>
		</section>
	{:else}
		<p>Checking your session…</p>
	{/if}
</main>

<style>
	.page {
		width: min(100% - 2 * var(--space-4), var(--content-width));
		margin-inline: auto;
		padding-block: var(--space-12);
	}
	.panel {
		display: grid;
		justify-items: start;
		gap: var(--space-4);
		padding: var(--space-6);
		background: var(--color-surface);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
	}
	button {
		font: inherit;
		padding: var(--space-3);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		cursor: pointer;
	}
</style>
