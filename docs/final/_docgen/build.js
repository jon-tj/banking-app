#!/usr/bin/env node
/*
 * FBD DocGen — IEEE Technical Report style generator (v1.4)
 * Usage:  node build.js <content.js> <out.docx> [--final]
 *   --final : abort if any [[TBD: ...]] placeholder remains
 *
 * Style rules (fixed):
 *   A4, 1-inch margins, Times New Roman 12 pt, single spacing, justified
 *   Section headings  : I. II. III. (bold, caps, centered)
 *   Subsections       : A. B. C.   (bold italic, left)
 *   Sub-subsections   : 1) 2) 3)   (italic, left)          h3
 *   Item headings     : bold, left, unnumbered (FR-01 ...)  h4
 *   Tables            : "TABLE I" caption ABOVE, grid borders, gray header
 *                       no caption -> unnumbered table (e.g. FR templates)
 *                       v1.4: a non-Roman num (e.g. "D1") is kept and does not advance the Roman count
 *   Figures           : "Fig. 1." caption BELOW; v1.4: an explicit num (e.g. "S7") is kept
 *   Code              : v1.4, Courier New 8.5 pt, left, light gray box (pseudo code, prompts)
 *   Quote             : v1.4, indented 0.4 in, 11 pt (prompt text)
 *   Citations         : [n] in order of first appearance (written by author)
 *   Color             : cover page only; body is monochrome (UI screenshots excepted)
 *
 * Inline markup in text: **bold**, *italic*, `code`, \* (literal star), [[TBD: note]],
 *   cross references  @sec:key  @tab:key  @fig:key
 */
const fs = require("fs");
const path = require("path");
const {
  Document, Packer, Paragraph, TextRun, ImageRun, Table, TableRow, TableCell,
  AlignmentType, WidthType, BorderStyle, ShadingType, Header, Footer, PageNumber,
  TabStopType, LevelFormat, VerticalAlign,
} = require("docx");

const [, , contentPath, outPath, flag] = process.argv;
if (!contentPath || !outPath) { console.error("usage: node build.js <content.js> <out.docx> [--final]"); process.exit(1); }
const FINAL = flag === "--final";
const C = require(path.resolve(contentPath));
const BASE = path.dirname(path.resolve(contentPath));
const asset = p => p.startsWith("assets/") ? path.join(__dirname, p) : path.resolve(BASE, p);

const FONT = "Times New Roman";
const MONO = "Courier New";
const PAGE = { size: { width: 11906, height: 16838 }, margin: { top: 1440, bottom: 1440, left: 1440, right: 1440, header: 708, footer: 708 } };
const TEXTW = 11906 - 2880;
const ROMAN = ["", "I", "II", "III", "IV", "V", "VI", "VII", "VIII", "IX", "X", "XI", "XII", "XIII", "XIV", "XV", "XVI", "XVII", "XVIII", "XIX", "XX",
  "XXI", "XXII", "XXIII", "XXIV", "XXV", "XXVI", "XXVII", "XXVIII", "XXIX", "XXX"];

// ---------- pass 1: numbering & labels ----------
const labels = {};
let sec = 0, sub = 0, sub3 = 0, tab = 0, fig = 0;
for (const b of C.body) {
  if (b.type === "h1" && !b.unnumbered) { sec++; sub = 0; b.num = ROMAN[sec]; if (b.label) labels["sec:" + b.label] = "Section " + b.num; }
  if (b.type === "h1" && b.unnumbered) { sub = 0; }
  if (b.type === "h2") { sub++; sub3 = 0; b.num = String.fromCharCode(64 + sub); if (b.label) labels["sec:" + b.label] = "Section " + ROMAN[sec] + "-" + b.num; }
  if (b.type === "h3" && !b.unnumbered) { sub3++; b.num = sub3; }
  if (b.type === "table" && b.caption) {
    if (b.num) { const n = ROMAN.indexOf(b.num); if (n > 0) tab = n; } else { tab++; b.num = ROMAN[tab]; }
    if (b.label) labels["tab:" + b.label] = "Table " + b.num;
  }
  if (b.type === "figure") { if (!b.num) { fig++; b.num = fig; } if (b.label) labels["fig:" + b.label] = "Fig. " + b.num; }
}

