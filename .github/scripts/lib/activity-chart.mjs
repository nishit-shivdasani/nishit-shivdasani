/**
 * Monthly commit chart for the profile: private and public commits stacked
 * per month. Only counts and languages appear; repository names never do.
 */
import { THEMES, esc, fontCss, frame, svgOpen } from './svg.mjs';

const W = 900;
const H = 340;

/**
 * @param {{label: string, private: number, public: number}[]} months oldest first
 * @param {string[]} languages top private languages, most used first
 * @param {'dark'|'light'} theme
 */
export function renderActivity(months, languages, theme) {
  const t = THEMES[theme];
  const totalPrivate = months.reduce((s, m) => s + m.private, 0);
  const totalPublic = months.reduce((s, m) => s + m.public, 0);
  const max = Math.max(1, ...months.map((m) => m.private + m.public));
  // Round the scale up to a tidy number so the gridline label reads well.
  const mag = 10 ** Math.floor(Math.log10(max));
  const scale = [1, 2, 2.5, 5, 10].map((f) => f * mag).find((v) => v >= max);

  const css = `${fontCss()}
.h{font:700 24px 'B',system-ui,sans-serif;fill:${t.ink}}
.s{font:400 14px 'B',system-ui,sans-serif;fill:${t.muted}}
.k{font:400 12px 'B',system-ui,sans-serif;fill:${t.muted}}
.v{font:600 20px 'B',system-ui,sans-serif;fill:${t.ink}}`;

  const label =
    `Commits per month over the past year: ${totalPrivate} in private employer and client repositories, ` +
    `${totalPublic} in public ones.` + (languages.length ? ` Mostly ${languages.join(', ')}.` : '');
  const out = [svgOpen(W, H, label), `<style>${css}</style>`, frame(W, H, t)];

  out.push(`<text class="h" x="32" y="50">Behind closed repos</text>`);
  out.push(
    `<text class="s" x="32" y="74">Most of my work is for employers and clients, so the code is private. Here is how much I commit, month by month.</text>`,
  );

  // Totals and legend, right-aligned row
  const legend = [
    [t.accent, 'Private', totalPrivate],
    [t.blue, 'Public', totalPublic],
  ];
  legend.forEach(([color, name, n], i) => {
    const x = 32 + i * 200;
    out.push(`<rect x="${x}" y="100" width="12" height="12" rx="3" fill="${color}"/>`);
    out.push(`<text class="k" x="${x + 20}" y="110">${name}</text>`);
    out.push(`<text class="v" x="${x}" y="138">${n.toLocaleString('en-US')} commits</text>`);
  });
  if (languages.length) {
    out.push(`<text class="k" x="${W - 32}" y="110" text-anchor="end">Mostly written in</text>`);
    out.push(`<text class="v" x="${W - 32}" y="138" text-anchor="end">${esc(languages.slice(0, 3).join(', '))}</text>`);
  }

  // Bars
  const left = 32;
  const right = W - 32;
  const top = 168;
  const bottom = H - 44;
  const slot = (right - left) / months.length;
  const bw = slot * 0.56;
  out.push(`<line x1="${left}" y1="${top}" x2="${right}" y2="${top}" stroke="${t.stroke}" stroke-dasharray="3 4"/>`);
  out.push(`<text class="k" x="${right}" y="${top - 6}" text-anchor="end">${scale}</text>`);
  out.push(`<line x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}" stroke="${t.stroke}"/>`);

  months.forEach((m, i) => {
    const x = left + i * slot + (slot - bw) / 2;
    const hPriv = ((bottom - top) * m.private) / scale;
    const hPub = ((bottom - top) * m.public) / scale;
    if (hPub > 0) {
      out.push(`<rect x="${x.toFixed(1)}" y="${(bottom - hPub).toFixed(1)}" width="${bw.toFixed(1)}" height="${hPub.toFixed(1)}" rx="3" fill="${t.blue}"/>`);
    }
    if (hPriv > 0) {
      out.push(`<rect x="${x.toFixed(1)}" y="${(bottom - hPub - hPriv).toFixed(1)}" width="${bw.toFixed(1)}" height="${hPriv.toFixed(1)}" rx="3" fill="${t.accent}"/>`);
    }
    out.push(`<text class="k" x="${(x + bw / 2).toFixed(1)}" y="${bottom + 20}" text-anchor="middle">${esc(m.label)}</text>`);
  });

  if (totalPrivate + totalPublic === 0) {
    out.push(`<text class="s" x="${W / 2}" y="${(top + bottom) / 2}" text-anchor="middle">No commits to show yet</text>`);
  }

  out.push('</svg>');
  return out.join('\n');
}
