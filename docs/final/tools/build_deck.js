// FBD Bank — final presentation (15 min, three speakers). Build: node build_deck.js
const pptxgen = require("pptxgenjs");
const { applyTheme } = require("/mnt/skills/public/pptx/scripts/apply_theme.js");
const fs = require("fs");
const sizeOf = (p) => { const b = fs.readFileSync(p); return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) }; };

const FIG = "/home/claude/banking-app/docs/final/figures/";
const SCR = "/home/claude/banking-app/docs/final/screens/";
const THEME = {
  name: "FBD Bank", headFontFace: "Arial", bodyFontFace: "Calibri",
  colors: { dk1: "141B2D", lt1: "FFFFFF", dk2: "475569", lt2: "F1F4F9",
    accent1: "F2553D", accent2: "6E5BD6", accent3: "0F9D7A", accent4: "F2A93B", accent5: "94A3B8", accent6: "1E293B",
    hlink: "6E5BD6", folHlink: "475569" },
};
const INK = "141B2D", CORAL = "F2553D", VIOLET = "6E5BD6", GREEN = "0F9D7A", MUTED = "475569", TINT = "F1F4F9", WHITE = "FFFFFF", LINE = "D8DEE9";

const pres = new pptxgen();
pres.layout = "LAYOUT_WIDE"; // 13.33 x 7.5
pres.title = "FBD Bank — A Digital Banking System for Shared Group Money";
pres.author = "Finger Burning Dragon";
pres.theme = { headFontFace: THEME.headFontFace, bodyFontFace: THEME.bodyFontFace };
const C = pres.SchemeColor;

pres.defineSlideMaster({
  title: "DARK", background: { color: INK },
  objects: [{ placeholder: { options: { name: "title", type: "title", x: 0.8, y: 2.3, w: 11.7, h: 1.6, fontSize: 44, bold: true, color: WHITE, fontFace: "Arial", valign: "top", align: "left", margin: 0 }, text: "" } }],
});
pres.defineSlideMaster({
  title: "CONTENT", background: { color: WHITE },
  objects: [
    { placeholder: { options: { name: "title", type: "title", x: 0.6, y: 0.35, w: 9.7, h: 0.9, fontSize: 28, bold: true, color: INK, fontFace: "Arial", valign: "middle", align: "left", margin: 0 }, text: "" } },
    { text: { text: "FBD Bank · Final presentation", options: { x: 0.6, y: 7.02, w: 6, h: 0.3, fontSize: 10, color: MUTED, margin: 0 } } },
  ],
  slideNumber: { x: 12.2, y: 7.02, w: 0.5, h: 0.3, fontSize: 10, color: MUTED, align: "right" },
});

const T = (s, text, o) => s.addText(text, { isTextBox: true, fontFace: "Calibri", color: INK, margin: 0, ...o });
const card = (s, x, y, w, h, fill = TINT) => s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x, y, w, h, fill: { color: fill }, line: { color: fill }, rectRadius: 0.12 });
const dot = (s, x, y, label, color = CORAL, d = 0.55) => {
  s.addShape(pres.shapes.OVAL, { x, y, w: d, h: d, fill: { color }, line: { color } });
  T(s, label, { x, y, w: d, h: d, align: "center", valign: "middle", fontSize: 16, bold: true, color: WHITE, fontFace: "Arial" });
};
const img = (s, path, x, y, maxW, maxH) => {
  const { w, h } = sizeOf(path); const r = Math.min(maxW / w, maxH / h);
  const W = w * r, H = h * r;
  s.addImage({ path, x: x + (maxW - W) / 2, y: y + (maxH - H) / 2, w: W, h: H });
};
const speaker = (s, who) => {
  s.addShape(pres.shapes.ROUNDED_RECTANGLE, { x: 10.55, y: 0.5, w: 2.15, h: 0.42, fill: { color: TINT }, line: { color: TINT }, rectRadius: 0.21 });
  T(s, who, { x: 10.55, y: 0.5, w: 2.15, h: 0.42, align: "center", valign: "middle", fontSize: 12, color: MUTED });
};
const content = (sec, title, who) => { const s = pres.addSlide({ masterName: "CONTENT", sectionTitle: sec }); s.addText(title, { placeholder: "title" }); speaker(s, who); return s; };

