import { LAYOUT, type ComponentMeta } from '../component-meta.ts';

export const meta = {
  component: 'Link',
  whenNotToUse: [
    {
      when: 'Switching the page to another language',
      why: 'The switch marks the current language and keeps all three in one place.',
      instead: '<LanguageSwitch>',
    },
  ],
  limits: { maxLabelChars: 24 },
  allowedClasses: LAYOUT,
  allowedStyles: [],
  aliases: ['anchor', 'text link'],
  replaces: ['a'],
  example: '<Link href="https://github.com/Limerio" rel="me noopener noreferrer">GitHub</Link>',
} satisfies ComponentMeta;