// ---------- inline markup ----------
const tbd = [];
const STAR = "\uE000";
function runs(text, base = {}) {
  text = String(text).replace(/\\\*/g, STAR);
  text = text.replace(/@((?:sec|tab|fig):[\w-]+)/g, (m, k) => {
    if (!labels[k]) throw new Error("Unknown reference " + m);
    return labels[k];
  });
  text = text.replace(/\b(UC|NFR|FR|WBS|AC|DR|CR|INC|EXT|ISO\/IEC)-(?=\w)/g, "$1\u2011");
  const out = [];
  const put = (t, o) => out.push(new TextRun({ text: t.replace(new RegExp(STAR, "g"), "*"), ...base, ...o }));
  const re = /(\*\*[^*]+\*\*|\*[^*\s][^*]*\*|`[^`]+`|\[\[TBD:[^\]]*\]\])/g;
  let last = 0, m;
  while ((m = re.exec(text))) {
    if (m.index > last) put(text.slice(last, m.index), {});
    const t = m[0];
    if (t.startsWith("**")) put(t.slice(2, -2), { bold: true });
    else if (t.startsWith("`")) put(t.slice(1, -1), { font: MONO, size: Math.round((base.size || 24) * 0.9) });
    else if (t.startsWith("[[")) { tbd.push(t); put("[" + t.slice(2, -2).trim() + "]", { bold: true }); }
    else put(t.slice(1, -1), { italics: true });
    last = m.index + t.length;
  }
  if (last < text.length) put(text.slice(last), {});
  return out;
}