// ---------------------------------------------------------------- 1 Title (Flora)
pres.addSection({ title: "Problem and idea" });
let s = pres.addSlide({ masterName: "DARK", sectionTitle: "Problem and idea" });
s.addText("A Digital Banking System for Shared Group Money", { placeholder: "title" });
T(s, "FBD Bank · Software Engineering term project · Final presentation", { x: 0.8, y: 4.0, w: 11, h: 0.5, fontSize: 18, color: "CBD5E1" });
T(s, "Team Finger Burning Dragon — Flora Denoulet · Jon Henrik Tjemsland · Junseop Kim", { x: 0.8, y: 5.6, w: 11, h: 0.4, fontSize: 16, color: WHITE });
T(s, "Live system: nest-crew-moneyflow.lovable.app", { x: 0.8, y: 6.05, w: 11, h: 0.4, fontSize: 16, color: CORAL, bold: true });
dot(s, 0.8, 1.2, "₩", CORAL, 0.8);
s.addNotes(`[Flora — about 5 minutes for slides 1 to 5]
Good afternoon. We are team Finger Burning Dragon: Flora, Jon and Junseop. Our project is FBD Bank, a web bank for money that people share — a couple's household budget, a club's dues, a church's building fund. Everything you will see is running online at the address on the slide, with fictitious money. I will explain the problem and our idea, Jon will present the requirements and the design, and Junseop will show how we built it with vibe coding and how we verified it.`);

// ---------------------------------------------------------------- 2 Problem (Flora)
s = content("Problem and idea", "Shared money is still managed by hand", "Flora");
const groups = [
  ["Couple", "Minji and Joon transfer their share of rent and groceries every payday. When one forgets, the rent payment fails."],
  ["Club", "Seoul Trail Club keeps all dues in one pot. Nobody can see what is left for gear, promotion or hikes."],
  ["Church", "Members give privately, but the treasurer still needs a full record for accountability."],
];
groups.forEach(([h, t], i) => {
  const x = 0.6 + i * 4.1; card(s, x, 1.6, 3.8, 3.7);
  dot(s, x + 0.35, 1.9, String(i + 1), [CORAL, VIOLET, GREEN][i]);
  T(s, h, { x: x + 0.35, y: 2.65, w: 3.1, h: 0.5, fontSize: 22, bold: true, fontFace: "Arial" });
  T(s, t, { x: x + 0.35, y: 3.2, w: 3.1, h: 1.9, fontSize: 16, color: MUTED, valign: "top" });
});
T(s, "And when a payment nobody recognises appears, there is no way to report it — and staff who investigate see everyone's personal data.", { x: 0.6, y: 5.65, w: 12.1, h: 0.8, fontSize: 18, color: INK });
s.addNotes(`Think of three groups. A couple shares rent and groceries: each payday both must remember to transfer their share by hand, and if one forgets, the rent fails. A hiking club collects dues into one account, but the money sits in one pot, so they cannot see how much is left for equipment or for trips. A church collects offerings; members want to give privately, but the treasurer needs a full record. And in all three cases, if a payment appears that nobody recognises, there is no structured way to report it — and the bank employee who investigates usually sees everybody's personal details.`);

// ---------------------------------------------------------------- 3 Related work (Flora)
s = content("Problem and idea", "Existing group accounts solve only part of it", "Flora");
const cols = [
  ["KakaoBank · Toss Bank", "Group account = one pot with members. Dues reminders, co-leaders. 13.1 million users of KakaoBank's group account (2026).", MUTED],
  ["Monzo Salary Sorter", "Splits one person's salary into pots automatically — but only inside that person's own accounts.", MUTED],
  ["FBD Bank", "Income split automatically into personal and group accounts · several budgets per group · every won traced to its sender · each group chooses who sees contributions.", CORAL],
];
cols.forEach(([h, t, c], i) => {
  const x = 0.6 + i * 4.1; const fill = i === 2 ? INK : TINT; card(s, x, 1.6, 3.8, 4.3, fill);
  T(s, h, { x: x + 0.35, y: 1.9, w: 3.1, h: 0.6, fontSize: 20, bold: true, fontFace: "Arial", color: i === 2 ? CORAL : INK });
  T(s, t, { x: x + 0.35, y: 2.6, w: 3.1, h: 3.0, fontSize: 16, color: i === 2 ? WHITE : MUTED, valign: "top" });
});
T(s, "Sources: Aju Business Daily (2018), CEO Score Daily (2023), Newspim (2026), monzo.com", { x: 0.6, y: 6.25, w: 12, h: 0.3, fontSize: 11, color: MUTED });
s.addNotes(`Group accounts exist. KakaoBank's group account has over thirteen million users, and Toss Bank added co-leaders. But they treat a group as one pot with members, and they help the owner remind members to pay. Monzo's Salary Sorter does split a salary automatically, but only into one person's own pots. FBD Bank combines both directions: income is split the moment it arrives, a share can go straight to a group, a group can hold several budgets, every won is traced to the member who sent it, and each group decides whether members can see each other's contributions.`);

