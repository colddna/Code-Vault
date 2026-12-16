import type { Page } from "@playwright/test";

/** One piece of text whose colour is too close to the colour behind it. */
export type ContrastProblem = { text: string; where: string; ratio: number; needs: number; fg: string; bg: string };

/**
 * Checks the colour contrast of every piece of visible text on the page, the WCAG AA way:
 * 4.5:1 for normal text, 3:1 for large text (24px, or 18.66px bold). Placeholders count too.
 * Disabled controls are left out, as WCAG allows.
 *
 * The background is found by walking up from the text and blending any see-through layers,
 * and opacity on the text or its parents is blended in as well. Text over a gradient or a
 * picture can't be measured this way, so it is skipped.
 */
export function findContrastProblems(page: Page): Promise<ContrastProblem[]> {
  return page.evaluate(() => {
    type RGBA = [number, number, number, number];

    const parse = (css: string): RGBA | null => {
      const m = css.match(/rgba?\(([^)]+)\)/);
      if (!m) return null;
      const parts = m[1]!.split(/[\s,/]+/).filter(Boolean).map(Number);
      return [parts[0]!, parts[1]!, parts[2]!, parts[3] ?? 1];
    };
    // Lays a colour with alpha over an opaque one.
    const over = (top: RGBA, under: RGBA): RGBA => {
      const a = top[3];
      return [top[0] * a + under[0] * (1 - a), top[1] * a + under[1] * (1 - a), top[2] * a + under[2] * (1 - a), 1];
    };
    const luminance = ([r, g, b]: RGBA) => {
      const lin = (c: number) => {
        const s = c / 255;
        return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
      };
      return 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
    };
    const ratio = (a: RGBA, b: RGBA) => {
      const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
      return (hi! + 0.05) / (lo! + 0.05);
    };
    const hex = (c: RGBA) => "#" + c.slice(0, 3).map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

    // The opaque colour behind an element, or null when it sits on a gradient or picture.
    const backgroundOf = (el: Element): RGBA | null => {
      const layers: RGBA[] = [];
      for (let node: Element | null = el; node; node = node.parentElement) {
        const style = getComputedStyle(node);
        if (style.backgroundImage !== "none") return null;
        const bg = parse(style.backgroundColor);
        if (bg && bg[3] > 0) {
          layers.push(bg);
          if (bg[3] >= 1) break;
        }
      }
      let colour: RGBA = [255, 255, 255, 1]; // the browser's own canvas
      for (const layer of layers.reverse()) colour = over(layer, colour);
      return colour;
    };
    const opacityOf = (el: Element) => {
      let o = 1;
      for (let node: Element | null = el; node; node = node.parentElement) o *= Number(getComputedStyle(node).opacity);
      return o;
    };
    const isLarge = (style: CSSStyleDeclaration) => {
      const size = parseFloat(style.fontSize);
      return size >= 24 || (size >= 18.66 && Number(style.fontWeight) >= 700);
    };
    const describe = (el: Element) => {
      const cls = typeof el.className === "string" && el.className ? "." + el.className.split(" ")[0] : "";
      return `${el.tagName.toLowerCase()}${cls}`;
    };

    const problems: { text: string; where: string; ratio: number; needs: number; fg: string; bg: string }[] = [];
    const check = (el: Element, text: string, fgCss: string, style: CSSStyleDeclaration) => {
      const bg = backgroundOf(el);
      const fg = parse(fgCss);
      if (!bg || !fg) return;
      const opacity = opacityOf(el);
      const shown = over([fg[0], fg[1], fg[2], fg[3] * opacity], bg);
      const r = ratio(shown, bg);
      const needs = isLarge(style) ? 3 : 4.5;
      if (r < needs) {
        problems.push({ text: text.slice(0, 40), where: describe(el), ratio: Math.round(r * 100) / 100, needs, fg: hex(shown), bg: hex(bg) });
      }
    };

    const visible = (el: Element) => {
      const box = el.getBoundingClientRect();
      if (box.width === 0 || box.height === 0) return false;
      return el.checkVisibility({ checkOpacity: true, checkVisibilityCSS: true });
    };
    const disabled = (el: Element) => el.closest(":disabled, [aria-disabled='true']") !== null;

    for (const el of document.body.querySelectorAll("*")) {
      if (["SCRIPT", "STYLE", "NOSCRIPT", "svg", "path"].includes(el.tagName)) continue;
      if (!visible(el) || disabled(el)) continue;
      if (el.closest("[aria-hidden='true'], .visually-hidden")) continue;
      const style = getComputedStyle(el);

      const ownText = [...el.childNodes]
        .filter((n) => n.nodeType === Node.TEXT_NODE)
        .map((n) => n.textContent ?? "")
        .join("")
        .trim();
      if (ownText) check(el, ownText, style.color, style);

      if ((el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement) && !el.value && el.placeholder) {
        const placeholder = getComputedStyle(el, "::placeholder");
        check(el, `placeholder: ${el.placeholder}`, placeholder.color, placeholder);
      }
    }
    return problems;
  });
}
