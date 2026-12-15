# Design tokens (`apps/web`)

This file **records the existing design system** of the chat UI. It was
added at stage 1.5 of the monorepo plan to fix the current tokens in one
place for design reviews (`web-design-guidelines` skill). It is not a
redesign: the existing upstream UI keeps its look, and new surfaces
(file-type previews/icons at stages 2–3, the login page at stage 5) must
build on these tokens instead of inventing a parallel palette.

## Sources of truth in code

| Token area                                                              | File                                                               |
| ----------------------------------------------------------------------- | ------------------------------------------------------------------ |
| shadcn/ui setup (style `default`, base color `slate`, CSS variables on) | `components.json`                                                  |
| Color variables (light + dark), spacing, font variables                 | `src/app/globals.css` (`:root` and `.dark`)                        |
| Tailwind theme: font sizes, mono font, radius, brand/status utilities   | `tailwind.config.mjs`                                              |
| Radix color scales imported by the Tailwind config                      | `@radix-ui/colors` (`slate`, `mauve`, `violet`, `green`, `blackA`) |
| shadcn primitives                                                       | `src/components/ui`                                                |

## Current tokens (do not drift)

- **Base color:** slate (shadcn `baseColor: "slate"`, `cssVariables: true`),
  surfaced through `hsl(var(--…))` variables: `--background`, `--foreground`,
  `--primary`, `--primary-foreground`, `--border`, `--input`, `--ring`,
  `--muted`, `--accent`, `--card`, `--popover`, `--sidebar`, `--chart-*`.
- **App-specific semantic colors** (light theme, from `globals.css`):
  text primary `#111827`, secondary `#6b7280`, tertiary `#9ca3af`;
  background `#f9f9f9`, surface `#f9fafb`, border `#e5e7eb` /
  light `#f3f4f6`; user-message bubble `#076699` on `#e8f4f8`;
  success `#10b981`, warning `#f59e0b`, error `#ef4444`.
- **Dark theme** is class-based (`darkMode: ["class", '[data-joy-color-scheme="dark"]']`
  in `tailwind.config.mjs`; variables under `.dark` in `globals.css`).
  Dark primary accent is teal `#2dd4bf`. New surfaces must define dark
  variants alongside light ones.
- **Typography:** system sans stack (`--font-family-base`:
  `-apple-system, "Segoe UI", Roboto, …`); mono stack in the Tailwind
  config (`"Fira Code", ui-monospace, …`). Extended sizes: `xxs` 12/18,
  `xs` 13/18, `sm` 14/20, `base` 16/24, `lg` 18/28 (tracking-tight);
  display utilities `.display-sm` … `.display-2xl` and `.caps-label-*`
  are defined in `tailwind.config.mjs`.
- **Radius:** `lg` maps to `var(--radius)`; `md`/`sm`/`xs` derive from it.
- **Spacing variables:** `--spacing-xs` 0.25rem through `--spacing-2xl` 3rem.
- **Focus:** inputs/textareas/selects have focus box-shadow removed in
  `globals.css`; global outline color is `hsl(var(--primary))`. Keep a
  visible focus indicator on new interactive elements.

## Rules for new surfaces

1. Use the variables/utilities above (`bg-background`, `text-primary`,
   `border-border`, shadcn primitives) — no hardcoded hex in components.
2. Define both light and dark values when adding a semantic color.
3. Before submitting UI changes at stages 2, 3 and 5, run the
   `web-design-guidelines` review against this file and a rendered
   screenshot (`next-dev-loop` for the runtime check).
4. Restyling existing upstream screens to a new palette is out of scope
   without a separate owner decision (see `docs/upstream-sync.md` at the
   monorepo root).