// ---------------------------------------------------------------- 4 Building blocks (Flora)
s = content("Problem and idea", "Three building blocks, no special cases", "Flora");
const blocks = [
  ["Personal account", "Spending or savings, owned by one user. Never below ₩0.", CORAL],
  ["Group (OWT) account", "Owned by a group. Money comes in only from members; it leaves only as a payment by the owner or a payer.", VIOLET],
  ["Router", "A number that holds ₩0. Every amount that arrives is split at once by ordered rules: 30 %, ₩200,000, rest.", GREEN],
];
blocks.forEach(([h, t, c], i) => {
  const y = 1.55 + i * 1.75; card(s, 0.6, y, 6.6, 1.5);
  dot(s, 0.9, y + 0.45, ["P", "G", "R"][i], c, 0.6);
  T(s, h, { x: 1.75, y: y + 0.2, w: 5.2, h: 0.45, fontSize: 20, bold: true, fontFace: "Arial" });
  T(s, t, { x: 1.75, y: y + 0.65, w: 5.2, h: 0.75, fontSize: 15, color: MUTED, valign: "top" });
});
img(s, SCR + "02-home-minji.png", 7.55, 1.55, 5.2, 4.95);
T(s, "Minji's accounts: her router sends 30 % to “Our home”, ₩200,000 to savings, ₩50,000 to the church", { x: 7.55, y: 6.5, w: 5.2, h: 0.45, fontSize: 11, color: MUTED });
s.addNotes(`Instead of building separate features for couples, clubs and churches, we use three building blocks. A personal account belongs to one user. A group account — we call it a one-way-transfer account — belongs to a group: money enters only by transfer from a member and leaves only as a payment by the owner or a payer, so every won can be traced. And a router is a virtual account number that never holds money: whatever arrives is split immediately by ordered rules. On the right is Minji's home page: her salary goes to her router, which sends 30 percent to the household, two hundred thousand won to savings and fifty thousand to the church.`);

// ---------------------------------------------------------------- 5 Templates & visibility (Flora)
s = content("Problem and idea", "Templates combine the blocks in one step", "Flora");
const tpl = [["Couple", "One shared account · partner invited as payer · your share added to your router"], ["Club", "One account per budget · one club number that splits dues 20 / 30 / 50 %"], ["Church", "One fund · visibility private: members see only their own giving"]];
tpl.forEach(([h, t], i) => {
  const y = 1.55 + i * 1.45; card(s, 0.6, y, 5.6, 1.25);
  T(s, h, { x: 0.9, y: y + 0.15, w: 5.0, h: 0.4, fontSize: 19, bold: true, fontFace: "Arial", color: [CORAL, VIOLET, GREEN][i] });
  T(s, t, { x: 0.9, y: y + 0.55, w: 5.0, h: 0.6, fontSize: 15, color: MUTED, valign: "top" });
});
T(s, "Visibility per group: members see every contribution, or private.", { x: 0.6, y: 6.05, w: 5.6, h: 0.6, fontSize: 15, bold: true });
img(s, SCR + "07-church-private-minji.png", 6.55, 1.55, 6.2, 5.1);
s.addNotes(`Setting up these combinations by hand would be too much work, so the system offers templates. Couple creates one shared account, invites the partner as a payer and adds your share to your router. Club creates one account per budget and one club number that splits every payment, for example twenty, thirty and fifty percent. Church creates a fund whose visibility is private. On the right you see Grace Church from Minji's point of view: she sees her own giving and the total, but not who else gave what. The template is only a starting point — every setting can be changed later. Now Jon will explain the requirements.`);

