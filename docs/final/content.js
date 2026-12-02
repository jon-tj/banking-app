// Final report content for FBD DocGen v1.4.
// The report text lives in FBD_Final.md (assembled by assemble.py from parts/ and the
// included requirement documents). This file only maps Markdown nodes to blocks.
//   FBD_DOCGEN=/path/to/_docgen node $FBD_DOCGEN/build.js content.js FBD_Final_draft.docx
const fs = require("fs");
const path = require("path");
const DOCGEN = process.env.FBD_DOCGEN || path.join(__dirname, "../../../_docgen");
const md = require(path.join(DOCGEN, "md.js"));

let text = fs.readFileSync(path.join(__dirname, "FBD_Final.md"), "utf8");
text = text.replace(/^<div align="center">[\s\S]*?^<\/div>\s*/m, "");               // cover comes from meta
const SVG = { "use-case-model/Use Case Diagram.svg-cleaned.svg": "_build/usecase.png" };
text = text.replace(/<p align="center"><img src="([^"]+)"[^>]*?width="(\d+)%"[^>]*><\/p>\s*\n<p align="center"><em>([\s\S]*?)<\/em><\/p>/g,
  (m, src, w, cap) => `@@FIG|${SVG[src] || src}|${w}|${cap.replace(/\n/g, " ")}`);

const strip = t => t.replace(/^([IVXL]+|[A-Z]|\d+)[.)]\s+/, "");
const UNNUM = /^(Abstract|References|Appendix)/;
const body = [];
let inRefs = false;
for (const n of md.parse(text)) {
  if (n.kind === "h") {
    inRefs = n.text === "References";
    if (n.level === 2) body.push({ type: "h1", text: UNNUM.test(n.text) ? n.text : strip(n.text), unnumbered: UNNUM.test(n.text) || undefined, pageBreakBefore: /^Appendix/.test(n.text) || undefined });
    else if (n.level === 3) body.push({ type: "h2", text: strip(n.text) });
    else if (n.level === 4) body.push({ type: "h3", text: strip(n.text) });
    else body.push({ type: "h4", text: n.text });
    continue;
  }
  if (n.kind === "p" && n.text.startsWith("@@FIG|")) {
    const [, src, w, cap] = n.text.split("|");
    const m = cap.match(/^Fig\.\s*([A-Z]?\d+|[A-Z])\.\s*(.*)$/);
    body.push({ type: "figure", src, width: Math.round(600 * Number(w) / 100), num: m ? m[1] : undefined, caption: m ? m[2] : cap });
    continue;
  }
  if (inRefs && n.kind === "p" && /^\[\d+\]/.test(n.text)) {
    const last = body[body.length - 1];
    const t = n.text.replace(/^\[(\d+)\]\s*/, "");
    if (last && last.type === "refs") last.items.push(t); else body.push({ type: "refs", items: [t] });
    continue;
  }
  if (n.kind === "table") { body.push({ type: "table", rows: n.rows, header: n.header, caption: n.caption, num: n.num }); continue; }
  if (n.kind === "label") { body.push({ type: "label", text: n.text }); continue; }
  if (n.kind === "p") { body.push({ type: "p", text: n.text }); continue; }
  if (n.kind === "bullets") { body.push({ type: "bullets", items: n.items }); continue; }
  if (n.kind === "numbered") { body.push({ type: "numbered", items: n.items }); continue; }
  if (n.kind === "quote") { body.push({ type: "quote", lines: n.lines }); continue; }
  if (n.kind === "code") { body.push({ type: "code", lines: n.lines }); continue; }
  throw new Error("unmapped node " + n.kind);
}

module.exports = {
  meta: {
    title: "A Digital Banking System for Shared Group Money", team: "Finger Burning Dragon", teamAbbr: "FBD",
    course: "Software Engineering Term Project", docType: "Final Report",
    members: ["Flora Denoulet · flora.denoulet@student.howest.be", "Jon Henrik Tjemsland · piehunter123@gmail.com", "Junseop Kim · junseopkim1228@gmail.com"],
    courseLine: "Course 146063-31001, Instructor: Prof. Woo-Je Kim",
    institution: "Seoul National University of Science and Technology", date: "December 2, 2026",
    links: ["Repository: https://github.com/jon-tj/banking-app", "Execution link: https://nest-crew-moneyflow.lovable.app"],
    logo: "_build/logo.png", runningHead: "FBD — A Digital Banking System for Shared Group Money — Final Report",
  },
  body,
};
