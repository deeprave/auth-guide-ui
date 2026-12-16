# Proposed capability changes

## Added: Mobile-first styling foundation

The application SHALL provide reusable native-CSS values for light and dark colours, typography, spacing, borders and responsive page layout. The initial theme SHALL follow the system colour preference. Layout conventions SHALL start with narrow screens and progressively adapt to wider screens. Text SHALL be readable against its background and included interactive elements SHALL expose visible keyboard focus.

#### Scenarios

- Given a narrow or wide viewport, when a page uses the foundation, then its content remains readable and fits the viewport.
- Given a light or dark system preference, when a page uses the foundation, then it renders with the matching palette.
- Given keyboard navigation, when an included interactive element receives focus, then its focus is visible.

Source: `add-styling-basics` requirements and design.
