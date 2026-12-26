type Rgb = [number, number, number];

const canvas = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;

function rgba(color: string): [...Rgb, number] {
  canvas.clearRect(0, 0, 1, 1);
  canvas.fillStyle = color;
  canvas.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = canvas.getImageData(0, 0, 1, 1).data;
  return [r!, g!, b!, a!];
}

function luminance([r, g, b]: number[]): number {
  const [x, y, z] = [r!, g!, b!].map(channel => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * x! + 0.7152 * y! + 0.0722 * z!;
}

function backgroundOf(element: Element | null): string {
  for (let node = element; node; node = node.parentElement) {
    const color = getComputedStyle(node).backgroundColor;
    if (rgba(color)[3] === 255) return color;
  }
  return 'white';
}

function contrast(element: Element, property: 'color' | 'borderTopColor' = 'color'): number {
  const own = property === 'color' ? element : element.parentElement;
  const pair = [getComputedStyle(element)[property], backgroundOf(own)].map(c =>
    luminance(rgba(c)),
  );
  return (Math.max(...pair) + 0.05) / (Math.min(...pair) + 0.05);
}

/** Fills every label on the page from what the browser actually rendered. */
export function measure(): void {
  for (const label of document.querySelectorAll<HTMLElement>('[data-ratio]')) {
    const edge = label.dataset.ratio === 'edge';
    const target = label.parentElement!.querySelector('[data-sample]')!;
    const ratio = contrast(target, edge ? 'borderTopColor' : 'color');
    const minimum = Number(label.dataset.min ?? 4.5);
    label.textContent = `${ratio.toFixed(1)}:1${ratio < minimum ? ` · under ${minimum}:1` : ''}`;
    label.toggleAttribute('data-fails', ratio < minimum);
  }
  for (const label of document.querySelectorAll<HTMLElement>('[data-type]')) {
    const sample = label.parentElement!.querySelector('[data-sample]')!;
    const style = getComputedStyle(sample);
    const family = style.fontFamily.split(',').map(name => name.trim().replaceAll(/["']/g, ''));
    const wanted =
      sample.closest('[lang]')?.getAttribute('lang') === 'ja' ? family[1]! : family[0]!;
    const loaded = [...document.fonts].some(
      f => f.family.replaceAll(/["']/g, '') === wanted && f.status === 'loaded',
    );
    const size = Number.parseFloat(style.fontSize);
    label.textContent = [
      loaded ? wanted.replace(' Variable', '') : `${wanted} NOT LOADED`,
      `${size}px`,
      style.fontWeight,
      `line ${(Number.parseFloat(style.lineHeight) / size).toFixed(2)}`,
    ].join(' · ');
  }
  for (const label of document.querySelectorAll<HTMLElement>('[data-read]')) {
    const property = label.dataset.read as 'borderTopLeftRadius' | 'boxShadow' | 'backgroundColor';
    label.textContent = getComputedStyle(label.parentElement!.querySelector('[data-sample]')!)[
      property
    ];
  }
}