// ---------------------------------------------------------------- 6 Requirements (Jon)
pres.addSection({ title: "Requirements and design" });
s = content("Requirements and design", "Requirements: 13 use cases, 113 testable criteria", "Jon");
const stats = [["13", "use cases = functional requirements"], ["113", "acceptance criteria"], ["10", "non-functional requirements"], ["7", "domain rules"]];
stats.forEach(([n, l], i) => {
  const y = 1.55 + i * 1.25;
  T(s, n, { x: 0.6, y, w: 1.9, h: 0.9, fontSize: 48, bold: true, color: [CORAL, VIOLET, GREEN, INK][i], fontFace: "Arial" });
  T(s, l, { x: 2.55, y: y + 0.2, w: 2.9, h: 0.6, fontSize: 16, color: MUTED });
});
img(s, FIG + "usecase.png", 5.7, 1.45, 7.05, 5.3);
s.addNotes(`[Jon — about 5 minutes for slides 6 to 11]
Our requirements specification has thirteen use cases, from registration to data-access consent, and each use case is one functional requirement. Every requirement has acceptance criteria written so that they can be tested — one hundred and thirteen in total — plus ten non-functional requirements, such as performance, security and privacy, and seven domain rules for money. The use case diagram on the right shows the actors: visitor, client, group owner, group member and payer, and administrator. The two supporting use cases at the bottom validate every money movement and split amounts that arrive at a router.`);

// ---------------------------------------------------------------- 7 Review response (Jon)
s = content("Requirements and design", "We answered all 81 points of the interim review", "Jon");
T(s, "81", { x: 0.6, y: 1.6, w: 2.6, h: 1.2, fontSize: 72, bold: true, color: CORAL, fontFace: "Arial" });
T(s, "review points, 70 distinct, each resolved in the specification or the design", { x: 0.6, y: 2.85, w: 3.6, h: 1.0, fontSize: 16, color: MUTED });
const dec = [["No negative balances", "No account, personal or group, may go below ₩0 — checked on the server in the same transaction."], ["No undo", "A committed transaction is final; a correction is a new transaction."], ["No deposit limit", "Fictitious money: any whole amount up to about 9 × 10¹⁵ won."]];
dec.forEach(([h, t], i) => {
  const y = 1.55 + i * 1.6; card(s, 4.7, y, 8.0, 1.35);
  dot(s, 4.95, y + 0.4, String(i + 1), INK);
  T(s, h, { x: 5.75, y: y + 0.17, w: 6.7, h: 0.45, fontSize: 19, bold: true, fontFace: "Arial" });
  T(s, t, { x: 5.75, y: y + 0.62, w: 6.7, h: 0.6, fontSize: 15, color: MUTED, valign: "top" });
});
s.addNotes(`After the interim report we received eighty-one review points, seventy after removing duplicates. We resolved every one of them in the specification or the design, and we took three product decisions that apply everywhere. First, no balance may ever go below zero, and the check happens on the server in the same transaction as the debit. Second, there is no undo: a committed transaction is final and a correction is a new transaction. Third, because the money is fictitious, there is no upper limit on deposits.`);

// ---------------------------------------------------------------- 8 Router rule (Jon)
s = content("Requirements and design", "One exact rule for every split", "Jon");
T(s, "Minji's salary of ₩3,400,000 arrives at her router", { x: 0.6, y: 1.5, w: 12, h: 0.45, fontSize: 18, bold: true });
const bar = (y, parts) => { let x = 0.6; parts.forEach(([w, c, label]) => { s.addShape(pres.shapes.RECTANGLE, { x, y, w, h: 0.75, fill: { color: c }, line: { color: WHITE, width: 2 } }); T(s, label, { x: x + 0.1, y, w: w - 0.2, h: 0.75, fontSize: 14, color: WHITE, bold: true, valign: "middle" }); x += w; }); };
bar(2.05, [[3.6, CORAL, "30 % → Our home ₩1,020,000"], [1.4, VIOLET, "₩200,000"], [7.1, GREEN, "Rest → spending ₩2,180,000"]]);
T(s, "Ji-ho's rule sends ₩30,000 of his salary to the club router, which splits it again", { x: 0.6, y: 3.2, w: 12, h: 0.45, fontSize: 18, bold: true });
bar(3.75, [[2.42, CORAL, "Marketing ₩6,000"], [3.63, VIOLET, "Materials ₩9,000"], [6.05, GREEN, "Joint exercises ₩15,000"]]);
const rules = ["A percentage is taken of the full amount received, rounded down; no rule takes more than what is left.", "The whole split commits in one transaction, credited to the member who sent the money.", "Every split records the rule version it used; a rule stops when its owner leaves the group."];
s.addText(rules.map((r, i) => ({ text: r, options: { bullet: true, breakLine: i < rules.length - 1 } })), { isTextBox: true, x: 0.6, y: 4.9, w: 12, h: 1.7, fontSize: 16, color: INK, fontFace: "Calibri", paraSpaceAfter: 6, margin: 0 });
s.addNotes(`The core of the system is the router, so its rule must be exact. When Minji's salary of three million four hundred thousand won arrives, thirty percent of the full amount goes to the household, two hundred thousand to savings, and the rest to her spending account. A rule can also send money to a group's router, which splits it again: Ji-ho's thirty thousand won of dues becomes six, nine and fifteen thousand in the club's three budgets. Percentages are always taken of the full amount and rounded down, the whole split commits in one transaction and is credited to the sender, and every split records the version of the rules it used.`);

