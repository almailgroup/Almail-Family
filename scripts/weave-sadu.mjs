/* =============================================================================
   weave-sadu.mjs — draws the site's Sadu bands
   -----------------------------------------------------------------------------
   Sadu (السدو) is the Bedouin weaving of Kuwait and its neighbours: long narrow
   strips of dyed wool, plain fields either side of a patterned centre. Because
   the pattern is built thread by thread it is always STEPPED — there is no
   curve and no true diagonal in it — so these are drawn the same way, as a grid
   of cells, and the steps are the point rather than a limitation.

   These are drawn for this site in the manner of Sadu. They are not copies of
   particular historical pieces, and should not be captioned as such.

   Each draft below is a function: given a cell, which thread is on top?
   One horizontal repeat is written out as a small SVG tile, which src/input.css
   repeats (see .sadu). Change a draft or a dye, then:

       npm run weave && npm run build
   ========================================================================== */
import { writeFile } from "node:fs/promises";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

/* The dyes. Fixed rather than themed: a textile keeps its colours when the
   lights go down, so one set of tiles serves both editions. */
const DYE = {
  R: "#8c2b25", // madder red
  D: "#6d1f1c", // the same red, a darker dip
  K: "#1f1814", // black goat hair
  C: "#f1e3cb", // undyed wool
  O: "#bf7d33", // ochre
};

/* --- Motifs. x runs along the strip, v is the distance from its centre. ---- */
const mod = (n, m) => ((n % m) + m) % m;
/** Distance from the middle of a repeat, counted outward in pairs of threads. */
const out = (x, w) => Math.floor(Math.abs(mod(x, w) + 0.5 - w / 2) / 2);

const grains = (x, a = "K", b = "C") => (mod(x, 4) < 2 ? a : b);
/** Interlocking triangles; `y` counts up from the base row. */
const teeth = (x, y, h, a, b) =>
  (Math.floor(Math.abs(mod(x, h * 2) + 0.5 - h)) < h - y ? a : b);

function lozenge(x, v, w, half) {
  const d = out(x, w) + v;
  if (d <= 1) return "C";
  if (d === 2) return "K";
  if (d < half - 1) return "R";
  if (d === half - 1) return "C";
  if (d === half) return "K";
  return d >= half + 4 ? "O" : "D";
}

/** A strip that reads the same from either edge: edge rows, then the centre. */
function strip(edges, half, centre) {
  const h = (edges.length + half) * 2 + 1;
  const mid = (h - 1) / 2;
  return {
    h,
    at(x, y) {
      const v = Math.abs(y - mid);
      return v <= half ? centre(x, v, y - mid) : edges[mid - v](x);
    },
  };
}
const plain = (c, n = 1) => Array.from({ length: n }, () => () => c);
const seeds = (a, b, n = 2) => Array.from({ length: n }, () => (x) => grains(x, a, b));

/* --- The drafts ------------------------------------------------------------ */
const DRAFTS = {
  /* The house strip: page headings, and the edges of the quotation. Eleven
     threads and one motif, because it is only ever seen narrow — anything
     finer closes up into noise. */
  band: { w: 16, ...strip(
    [...plain("K"), ...plain("R"), ...plain("K")],
    2, (x, v) => ["C", "R", "R", "C", "K"][out(x, 16) + v] ?? "K") },

  /* One per journal category, so a post without a photograph still has a face
     of its own. */
  events: { w: 40, ...strip(
    [...plain("R", 8), ...plain("K", 2), ...plain("O"), ...seeds("K", "C"), ...plain("K"), ...plain("D", 2)],
    10, (x, v) => lozenge(x, v, 40, 10)) },

  announcements: { w: 24, ...strip(
    [...plain("K", 8), ...plain("R", 3), ...plain("C"), ...seeds("R", "C"), ...plain("K", 2)],
    11, (x, v) => "RRKCCKOO"[mod(Math.floor(x / 2) + v, 12) % 8] ?? "R") },

  articles: { w: 24, ...strip(
    [...plain("D", 6), ...plain("K", 2), ...plain("C"),
     ...Array.from({ length: 6 }, (_, y) => (x) => teeth(x, 5 - y, 6, "K", "C")),
     ...plain("K", 2), ...plain("R", 3), ...plain("O")],
    3, (x) => grains(x, "K", "C")) },

  photographs: { w: 20, ...strip(
    [...plain("R", 6), ...plain("O"), ...plain("K", 2), ...seeds("K", "C"), ...plain("K", 2)],
    10, (x, v) => {
      const d = Math.max(out(x, 20), Math.floor(v / 2));
      return ["C", "R", "K", "C", "K", "R"][d];
    }) },
};

/* --- Cells to SVG: one path per dye, runs of a colour joined along the row -- */
function weave({ w, h, at }) {
  const runs = {};
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; ) {
      const c = at(x, y);
      let n = 1;
      while (x + n < w && at(x + n, y) === c) n++;
      (runs[c] ??= []).push(`M${x} ${y}h${n}v1h-${n}z`);
      x += n;
    }
  }
  const paths = Object.entries(runs)
    .map(([c, d]) => `<path fill="${DYE[c]}" d="${d.join("")}"/>`).join("");
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" ` +
    `viewBox="0 0 ${w} ${h}" shape-rendering="crispEdges">${paths}</svg>\n`;
}

for (const [name, draft] of Object.entries(DRAFTS)) {
  const svg = weave(draft);
  await writeFile(join(root, `assets/img/sadu-${name}.svg`), svg);
  console.log(`weave: sadu-${name}.svg  ${draft.w}x${draft.h} threads  ${(svg.length / 1024).toFixed(1)} KB`);
}
