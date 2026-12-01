// Renders the typing line as two SVGs (dark and light). Run once after changing LINES; the output is committed.
// Usage: node scripts/render-typing.mjs assets
import { writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';

const LINES = [
  'Senior developer · C#, .NET and ASP.NET Core',
  'Cloud and data with Azure and SQL Server',
  'Frontends in Angular, React and Next.js',
  'Clean architecture, tests and DevOps',
  'Exploring AI-assisted development',
];
const W = 1280, H = 56, SIZE = 24, CHAR = SIZE * 0.6, SLOT = 4, TYPE = 1.6, HOLD = 3.2, ERASE = 3.7;
const TOTAL = LINES.length * SLOT;
const THEMES = {
  dark: { text: '#e9e2ff', prompt: '#ff4fd8', cursor: '#4cc9f0' },
  light: { text: '#1a0b3d', prompt: '#d6249f', cursor: '#0e8ad1' },
};
const r = n => +(n / TOTAL).toFixed(4);

function render(t) {
  // Each line: '> ' + text, centred by the monospace width.
  const geo = LINES.map(s => { const w = (s.length + 2) * CHAR; return { s, w, x: (W - w) / 2 }; });
  const lines = geo.map((g, k) => {
    const s0 = k * SLOT;
    const kt = [0, s0, s0 + TYPE, s0 + HOLD, s0 + ERASE, TOTAL].map(r);
    const fixed = kt.map((v, j) => (j > 0 && v < kt[j - 1] ? kt[j - 1] : v)).join(';');
    return `<clipPath id="c${k}"><rect x="${g.x.toFixed(1)}" y="0" height="${H}" width="0"><animate attributeName="width" values="0;0;${g.w.toFixed(1)};${g.w.toFixed(1)};0;0" keyTimes="${fixed}" dur="${TOTAL}s" repeatCount="indefinite"/></rect></clipPath>`
      + `<text clip-path="url(#c${k})" x="${g.x.toFixed(1)}" y="36"><tspan fill="${t.prompt}">&gt; </tspan>${g.s}</text>`;
  }).join('\n');
  // One cursor that follows whichever line is typing.
  const xs = [], ts = [];
  geo.forEach((g, k) => {
    const s0 = k * SLOT;
    for (const [time, x] of [[s0, g.x], [s0 + TYPE, g.x + g.w], [s0 + HOLD, g.x + g.w], [s0 + ERASE, g.x], [s0 + SLOT, g.x]]) { ts.push(r(time)); xs.push(x.toFixed(1)); }
  });
  ts[ts.length - 1] = 1;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}" viewBox="0 0 ${W} ${H}" role="img" aria-label="${LINES.join('. ')}">
<style>text{font:500 ${SIZE}px Consolas,'Cascadia Code',Menlo,'DejaVu Sans Mono',monospace;fill:${t.text}}.cur{animation:b 1s steps(1) infinite}@keyframes b{50%{opacity:0}}</style>
${lines}
<rect class="cur" x="${xs[0]}" y="14" width="3" height="28" fill="${t.cursor}"><animate attributeName="x" values="${xs.join(';')}" keyTimes="${ts.join(';')}" dur="${TOTAL}s" repeatCount="indefinite"/></rect>
</svg>
`;
}

const out = process.argv[2] || 'assets';
mkdirSync(out, { recursive: true });
for (const [name, theme] of Object.entries(THEMES)) writeFileSync(join(out, `typing-${name}.svg`), render(theme));
console.log('typing: written');