// ---------------------------------------------------------------- 9 Architecture (Jon)
s = content("Requirements and design", "Design: every rule lives on the server", "Jon");
const layers = [["Pages (React)", "Show what the server sends; decide nothing", TINT, INK], ["Server functions", "Session check · 25 validated operations · per-user view", VIOLET, WHITE], ["Pure domain core", "Every business rule as a function of the bank model — testable without a database", CORAL, WHITE], ["PostgreSQL (Lovable Cloud)", "16 tables, closed to browsers; atomic writes with a version check", INK, WHITE]];
layers.forEach(([h, t, f, c], i) => {
  const y = 1.5 + i * 1.3; card(s, 0.6, y, 7.0, 1.1, f);
  T(s, h, { x: 0.9, y: y + 0.12, w: 6.4, h: 0.42, fontSize: 19, bold: true, color: c, fontFace: "Arial" });
  T(s, t, { x: 0.9, y: y + 0.55, w: 6.4, h: 0.45, fontSize: 14.5, color: c === WHITE ? "E2E8F0" : MUTED });
});
card(s, 8.0, 1.5, 4.7, 5.0);
T(s, "Why", { x: 8.3, y: 1.75, w: 4.1, h: 0.45, fontSize: 20, bold: true, fontFace: "Arial", color: CORAL });
const why = ["Generated code often checks rules only in the browser — the instructor's main warning.", "Here a page can be regenerated or restyled without being able to break a balance, a permission or a privacy rule.", "A user receives only what they may see: in a private group, others' gifts arrive without a name."];
s.addText(why.map((r, i) => ({ text: r, options: { bullet: true, breakLine: i < why.length - 1 } })), { isTextBox: true, x: 8.3, y: 2.3, w: 4.1, h: 4.0, fontSize: 15, color: INK, fontFace: "Calibri", paraSpaceAfter: 8, margin: 0, valign: "top" });
s.addNotes(`The most important design decision follows from vibe coding. The instructor warned us that generated code often checks transfers and permissions only in the browser. So in our design the pages decide nothing. Every change is one of twenty-five named operations that the server validates and runs for the logged-in user only. All business rules are pure functions in a domain core, which we can test without a database. Each user receives only a projection of the data they may see. And the sixteen database tables are closed to browsers. The result: the generated pages could be rebuilt completely without being able to break a balance, a permission or a privacy rule.`);

// ---------------------------------------------------------------- 10 Concurrency (Jon)
s = content("Requirements and design", "Twenty requests, one at a time", "Jon");
img(s, FIG + "seq-00-pipeline.png", 0.6, 1.4, 6.9, 5.3);
const steps = [["Load", "the whole bank and its version v"], ["Operate", "on the in-memory model; refuse with a reason, or change it"], ["Apply", "only the changed rows, in one transaction, if the version is still v"], ["Retry", "if another request committed first — on the newer data"]];
steps.forEach(([h, t], i) => {
  const y = 1.5 + i * 1.3; dot(s, 7.9, y + 0.1, String(i + 1), [CORAL, VIOLET, GREEN, INK][i]);
  T(s, h, { x: 8.65, y, w: 4.0, h: 0.42, fontSize: 19, bold: true, fontFace: "Arial" });
  T(s, t, { x: 8.65, y: y + 0.42, w: 4.0, h: 0.7, fontSize: 15, color: MUTED, valign: "top" });
});
s.addNotes(`How do we guarantee that two simultaneous transfers cannot together overdraw an account? Every change follows the same pipeline, shown in this sequence diagram. The server loads the bank with its version number, runs the operation on the in-memory model, and asks the database to apply only the changed rows — in one transaction, and only if the version is still the one it loaded. If another request committed first, the database refuses and the operation runs again on the newer data. So every check, including the balance check, is made against the latest committed state.`);

