# Tasks: refine commit CI

- [x] 1. Establish CI scheduling baselines.
  - [x] 1.1 Confirm the current GitLab quality, build, and scanner job rules.
  - [x] 1.2 Define the all-Specle routing condition and the applicable merge
        request and default-branch diff bases.

- [x] 2. Route Node work through a dynamic child pipeline.
  - [x] 2.1 Add a routing script and parent job that generate the appropriate
        child configuration from the complete changed-file set.
  - [x] 2.2 Move the existing Node quality and build jobs into the full child
        configuration and provide a lightweight successful child configuration.
  - [x] 2.3 Retain parent pipeline availability and security scanner scheduling,
        and remove the obsolete path-rule aliases and configuration assertion.

- [x] 3. Verify the refactor.
  - [x] 3.1 Locally lint and trial-run all-Specle, mixed, and non-Specle
        changed-file sets without adding formal CI tests.
  - [x] 3.2 Run the documented local quality gates.

- [ ] 4. Allow generated child pipelines to run from merge-request parents.
  - [x] 4.1 Add child-level workflow rules to both generated configurations.
  - [ ] 4.2 Validate the correction locally and through the delivery merge
        request pipeline.
