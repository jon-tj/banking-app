/*
 * FBD DocGen — Markdown reader for the repository documents (v1.4)
 * Reads the subset used in the team's Markdown files and returns nodes that
 * content files turn into build.js blocks. Not a general Markdown parser.
 *
 *   heading   {kind:"h", level, text}
 *   paragraph {kind:"p", text}            consecutive lines are joined
 *   label     {kind:"label", text}        a paragraph that is entirely **bold**
 *   table     {kind:"table", rows, header, caption?, num?}
 *             a preceding "**Table IV. Title**" (or "Table D1.") line becomes the caption
 *   bullets   {kind:"bullets", items:[{text, sub:[...]}]}
 *   numbered  {kind:"numbered", items:[{text, sub:[...]}]}   v1.4: sub-items keep the numbering
 *   quote     {kind:"quote", lines:[...]}                    v1.4: consecutive > lines, one node
 *   code      {kind:"code", lines:[...]}                     v1.4: fenced code is kept
 * Skipped: HTML lines, horizontal rules.
 * Inline: links become their text, [`x`](url) becomes `x`, status emoji become words.
 *
 * v1.4 (2026-12-01): a "  - sub" line under a numbered item no longer starts a new
 * list, which made the following items restart at 1 (interim review 5-1).
 */
const fs = require("fs");

function clean(t) {
  return t
    .replace(/<br\s*\/?>/gi, " ")
    .replace(/\[`([^`]+)`\]\([^)]+\)/g, "`$1`")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\u2705\s*/g, "**Done.** ")
    .replace(/\u26A0\uFE0F?\s*/g, "**Partly.** ")
    .replace(/\u274C\s*/g, "**Missing.** ")
    .replace(/\*\*Missing\.\*\* Missing\./g, "**Missing.**")
    .replace(/\*\*Missing\.\*\* Missing;\s*/g, "**Missing:** ")
    .trim();
}
const cells = line => line.trim().replace(/^\|/, "").replace(/\|$/, "").split(/(?<!\\)\|/).map(c => clean(c.replace(/\\\|/g, "|")));
const isSep = line => /^\s*\|?\s*:?-{3,}/.test(line);

function parse(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const out = [];
  let para = [];
  const flush = () => {
    if (!para.length) return;
    const t = clean(para.join(" "));
    para = [];
    const m = t.match(/^\*\*([^*]+)\*\*$/);
    out.push(m ? { kind: "label", text: m[1] } : { kind: "p", text: t });
  };
  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];
    if (/^\s*$/.test(line)) { flush(); continue; }
    if (/^```/.test(line)) {
      flush();
      const code = [];
      while (++i < lines.length && !/^```/.test(lines[i])) code.push(lines[i]);
      out.push({ kind: "code", lines: code });
      continue;
    }
    if (/^\s*<\/?[a-zA-Z]/.test(line)) { flush(); continue; }
    if (/^\s*-{3,}\s*$/.test(line)) { flush(); continue; }
    let m;
    if ((m = line.match(/^(#{1,6})\s+(.*)$/))) { flush(); out.push({ kind: "h", level: m[1].length, text: clean(m[2]) }); continue; }
    if (/^\s*\|/.test(line)) {
      flush();
      const raw = [];
      while (i < lines.length && /^\s*\|/.test(lines[i])) raw.push(lines[i++]);
      i--;
      let rows = raw.filter(r => !isSep(r)).map(cells);
      let header = true;
      if (rows[0].every(c => c === "")) { rows = rows.slice(1); header = false; }
      const node = { kind: "table", rows, header };
      const prev = out[out.length - 1];
      const cm = prev && prev.kind === "label" && prev.text.match(/^Table ([IVXL]+|[A-Z]\d+)\.\s+(.+)$/);
      if (cm) { out.pop(); node.num = cm[1]; node.caption = cm[2]; }
      out.push(node);
      continue;
    }
    if ((m = line.match(/^(\s*)[-*]\s+(.*)$/))) {
      flush();
      const prev = out[out.length - 1];
      if (m[1].length >= 2 && prev && (prev.kind === "bullets" || prev.kind === "numbered")) prev.items[prev.items.length - 1].sub.push(clean(m[2]));
      else if (prev && prev.kind === "bullets" && !prev.closed) prev.items.push({ text: clean(m[2]), sub: [] });
      else out.push({ kind: "bullets", items: [{ text: clean(m[2]), sub: [] }] });
      continue;
    }
    if ((m = line.match(/^\s*\d+\.\s+(.*)$/))) {
      flush();
      const prev = out[out.length - 1];
      if (prev && prev.kind === "numbered" && !prev.closed) prev.items.push({ text: clean(m[1]), sub: [] });
      else out.push({ kind: "numbered", items: [{ text: clean(m[1]), sub: [] }] });
      continue;
    }
    if ((m = line.match(/^>\s?(.*)$/))) {
      flush();
      const prev = out[out.length - 1];
      const q = prev && prev.kind === "quote" && !prev.closed ? prev : (out.push({ kind: "quote", lines: [] }), out[out.length - 1]);
      q.lines.push(m[1]);
      continue;
    }
    // a paragraph line ends any open list or quote
    const prev = out[out.length - 1];
    if (prev && (prev.kind === "bullets" || prev.kind === "numbered" || prev.kind === "quote") && !para.length) prev.closed = true;
    para.push(line.trim());
  }
  flush();
  return out;
}

const read = file => parse(fs.readFileSync(file, "utf8"));

// Split nodes at headings of one level: [{title, nodes}], with any lead nodes under title "".
function split(nodes, level) {
  const parts = [{ title: "", nodes: [] }];
  for (const n of nodes) {
    if (n.kind === "h" && n.level === level) parts.push({ title: n.text, nodes: [] });
    else parts[parts.length - 1].nodes.push(n);
  }
  return parts;
}
// Find the part whose title, without a leading "IV. " / "A. " / "1. ", starts with name.
function part(parts, name) {
  const strip = t => t.replace(/^([IVXL]+|[A-Z]|\d+)\.\s+/, "");
  const p = parts.find(x => strip(x.title).startsWith(name));
  if (!p) throw new Error(`Section "${name}" not found; have: ${parts.map(x => x.title).join(" | ")}`);
  return p.nodes;
}

module.exports = { parse, read, split, part, clean };