// ---------------------------------------------------------------- 11 Database (Jon)
s = content("Requirements and design", "Data design: 16 tables with enforced integrity", "Jon");
img(s, FIG + "er.png", 0.6, 1.4, 8.0, 5.4);
const db = ["Balances are never stored — they are computed from the ledger, so they cannot disagree with it.", "23 foreign keys, value checks and amount > 0 in the database, on top of the domain rules.", "Every split points to its cause and its rule version.", "A sequence diagram for every one of the 13 functions in the report."];
s.addText(db.map((r, i) => ({ text: r, options: { bullet: true, breakLine: i < db.length - 1 } })), { isTextBox: true, x: 8.9, y: 1.6, w: 3.8, h: 5.0, fontSize: 15, color: INK, fontFace: "Calibri", paraSpaceAfter: 10, margin: 0, valign: "top" });
s.addNotes(`The data design has sixteen tables. Two choices matter. First, balances are never stored: a balance is computed from the ledger, so it can never disagree with it. Second, integrity is enforced twice — by the domain rules and by the database, with twenty-three foreign keys, value checks and a check that every amount is above zero. Each split records the transaction that caused it and the rule version it used. The report contains the full table specification and a sequence diagram for every function. Junseop will now show how we built and verified the system.`);

// ---------------------------------------------------------------- 12 Development (Junseop)
pres.addSection({ title: "Implementation and verification" });
s = content("Implementation and verification", "Built with Lovable, one document at a time", "Junseop");
const hist = [["Prototype", "All screens, browser only"], ["Requirements", "Rules moved to a pure core and the server"], ["Interim report", "Budgets, offered rules, ledger tests"], ["Use cases", "Checks in the order of the use cases"], ["Correction", "A chat instruction broke the % rule — fixed"], ["Final spec", "16 tables, new rules, concurrency tests"], ["Evaluation", "8 gaps found and closed"]];
hist.forEach(([h, t], i) => {
  const x = 0.6 + i * 1.75; const c = i === 4 ? CORAL : i === 6 ? GREEN : VIOLET;
  s.addShape(pres.shapes.OVAL, { x: x + 0.55, y: 2.05, w: 0.5, h: 0.5, fill: { color: c }, line: { color: c } });
  if (i < hist.length - 1) s.addShape(pres.shapes.LINE, { x: x + 1.05, y: 2.3, w: 1.25, h: 0, line: { color: LINE, width: 2 } });
  T(s, String(i + 1), { x: x + 0.55, y: 2.05, w: 0.5, h: 0.5, align: "center", valign: "middle", fontSize: 14, bold: true, color: WHITE, fontFace: "Arial" });
  T(s, h, { x, y: 2.75, w: 1.6, h: 0.45, align: "center", fontSize: 15, bold: true, fontFace: "Arial" });
  T(s, t, { x, y: 3.2, w: 1.6, h: 1.1, align: "center", fontSize: 13, color: MUTED, valign: "top" });
});
card(s, 0.6, 4.75, 12.1, 1.75);
T(s, "Lesson: the generator follows the documents it is given — including their gaps.", { x: 0.9, y: 4.95, w: 11.5, h: 0.5, fontSize: 19, bold: true, fontFace: "Arial", color: CORAL });
T(s, "When a chat message contradicted the specification, the system followed the chat. So the final prompt points to one source of truth: the specification and the tests.", { x: 0.9, y: 5.5, w: 11.5, h: 0.85, fontSize: 16, color: INK, valign: "top" });
s.addNotes(`[Junseop — about 5 minutes for slides 12 to 16]
We generated the system with Lovable and its built-in backend, feeding it our documents one at a time: first the prototype, then the requirements, the interim report, the use case model and finally the final specification. The commit history shows seven main steps. The most instructive one is step five: a chat instruction contradicted the specification, the generator followed the chat, and the percentage rule broke until we gave it the specification again. Our lesson is that the generator follows the documents it is given, including their gaps — so the final prompt must point to one source of truth.`);

