---
specle_managed: true
specle_version: "0.2.0"
name: specle
specle_group: Reference
description: >-
  Describe the installed Specle workflow and skill inventory.
usage: >-
  Use when a user asks what Specle does, which skills are available, what a skill does, or where to begin.
---

# Describe Specle

Produce a read-only presentation of the installed Specle skill index and workflow. Do not update changes, context, source files, or the index.

## Workflow

1. Read the installed Specle skill-index resource. For a filesystem installation it is `<skills-location>/specle/index.json`; another provider, such as MCP, may expose the same logical resource by URI.
2. If the index is unavailable, explain that the installed Specle distribution must be initialised, updated, or indexed; do not scan arbitrary skill directories as a fallback.
3. Read each group's `name`, then each indexed skill's `name`, `description`, and `usage`.
4. For a named skill request such as `specle syncspecs`, locate that exact name in the index and read its installed `SKILL.md` through the same provider. Describe its purpose, invocation, supported modes and options from that guidance, including `preview` for `syncspecs`. Do not invoke the named skill or change state. If the name or guidance is unavailable, report that instead of guessing.
5. For the workflow overview, present the following Mermaid diagram alongside concise, grouped skill descriptions in index order. Check the installed lifecycle guidance and declarations when explaining kind-specific paths; the diagram shows the normal change path and the review loop, not a universal route for every kind.

```mermaid
flowchart LR
    defined[defined] -->|activate, estimate| estimated[estimated]
    estimated -->|design M/L/XL| designed[designed]
    estimated -->|tasks S| planned[planned]
    designed -->|tasks| planned
    planned -->|distil| distilled[distilled]
    distilled -->|build| building[building]
    building -->|verify| verified[verified]
    verified -->|review passes| approved[approved]
    verified -->|review finds issues| findings[review-findings]
    findings -->|triage| triaged[triaged]
    triaged -->|resolve and revise| planned
    triaged -->|resolve, no follow-up| approved
    approved -->|commit| committed[committed]
    committed -->|complete| complete[complete]
    committed -->|triage feedback| triaged
```

For other navigation requests, use concise descriptions, include usage when the user asks which skill to choose or how one applies, and include both when useful. Do not describe a skill as a slash command or list skills absent from the index.

Keep the result concise: this is a navigation aid, not a replacement for reading the selected
skill before using it.
