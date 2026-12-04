# Work tracking

Specle is the canonical system for requirements, lifecycle, verification, and delivery evidence. GitLab Issues provide optional visibility and collaboration; they do not duplicate Specle’s detailed tasks or lifecycle state.

GitLab-originated work is imported into a defined Specle change as a source. Specle-originated work may publish a linked GitLab Issue as a destination. Preserve source and destination relationships in the change’s `tracker-links.json` through the `track` skill.

After a normal change is activated and before estimate, design, tasks, or build, use `track` to create a destination GitLab Issue when one is warranted. Create one for roadmap work, cross-cutting work, externally relevant bugs, or work likely to need discussion. Small internal cleanups may remain Specle-only.

Before `build`, request confirmation that an active `change` spec is linked to GitLab. Normally that means publishing its destination issue. When an applicable GitLab Issue is already assigned, link it instead of creating a duplicate.

GitLab assignees indicate human accountability only; never represent an automated agent as accountable. Creating or updating a GitLab destination requires explicit user authorisation for that external write.