// ---------------------------------------------------------------- 13 Verification (Junseop)
s = content("Implementation and verification", "Verified independently, not only by its own tests", "Junseop");
s.addChart(pres.charts.BAR, [{ name: "Checks", labels: ["After fixing the 8 gaps", "First run"], values: [64, 55] }], {
  x: 0.6, y: 1.5, w: 6.2, h: 4.6, barDir: "bar", chartColors: [VIOLET], showValue: true, dataLabelPosition: "outEnd", dataLabelColor: INK, dataLabelFontSize: 14, dataLabelFontFace: "+mn-lt",
  catAxisLabelColor: MUTED, catAxisLabelFontSize: 13, catAxisLabelFontFace: "+mn-lt", valAxisHidden: true, valAxisMaxVal: 70, valAxisMinVal: 0, valGridLine: { style: "none" }, catGridLine: { style: "none" },
  showLegend: false, showTitle: true, title: "64 checks written from the specification", titleFontSize: 15, titleColor: INK, titleFontFace: "+mn-lt",
});
const vstats = [["117", "automated tests, all passing"], ["106 / 113", "acceptance criteria verified by tests or on the live system"], ["8", "unmet criteria found by the independent evaluation, then fixed"]];
vstats.forEach(([n, l], i) => {
  const y = 1.55 + i * 1.55;
  T(s, n, { x: 7.3, y, w: 5.4, h: 0.75, fontSize: 40, bold: true, color: [GREEN, INK, CORAL][i], fontFace: "Arial" });
  T(s, l, { x: 7.3, y: y + 0.75, w: 5.4, h: 0.6, fontSize: 15, color: MUTED });
});
s.addNotes(`How do we know it is correct? First, the generated project has one hundred and seventeen automated tests, all passing. Second — and this is the part we are proudest of — one of us wrote sixty-four checks directly from the specification, without looking at the code, and ran them against the generated system. The first run passed fifty-five. The failures pointed to eight unmet acceptance criteria, for example rule versions and the salary-only router. We gave exactly those gaps to the generator in one prompt, and afterwards all checks passed. In total one hundred and six of the one hundred and thirteen criteria are verified by tests or on the live system; the report lists the seven that are not.`);

// ---------------------------------------------------------------- 14 Live self-test (Junseop)
s = content("Implementation and verification", "On the production database: exactly ten of twenty", "Junseop");
img(s, SCR + "10-selftest.png", 0.6, 1.4, 6.6, 5.3);
const live = [["AC-07.10", "20 simultaneous ₩1,000 transfers from ₩10,000 → exactly 10 succeed, balance ₩0"], ["AC-09.8", "20 simultaneous payments by owner and payer → exactly 10"], ["NFR-02", "Every balance equals its ledger; all 28 router splits add up"], ["NFR-01", "10 users at once: 95 % of overviews in 1.48 s (limit 3 s)"]];
live.forEach(([h, t], i) => {
  const y = 1.5 + i * 1.3; card(s, 7.55, y, 5.15, 1.1);
  T(s, h, { x: 7.8, y: y + 0.1, w: 4.7, h: 0.4, fontSize: 16, bold: true, color: i === 3 ? VIOLET : GREEN, fontFace: "Arial" });
  T(s, t, { x: 7.8, y: y + 0.48, w: 4.7, h: 0.55, fontSize: 14, color: INK, valign: "top" });
});
s.addNotes(`Tests on a fake database are not enough for money, so the administrator can run a self-test against the real production database. Twenty transfers of one thousand won start at the same moment from an account holding ten thousand. Exactly ten succeed, ten are refused for insufficient balance, and the balance ends at zero. The same holds for twenty simultaneous payments by two people from a group account, and every balance agrees with the ledger. We also measured performance with ten simultaneous users: ninety-five percent of account overviews loaded within one and a half seconds, well under our three-second requirement.`);

// ---------------------------------------------------------------- 15 Demo (Junseop)
s = content("Implementation and verification", "What a user sees", "Junseop");
img(s, SCR + "04-deposit-salary-jiho.png", 0.6, 1.45, 6.0, 4.6);
img(s, SCR + "08-reports-seoyeon.png", 6.75, 1.45, 6.0, 4.6);
T(s, "Ji-ho marks a deposit as salary: the preview shows ₩30,000 to the club, split again into its budgets", { x: 0.6, y: 6.15, w: 6.0, h: 0.7, fontSize: 13, color: MUTED });
T(s, "Seo-yeon reads why the administrator wants her details, and grants consent for 72 hours — or denies it", { x: 6.75, y: 6.15, w: 6.0, h: 0.7, fontSize: 13, color: MUTED });
s.addNotes(`Two screens from the live system. On the left, Ji-ho deposits his salary into his router. Because he marked it as a salary, the preview shows thirty thousand won going to the club and being split again into its three budgets, and the rest going to his spending account. On the right, the privacy side: an administrator investigating a flagged payment sees names masked. To see Seo-yeon's details he must give a reason, which she reads here, and she can grant access for seventy-two hours or deny it. Every display of her details is logged.`);

