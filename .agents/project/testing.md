# Testing

Test observable behaviour through public interfaces. Respect encapsulation: do not reach into implementation details or write tests solely to increase coverage. There is no numeric coverage target.

Use focused TDD for behaviour changes. Unit tests use Vitest and are colocated in `src/`. Integration tests use the isolated local auth-guide provider. Prefer package scripts for checks: `npm run check`, `npm run lint`, `npm test`, and `npm run build`.

Local hooks run formatting, linting, and Svelte/TypeScript checks before commit. Run code tests before commit while they remain fast; otherwise run them before push. Build before push. Betterleaks runs locally before push and is not a CI requirement.

GitHub Actions runs the Node, browser, keyring, SMTP receiver and isolated provider checks, the production build, CodeQL and Actions-lock verification. The `Verify` job requires every applicable check to pass.
