import type { Page } from '@playwright/test';

/**
 * Enlarges text without zooming the page, as a browser's text-only zoom does. Every pixel or rem
 * font size and line height is multiplied, in stylesheets and inline styles, including anything
 * React renders later. Layout sizes stay as they are. Call before the first navigation.
 *
 * Chromium has no switch for this, so app code cannot see it other than by measuring text.
 */
export async function enlargeText(page: Page, scale: number) {
  await page.addInitScript((factor) => {
    const PROPERTIES = ['font-size', 'line-height'] as const;
    const SCALABLE = /^([\d.]+)(px|rem)$/;
    // The value last written per element, so React writing a new size is scaled once more.
    const written = new WeakMap<CSSStyleDeclaration, Partial<Record<string, string>>>();

    const scaleStyle = (style: CSSStyleDeclaration) => {
      const own = written.get(style) ?? {};
      written.set(style, own);
      for (const property of PROPERTIES) {
        const value = style.getPropertyValue(property);
        const match = SCALABLE.exec(value);
        if (!match || own[property] === value) continue;
        const next = `${Number(match[1]) * factor}${match[2]}`;
        style.setProperty(property, next, style.getPropertyPriority(property));
        own[property] = style.getPropertyValue(property);
      }
    };
    const scaleRule = (rule: CSSRule) => {
      if ('style' in rule) scaleStyle((rule as CSSStyleRule).style);
      if ('cssRules' in rule) Array.from((rule as CSSGroupingRule).cssRules).forEach(scaleRule);
    };

    // React Native Web adds its atomic rules one at a time.
    for (const type of [CSSStyleSheet, CSSGroupingRule]) {
      const insertRule = type.prototype.insertRule;
      type.prototype.insertRule = function (this: CSSStyleSheet, rule: string, index?: number) {
        const at = insertRule.call(this, rule, index);
        scaleRule(this.cssRules[at]);
        return at;
      };
    }
    const scaleSheets = () => {
      for (const sheet of Array.from(document.styleSheets)) {
        // Another origin's sheet cannot be read. Those only declare web fonts.
        if (sheet.href && new URL(sheet.href).origin !== location.origin) continue;
        Array.from(sheet.cssRules).forEach(scaleRule);
      }
    };
    const scaleElement = (node: Node) => {
      if (node instanceof HTMLElement && node.style.length > 0) scaleStyle(node.style);
    };
    new MutationObserver((records) => {
      for (const record of records) {
        scaleElement(record.target);
        for (const node of Array.from(record.addedNodes)) {
          if (node instanceof HTMLStyleElement) scaleSheets();
          if (!(node instanceof HTMLElement)) continue;
          scaleElement(node);
          node.querySelectorAll('[style]').forEach(scaleElement);
        }
      }
    }).observe(document, {
      subtree: true,
      childList: true,
      attributes: true,
      attributeFilter: ['style'],
    });
    // Linked stylesheets finish loading after they are inserted.
    document.addEventListener('load', scaleSheets, true);
    document.addEventListener('DOMContentLoaded', scaleSheets);
  }, scale);
}
