# Delivery

Use shared-upstream branch-and-pull-request delivery to GitHub remote `origin`, targeting `main`.

Use these branch prefixes:

- `feature/` for most change specs.
- `bugfix/` for bugfix specs.
- `refactor/` for refactor specs.
- `docs/` for documentation.
- `chore/` for usually functional changes.
- `release/` for release activities.

Include the linked GitHub issue number in branch names where applicable, for example `feature/42-account-listing`. Use concise, imperative Conventional Commit titles aligned to the work type.

Every pull request requires the configured local quality gates. Tests run before commit while fast, otherwise before push; the production build runs before push. Betterleaks runs locally before push and is not required in CI. CI runs code tests and the production build when configured.

The pull-request template has Summary, Changes, Impact, and Notes sections. Keep them concise and descriptive of behaviour. Do not include test statistics, routine verification reports, detailed filenames or line numbers, implementation-detail inventories, bragging, or `Co-authored-by` trailers.

Use regular merge commits only: never squash or rebase merge. During `commit`, explicit user authorisation permits the full delivery sequence: create or update the delivery branch, commit scoped changes, push, and create or update the GitHub pull request.

After final user-approved triage decisions, agents may reply to GitHub review comments during `commit`. During `complete`, agents may resolve corresponding threads unless the reviewer already resolved them. `complete` pushes the final Specle archive/capabilities finalisation commit and requests auto-merge when required gates and review are satisfied.

Tracked `.specle/` specifications, lifecycle artifacts, capabilities, and archives are delivered with their governing work. Ignored local state remains local. Use `syncspecs` when a definition needs to be committed, pushed, and merged before it can safely be addressed from another session or worktree.

Existing GitLab issue and merge-request references are historical delivery evidence. Do not rewrite or infer their GitHub equivalents; transition active GitLab-linked work only when directed, preserving its recorded history.

The `origin` remote previously referred to GitLab and is now GitHub; `gitlab` identifies the former remote. A historical delivery record naming `origin` must not be treated as evidence of a GitHub delivery. Check its recorded URL and transition the record only when directed.
