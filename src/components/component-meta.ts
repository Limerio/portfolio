export interface ComponentMeta {
  component: string;
  whenNotToUse: { when: string; why: string; instead: string }[];
  /** Numbers only, so the validator can check them. */
  limits: {
    maxLabelChars?: number;
    maxPerView?: number;
  };
  /** Classes a caller may add. `*` matches the rest of the class. */
  allowedClasses: string[];
  /** Inline style properties a caller may set. */
  allowedStyles: string[];
  aliases: string[];
  /** Raw HTML elements this component stands in for. */
  replaces: string[];
  example: string;
}

/** Where a component sits is the caller's business. How it looks is not. */
export const LAYOUT = ['m-*', 'mx-*', 'my-*', 'ms-*', 'me-*', 'mt-*', 'mb-*', 'self-*', 'shrink-0'];
export const POSITION = [
  'fixed',
  'absolute',
  'sticky',
  'top-*',
  'bottom-*',
  'start-*',
  'end-*',
  'z-*',
];
