# Add styling basics

## Problem

The application currently renders the default SvelteKit welcome page and has no shared visual foundation. Future pages need a consistent starting point for colour, typography, spacing and layout without committing the project to a large component library.

## Outcome

Establish a minimal native-CSS foundation for the SvelteKit application and choose a coherent visual direction. Define light and dark colour palettes, typography and sizing, a spacing scale, layout and grid conventions, and border treatments. Follow the system colour preference initially. Apply the foundation to a simple representative page or existing scaffold so the choices can be seen and evaluated.

## Scope and boundaries

- Make shared styling available through the application layout and keep page-specific styling compatible with Svelte's component-scoped styles.
- Choose actual values and demonstrate how the basic conventions work together at narrow and wide viewport sizes.
- Use a mobile-first design: establish the narrow-screen layout first and progressively adapt it for wider screens. Provide readable colour contrast, legible text and visible keyboard focus.
- Keep the foundation small and easy to adjust. The roadmap anticipates native CSS; no CSS framework or component library is required.
- This change does not implement login, account management, application navigation or a comprehensive component system.

## Decisions for design

The particular light and dark palettes, fonts, sizes, spacing values and visual character remain to be selected and shown to the user during design. Decide how to represent reusable values and the minimal representative content without implying that the final product layout is settled.

## Verification direction

Inspect the representative page at mobile and desktop widths, including keyboard focus and text contrast, and run the relevant project quality checks. Avoid tests that merely assert CSS implementation details.