// ---------- block renderers ----------
const P = (text, opt = {}) => new Paragraph({
  alignment: opt.align || AlignmentType.JUSTIFIED,
  spacing: { after: opt.after ?? 120, before: opt.before ?? 0, line: 240 },
  indent: opt.indent, keepNext: opt.keepNext, keepLines: opt.keepLines, numbering: opt.numbering,
  children: runs(text, opt.run || {}),
});
const grid = { style: BorderStyle.SINGLE, size: 4, color: "000000" };
const plain = s => String(s).replace(/\*\*|`|\\/g, "");

function autoWidths(rows) {
  const n = rows[0].length;
  const len = Array.from({ length: n }, (_, j) => {
    const ls = rows.map(r => plain(r[j] ?? "").length).sort((a, b) => a - b);
    return ls[Math.floor(ls.length * 0.8)] || 1;
  });
  return len.map(l => Math.pow(Math.min(Math.max(l, 4), 90), 0.75));
}
function fitWidths(ws, rows) {
  const w = ws.map(x => x * TEXTW / ws.reduce((a, c) => a + c, 0));
  let min = rows[0].map((_, j) => Math.min(2600, Math.max(...rows.map(r => Math.max(0, ...plain(r[j] ?? "").split(/\s+/).map(s => s.length)))) * 115 + 250));
  const sumMin = min.reduce((a, c) => a + c, 0);
  if (sumMin > TEXTW * 0.9) min = min.map(x => x * TEXTW * 0.9 / sumMin);   // v1.4: many narrow columns
  for (let pass = 0; pass < 8; pass++) {
    const deficit = w.reduce((s, x, j) => s + Math.max(0, min[j] - x), 0);
    if (deficit <= 0) break;
    const slack = w.map((x, j) => Math.max(0, x - min[j]));
    const total = slack.reduce((a, c) => a + c, 0);
    if (total <= 0) break;
    for (let j = 0; j < w.length; j++) w[j] = w[j] < min[j] ? min[j] : w[j] - deficit * slack[j] / total;
  }
  const tot = w.reduce((a, c) => a + c, 0);
  const r = w.map(x => Math.max(300, Math.round(x * TEXTW / tot)));
  r[r.length - 1] = Math.max(300, r[r.length - 1] + TEXTW - r.reduce((a, c) => a + c, 0));
  return r;
}

function table(b) {
  const header = b.header !== false;
  const keep = b.keepTogether ?? b.rows.length <= 12;
  const widths = fitWidths(b.widths || autoWidths(b.rows), b.rows);
  const size = b.rows[0].length >= 6 ? 18 : 20;
  const rows = b.rows.map((r, i) => new TableRow({
    tableHeader: header && i === 0, cantSplit: true,
    children: r.map((cell, j) => new TableCell({
      width: { size: widths[j], type: WidthType.DXA },
      margins: { top: 50, bottom: 50, left: 90, right: 90 },
      verticalAlign: VerticalAlign.CENTER,
      shading: header && i === 0 ? { type: ShadingType.CLEAR, fill: "E6E6E6", color: "auto" } : undefined,
      borders: { top: grid, bottom: grid, left: grid, right: grid },
      children: String(cell ?? "").split("\n").map(line => new Paragraph({
        alignment: AlignmentType.LEFT, spacing: { after: 0, line: 240 }, keepNext: keep && i < b.rows.length - 1,
        children: runs(line, { size, bold: (header && i === 0) || undefined }),
      })),
    })),
  }));
  const cap = b.caption ? [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 0 }, keepNext: true, pageBreakBefore: !!b.pageBreakBefore,
      children: [new TextRun({ text: "TABLE " + b.num, size: 20 })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 80 }, keepNext: true,
      children: [new TextRun({ text: b.caption, size: 20, smallCaps: true })] }),
  ] : [new Paragraph({ spacing: { before: 60, after: 0 }, keepNext: true, children: [] })];
  return [...cap,
    new Table({ width: { size: TEXTW, type: WidthType.DXA }, columnWidths: widths, rows }),
    new Paragraph({ spacing: { after: 120 }, children: [] }),
  ];
}

function figure(b) {
  const file = asset(b.src);
  const img = fs.readFileSync(file);
  let w = b.width || 600;
  const ratio = b.ratio || (path.extname(file).toLowerCase() === ".png" ? img.readUInt32BE(20) / img.readUInt32BE(16) : 0.6);
  let h = Math.round(w * ratio);
  const maxH = b.maxHeight || 780;
  if (h > maxH) { w = Math.round(w * maxH / h); h = maxH; }
  return [
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 200, after: 60 }, keepNext: true,
      children: [new ImageRun({ type: path.extname(file).slice(1), data: img, transformation: { width: w, height: h } })] }),
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { after: 200 },
      children: runs("Fig. " + b.num + ".\u2002" + b.caption, { size: 20 }) }),
  ];
}

const box = { style: BorderStyle.SINGLE, size: 4, color: "999999", space: 4 };
function code(b) {
  const n = b.lines.length;
  return b.lines.map((l, k) => new Paragraph({
    alignment: AlignmentType.LEFT, spacing: { before: k === 0 ? 80 : 0, after: k === n - 1 ? 160 : 0, line: 240 },
    keepNext: n <= 40 && k < n - 1, keepLines: true, indent: { left: 120, right: 120 },
    shading: { type: ShadingType.CLEAR, fill: "F2F2F2", color: "auto" },
    border: { left: box, right: box, top: k === 0 ? box : undefined, bottom: k === n - 1 ? box : undefined },
    children: [new TextRun({ text: l.replace(/\t/g, "    ") || " ", font: MONO, size: 17 })],
  }));
}
function quote(b) {
  const ls = b.lines;
  return ls.map((l, k) => l.trim() === "" ? new Paragraph({ spacing: { after: 0 }, children: [] })
    : new Paragraph({ alignment: AlignmentType.LEFT, spacing: { after: 60, line: 240 }, indent: { left: 576 },
        border: { left: { style: BorderStyle.SINGLE, size: 12, color: "808080", space: 8 } },
        children: runs(l, { size: 21 }) }));
}

let numInstance = 0;
function render(b) {
  switch (b.type) {
    case "h1": return [new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 360, after: 160 }, keepNext: true,
      pageBreakBefore: !!b.pageBreakBefore,
      children: [new TextRun({ text: (b.num ? b.num + ". " : "") + b.text.toUpperCase(), bold: true })] })];
    case "h2": return [new Paragraph({ spacing: { before: 200, after: 100 }, keepNext: true,
      children: [new TextRun({ text: (b.num ? b.num + ". " : "") + b.text, bold: true, italics: true })] })];
    case "h3": return [new Paragraph({ spacing: { before: 160, after: 80 }, keepNext: true,
      children: runs((b.num ? b.num + ") " : "") + b.text, { italics: true }) })];
    case "h4": return [new Paragraph({ spacing: { before: 200, after: 60 }, keepNext: true,
      children: runs(b.text, { bold: true }) })];
    case "label": return [new Paragraph({ spacing: { before: 60, after: 40 }, keepNext: true,
      children: runs(b.text, { italics: true }) })];
    case "p": return [P(b.text, { keepNext: b.keepNext })];
    case "bullets": return b.items.flatMap((it, k) => {
      const item = typeof it === "string" ? { text: it, sub: [] } : it;
      const lastTop = k === b.items.length - 1;
      return [P(item.text, { numbering: { reference: "bul", level: 0 }, after: 60, keepNext: item.sub.length > 0 }),
        ...item.sub.map((s, j) => P(s, { numbering: { reference: "bul", level: 1 }, after: 40, keepNext: j < item.sub.length - 1 && !lastTop }))];
    }).concat([new Paragraph({ spacing: { after: 60 }, children: [] })]);
    case "numbered": { const inst = ++numInstance;
      return b.items.flatMap((it, k) => {
        const item = typeof it === "string" ? { text: it, sub: [] } : it;
        return [P(item.text, { numbering: { reference: "num", level: 0, instance: inst }, after: 40, keepNext: item.sub.length > 0 || (k < b.items.length - 1 && b.items.length <= 8) }),
          ...item.sub.map(s => P(s, { numbering: { reference: "bul", level: 1 }, after: 40 }))];
      }).concat([new Paragraph({ spacing: { after: 60 }, children: [] })]); }
    case "labeled":
      return b.items.map(([k, t]) => new Paragraph({
        alignment: AlignmentType.JUSTIFIED, spacing: { after: 100, line: 240 },
        indent: { left: b.indent || 720, hanging: b.indent || 720 },
        tabStops: [{ type: TabStopType.LEFT, position: b.indent || 720 }],
        children: [new TextRun({ text: k, bold: true }), new TextRun("\t"), ...runs(t)],
      }));
    case "table": return table(b);
    case "figure": return figure(b);
    case "code": return code(b);
    case "quote": return quote(b);
    case "refs": return b.items.map((t, i) => new Paragraph({
      spacing: { after: 80, line: 240 }, keepNext: i < b.items.length - 1, keepLines: true, indent: { left: 540, hanging: 540 },
      tabStops: [{ type: TabStopType.LEFT, position: 540 }],
      children: [new TextRun({ text: "[" + (b.start || i + 1) + "]\t", size: 22 }), ...runs(t, { size: 22 })],
    }));
    default: throw new Error("Unknown block type " + b.type);
  }
}

// ---------- cover (the only colored page) ----------
function cover(c) {
  const logo = fs.readFileSync(asset(c.logo));
  const center = (text, size, extra = {}, before = 0) => new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before, after: 0 },
    children: runs(text, { size, ...extra }) });
  return [
    center(c.course.toUpperCase(), 24, { bold: true }, 1400),
    center(c.docType, 24, {}, 120),
    center(c.title, 40, { bold: true }, 800),
    c.subtitle ? center(c.subtitle, 26, { italics: true }, 160) : null,
    new Paragraph({ alignment: AlignmentType.CENTER, spacing: { before: 700 },
      children: [new ImageRun({ type: "png", data: logo, transformation: { width: 120, height: Math.round(120 * logo.readUInt32BE(20) / logo.readUInt32BE(16)) } })] }),
    center("Team: " + c.team + (c.teamAbbr ? " (" + c.teamAbbr + ")" : ""), 24, { bold: true }, 300),
    ...c.members.map(m => center(m, 24, {}, 60)),
    center(c.courseLine, 24, {}, 1200),
    center(c.institution, 24),
    center(c.date, 24),
    ...(c.links || []).map((l, i) => center(l, 20, {}, i === 0 ? 120 : 0)),
  ].filter(Boolean);
}

// ---------- assemble ----------
const bodyChildren = C.body.flatMap(render);
if (FINAL && tbd.length) { console.error("FINAL build aborted. Unresolved placeholders:\n  " + [...new Set(tbd)].join("\n  ")); process.exit(2); }

const doc = new Document({
  creator: C.meta.team, title: C.meta.title,
  hyphenation: { autoHyphenation: true },
  styles: { default: { document: { run: { font: FONT, size: 24 } } } },
  numbering: { config: [
    { reference: "bul", levels: [
      { level: 0, format: LevelFormat.BULLET, text: "\u2022", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 270 } } } },
      { level: 1, format: LevelFormat.BULLET, text: "\u2013", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 900, hanging: 270 } } } },
    ] },
    { reference: "num", levels: [
      { level: 0, format: LevelFormat.DECIMAL, text: "%1.", alignment: AlignmentType.LEFT, style: { paragraph: { indent: { left: 540, hanging: 360 } } } },
    ] },
  ] },
  sections: [
    { properties: { page: PAGE }, children: cover(C.meta) },
    { properties: { page: { ...PAGE, pageNumbers: { start: 1 } } },
      headers: { default: new Header({ children: [new Paragraph({ alignment: AlignmentType.RIGHT,
        border: { bottom: { style: BorderStyle.SINGLE, size: 4, color: "000000", space: 4 } },
        children: [new TextRun({ text: C.meta.runningHead, size: 18 })] })] }) },
      footers: { default: new Footer({ children: [new Paragraph({ alignment: AlignmentType.CENTER,
        children: [new TextRun({ children: [PageNumber.CURRENT], size: 20 })] })] }) },
      children: bodyChildren },
  ],
});

let JSZip; try { JSZip = require("jszip"); } catch { JSZip = require(path.join(require.resolve("docx"), "../../node_modules/jszip")); }
async function fixSettings(buf) {
  const zip = await JSZip.loadAsync(buf);
  let xml = await zip.file("word/settings.xml").async("string");
  xml = xml.replace("<w:autoHyphenation/>", "").replace("<w:evenAndOddHeaders", "<w:autoHyphenation/><w:evenAndOddHeaders");
  zip.file("word/settings.xml", xml);
  return zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" });
}

Packer.toBuffer(doc).then(fixSettings).then(buf => {
  fs.writeFileSync(outPath, buf);
  const u = [...new Set(tbd)];
  console.log(`built ${outPath}: ${sec} sections, ${tab} roman tables, figures ${fig} auto-numbered, ${u.length} open placeholder(s)`);
});
