/** Draws the portfolio status board from the check history. */
import { THEMES, esc, fontCss, frame, svgOpen } from '../scripts/lib/svg.mjs';

const W = 900;
const H = 372;
const SLOTS = 30;

const when = (iso) =>
  new Intl.DateTimeFormat('en-GB', {
    day: 'numeric', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit',
    hour12: false, timeZone: 'Asia/Kolkata',
  }).format(new Date(iso)) + ' IST';

const tick = (x, y, color) =>
  `<path d="M${x} ${y} l4 4.2 l8 -9.4" fill="none" stroke="${color}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/>`;
const cross = (x, y, color) =>
  `<path d="M${x} ${y - 5} l9 9 M${x + 9} ${y - 5} l-9 9" stroke="${color}" stroke-width="2.2" stroke-linecap="round"/>`;

export function renderStatus(history, theme, site) {
  const t = THEMES[theme];
  const last = history.at(-1);
  const allOk = last.passed === last.total;
  const okNights = history.filter((r) => r.passed === r.total).length;
  const host = new URL(site).host;

  const css = `${fontCss()}
.h{font:700 24px 'B',system-ui,sans-serif;fill:${t.ink}}
.s{font:400 14px 'B',system-ui,sans-serif;fill:${t.muted}}
.k{font:400 13px 'B',system-ui,sans-serif;fill:${t.muted}}
.v{font:600 20px 'B',system-ui,sans-serif;fill:${t.ink}}
.c{font:400 15px 'B',system-ui,sans-serif;fill:${t.ink}}
.p{font:600 14px 'B',system-ui,sans-serif;fill:#fff}`;

  const label = `Portfolio health: ${last.passed} of ${last.total} Playwright checks passing, last run ${when(last.at)}.`;
  const out = [svgOpen(W, H, label), `<style>${css}</style>`, frame(W, H, t)];

  out.push(`<text class="h" x="32" y="50">Portfolio health</text>`);
  out.push(`<text class="s" x="32" y="74">Playwright checks of ${esc(host)}, every night</text>`);

  const pill = `${last.passed} of ${last.total} passing`;
  const pw = 150;
  out.push(`<rect x="${W - 32 - pw}" y="32" width="${pw}" height="32" rx="16" fill="${allOk ? t.pass : t.fail}"/>`);
  out.push(`<text class="p" x="${W - 32 - pw / 2}" y="53" text-anchor="middle">${pill}</text>`);

  const stats = [
    ['Last run', when(last.at)],
    ['Load time', last.loadMs != null ? `${(last.loadMs / 1000).toFixed(1)} s` : 'n/a'],
    ['Clean runs', `${okNights} of ${history.length}`],
  ];
  stats.forEach(([k, v], i) => {
    const x = 32 + i * 290;
    out.push(`<text class="k" x="${x}" y="114">${k}</text>`);
    out.push(`<text class="v" x="${x}" y="140">${esc(v)}</text>`);
  });

  out.push(`<line x1="32" y1="164" x2="${W - 32}" y2="164" stroke="${t.stroke}"/>`);

  last.checks.forEach((c, i) => {
    const col = i % 2;
    const row = Math.floor(i / 2);
    const x = 32 + col * 430;
    const y = 196 + row * 28;
    out.push(c.ok ? tick(x, y - 4, t.pass) : cross(x + 1, y - 4, t.fail));
    out.push(`<text class="c" x="${x + 24}" y="${y}">${esc(c.name)}</text>`);
  });

  // History strip: oldest on the left, newest on the right, empty slots first.
  const top = H - 58;
  const gap = 4;
  const cw = (W - 64 - gap * (SLOTS - 1)) / SLOTS;
  const runs = [...Array(SLOTS - history.length).fill(null), ...history];
  runs.forEach((r, i) => {
    const fill = !r ? t.idle : r.passed === r.total ? t.pass : t.fail;
    const op = !r ? 0.6 : 1;
    out.push(`<rect x="${(32 + i * (cw + gap)).toFixed(1)}" y="${top}" width="${cw.toFixed(1)}" height="20" rx="3" fill="${fill}" opacity="${op}"/>`);
  });
  out.push(`<text class="k" x="32" y="${H - 18}">30 runs ago</text>`);
  out.push(`<text class="k" x="${W - 32}" y="${H - 18}" text-anchor="end">Latest</text>`);

  out.push('</svg>');
  return out.join('\n');
}
