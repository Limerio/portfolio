import { readFileSync, writeFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { parse } from 'yaml';

type Type = Partial<
  Record<'fontSize' | 'fontWeight' | 'lineHeight' | 'letterSpacing', string | number>
>;
type Scale = Record<string, string>;

export interface DesignSystem {
  fonts: Scale;
  colors: Record<string, Scale> & { light: Scale; dark: Scale };
  typography: Record<string, Type> & {
    compact: Record<string, Type>;
    ja: Record<string, Type>;
  };
  rounded: Scale;
  elevation: Record<string, { offset: string; light: string; dark: string }>;
  motion: Record<string, { duration: string; timingFunction: string }>;
  componentFolders: string[];
}

const TYPE_VARIABLES = {
  fontSize: '',
  fontWeight: '--font-weight',
  lineHeight: '--line-height',
  letterSpacing: '--letter-spacing',
} as const;

export function parseDesign(source: string): DesignSystem {
  const frontMatter = /^---\n([\s\S]*?)\n---\n/.exec(source)?.[1];
  if (!frontMatter) throw new Error('DESIGN.md has no YAML front matter');
  return parse(frontMatter) as DesignSystem;
}

export function resolveColor(system: DesignSystem, value: string): string {
  const path = /^\{colors\.([\w-]+)\.([\w-]+)\}$/.exec(value);
  if (!path) return value;
  const color = system.colors[path[1]!]?.[path[2]!];
  if (!color) throw new Error(`DESIGN.md: ${value} does not exist`);
  return color;
}

/** The type styles, without the `compact` and `ja` override groups. */
export function typeStyles(system: DesignSystem): [string, Type][] {
  const { compact: _compact, ja: _ja, ...styles } = system.typography;
  return Object.entries(styles) as [string, Type][];
}

function typeLines(styles: [string, Type][]): string[] {
  return styles.flatMap(([name, style]) =>
    Object.entries(TYPE_VARIABLES).flatMap(([key, suffix]) => {
      const value = style[key as keyof Type];
      if (value === undefined) return [];
      const size = key === 'fontSize' ? `${Number.parseFloat(String(value)) / 16}rem` : value;
      return [`--text-${name}${suffix}: ${size};`];
    }),
  );
}

export function generateTheme(system: DesignSystem): string {
  const { light, dark } = system.colors;
  const roles = Object.keys(light);
  const unmatched = [
    ...roles.filter(role => !dark[role]),
    ...Object.keys(dark).filter(role => !light[role]),
  ];
  if (unmatched.length) throw new Error(`DESIGN.md: roles missing a mode: ${unmatched.join(', ')}`);

  const theme = [
    // Only tokens from DESIGN.md exist: Tailwind's own scales are switched off.
    ...['color', 'text', 'font-weight', 'tracking', 'leading', 'radius', 'shadow', 'ease'].map(
      namespace => `--${namespace}-*: initial;`,
    ),
    ...Object.entries(system.fonts).map(([name, stack]) => `--font-${name}: ${stack};`),
    ...roles.map(
      role =>
        `--color-${role}: light-dark(${resolveColor(system, light[role]!)}, ${resolveColor(system, dark[role]!)});`,
    ),
    ...typeLines(typeStyles(system)),
    ...Object.entries(system.rounded).map(([name, value]) => `--radius-${name}: ${value};`),
    ...Object.entries(system.elevation).map(
      ([name, shadow]) =>
        `--shadow-${name}: ${shadow.offset} light-dark(${shadow.light}, ${shadow.dark});`,
    ),
    ...Object.entries(system.motion).flatMap(([name, motion]) => [
      `--transition-duration-${name}: ${motion.duration};`,
      `--ease-${name}: ${motion.timingFunction};`,
    ]),
  ];
  const indent = (lines: string[], by: string) => lines.map(line => by + line).join('\n');

  return `/* Generated from DESIGN.md by scripts/ds-theme.ts. Do not edit. */
@theme static {
${indent(theme, '  ')}
}

@layer base {
  :root {
    color-scheme: light dark;
  }

  @media (width < 40rem) {
    :root {
${indent(typeLines(Object.entries(system.typography.compact)), '      ')}
    }
  }

  :lang(ja) {
${indent(typeLines(Object.entries(system.typography.ja)), '    ')}
  }
}
`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const root = new URL('../', import.meta.url);
  const system = parseDesign(readFileSync(new URL('DESIGN.md', root), 'utf8'));
  writeFileSync(new URL('src/styles/theme.css', root), generateTheme(system));
}
