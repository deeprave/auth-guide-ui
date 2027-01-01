# Requirements: Upgrade to Vite+

## Acceptance criteria

- Adopt Vite+ for the repository's applicable JavaScript and TypeScript development workflows, including the SvelteKit application and an assessed, appropriate arrangement for the nested secrets CLI. The delivered result must use the successful migration, not merely document an experiment.
- Replace the separate Vite and Vitest workflows with their Vite+ equivalents, and adopt Oxlint and Oxfmt for linting and formatting in place of the current Prettier workflow. Assess and integrate applicable Vite+ tooling for type checking, task execution, and dependency management. Record relevant choices and any unsupported or deliberately unused capabilities.
- Keep application routes, browser authentication and session handling, local provider integration, HTTPS development support, and secrets CLI behaviour working through their existing public interfaces.
- Preserve effective Svelte and TypeScript checking, including TypeScript 7 and Svelte component diagnostics. Compare the new lint and formatting coverage with the current workflows; identify and obtain a disposition for any material loss of checking or support instead of silently assuming equivalence.
- Provide repeatable clean installation and documented local commands for development, verification and production builds. Update project guidance, relevant scripts and lockfiles to match the adopted tooling, including any intentionally changed formatting or ignore behaviour.
- Update local hooks and GitHub Actions to run the applicable new workflows while retaining necessary browser, provider, nested CLI, Python, security and build checks. Assess and document project-local and global CLI, runtime and package-manager setup, including their effects on local development and CI.
- Verify the migration with clean installation, static checks, unit and browser tests, production build, applicable isolated provider integration and nested CLI checks. Demonstrate that local and CI workflows run the intended checks, and document any verification limitations.
