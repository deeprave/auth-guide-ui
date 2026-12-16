<svelte:head>
	<title>auth-guide UI</title>
	<meta name="description" content="A management interface for auth-guide." />
</svelte:head>

<main class="page">
	<header class="intro">
		<p class="eyebrow">auth-guide</p>
		<h1>Account management</h1>
		<p class="description">A management interface for auth-guide accounts and access.</p>
		<a href="#about">About this application</a>
	</header>

	<section id="about" aria-labelledby="about-title">
		<h2 id="about-title">About</h2>
		<p>auth-guide provides the account and access controls used by this application.</p>
	</section>
</main>

<style>
	.page {
		display: grid;
		gap: var(--space-8);
		width: min(100% - 2 * var(--space-4), var(--content-width));
		margin-inline: auto;
		padding-block: var(--space-12);
	}

	.intro {
		display: grid;
		justify-items: start;
		gap: var(--space-4);
	}

	.eyebrow {
		color: var(--color-muted);
		font-size: var(--font-size-small);
		font-weight: 600;
		letter-spacing: 0.04em;
	}

	h1 {
		font-size: var(--font-size-display);
		line-height: 1.1;
		letter-spacing: -0.03em;
	}

	.description {
		max-width: 42rem;
		color: var(--color-muted);
		font-size: var(--font-size-lead);
	}

	section {
		display: grid;
		gap: var(--space-3);
		padding: var(--space-6);
		border: 1px solid var(--color-border);
		border-radius: var(--radius);
		background: var(--color-surface);
	}

	h2 {
		font-size: var(--font-size-heading);
	}

	@media (min-width: 48rem) {
		.page {
			gap: var(--space-12);
			width: min(100% - 2 * var(--space-8), var(--content-width));
			padding-block: 5rem;
		}

		section {
			max-width: 42rem;
			padding: var(--space-8);
		}
	}
</style>
