<script lang="ts">
	import { onMount } from 'svelte';
	import { goto } from '$app/navigation';
	import { resolve } from '$app/paths';

	onMount(() => {
		void goto(resolve('/login'), { replace: true });
	});
</script>

<svelte:head>
	<title>auth-guide UI</title>
</svelte:head>
<main><p>Loading…</p></main>
