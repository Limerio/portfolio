import { LAYOUT, POSITION, type ComponentMeta } from '../component-meta.ts';

export const meta = {
  component: 'LanguageSwitch',
  whenNotToUse: [
    {
      when: 'Linking to any other page',
      why: 'Its options are the three translations of the same page, not places to go.',
      instead: '<Link>',
    },
  ],
  limits: { maxPerView: 1 },
  allowedClasses: [...LAYOUT, ...POSITION],
  allowedStyles: [],
  aliases: ['locale picker', 'language menu'],
  replaces: [],
  example: '<LanguageSwitch class="fixed end-4 top-4 z-10 sm:end-5 sm:top-5" current={lang} />',
} satisfies ComponentMeta;