// ---------------------------------------------------------------- 16 Final prompt & conclusion (Junseop)
s = content("Implementation and verification", "One final prompt — and what we learned", "Junseop");
const six = ["Project goal", "User roles", "Core features", "Data structure", "Pages", "Domain rules"];
six.forEach((h, i) => {
  const x = 0.6 + (i % 3) * 2.05, y = 1.5 + Math.floor(i / 3) * 1.0;
  card(s, x, y, 1.9, 0.8, i % 2 ? TINT : "FCE7E3");
  T(s, h, { x, y, w: 1.9, h: 0.8, align: "center", valign: "middle", fontSize: 14, bold: true, fontFace: "Arial" });
});
T(s, "+ attached: the specification (113 criteria) and the 7 test files, which score every regeneration", { x: 0.6, y: 3.6, w: 6.0, h: 0.7, fontSize: 15, color: MUTED });
T(s, "Regeneration: 117 / 117 tests pass", { x: 0.6, y: 4.4, w: 6.0, h: 0.5, fontSize: 17, bold: true, color: GREEN, fontFace: "Arial" });
T(s, "But it kept the data in memory only — tests check behaviour, not architecture. The prompt now requires the database explicitly.", { x: 0.6, y: 4.95, w: 6.0, h: 0.9, fontSize: 15, color: INK });
card(s, 7.0, 1.5, 5.7, 5.0, INK);
T(s, "Lessons", { x: 7.3, y: 1.75, w: 5.1, h: 0.5, fontSize: 22, bold: true, color: CORAL, fontFace: "Arial" });
const lessons = ["Precise acceptance criteria make generated code checkable.", "Keep every rule on the server; generated pages then cannot break money.", "Let someone other than the generator write tests from the specification.", "State the architecture in the prompt: tests do not enforce it."];
s.addText(lessons.map((r, i) => ({ text: r, options: { bullet: true, breakLine: i < lessons.length - 1 } })), { isTextBox: true, x: 7.3, y: 2.4, w: 5.1, h: 3.8, fontSize: 17, color: WHITE, fontFace: "Calibri", paraSpaceAfter: 12, margin: 0, valign: "top" });
s.addNotes(`Finally, reproducibility. Following the structure from the course — project goal, user roles, core features, data structure, pages and domain rules — we wrote one final prompt. It attaches the specification and our seven test files, and asks the generator to make every test pass without changing them, so a regenerated system is scored objectively. We ran it once in an empty project: all one hundred and seventeen tests passed. But the regenerated app kept its data only in memory — our tests check behaviour, not architecture — so we corrected the prompt to require the database explicitly. Our three lessons: precise acceptance criteria make generated code checkable; keeping every rule on the server means generated pages cannot break money; and tests should be written by someone other than the generator. Thank you — we are happy to take your questions.`);

// ---------------------------------------------------------------- 17 Q&A (dark)
s = pres.addSlide({ masterName: "DARK", sectionTitle: "Implementation and verification" });
s.addText("Thank you — questions?", { placeholder: "title" });
T(s, "Try it: nest-crew-moneyflow.lovable.app · example users, password demo1234", { x: 0.8, y: 4.0, w: 11.5, h: 0.5, fontSize: 18, color: CORAL, bold: true });
T(s, "Flora Denoulet · Jon Henrik Tjemsland · Junseop Kim", { x: 0.8, y: 5.6, w: 11, h: 0.4, fontSize: 16, color: WHITE });
s.addNotes(`[All] Questions. Likely questions and short answers:
- Why not lock single accounts instead of the whole bank? Correct and simple for a demonstration; the report lists finer locking as future work.
- What if two router rules add up to more than 100 percent? The page warns; rules apply in order and none takes more than what is left.
- Can the administrator see personal data? Only masked, unless the client grants consent for one flag, for 72 hours; every display is logged.
- How reproducible is the prompt? One regeneration run passed all 117 attached tests; it stored data only in memory, so the prompt now requires Lovable Cloud explicitly. The corrected prompt was not re-run.`);

pres.writeFile({ fileName: "FBD_Final_Presentation.pptx" }).then(async (f) => { await applyTheme(f, THEME); console.log("written", f); });
