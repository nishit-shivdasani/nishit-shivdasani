/**
 * Shared pieces for the SVG cards the workflows draw: the embedded font,
 * the light and dark palettes, and text escaping.
 *
 * SVGs shown through <img> cannot load web fonts, so Bricolage Grotesque
 * (SIL OFL, see .github/fonts/OFL.txt) is embedded as base64 woff2.
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import path from 'node:path';

const FONT_DIR = path.join(path.dirname(fileURLToPath(import.meta.url)), '../../fonts');

export const fontCss = (weights = [400, 600, 700]) =>
  weights
    .map((w) => {
      const b64 = readFileSync(path.join(FONT_DIR, `bricolage-${w}.woff2`)).toString('base64');
      return `@font-face{font-family:'B';font-weight:${w};src:url(data:font/woff2;base64,${b64}) format('woff2');}`;
    })
    .join('');

export const THEMES = {
  dark: {
    bg: '#151B2E', stroke: '#2A3352', ink: '#F0F3FA', muted: '#9AA4C7', faint: '#222B48',
    accent: '#F5B841', pass: '#3FB950', fail: '#F85149', idle: '#2A3352', blue: '#7C8CF0',
  },
  light: {
    bg: '#FFFFFF', stroke: '#D6DBE8', ink: '#141B33', muted: '#5A6482', faint: '#EEF1F8',
    accent: '#D9971C', pass: '#1A7F37', fail: '#CF222E', idle: '#E3E7F0', blue: '#3B4BB5',
  },
};

export const esc = (s) =>
  String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const svgOpen = (w, h, label) =>
  `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}" role="img" aria-label="${esc(label)}">`;

export const frame = (w, h, t) =>
  `<rect x=".5" y=".5" width="${w - 1}" height="${h - 1}" rx="14" fill="${t.bg}" stroke="${t.stroke}"/>`;
