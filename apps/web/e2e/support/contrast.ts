import type { Page } from '@playwright/test';

export interface ContrastIssue {
  text: string;
  ratio: number;
  required: number;
  color: string;
  background: string;
}

/**
 * Textos visibles de la página con contraste insuficiente (WCAG 1.4.3): 4,5:1, o 3:1 en
 * texto grande. El fondo efectivo se compone con las transparencias de los ancestros.
 * Se omite lo deshabilitado, que WCAG exime. Los colores se leen con un canvas para admitir
 * cualquier sintaxis (rgb, oklab, color-mix…). Antes de medir espera a que terminen las
 * transiciones y animaciones finitas: un botón que acaba de habilitarse anima su color desde
 * el del estado deshabilitado, y medir a mitad de camino daría un falso positivo.
 */
export function lowContrastTexts(page: Page): Promise<ContrastIssue[]> {
  return page.evaluate(async () => {
    await Promise.all(
      document
        .getAnimations()
        .filter((animation) => animation.effect?.getComputedTiming().endTime !== Infinity)
        .map((animation) => animation.finished.catch(() => undefined)),
    );

    type Rgba = [number, number, number, number];
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const cache = new Map<string, Rgba>();

    function rgba(color: string): Rgba {
      const cached = cache.get(color);
      if (cached) {
        return cached;
      }
      context.clearRect(0, 0, 1, 1);
      context.fillStyle = '#010203';
      context.fillStyle = color;
      if (context.fillStyle === '#010203') {
        throw new Error(`Color que el canvas no interpreta: ${color}`);
      }
      context.fillRect(0, 0, 1, 1);
      const [r, g, b, a] = context.getImageData(0, 0, 1, 1).data;
      const value: Rgba = [r, g, b, a / 255];
      cache.set(color, value);
      return value;
    }

    function over(top: Rgba, bottom: Rgba): Rgba {
      const alpha = top[3] + bottom[3] * (1 - top[3]);
      if (alpha === 0) {
        return [0, 0, 0, 0];
      }
      const mix = (i: number) => (top[i] * top[3] + bottom[i] * bottom[3] * (1 - top[3])) / alpha;
      return [mix(0), mix(1), mix(2), alpha];
    }

    function luminance([r, g, b]: Rgba): number {
      const channel = (value: number) => {
        const c = value / 255;
        return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * channel(r) + 0.7152 * channel(g) + 0.0722 * channel(b);
    }

    function background(element: Element): Rgba {
      const layers: Rgba[] = [];
      for (let node: Element | null = element; node; node = node.parentElement) {
        const layer = rgba(getComputedStyle(node).backgroundColor);
        if (layer[3] > 0) {
          layers.push(layer);
          if (layer[3] === 1) {
            break;
          }
        }
      }
      // Lienzo del navegador según el esquema de color si nada es opaco.
      let result: Rgba = rgba(getComputedStyle(document.documentElement).colorScheme === 'dark' ? '#121212' : '#ffffff');
      for (const layer of layers.reverse()) {
        result = over(layer, result);
      }
      return result;
    }

    function hidden(element: Element): boolean {
      for (let node: Element | null = element; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.visibility === 'hidden' || style.display === 'none' || Number(style.opacity) < 1) {
          return true;
        }
        if (node.matches('[disabled], [aria-disabled="true"], option')) {
          return true;
        }
      }
      const box = element.getBoundingClientRect();
      return box.width <= 1 || box.height <= 1;
    }

    const issues: { text: string; ratio: number; required: number; color: string; background: string }[] = [];
    for (const element of document.body.querySelectorAll('*')) {
      const ownText = [...element.childNodes]
        .filter((node) => node.nodeType === Node.TEXT_NODE)
        .map((node) => node.textContent ?? '')
        .join('')
        .trim();
      if (!ownText || hidden(element)) {
        continue;
      }
      const style = getComputedStyle(element);
      const back = background(element);
      const fore = over(rgba(style.color), back);
      const [light, dark] = [luminance(fore), luminance(back)].sort((a, b) => b - a);
      const ratio = (light + 0.05) / (dark + 0.05);
      const size = parseFloat(style.fontSize);
      const large = size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
      const required = large ? 3 : 4.5;
      if (ratio < required) {
        issues.push({
          text: ownText.slice(0, 60),
          ratio: Math.round(ratio * 100) / 100,
          required,
          color: style.color,
          background: `rgb(${back.slice(0, 3).map(Math.round).join(' ')})`,
        });
      }
    }
    return issues;
  });
}
