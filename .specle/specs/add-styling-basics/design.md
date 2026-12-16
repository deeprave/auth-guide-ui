# Design: Mobile-first styling basics

## Overview

Add a small shared native-CSS foundation through the root SvelteKit layout. It defines semantic values for colour, typography, spacing, borders and layout. The representative home page demonstrates these values without implementing the eventual navigation or account journeys.

## Visual direction

Use a calm interface with magenta-tinted surfaces and a restrained blue accent. Proposed initial values:

| Role            | Light     | Dark      |
| --------------- | --------- | --------- |
| Page background | `#f7f9fc` | `#111827` |
| Surface         | `#f5d6e8` | `#49213f` |
| Main text       | `#172033` | `#f3f4f6` |
| Secondary text  | `#475569` | `#cbd5e1` |
| Accent / link   | `#1d4ed8` | `#93c5fd` |
| Border          | `#cbd5e1` | `#475569` |

Use the system sans-serif font stack to avoid external font dependencies. Start with a 16px equivalent base size, a compact shared type scale exposed as reusable CSS custom properties and used by the representative page, a spacing scale based on 4px increments, and modest border radii. Validate text and focus contrast against their actual backgrounds; adjust values if needed.

## Architecture and responsive behaviour

Import one shared stylesheet from `src/routes/+layout.svelte`. Use semantic CSS custom properties, with light values at the root and dark values under `prefers-color-scheme: dark`. Follow the system preference initially; a user-controlled theme switch and persistence are outside this change. Set `color-scheme` appropriately for native controls.

Start with a single-column layout and comfortable inline padding for narrow screens. Use a centred, bounded content width and progressively add grid columns and larger spacing at wider viewports where the content needs them. Provide consistent visible `:focus-visible` styling and avoid horizontal overflow. Keep page-specific rules in their Svelte component.

## Representative page and documentation

Replace the scaffold welcome copy with a concise, honest project introduction and a small visual demonstration of the foundation. Avoid fictitious user data, inactive controls or implementation explanations in the page. Document the selected tokens, mobile-first approach and theme selection for future contributors.

## Verification and capability impact

Review the page at narrow and wide widths in both colour schemes, check visible keyboard focus and contrast, and run the existing lint, check, test and build commands. No tests that inspect CSS internals are required.

**Added capability:** shared mobile-first styling foundation. Existing provider and secrets capabilities are unaffected.
