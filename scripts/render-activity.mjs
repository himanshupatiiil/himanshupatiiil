// Renders the activity card (stats + contribution heatmap) as two SVGs, one per GitHub theme.
// Input: the JSON that `gh api graphql` returns for the contribution calendar query in the workflow.
// Usage: node scripts/render-activity.mjs <calendar.json> <output folder>
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const [, , input, outDir] = process.argv;
if (!input || !outDir) { console.error('usage: node render-activity.mjs <calendar.json> <outDir>'); process.exit(2); }

const cal = JSON.parse(readFileSync(input, 'utf8')).data.user.contributionsCollection.contributionCalendar;
const weeks = cal.weeks.map(w => w.contributionDays);
const days = weeks.flat();
if (!days.length) { console.error('no contribution days in the input'); process.exit(1); }

// ---- figures
const total = cal.totalContributions;
let longest = 0, run = 0;
for (const d of days) { run = d.contributionCount > 0 ? run + 1 : 0; longest = Math.max(longest, run); }
let i = days.length - 1;
if (days[i].contributionCount === 0) i--; // today may simply not have a contribution yet
let current = 0;
for (; i >= 0 && days[i].contributionCount > 0; i--) current++;
const best = days.reduce((a, d) => (d.contributionCount > a.contributionCount ? d : a), days[0]);
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
const fmt = iso => { const d = new Date(iso + 'T00:00:00Z'); return `${d.getUTCDate()} ${MONTHS[d.getUTCMonth()]}`; };
const updated = days[days.length - 1].date;

// ---- levels: quartiles of the non-zero days, like GitHub's own graph
const nz = days.map(d => d.contributionCount).filter(c => c > 0).sort((a, b) => a - b);
const q = p => (nz.length ? nz[Math.min(nz.length - 1, Math.floor(p * nz.length))] : 0);
const [q1, q2, q3] = [q(0.25), q(0.5), q(0.75)];
const level = c => (c === 0 ? 0 : c <= q1 ? 1 : c <= q2 ? 2 : c <= q3 ? 3 : 4);

const THEMES = {
  dark: {
    bg: ['#0d0520', '#24104f'], border: 'none', dots: '#cbb8ff', title: '#ff4fd8', ink: '#ffffff', mute: '#cbb8ff',
    tile: '#170a36', tileEdge: '#6d4bd8', stripes: ['#ff4fd8', '#4cc9f0'], scan: '#4cc9f0',
    leds: ['#2a1558', '#5b2a9e', '#8e3fd0', '#c94be0', '#ff4fd8'],
  },
  light: {
    bg: ['#faf7ff', '#efe7ff'], border: '#d9ccff', dots: '#6d4bd8', title: '#c2187f', ink: '#1a0b3d', mute: '#5b4a8a',
    tile: '#ffffff', tileEdge: '#d9ccff', stripes: ['#d6249f', '#0e8ad1'], scan: '#0e8ad1',
    leds: ['#e6dcff', '#cbb5f5', '#a77ce8', '#d65bd0', '#d6249f'],
  },
};

const W = 1280, H = 250, X0 = 392, Y0 = 66, CELL = 13, PITCH = 16;

