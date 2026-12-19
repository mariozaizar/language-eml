# Accessibility

We're committed to providing an accessible, inclusive experience for all users and contributors, following [GitHub's accessibility best practices](https://accessibility.github.com/) and [WCAG 2.1](https://www.w3.org/TR/WCAG21/) principles wherever applicable to an editor syntax package and plugin.

## Editor & UI Accessibility

- **Theme-Aware Contrast**: Syntax highlighting uses standard TextMate/Pulsar scope selectors, and hover preview tooltips (`styles/language-eml.less`) inherit Pulsar/Atom UI theme variables (`@tool-panel-background-color`, `@text-color`, `@text-color-info`, `@base-border-color`) so contrast adapts automatically across light, dark, and high-contrast themes.
- **Keyboard & Motion Control**: All email commands are reachable via the Command Palette and keyboard shortcuts (`Ctrl+Alt+1` through `Ctrl+Alt+4`). Hover overlays can be dismissed immediately with `Escape` and disabled completely via the `language-eml.hoverPreviewsEnabled` setting.
- **Documentation & Promotional Site**: Repository Markdown uses logical heading hierarchies (`#`, `##`, `###`), and the GitHub Pages site (`docs/`) provides semantic landmarks, `aria-label` / `aria-live` attributes, keyboard-accessible `<dialog>` controls, and automatic OS `prefers-color-scheme` support.

## Feedback & Reporting Accessibility Issues

If you encounter an accessibility barrier—such as poor contrast in hover popups, missing keyboard alternatives, unclear documentation structure, or missing alt text—please let us know:

- Open an issue using our [Bug report](https://github.com/mariozaizar/language-eml/issues/new?template=bug_report.yml) or [Feature request](https://github.com/mariozaizar/language-eml/issues/new?template=feature_request.yml) form.
- Include your operating system, Pulsar/Atom version, active UI/syntax theme, and any assistive technology you use so we can reproduce and address the issue accurately.
