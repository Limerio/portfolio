/**
 * Checks UI code against DESIGN.md and each component's .meta.ts. No token or component is named
 * here: to change a rule, change those files.
 *
 *   node scripts/ds-validate.ts          whole codebase, shrinks the baseline as errors get fixed
 *   node scripts/ds-validate.ts --hook   after an agent edit, reads the hook's JSON from stdin
 */
import { spawnSync } from 'node:child_process';
import { existsSync, globSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { compile } from 'tailwindcss';
import type { ComponentMeta } from '../src/components/component-meta.ts';
import { generateTheme, parseDesign, resolveColor } from './ds-theme.ts';

const ROOT = fileURLToPath(new URL('../', import.meta.url));
const THEME = 'src/styles/theme.css';
const BASELINE = 'ds-baseline.json';
const KITCHEN_SINK = 'src/kitchen-sink';
const UI_CODE = /^src\/.*\.(astro|css|ts)$/;

interface Finding {
  file: string;
  line: number;
  rule: string;
  /** The offending source text, so the baseline survives moved lines. */
  text: string;
  message: string;
}

const read = (file: string) => readFileSync(path.join(ROOT, file), 'utf8');
const list = (pattern: string) =>
  globSync(pattern, { cwd: ROOT }).map(file => file.split(path.sep).join('/'));

// ---------------------------------------------------------------- the system

const system = parseDesign(read('DESIGN.md'));
const theme = generateTheme(system);
const roles = Object.keys(system.colors.light);

interface Component {
  meta: ComponentMeta;
  file: string;
}

const componentFiles = system.componentFolders.flatMap(folder => list(`${folder}/*.astro`));
const components = new Map<string, Component>();
for (const file of componentFiles) {
  const metaFile = file.replace(/\.astro$/, '.meta.ts');
  if (!existsSync(path.join(ROOT, metaFile))) continue;
  const module = (await import(pathToFileURL(path.join(ROOT, metaFile)).href)) as {
    meta: ComponentMeta;
  };
  components.set(path.basename(file, '.astro'), { meta: module.meta, file });
}

const tailwindTheme = readFileSync(
  createRequire(import.meta.url).resolve('tailwindcss/theme.css'),
  'utf8',
);
const tailwind = await compile(`${tailwindTheme}\n${theme}\n@tailwind utilities;`);
let compiled = tailwind.build([]);
const known = new Map<string, boolean>();

/** Asks Tailwind itself, with only our tokens loaded, whether a class produces any CSS. */
function producesCss(candidate: string): boolean {
  let result = known.get(candidate);
  if (result === undefined) {
    const next = tailwind.build([candidate]);
    result = next !== compiled;
    compiled = next;
    known.set(candidate, result);
  }
  return result;
}

/** Utilities Tailwind accepts with any number, where the system has named steps instead. */
const NAMED_STEPS: [RegExp, string[]][] = [
  [/^rounded(?:-(?:[trbl]|[se]|[tb][lr]|[se][se]))?(?:-(.+))?$/, Object.keys(system.rounded)],
  [/^duration-(.+)$/, Object.keys(system.motion)],
  [/^leading-(.+)$/, []],
];

// ---------------------------------------------------------------- colors

const COLORS =
  /(?<!href=["'`])#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b|\b(?:rgba?|hsla?|hwb|oklch|oklab|lch|lab)\(\s*[\d.][^)]*\)/gi;

function toOklch(hex: string): [number, number, number] {
  const digits = hex.slice(1);
  const full = digits.length < 6 ? [...digits].map(d => d + d).join('') : digits;
  const [r, g, b] = [0, 2, 4].map(at => {
    const value = Number.parseInt(full.slice(at, at + 2), 16) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  }) as [number, number, number];
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  const A = 1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s;
  const B = 0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s;
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    Math.hypot(A, B),
    (Math.atan2(B, A) * 180) / Math.PI,
  ];
}

function isClose(a: string, b: string): boolean {
  const [l1, c1, h1] = toOklch(a);
  const [l2, c2, h2] = toOklch(b);
  const hue = Math.abs(((h1 - h2 + 540) % 360) - 180);
  const gray = c1 < 0.02 && c2 < 0.02;
  return Math.abs(l1 - l2) <= 0.02 && Math.abs(c1 - c2) <= 0.02 && (gray || hue <= 10);
}

function suggestRole(color: string): string {
  if (color.startsWith('#')) {
    const matching = (test: (value: string) => boolean) =>
      roles.filter(role =>
        [system.colors.light, system.colors.dark].some(mode =>
          test(resolveColor(system, mode[role]!)),
        ),
      );
    const exact = matching(value => value === color.toLowerCase());
    const matches = exact.length ? exact : matching(value => isClose(value, color));
    if (matches.length === 1) return `It matches ${matches[0]}, use that role.`;
    if (matches.length) return `It matches ${matches.join(', ')}. Choose by job in DESIGN.md.`;
  }
  return 'Choose a role by its job in DESIGN.md.';
}

// ---------------------------------------------------------------- reading .astro files

interface Tag {
  name: string;
  at: number;
  end: number;
  attributes: Map<string, { value: string; at: number }>;
}

/** Index just past the bracket or quote that opens at `at`. */
function skip(source: string, at: number): number {
  const open = source[at]!;
  if (`"'\``.includes(open)) {
    for (let i = at + 1; i < source.length; i++) {
      if (source[i] === '\\') i++;
      else if (source[i] === open) return i + 1;
      else if (open === '`' && source.startsWith('${', i)) i = skip(source, i + 1) - 1;
    }
    return source.length;
  }
  for (let i = at + 1; i < source.length; i++) {
    if (source[i] === '}') return i + 1;
    if (`"'\`{`.includes(source[i]!)) i = skip(source, i) - 1;
  }
  return source.length;
}

function parseTags(markup: string): Tag[] {
  const tags: Tag[] = [];
  for (const match of markup.matchAll(/<([A-Za-z][\w.-]*)(?=[\s/>])/g)) {
    const attributes: Tag['attributes'] = new Map();
    let i = match.index + match[0].length;
    while (i < markup.length && markup[i] !== '>') {
      const name = /^[^\s=>/{}]+/.exec(markup.slice(i, i + 80))?.[0];
      if (markup[i] === '{') i = skip(markup, i);
      else if (!name) i++;
      else {
        i += name.length;
        if (markup[i] !== '=') continue;
        const at = i + 1;
        i = `"'\`{`.includes(markup[at]!) ? skip(markup, at) : at + 1;
        attributes.set(name, { value: markup.slice(at, i), at });
      }
    }
    tags.push({ name: match[1]!, at: match.index, end: i + 1, attributes });
  }
  return tags;
}

/** Every string literal in a piece of code, except ones being compared against. */
function* strings(code: string, offset: number): Generator<{ value: string; at: number }> {
  for (let i = 0; i < code.length; i++) {
    if (code.startsWith('//', i) && code[i - 1] !== ':') i = code.indexOf('\n', i) >>> 0;
    else if (code.startsWith('/*', i)) i = code.indexOf('*/', i) >>> 0;
    else if (`"'\``.includes(code[i]!)) {
      const end = skip(code, i);
      if (!/[!=]==?\s*$/.test(code.slice(0, i))) {
        yield { value: code.slice(i + 1, end - 1), at: offset + i + 1 };
      }
      i = end - 1;
    }
  }
}

const blank = (text: string) => text.replaceAll(/[^\n]/g, ' ');

// ---------------------------------------------------------------- checks

function checkFile(file: string): Finding[] {
  const source = read(file);
  const findings: Finding[] = [];
  const report = (at: number, rule: string, text: string, message: string) => {
    findings.push({ file, line: source.slice(0, at).split('\n').length, rule, text, message });
  };

  for (const match of source.matchAll(COLORS)) {
    report(match.index, 'raw-color', match[0], `Raw color. ${suggestRole(match[0])}`);
  }
  for (const match of source.matchAll(
    /var\((--(?:color|text|radius|shadow|ease|transition-duration|font)-[\w-]+)/g,
  )) {
    if (!theme.includes(`${match[1]}:`)) {
      report(match.index, 'unknown-token', match[1]!, 'Not a token in DESIGN.md. Use one that is.');
    }
  }
  if (!file.endsWith('.astro')) return findings;

  const inSystem = system.componentFolders.some(folder => file.startsWith(`${folder}/`));
  const frontmatter = /^---\n[\s\S]*?\n---/.exec(source)?.[0] ?? '';
  const markup = source
    .replace(frontmatter, blank)
    .replaceAll(
      /<(script|style)\b[^>]*>[\s\S]*?<\/\1>|<!--[\s\S]*?-->|\{\s*\/\*[\s\S]*?\*\/\s*\}/g,
      blank,
    );

  const checkClasses = (value: string, at: number) => {
    for (const { 0: name, index } of value.matchAll(/[^\s]+/g)) {
      if (name.includes('${') || /^(group|peer)(\/|$)/.test(name)) continue;
      const where = at + index;
      const variants = name.replaceAll(/\[[^\]]*\]|\([^)]*\)/g, m => '_'.repeat(m.length));
      const utility = name.slice(variants.lastIndexOf(':') + 1).replace(/^-|!$/g, '');
      const step = NAMED_STEPS.find(([pattern]) => pattern.test(utility));
      const stepName = step?.[0].exec(utility)?.[1];
      if (/(^|:)dark:/.test(variants)) {
        report(
          where,
          'no-dark-variant',
          name,
          'Roles already switch with the mode. Use a role without dark:.',
        );
      } else if (/-\[/.test(utility) || utility.startsWith('[')) {
        // A raw color in brackets is already reported as one.
        if (!inSystem && utility.search(COLORS) < 0) {
          report(
            where,
            'arbitrary-value',
            name,
            'One-off value. Use a token from DESIGN.md or the default spacing scale.',
          );
        }
      } else if (step && stepName !== 'none' && !step[1].includes(stepName ?? '')) {
        const fix = step[1].length
          ? `Use one of: ${step[1].join(', ')}.`
          : 'It comes with the text style, so remove it.';
        report(where, 'unknown-token', name, `Not a token in DESIGN.md. ${fix}`);
      } else if (!producesCss(name)) {
        report(
          where,
          'unknown-token',
          name,
          'No such class: its token is not in DESIGN.md. Choose one by job there.',
        );
      }
    }
  };

  // Class names kept in frontmatter data, recognized by their prefix.
  const styled =
    /(?:^|:)-?(?:bg|text|border|rounded|shadow|font|tracking|leading|duration|ease|decoration|fill|stroke)-\S/;
  for (const { value, at } of strings(frontmatter, 0)) {
    if (value.split(/\s+/).every(word => styled.test(word))) checkClasses(value, at);
  }

  const imported = new Map<string, Component>();
  for (const match of frontmatter.matchAll(/import\s+(\w+)\s+from\s+['"]([^'"]+)['"]/g)) {
    const target = match[2]!.startsWith('@/')
      ? match[2]!.replace('@/', 'src/')
      : path.posix.join(path.posix.dirname(file), match[2]!);
    const component = [...components.values()].find(entry => entry.file === target);
    if (component) imported.set(match[1]!, component);
  }

  const uses = new Map<string, number>();
  for (const tag of parseTags(markup)) {
    const component = imported.get(tag.name);
    const classes = ['class', 'class:list'].flatMap(name => {
      const attribute = tag.attributes.get(name);
      return attribute ? [...strings(attribute.value, attribute.at)] : [];
    });
    for (const { value, at } of classes) checkClasses(value, at);

    if (!component) {
      const replacement = [...components.values()].find(({ meta }) =>
        meta.replaces.includes(tag.name),
      );
      if (replacement && !inSystem) {
        const { meta } = replacement;
        report(
          tag.at,
          'raw-element',
          `<${tag.name}>`,
          `Use <${meta.component}> instead, like ${meta.example}`,
        );
      }
      continue;
    }

    const { meta } = component;
    const allowed = meta.allowedClasses.map(
      pattern => new RegExp(`^-?${pattern.replaceAll('*', '.+')}$`),
    );
    for (const { value, at } of classes) {
      for (const { 0: name, index } of value.matchAll(/\S+/g)) {
        const utility = name.slice(name.lastIndexOf(':') + 1);
        if (allowed.some(pattern => pattern.test(utility))) continue;
        report(
          at + index,
          'no-restyle',
          `${meta.component} ${name}`,
          `Callers may only add ${meta.allowedClasses.join(', ')}. For more space, wrap it in a layout element. A new look belongs in ${component.file} as a variant.`,
        );
      }
    }

    const style = tag.attributes.get('style');
    if (style) {
      const properties = [...style.value.matchAll(/([\w-]+)\s*:/g)].map(match => match[1]!);
      for (const property of properties.length ? properties : ['style']) {
        if (meta.allowedStyles.includes(property)) continue;
        report(
          style.at,
          'no-restyle',
          `${meta.component} style ${property}`,
          `Inline styles are not accepted here. A new look belongs in ${component.file} as a variant.`,
        );
      }
    }

    const { maxLabelChars, maxPerView } = meta.limits;
    const label = /^[^<{]*(?=<\/)/.exec(markup.slice(tag.end))?.[0].trim();
    if (maxLabelChars && label && [...label].length > maxLabelChars) {
      report(
        tag.at,
        'label-too-long',
        label,
        `${[...label].length} characters. Shorten it to ${maxLabelChars}.`,
      );
    }
    const count = (uses.get(meta.component) ?? 0) + 1;
    uses.set(meta.component, count);
    if (maxPerView && count > maxPerView) {
      report(
        tag.at,
        'too-many-per-view',
        `<${meta.component}>`,
        `Keep ${maxPerView} per view and remove the others.`,
      );
    }
  }
  return findings;
}

function checkTheme(): Finding[] {
  if (existsSync(path.join(ROOT, THEME)) && read(THEME) === theme) return [];
  return [
    {
      file: THEME,
      line: 1,
      rule: 'stale-theme',
      text: THEME,
      message: 'Differs from DESIGN.md. Run pnpm ds:theme.',
    },
  ];
}

function checkComponents(): Finding[] {
  const shown = list(`${KITCHEN_SINK}/*.astro`).map(read).join('\n');
  return componentFiles.flatMap(file => {
    const name = path.basename(file, '.astro');
    const missing = (rule: string, message: string) => ({
      file,
      line: 1,
      rule,
      text: name,
      message,
    });
    return [
      ...(components.has(name) ? [] : [missing('missing-meta', `Add ${name}.meta.ts beside it.`)]),
      ...(shown.includes(`/${path.basename(file)}'`) || shown.includes(`/${path.basename(file)}"`)
        ? []
        : [missing('missing-from-kitchen-sink', `Show it in ${KITCHEN_SINK}/Components.astro.`)]),
    ];
  });
}

// ---------------------------------------------------------------- baseline

type Baseline = Record<string, number>;

const keyOf = (finding: Finding) => `${finding.file} | ${finding.rule} | ${finding.text}`;

/** Splits findings into new ones and what the baseline should hold from now on. */
function compare(findings: Finding[], baseline: Baseline, inScope: (key: string) => boolean) {
  const present: Baseline = {};
  const fresh = findings.filter(finding => {
    const key = keyOf(finding);
    present[key] = (present[key] ?? 0) + 1;
    // A stale theme is always an error, never backlog.
    return finding.rule === 'stale-theme' || present[key] > (baseline[key] ?? 0);
  });
  const next = Object.fromEntries(
    Object.entries(baseline)
      .map(
        ([key, count]) => [key, inScope(key) ? Math.min(count, present[key] ?? 0) : count] as const,
      )
      .filter(([, count]) => count > 0),
  );
  return { fresh, next };
}

// ---------------------------------------------------------------- run

/** The edited files, or undefined when the hook's payload doesn't name them. */
function editedFiles(): string[] | undefined {
  try {
    const input = JSON.parse(readFileSync(0, 'utf8')) as {
      cwd?: string;
      tool_input?: { file_path?: string; command?: string };
    };
    const { file_path: file, command } = input.tool_input ?? {};
    const patched = [
      ...(command ?? '').matchAll(/^\*\*\* (?:Add File|Update File|Move to): (.+)$/gm),
    ];
    const files = file ? [file] : patched.map(match => match[1]!.trim());
    if (!files.length) return undefined;
    return files.map(name =>
      path
        .relative(ROOT, path.resolve(input.cwd ?? ROOT, name))
        .split(path.sep)
        .join('/'),
    );
  } catch {
    return undefined;
  }
}

const hook = process.argv.includes('--hook');
const everything = () => list('src/**/*').filter(file => UI_CODE.test(file) && file !== THEME);
const edited = hook ? editedFiles() : undefined;
const relevant = edited?.filter(file => UI_CODE.test(file) || file === 'DESIGN.md');
if (relevant?.length === 0) process.exit(0);

const files = relevant
  ? relevant.filter(
      file => file !== THEME && UI_CODE.test(file) && existsSync(path.join(ROOT, file)),
    )
  : everything();
const findings = [
  ...checkTheme(),
  ...(relevant && !relevant.some(file => file.startsWith(KITCHEN_SINK) || file.endsWith('.meta.ts'))
    ? []
    : checkComponents()),
  ...files.flatMap(checkFile),
];

const baseline: Baseline = existsSync(path.join(ROOT, BASELINE)) ? JSON.parse(read(BASELINE)) : {};
const { fresh, next } = compare(findings, baseline, key =>
  relevant ? files.some(file => key.startsWith(`${file} | `)) : true,
);
const shrunk = JSON.stringify(next) !== JSON.stringify(baseline);

const problems = fresh.map(
  ({ file, line, rule, text, message }) => `${file}:${line} ${rule} ${text}\n  ${message}`,
);
if (shrunk && process.env.CI) {
  problems.push(
    `${BASELINE} lists errors that are already fixed. Run pnpm ds:validate and commit it.`,
  );
} else if (shrunk) {
  writeFileSync(path.join(ROOT, BASELINE), `${JSON.stringify(next, null, 2)}\n`);
}

const lintable = hook ? files.filter(file => /\.(astro|ts)$/.test(file)) : [];
if (lintable.length) {
  const lint = spawnSync(path.join(ROOT, 'node_modules/.bin/oxlint'), lintable, {
    cwd: ROOT,
    encoding: 'utf8',
  });
  if (lint.status !== 0)
    problems.push(`${lint.stdout ?? ''}${lint.stderr ?? ''}${lint.error ?? ''}`.trim());
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(hook ? 2 : 1);
}
if (!hook) {
  const left = Object.values(next).reduce((sum, count) => sum + count, 0);
  console.log(`Design system: ${files.length} files clean, ${left} known errors in the baseline.`);
}