function render(t) {
  const tiles = [
    [String(total), 'CONTRIBUTIONS · 12 MONTHS'],
    [`${current} ${current === 1 ? 'day' : 'days'}`, 'CURRENT STREAK'],
    [`${longest} ${longest === 1 ? 'day' : 'days'}`, 'LONGEST STREAK'],
    [String(best.contributionCount), `BEST DAY · ${fmt(best.date).toUpperCase()}`],
  ].map(([v, l], k) => {
    const x = 32 + (k % 2) * 174, y = 66 + Math.floor(k / 2) * 86;
    return `<rect x="${x}" y="${y}" width="162" height="76" rx="10" fill="${t.tile}" stroke="${t.tileEdge}"/>`
      + `<rect x="${x}" y="${y + 14}" width="3" height="48" rx="1.5" fill="${t.stripes[k % 2]}"/>`
      + `<text x="${x + 16}" y="${y + 42}" font-family="Segoe UI,Arial,sans-serif" font-weight="700" font-size="28" fill="${t.ink}">${v}</text>`
      + `<text x="${x + 16}" y="${y + 62}" font-family="Consolas,Menlo,monospace" font-size="10.5" fill="${t.mute}">${l}</text>`;
  }).join('');

  let cells = '', months = '', lastMonth = -1, lastLabelCol = -9;
  weeks.forEach((week, col) => {
    const m = new Date(week[0].date + 'T00:00:00Z').getUTCMonth();
    if (m !== lastMonth && col - lastLabelCol >= 3) {
      months += `<text x="${X0 + col * PITCH}" y="${Y0 + 7 * PITCH + 18}">${MONTHS[m]}</text>`;
      lastLabelCol = col;
    }
    lastMonth = m;
    for (const d of week) {
      const row = new Date(d.date + 'T00:00:00Z').getUTCDay();
      const lv = level(d.contributionCount);
      const glow = lv === 4 ? ` stroke="${t.leds[4]}" stroke-opacity=".45" stroke-width="3"` : '';
      cells += `<rect x="${X0 + col * PITCH}" y="${Y0 + row * PITCH}" width="${CELL}" height="${CELL}" rx="3" fill="${t.leds[lv]}"${glow}><title>${d.date}: ${d.contributionCount}</title></rect>`;
    }
  });
  const gridW = weeks.length * PITCH;
  const legend = t.leds.map((c, k) => `<rect x="${W - 32 - 40 - (5 - k) * PITCH}" y="${H - 38}" width="${CELL}" height="${CELL}" rx="3" fill="${c}"/>`).join('');

  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-labelledby="t d">
<title id="t">Contribution activity</title>
<desc id="d">${total} contributions in the last 12 months. Current streak ${current} days, longest streak ${longest} days, best day ${best.contributionCount} on ${best.date}.</desc>
<defs>
<linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${t.bg[0]}"/><stop offset="1" stop-color="${t.bg[1]}"/></linearGradient>
<pattern id="dt" width="20" height="20" patternUnits="userSpaceOnUse"><circle cx="2" cy="2" r="1.2" fill="${t.dots}" fill-opacity=".12"/></pattern>
<linearGradient id="sc" x1="0" x2="1"><stop offset="0" stop-color="${t.scan}" stop-opacity="0"/><stop offset=".5" stop-color="${t.scan}" stop-opacity=".28"/><stop offset="1" stop-color="${t.scan}" stop-opacity="0"/></linearGradient>
<clipPath id="gc"><rect x="${X0 - 4}" y="${Y0 - 4}" width="${gridW + 4}" height="${7 * PITCH + 4}"/></clipPath>
<style>.scan{animation:scan 7s linear infinite}@keyframes scan{from{transform:translateX(-60px)}to{transform:translateX(${gridW + 60}px)}}@media (prefers-reduced-motion:reduce){.scan{animation:none;opacity:0}}</style>
</defs>
<rect width="${W}" height="${H}" rx="22" fill="url(#bg)" stroke="${t.border}"/>
<rect x="${X0 - 20}" width="${W - X0 + 20}" height="${H}" fill="url(#dt)"/>
<text x="32" y="44" font-family="Consolas,Menlo,monospace" font-size="14" fill="${t.title}">ACTIVITY · LAST 12 MONTHS</text>
<text x="${W - 32}" y="44" text-anchor="end" font-family="Consolas,Menlo,monospace" font-size="12" fill="${t.mute}">UPDATED ${updated} · GITHUB ACTIONS</text>
${tiles}
${cells}
<g clip-path="url(#gc)"><rect class="scan" x="${X0}" y="${Y0 - 4}" width="60" height="${7 * PITCH + 4}" fill="url(#sc)"/></g>
<g font-family="Consolas,Menlo,monospace" font-size="11" fill="${t.mute}">${months}
<text x="${W - 32 - 40 - 5 * PITCH - 8}" y="${H - 28}" text-anchor="end">less</text>
<text x="${W - 32 - 40 + 6}" y="${H - 28}">more</text></g>
${legend}
</svg>
`;
}

mkdirSync(outDir, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) writeFileSync(join(outDir, `activity-${name}.svg`), render(theme));
console.log(`activity: ${total} contributions, current ${current}, longest ${longest}, best ${best.contributionCount} (${best.date})`);
