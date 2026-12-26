---
version: alpha
name: Limerio
description: A developer's journey, told as a story that reads itself.
omitted:
  - section: spacing
    reason: Uses the default Tailwind spacing scale.
  - section: components
    reason: Rules live beside each component in its .meta.ts file.
fonts:
  sans: "'Geist Variable', 'Noto Sans JP Variable', 'Hiragino Sans', sans-serif"
colors:
  sand:
    0: '#fffdf8'
    50: '#f7f5ef'
    75: '#f4efe4'
    100: '#ebe7dc'
    200: '#dcd7cb'
    300: '#b9b0a0'
    500: '#857e71'
    600: '#665f55'
    800: '#35322b'
    850: '#1e1c17'
    900: '#181612'
    950: '#11100d'
    1000: '#090806'
  vermilion:
    400: '#ff8f66'
    600: '#b3401c'
  light:
    surface-page: '{colors.sand.50}'
    surface-raised: '{colors.sand.0}'
    surface-sunken: '{colors.sand.100}'
    content-primary: '{colors.sand.900}'
    content-secondary: '{colors.sand.600}'
    content-on-action: '{colors.sand.50}'
    line: '{colors.sand.200}'
    line-strong: '{colors.sand.500}'
    accent: '{colors.vermilion.600}'
    action: '{colors.sand.900}'
    action-hover: '{colors.sand.800}'
  dark:
    surface-page: '{colors.sand.950}'
    surface-raised: '{colors.sand.850}'
    surface-sunken: '{colors.sand.1000}'
    content-primary: '{colors.sand.75}'
    content-secondary: '{colors.sand.300}'
    content-on-action: '{colors.sand.950}'
    line: '{colors.sand.800}'
    line-strong: '{colors.sand.500}'
    accent: '{colors.vermilion.400}'
    action: '{colors.sand.75}'
    action-hover: '{colors.sand.0}'
typography:
  display: { fontSize: 80px, fontWeight: 600, lineHeight: 1, letterSpacing: -0.055em }
  title: { fontSize: 44px, fontWeight: 600, lineHeight: 1.1, letterSpacing: -0.04em }
  story: { fontSize: 26px, fontWeight: 400, lineHeight: 1.5, letterSpacing: -0.01em }
  body: { fontSize: 16px, fontWeight: 400, lineHeight: 1.6, letterSpacing: 0em }
  label: { fontSize: 14px, fontWeight: 500, lineHeight: 1.5, letterSpacing: 0em }
  caption: { fontSize: 14px, fontWeight: 400, lineHeight: 1.5, letterSpacing: 0em }
  compact:
    display: { fontSize: 56px }
    title: { fontSize: 32px }
    story: { fontSize: 21px }
  ja:
    display: { lineHeight: 1.2, letterSpacing: 0em }
    title: { lineHeight: 1.35, letterSpacing: 0em }
    story: { lineHeight: 1.8, letterSpacing: 0em }
    body: { lineHeight: 1.85 }
    label: { lineHeight: 1.65 }
    caption: { lineHeight: 1.65 }
rounded:
  pill: 9999px
  panel: 20px
  inset: 12px
  avatar: 32px
elevation:
  float: { offset: 0 18px 55px, light: 'rgb(24 22 18 / 0.08)', dark: 'rgb(0 0 0 / 0.32)' }
motion:
  press: { duration: 120ms, timingFunction: 'cubic-bezier(0.23, 1, 0.32, 1)' }
  phrase: { duration: 240ms, timingFunction: ease }
componentFolders:
  - src/components/ui
---

# Limerio

Edit the front matter, then run `pnpm ds:theme` to regenerate `src/styles/theme.css`. See the result at `/kitchen-sink` in dev. Components use roles, never the `sand` or `vermilion` scales, and never `dark:` overrides.

## Overview

A quiet page where the words are the interface. Warm paper, near-black ink, one colour that marks where you are in the story.

## Colors

- **surface-page**: The page itself.
  - Use: Behind the story and every full page.
- **surface-raised**: Something resting on the page.
  - Use: Chapter panels, the playback bar, the language switch.
- **surface-sunken**: A well inside a raised surface.
  - Use: The project list inside a chapter panel.
- **content-primary**: Text that has been read, and headings.
  - Use: Titles, names, phrases already read.
- **content-secondary**: Supporting text, and phrases still to come.
  - Use: Dates, labels, intros, upcoming phrases.
- **content-on-action**: Text on an `action` fill.
  - Use: The Play label, the selected language.
- **line**: Hairlines that separate.
  - Use: Panel edges, dividers.
- **line-strong**: Edges a control needs to be seen.
  - Use: Outlined controls. Passes 3:1 on every surface.
- **accent**: You are here.
  - Use: The phrase being read, playback progress, the focus ring.
  - Avoid: Selected options. Vermilion only ever means your place in the story, use `action`.
- **action**: The strongest fill, for the main button and for what is selected.
  - Use: Play and pause, and the selected option in a control.
- **action-hover**: The same fill, hovered.
  - Use: Hover only.

The neighbouring `sand` steps (50 and 75; 850, 900 and 950) are close on purpose. Don't merge them.

## Typography

Geist sets Latin text and Noto Sans JP sets Japanese. Japanese gets looser lines and no negative tracking. `compact` sizes apply below 640px.

- **display**: The name.
  - Use: "Limerio", once per page.
- **title**: Headings.
  - Use: Chapter and section headings.
- **story**: The narration.
  - Use: Phrases that are read one at a time.
- **body**: Everything else you read.
  - Use: Intros, tool lists, project names.
- **label**: Short text that names or does something, heavier than `caption`.
  - Use: Links, button text, the job title above the name.
- **caption**: Quiet details.
  - Use: Dates, panel headings, the speed value.

Weight, line height and tracking come with the style. Never set them separately.

## Layout

Default Tailwind spacing. The story column stays under 65 characters.

## Elevation & Depth

- **float**: Lifts something off the page.
  - Use: The playback bar, the language switch, the avatar.

## Shapes

- **pill**: Fully round.
  - Use: Controls that stand alone, like the language switch.
- **panel**: Large containers.
  - Use: Chapter panels, the playback bar.
- **inset**: Sits 8px inside a `panel`, so the corners stay parallel.
  - Use: The project list, the Play button.
- **avatar**: The portrait's own corner.
  - Use: The avatar only.

## Motion

- **press**: A control reacting to a hover or press.
  - Use: Buttons, links.
- **phrase**: The accent moving from one phrase to the next.
  - Use: Phrases in the story.

## Components

Reusable components live in `src/components/ui`. Each one has a `.meta.ts` beside it that says when not to use it, what callers may restyle, and shows one correct call. Every one also appears on `/kitchen-sink`.

`pnpm ds:validate` checks all of this. It reads its rules from this file and the `.meta.ts` files.
