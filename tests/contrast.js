// WCAG 2.2 AA contrast for every theme, read straight from planner.css.
//   node tests/contrast.js          prints the table; exit 1 on any failure
// Dark values: the first :root{...} block. Every :root[data-theme=X]{...} block is a theme laid over the dark one.
const fs = require("fs"), path = require("path");
const css = fs.readFileSync(process.argv.find(a => a.endsWith(".css")) || path.join(__dirname, "..", "planner.css"), "utf8");

function vars(block) { const o = {}; (block || "").replace(/--([a-z0-9-]+)\s*:\s*([^;}]+)/gi, (_, k, v) => { o[k] = v.trim(); }); return o; }
const dark = vars((css.match(/:root\s*\{([^}]*)\}/) || [])[1]);
const themes = { dark };
css.replace(/:root\[data-theme=["']?([a-z]+)["']?\]\s*\{([^}]*)\}/g, (_, n, b) => { themes[n] = Object.assign({}, dark, vars(b)); });

// The game's pip and gold-number colours live in star.css: laid over the same themes.
const scss = fs.readFileSync(path.join(path.dirname(process.argv.find(a => a.endsWith(".css")) || path.join(__dirname, "..", "planner.css")), "star.css"), "utf8");
const sdark = {}; scss.replace(/:root\s*\{([^}]*)\}/g, (_, b) => Object.assign(sdark, vars(b)));
for (const n of Object.keys(themes)) Object.assign(themes[n], sdark);
scss.replace(/:root\[data-theme=["']?([a-z]+)["']?\]\s*\{([^}]*)\}/g, (_, n, b) => { if (themes[n]) Object.assign(themes[n], vars(b)); });

function rgba(v, T, depth) {
  depth = depth || 0; v = (v || "").trim();
  const m = v.match(/^var\(--([a-z0-9-]+)\)$/i); if (m && depth < 5) return rgba(T[m[1]], T, depth + 1);
  let h = (v.match(/^#([0-9a-f]{3,8})$/i) || [])[1]; if (!h) return null;
  if (h.length <= 4) h = h.split("").map(c => c + c).join("");
  const n = i => parseInt(h.slice(i, i + 2), 16);
  return [n(0), n(2), n(4), h.length === 8 ? n(6) / 255 : 1];
}
const over = (f, b) => [0, 1, 2].map(i => f[i] * f[3] + b[i] * (1 - f[3])).concat(1);
function lum(c) { const s = c.slice(0, 3).map(x => { x /= 255; return x <= 0.03928 ? x / 12.92 : Math.pow((x + 0.055) / 1.055, 2.4); });
  return 0.2126 * s[0] + 0.7152 * s[1] + 0.0722 * s[2]; }
const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05); };

const SURF = ["bg", "panel", "panel2"];
const TEXT = ["ink", "dim", "faint", "accent", "good", "warn", "bad", "idle", "off"];
const FILLS = ["rec", "accent", "good", "warn", "bad", "research", "patents", "teaching", "products", "people", "certs", "conf",
  "money", "neutral", "c1", "c2", "c3", "hot"];
const TINTS = ["tint-accent", "tint-good", "tint-warn", "tint-bad", "tint-money"];
const pairs = [];
for (const s of SURF) for (const t of TEXT) pairs.push([t, s, 4.5, "text"]);
for (const s of SURF) for (const f of FILLS) pairs.push([f, s, 3, "shape"]);          // dots, bars, chips: 1.4.11
for (const f of ["accent", "idle"]) pairs.push(["on", f, 4.5, "text on fill"]);  // label on a filled button or mark (--on)
for (const t of TINTS) for (const s of ["bg", "panel"]) for (const x of ["ink", "dim"]) pairs.push([x, t + "@" + s, 4.5, "text on tint"]);

for (const s of ["bg", "panel"]) { pairs.push(["g-on", s, 3, "shape"]); pairs.push(["g-off", s, 3, "shape"]); pairs.push(["g-on", s, 4.5, "text"]); }
let bad = 0;
for (const name of Object.keys(themes)) {
  const T = themes[name]; console.log("\n" + name);
  for (const [fg, bgk, need, kind] of pairs) {
    const [bk, base] = bgk.split("@");
    let b = rgba("var(--" + bk + ")", T); if (!b) { if (kind === "text on tint") continue; console.log("  missing --" + bk); bad++; continue; }
    if (b[3] < 1) b = over(b, rgba("var(--" + (base || "bg") + ")", T));
    const f = rgba("var(--" + fg + ")", T); if (!f) { console.log("  missing --" + fg); bad++; continue; }
    const r = ratio(f[3] < 1 ? over(f, b) : f, b), ok = r >= need;
    if (!ok) bad++;
    if (!ok || process.argv.includes("-v")) console.log("  " + (ok ? "ok  " : "FAIL") + " " + kind.padEnd(12) + " --" + fg + " on --" + bgk + ": " + r.toFixed(2) + " (needs " + need + ")");
  }
}
console.log(bad ? "\n" + bad + " pair(s) below WCAG 2.2 AA" : "\nall pairs pass WCAG 2.2 AA in all " + Object.keys(themes).length + " themes (" + pairs.length + " per theme)");
process.exit(bad ? 1 : 0);
