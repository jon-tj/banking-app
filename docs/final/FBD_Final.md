<div align="center">

**SOFTWARE ENGINEERING TERM PROJECT**<br>
Final Report

# A Digital Banking System for Shared Group Money

<img src="../../fbfd.jpg" alt="Finger Burning Dragon logo" width="160">

**Team: Finger Burning Dragon (FBD)**<br>
Flora Denoulet · flora.denoulet@student.howest.be<br>
Jon Henrik Tjemsland · piehunter123@gmail.com<br>
Junseop Kim · junseopkim1228@gmail.com<br>
Seoul National University of Science and Technology

Seoul National University of Science and Technology<br>
Course 146063-31001, Instructor: Prof. Woo-Je Kim<br>
December 2, 2026

Project repository: https://github.com/jon-tj/banking-app<br>
Execution link: https://nest-crew-moneyflow.lovable.app

</div>

---

## Abstract

This report presents FBD Bank, a web-based banking system in which couples, clubs and churches manage shared money with fictitious funds. The system is built from three building blocks: personal accounts owned by one user; one-way transfer (OWT) accounts owned by a group, into which money enters only by transfer from a member and from which it leaves only as a payment by a member with pay rights; and routers, virtual account numbers that hold no money and split every incoming amount by an ordered list of rules. Account system templates combine the blocks into a household account, a club with several budgets or a church fund in one step, and each group chooses whether members can see each other's contributions. Thirteen use cases cover registration and login with lockout, accounts, groups, routers, transfers, deposits, payments, history and contributions, dispute flags, administrator investigation, and consent-based access to personal data.

The requirements of the interim report were revised in response to the instructor's review of 81 points and are specified as thirteen functional requirements with 113 acceptance criteria, ten non-functional requirements and seven domain rules. The system was generated with Lovable on its built-in backend, Lovable Cloud. Its design separates a pure domain core, in which every business rule is a function of an in-memory model of the bank, from a thin server layer that authenticates the user, validates each of 25 operations, applies it, and stores the result atomically in sixteen PostgreSQL tables that browsers cannot reach. Each user receives only a projection of the data they may see, so the visibility and privacy rules hold regardless of the pages. The design is documented following the course's contents for a software design specification: database design, user interface design, class diagram, a sequence diagram for every function, interfaces and detailed design. The implementation passes its own suite of 117 automated tests, which cover 100 of the 113 acceptance criteria; an independent evaluation written from the specification found eight unmet criteria, all of which were then corrected and re-verified. The system is published at https://nest-crew-moneyflow.lovable.app, where its concurrency and ledger checks pass against the production database. A regeneration from the final prompt in an empty project passed all 117 attached tests; it also kept its data only in memory, which led to a correction of the prompt.

---

## I. Introduction

### A. Necessity of the System

Banking is the canonical transaction-processing domain. Every operation that changes a balance must be atomic, must leave the data consistent, and must remain auditable afterwards. Because these requirements are strict yet well understood, a banking system is an ideal subject for experiencing the complete software development life cycle, in which a defect in requirements or design propagates visibly into the delivered system [1], [2].

Beyond its educational value, the system addresses a widespread practical need. Much of everyday money is shared: a couple's rent and groceries, a hiking club's dues, a church's building fund. Korean banks offer group accounts, reviewed in Section II-B, and they are used at scale, but they treat a group account as one pot with a list of members. They do not move a member's share automatically when income arrives, they do not divide a group's money into budgets, and they apply one transparency rule to every group, although a club that wants to thank its largest contributors in front of its members and a church whose members give anonymously have opposite needs.

The system meets these needs with a few general rules instead of special features for each kind of group. A couple, a club and a church use the same three building blocks, configured differently by a template. This keeps the logic small enough to specify exactly, which matters for a project whose code is generated from its specifications, and it requires no connection to real financial networks, which keeps the scope realistic for one semester.

### B. Goals

The goal of the project is a working, deployed web application in which users manage personal accounts, share money in groups through OWT accounts and route income automatically, developed with the Scrum framework from requirements and UML design to implementation by AI-assisted vibe coding. Five verifiable objectives refine this goal; Section VII reports how each was verified.

- **G1 Functional completeness.** The thirteen use cases of Section IV are implemented and usable through a public execution link.
- **G2 Transactional integrity.** Every balance-changing operation is atomic, including a router deposit together with all the transfers it causes, and every stored balance equals the sum of its ledger entries.
- **G3 Traceability.** Every functional requirement is traced to a use case, design elements and test cases (Section V-K).
- **G4 Reproducibility.** The specifications and the final prompt are precise enough that re-running the prompt in a clean environment regenerates a working system, shown by a regeneration run scored by the attached tests.
- **G5 Process discipline.** Each sprint ends with a review of an increment, and each course milestone is met.

### C. Structure of the Report

Section II describes the problem, its background and related work. Section III introduces the team and its process. Section IV is the requirements specification, beginning with the changes made since the interim report. Section V is the design specification. Section VI describes the implementation by vibe coding and gives the final prompts. Section VII reports testing and verification, Section VIII the project's risks, and Section IX concludes. The full functional requirement specification and the use case descriptions are given in Appendices A and B.

---

## II. Description of the Problem

### A. Current Situation

Consider three groups, which also serve as the running examples of this report.

**A couple.** Minji and Joon share rent, utilities and groceries. Each payday, each of them must remember to transfer their share to a joint account. Amounts are agreed once but transferred by hand every month, and when one of them forgets, the rent payment fails or the other covers it.

**A club.** Seoul Trail Club collects monthly dues into an account managed by its treasurer, Hana. The money pays for promotion, equipment and shared hikes, but it sits in one pot, so the club cannot see how much is left for each purpose without a separate spreadsheet. The club would like to thank its most generous members in front of the other members, but has no record of who contributed what other than the transaction list.

**A church.** Grace Church collects offerings for its building fund. Members give at different levels and many prefer that nobody, including other members, sees how much they give. The treasurer, Choi, still needs a full record for accountability.

In all three cases, if a payment appears that nobody recognises, the group has no structured way to report it inside the service, and a bank employee investigating it would typically see the members' personal details.

### B. Background and Related Work

**Group accounts in Korea.** KakaoBank introduced its group account (*moim tongjang*) in December 2018. It is a personal account held in the name of the group owner: members invited through KakaoTalk can view the dues and the transaction history, but the rights to pay out and to close the account belong to the owner [3]. The service has since added a dues rule, with which the owner sets an amount and a due date and members receive a reminder on that date [14]. At the end of the second quarter of 2026 the group account had 13.1 million users and balances of 11.7 trillion won [15], which shows how widespread the need is. Toss Bank introduced co-leaders in 2023: any co-leader can withdraw and transfer funds, and co-leaders are notified in real time of withdrawals and transfers [4].

**Automatic sorting of income.** Monzo's Salary Sorter divides an incoming payment of more than £100 between the main balance, savings and pots for bills, and can remember the division and apply it automatically the next time a payment arrives from the same sender [13]. It is the closest existing feature to a router, but it works inside one person's accounts.

**Comparison.** The Korean services model a group as one account with members in fixed roles and help the owner remind members to pay; Monzo automates the division of one person's income. The proposed system combines both directions and differs in four respects:

- Income can be split automatically, by percentage or fixed amount, the moment it arrives, and a share can go directly to a group (Section IV-D, R-8).
- A group can hold several accounts as budgets, fed by one group router number.
- Every won in a shared account can be traced to the member who sent it, and every payment to the member who made it.
- Each group decides whether members may see individual contributions.

### C. Problems Addressed

- **P1 Manual contributions.** Members must remember to transfer their share each time income arrives.
- **P2 One pot for many purposes.** A group cannot keep separate budgets without separate, unconnected accounts or spreadsheets.
- **P3 One transparency rule for all groups.** Groups cannot choose whether members can see each other's contributions.
- **P4 Weak accountability.** It is not always clear who put money into a shared account and who took it out.
- **P5 Complex setup.** Combining accounts, members and automatic transfers correctly is too much work for an ordinary user.
- **P6 No dispute channel.** Users cannot flag a transaction they did not initiate and follow its resolution within the system.
- **P7 Oversight versus privacy.** Investigating a transaction usually grants staff unrestricted access to the client's personal data.
- **P8 Credential attacks.** Without protective measures, repeated guessing of passwords can compromise accounts.

**Table I. Problems and Addressing Use Cases**

| ID | Problem | Addressed by |
|----|---------|--------------|
| P1 | Manual contributions | UC-05 Manage Router; UC-08 Deposit Funds |
| P2 | One pot for many purposes | UC-04 Set Up Group from Template; UC-05 (group router) |
| P3 | One transparency rule for all groups | UC-06 Manage Group; UC-10 View History and Contributions |
| P4 | Weak accountability | UC-07, UC-09 (actor recorded); UC-10; UC-11 (any member can flag) |
| P5 | Complex setup | UC-04 Set Up Group from Template |
| P6 | No dispute channel | UC-11 Flag Unauthorised Transaction; UC-12 Investigate Transactions |
| P7 | Oversight versus privacy | UC-12 (masked data); UC-13 Manage Data-Access Consent |
| P8 | Credential attacks | UC-02 Log In and Log Out (lockout) |
| — | Basic functions | UC-01, UC-03; UC-09 withdrawal, kept in response to the proposal feedback (7-5) |

### D. Scope and Boundaries

**In scope:** user registration and authentication; personal spending and savings accounts; groups with OWT accounts; personal and group routers; account system templates; contribution visibility within a group; internal transfers; simulated deposits; payments and withdrawals recorded on the sender's side; transaction history; dispute flags; administrator investigation under client consent.

**Out of scope:** real money; integration with external banks or card networks; recipient-side processing of external payments; scheduled or recurring transfers (routers act only when money arrives); interest, loans and foreign currencies; native mobile applications; tax receipts for donations; regulatory identity verification; and e-mail, SMS or push notifications. Login blocks, invitations, consent requests and flag outcomes are shown only in the application, in the user's inbox. Committed transactions are final: there is no undo or refund operation, and a correction is a new transaction (DR-04). Anti-money-laundering thresholds do not apply, because the funds are fictitious; deposits therefore have no upper limit (CR-08).

---

## III. Team, Roles and Process

### A. Team Members and Roles

The team follows the Scrum framework. All three members are Developers. The accountabilities of the Product Owner and the Scrum Master are not assigned to individuals but held jointly, so every member takes part in requirements, design, vibe coding, testing and documentation. Table II records what each member was responsible for.

**Table II. Members and Responsibilities**

| Member | Scrum role | Main responsibilities |
|--------|-----------|------------------------|
| Flora | Developer (shared Product Owner and Scrum Master accountabilities) | Generation of the system in Lovable, together with Junseop (Section VI) |
| Jon | Developer (shared Product Owner and Scrum Master accountabilities) | Requirements and use case model; clickable prototype (`/demo`), which was the first input of the generated system; UI review; StarUML analysis model; NFR verification methods |
| Junseop | Developer (shared Product Owner and Scrum Master accountabilities) | Generation of the system in Lovable, together with Flora (Section VI); report generation and integration; response to the instructor's feedback; data model; design specification; independent evaluation of the implementation against the specification |

Shared accountability does not mean unassigned work. At each sprint planning every work package is assigned to one named developer, and every work item is reviewed by a developer other than its author before it is considered done. The team meets every Wednesday from 15:30 to 17:00; this meeting hosts sprint planning, reviews and retrospectives at sprint boundaries. All artefacts are kept in one GitHub repository, which is the single authoritative source.

### B. Development Process

The project ran as two-week sprints aligned with the course milestones (Table III). Sprint 0 produced the proposal and the initial product backlog from the work breakdown structure. Sprint 1 revised the requirements from delegated access to shared group money, built a clickable prototype and produced the interim report. The instructor's review of the interim report was answered at the end of Sprint 2 (Section IV-A). Sprints 3 and 4 covered design, implementation and verification. Section VIII compares this plan with what happened.

**Table III. Sprint Plan**

| Sprint | Weeks | Ends | Sprint goal |
|--------|-------|------|-------------|
| S0 | W5 | Sep. 30, 2026 | Proposal submitted; initial product backlog |
| S1 | W6–W7 | Oct. 14, 2026 | Requirements baselined for group money; clickable prototype; interim report |
| S2 | W8–W9 | Oct. 28, 2026 | Response to the interim review; design decisions |
| S3 | W10–W11 | Nov. 11, 2026 | Design models, database, core use cases |
| S4 | W12–W13 | Nov. 25, 2026 | Remaining use cases, deployment, final prompts, verification |
| R | W14 | Dec. 2, 2026 | Final report, slides and presentation |

### C. Tools

- **UML modeling:** StarUML 7 for the use case and analysis models of the interim report; the design models are written as text sources and rendered in UML 2.5 notation, so they stay in step with the code.
- **Version control:** GitHub. The generated application is synchronised by Lovable with a private repository; the specification and reports are in the team repository.
- **Vibe coding:** Lovable, with its built-in backend Lovable Cloud (Section VI).
- **Testing:** Vitest for the automated suite, run on every change.
- **Documentation:** Microsoft Word and PowerPoint; a report generator assembles this document from the Markdown sources in the repository.



---

## IV. Requirements Specification

The requirements follow the course's contents for a software requirements specification, based on IEEE Std 830 [5] with ISO/IEC/IEEE 29148 as a supplementary reference [6]. Each use case is also the name of the corresponding functional requirement, so UC-01 to UC-13 map one to one onto FR-01 to FR-13. The functional requirements with their 113 acceptance criteria are given in full in Appendix A, and the step-by-step use case descriptions in Appendix B.

### A. Changes Since the Interim Report

The instructor's review of the interim report rated the implementation difficulty and the consistency of feature names as excellent, five criteria as good and the scope as adequate, and listed 81 points (70 after removing duplicates) in eight categories. Most points concern edge cases of the rules rather than missing functions. Table IV summarises the resolutions; the identifiers in the first column are those of the review. Three decisions were taken by the team as product policy and apply everywhere:

- **No negative balances.** No account, personal or group, may go below zero (DR-01). This removes the overdraft question of the proposal entirely, makes closing an account a matter of moving its money out, and gives personal and group accounts the same concurrency rule.
- **No undo.** A committed transaction is final; corrections are new transactions (DR-04). The risk of a mis-split router amount is reduced instead by router scope (R-4) and by previews.
- **No upper limit on deposits.** The funds are fictitious and anti-money-laundering thresholds are out of scope, so any whole amount up to the largest integer the server computes exactly (about 9 × 10¹⁵) is accepted (CR-08). This also answers review point 1-8, which asked who configures the limit.

**Table IV. Resolution of the Interim Review**

| Review points | Issue | Resolution | Where |
|---------------|-------|------------|-------|
| 1-11, C-2 | Negative balances without limit; unlimited cash withdrawal | No balance may go below zero | DR-01; AC-07.8, AC-07.10, AC-09.2 |
| 1-8 | No owner of the configurable deposit limit | No business limit | CR-08; AC-08.4 |
| 1-1 | A group cannot be dissolved | Dissolution when every group account holds ₩0; history kept | AC-06.14 |
| 1-2 | How administrators are created | Seeded at deployment; registration never creates one | AC-12.6 |
| 1-3 | Failed-attempt count after a block | Restarts at zero when the block has ended | AC-02.9 |
| 1-4, 7-6 | Where invitations, consent requests and flag states appear | One in-app inbox; no external notifications | Section II-D; InboxPage |
| 1-5, Q-3 | Administrator search by e-mail conflicts with masking | Search by user identifier, account number, period, amount | FR-12 |
| 1-6 | Router rule value range | Whole 1–100 %, fixed ≥ ₩1, at most 10 rules; a router is not deleted | AC-05.9 |
| 1-7, Q-2 | Type filter lacks outgoing transfers | Direction filter: all, money in, money out | AC-10.3 |
| 1-9 | Former members in rankings | Contributions kept, marked as former members | AC-10.10 |
| 1-10 | NFR-04 not measurable | Timed test procedure | NFR-04 |
| R-1, 2-7, 5-2 | Who confirms the partner's offered rule | The partner, when accepting the invitation | AC-04.10 |
| R-2 | Rules have no version | Saving creates a new version; splits record it | AC-05.10 |
| R-3 | Group dues live in members' own routers | Kept as a documented limitation; a member's own salary-only rule to the group router covers regular dues (R-4, R-8) | Section IX-B |
| R-4 | A router splits every incoming amount | Router scope *salary only* | AC-05.11 |
| R-5 | No refund of a mis-split amount | No undo (team decision) | DR-04 |
| R-6, 2-4 | Router receipts cannot be recorded | A transaction may go to or come from a router; each split records its cause | Table D8 |
| R-7, C-1 | Rule edit and arrival at the same time; other overlaps | All changes are serialised; the first to commit wins and the others are re-run on its result | CR-07; Section V-H |
| R-8, 7-1 | A personal router cannot pay club dues | A personal rule may target a group router (two levels) | AC-05.12 |
| A-1, 4-3 | Payer rights only in criteria | Payer is a specialised group member in the diagram | Fig. 3 |
| V-1, 2-3 | Private visibility conflicts with the actor on each entry | Actor and counterparty shown as "a member" | AC-10.5 |
| V-2 | Visibility of the change log | All active members | Section V-J |
| V-3, 7-4 | Only owners can flag | Any active member can flag; reporter hidden from the owner | AC-11.2 |
| M-1 | Administrators cannot open a flag | They can, as reporter | AC-12.7 |
| M-2 | Nothing happens after a confirmed flag | Outcome recorded; no money moved | AC-12.6 |
| M-3, 5-7 | Consent request procedure undefined | Only under review, with reason; 7 days without answer = denied | AC-13.8 |
| M-4 | FR-13 has Should priority | Kept; without it administrators see masked data only | FR-13 |
| L-1, 2-9, 5-8 | Records for shared money; payer self-withdrawal | Category required for group payments; withdrawal from personal accounts only | AC-09.9 |
| Q-1 | Query combinations | Period, direction (in + out = all), counterparty | AC-10.3 |
| 2-1 | Savings → own router → group bypasses the flow rule | Savings money goes only to own personal accounts | AC-07.3 |
| 2-2 | Deposits into a group router | Deposits only to own spending account or own router | AC-08.3 |
| 2-5 | Membership states incomplete | Invited, active, declined, left, removed | AC-06.13; Fig. D |
| 2-6, 4-2 | Invitee outside the Member actor | Client (invitee) is a secondary actor of UC-06 | Appendix B |
| 2-8 | Group router creation placed inconsistently | Created under FR-05 | Appendix A |
| 2-10 | Class diagram still had `User.status` | Removed; blocks use `blocked_until` | Table D1, Fig. C |
| 3-1 – 3-6 | Implementation risks and unspecified backend | Lovable Cloud; every operation runs on the server; changes are atomic and serialised by a version check; tables closed to browsers; schema fixed in migrations | Sections V-A, V-H, VI |
| 4-1 | Administrator–UC-02 association missing | Added | Fig. 3 |
| 4-4, 4-5 | UC-13 and UC-11 «extend» semantics | Both «extend» relations removed: consent and flagging are separate use cases started by their own actors | Fig. 3 |
| 4-6 | EXT-01 named as include but drawn as extend | Kept as «extend» with the condition [destination is a router] and renamed EXT-01 | Fig. 3 |
| 4-7 | Group roles as fixed actors | Kept: UML actors are roles, and one client may hold different roles in different groups | Table VI |
| 5-1, 6-8 | Step numbering restarts; screen table header | Defect of the report generator, corrected | — |
| — | Rule order (prototype behaviour) | Rules can be reordered | AC-05.13 |
| 5-3, 5-4, 5-5, 5-6, 5-9, 5-10 | Missing criteria and exception flows | Added | AC-04.8, AC-04.9; Appendix B |
| 6-1 – 6-7 | Several names for the same thing | Glossary (Table V) | Section IV-B |
| 8-1 | Four templates are a large scope | Church and Custom are configurations of the same blocks; no extra rules | FR-04 |

### B. Glossary

**Table V. Glossary**

| Term | Meaning | Not to be called |
|------|---------|------------------|
| Personal account | A spending or savings account owned by one user | — |
| OWT account (group account) | An account owned by a group; money enters only by transfer from a member or a router and leaves only as a payment by the owner or a payer. "OWT account" names the type, "group account" a concrete account | subaccount, budget, pot |
| Router | A virtual account number that holds no money and splits every incoming amount by its rules | — |
| Group router | A router owned by a group; it sends only to the group's own accounts | group number, club number |
| Remainder account | The account that receives what a router's rules leave | — |
| Group member | An active member of a group who is not its owner, as payer or contributor | member (for invitees) |
| Active participant | Owner or group member in state *active* | active member |
| Flag | A report that a transaction was not authorised; states *open*, *under review*, *confirmed*, *rejected* | dispute flag |
| Administrator | Bank staff who investigates flags | staff, bank staff member |
| Inbox | The in-app list of invitations, consent requests and flag outcomes | notification |

### C. Building Blocks and Actors

Every feature is built from three blocks (Table VI). Templates only combine and configure them; they add no rules of their own.

**Table VI. Building Blocks and Flow Rules**

| Block | Owned by | Holds money | Money comes in | Money goes out |
|-------|----------|-------------|----------------|----------------|
| Personal account, spending | One user | Yes, never below ₩0 | Deposits by the owner; transfers from anyone; router splits | Transfers by the owner; payments and withdrawals by the owner |
| Personal account, savings | One user | Yes, never below ₩0 | Transfers from the owner's accounts; router splits | Transfers to the owner's personal accounts only |
| OWT account | A group | Yes, never below ₩0 | Transfers from active members' spending accounts; router splits | Payments by the group's owner or payers only |
| Router | A user or a group | No, always ₩0 | Deposits (personal router only); transfers from spending accounts | At once, by its rules, to its targets |

A group's members have one of three roles. The **owner** manages members, accounts, the group router and the visibility setting, and can pay. A **payer** is a group member who can also pay from the group's accounts. A **contributor** can send money in and see the group's balance and payments. The actors of the system are the Visitor, who can only register; the Client; the Group owner; the Group member, specialised as Payer; and the Administrator.

### D. Use Cases

Fig. 3 shows the use case diagram and Table VII the use cases. The use cases are unchanged in number and name since the interim report, so every identifier in the interim report remains valid. Appendix B gives their main, alternative and exception flows.

<p align="center"><img src="figures/usecase.png" alt="Fig. 3. Use case diagram" width="100%"></p>
<p align="center"><em>Fig. 3. Use case diagram, revised after the interim review (4-1, 4-4 to 4-6, A-1).</em></p>

**Table VII. Summary of Use Cases**

| ID | Use case | Primary actor | Problems | Priority |
|----|----------|---------------|----------|----------|
| UC-01 | Register User | Visitor | — | Must |
| UC-02 | Log In and Log Out | Client, Administrator | P8 | Must |
| UC-03 | Manage Personal Accounts | Client | — | Must |
| UC-04 | Set Up Group from Template | Client | P2, P5 | Must |
| UC-05 | Manage Router | Client, Group owner | P1, P2 | Must |
| UC-06 | Manage Group | Group owner; Client (invitee); Group member | P3 | Must |
| UC-07 | Transfer Funds | Client | P4 | Must |
| UC-08 | Deposit Funds | Client | P1 | Must |
| UC-09 | Make Payment or Withdrawal | Client, Group owner, Payer | P4 | Must |
| UC-10 | View History and Contributions | Client, Group member | P3, P4 | Must |
| UC-11 | Flag Unauthorised Transaction | Client, Group member | P4, P6 | Should |
| UC-12 | Investigate Transactions | Administrator | P6, P7 | Should |
| UC-13 | Manage Data-Access Consent | Client, Administrator | P7 | Should |

### E. Scenarios

**S1 Couple.** Minji chooses the *Couple* template, names the account "Our home" and invites Joon as a payer with a share of 30 %. Joon sees the invitation in his inbox, with his role and the visibility *members*, and accepts it together with the offered rule. Joon also sets "₩800,000 to Our home" in his own router. When Minji's salary of ₩3,400,000 arrives at her router, ₩1,020,000 goes to Our home and the rest to her spending account, in one transaction. Joon pays the rent from Our home with the category *rent and utilities*; the history shows that Joon made the payment.

**S2 Club.** Hana chooses the *Club* template for Seoul Trail Club and keeps the proposed accounts Marketing (20 %), Materials (30 %) and Joint exercises (50 %). She invites the members, who accept. Members transfer their ₩30,000 monthly dues to the club's router number, and each payment is split ₩6,000, ₩9,000 and ₩15,000. Ji-ho instead adds a rule "₩30,000 of every salary to the club router" to his own router, set to *salary only*, so his dues are paid when his salary arrives and other income is not touched. Hana pays a cabin deposit from Joint exercises. Because the visibility is *members*, every member sees the contributors ranked by total; nobody outside the club sees anything.

**S3 Church.** Choi chooses the *Church* template for the Grace Church building fund. Members transfer offerings, some through a rule in their own router. Because the visibility is *private*, a member sees their own giving, the fund's total and other gifts only as "a member", while Choi, as owner, sees every contribution.

**S4 Dispute.** Ji-ho, a contributor, does not recognise a ₩59,000 payment from the club's Materials account and flags it with a reason. An administrator moves the flag to *under review* and searches the transactions; names are masked. The administrator asks the payer who made the payment, not Ji-ho, for consent to see her details, giving a reason. She grants it for 72 hours from her inbox; the administrator confirms the receipt and rejects the flag with a note, which Ji-ho sees in his inbox.

### F. Domain Requirements

- **DR-01** No account balance may ever be below zero. A transfer, payment or withdrawal is executed only if the balance of its source account is at least the amount; otherwise it is rejected, the reason is shown, and nothing is recorded. The check and the debit happen on the server in the same atomic transaction, so simultaneous requests cannot together take an account below zero. Deposits and router splits only credit accounts.
- **DR-02** Every transfer debits one account and credits another, or a router, by the same amount within a single atomic transaction. At all times the sum of balances equals the total of deposits minus payments, and every stored balance equals the sum of its ledger entries. A withdrawal is a payment.
- **DR-03** Funds are in Korean won with ₩1 as the smallest unit. All amounts are stored as signed 64-bit integers, so no rounding errors can occur.
- **DR-04** A closed account can neither send nor receive. A committed transaction is never modified or deleted, and there is no undo; corrections are new transactions.
- **DR-05** A router never holds money. When an amount *A* arrives, the rules of the router's current version are applied in order: a percentage rule takes ⌊*A* × *p* / 100⌋, a fixed rule its amount, each at most what is left, and the remainder account receives the rest. A rule targeting a group router passes its share to that router, which splits it again. The incoming amount and all resulting transfers commit together; each records the actor of the incoming amount and the incoming transaction as its cause. A rule is inactive while its target is closed, or belongs to a group in which the router's owner is not an active participant; an inactive rule takes nothing.
- **DR-06** Money enters an OWT account only by transfer from an active member's spending account or by a router split, never by deposit, so every won can be traced to a member. It leaves only as a payment by the owner or a payer.
- **DR-07** Only active participants see anything of a group. Within the group, visibility *members* shows every contribution with names, ranked by total with ties ordered by earliest contribution; visibility *private* shows the owner and payers every contribution, and a contributor their own contributions with name, the group's total and other contributions only as "a member". Balances and payments are visible to every active participant.

### G. Non-functional Requirements

Non-functional requirements are classified into product, organisational and external requirements [2]. Each states how it is verified; Section VII reports the results.

- **NFR-01 Performance.** The account overview loads within 3 seconds for 95 % of requests with 10 users at the same time and 10,000 transactions in the ledger. *Verified by* a load test against the execution link: 10 simulated users for 10 minutes on a seeded ledger; pass if the 95th percentile is at most 3 seconds.
- **NFR-02 Reliability.** The system is available at least 99 % of the time during the evaluation period, and no committed transaction is lost. *Verified by* an external monitor that requests the execution link every 5 minutes from deployment to the presentation, and by the reconciliation query `private.reconcile()`, which must return no rows, together with checks that no balance is below zero and every router has passed on exactly what it received.
- **NFR-03 Security.** Passwords are stored as salted hashes, all traffic uses HTTPS, every request is authorised on the server, five failed logins block login for 24 hours, and a session ends after 30 minutes without a request. *Verified by* automated tests of direct server requests without the user interface (Section VII-B), of the lockout and of the idle limit.
- **NFR-04 Usability.** A first-time user, without training, sets up a group from a template in under two minutes in a desktop or mobile browser. *Verified by* a timed test with at least two people who have not used the system, one per browser type, given only the task "set up a group for your household"; pass if each finishes in under two minutes without help.
- **NFR-05 Maintainability.** Every acceptance criterion of a Must requirement that concerns a server rule is checked by at least one automated test. *Verified by* the traceability matrix (Section V-K) and the test report (Section VII).
- **NFR-06 Development process.** The system is implemented by AI-assisted vibe coding, and the final prompts reproduce a working system. *Verified by* a regeneration run from the final prompt in a new, empty project, scored by the number of attached tests that pass (Section VII-E).
- **NFR-07 Modeling standard.** Requirements and design models use UML 2.5 notation. The use case and analysis models of the interim report were produced with StarUML; the design models are kept as text sources in the repository and rendered in the same notation, so they can be regenerated with the code. *Verified by* a review of every diagram before submission.
- **NFR-08 Documentation.** All deliverables are in English and submitted as PDF; reports are single-spaced, 12-point, with 1-inch margins. *Verified by* a checklist before submission.
- **NFR-09 Privacy.** Clients' personal details are disclosed to administrators only under the consent of UC-13, and every disclosure is logged. Contributions are shown only as the group's visibility allows. A user joins a group only by accepting an invitation that states its visibility. *Verified by* automated tests (Section VII-B).
- **NFR-10 Ethical constraint.** Only fictitious funds and test data are handled. *Verified by* a review before deployment that no real payment provider is connected and no form asks for real financial details.

### H. Common Rules and Functional Requirements

Eight common rules apply to every functional requirement (Table VIII). The functional requirements FR-01 to FR-13 with their acceptance criteria are given in Appendix A.

**Table VIII. Common Rules**

| ID | Rule |
|----|------|
| CR-01 | Every function except registration and login requires a valid session. |
| CR-02 | Every request is authorised on the server, regardless of what the user interface shows. A request the actor may not make is rejected and changes nothing. |
| CR-03 | Every change of data is recorded with the acting user and a timestamp. |
| CR-04 | An operation that fails validation, or fails part-way, changes nothing. |
| CR-05 | Amounts are whole won, above zero, stored as signed 64-bit integers. |
| CR-06 | Time rules (login blocks, session expiry, consent expiry, unanswered consent requests) are evaluated by comparing stored timestamps with the current time when a request arrives. No scheduled job is used. |
| CR-07 | Requests that change the same account, router, membership or consent are applied one after another; the first to commit wins and later requests are checked against the state after it. |
| CR-08 | Amounts have no business upper limit; the technical limit is 9,007,199,254,740,991 won. |



---

## V. Design Specification

The design specification follows the course's contents for a software design specification: database design, user interface design, class diagram, a sequence diagram for each function, the interfaces between modules, and detailed design in pseudo code, completed by requirements traceability [1]. Its views correspond to the context, composition, information, logical, interaction, interface, state dynamics and algorithm viewpoints of IEEE Std 1016-2009 [8]. The design proceeds through the four design phases of the course: data design (Section V-C), architectural design (V-B, V-E), interface design (V-G) and procedural design (V-H). It describes the system as implemented, at commit `2005cb7` of the generated repository.

### A. Design Approach and Principles

The decisive constraint is that the code is generated by an AI assistant from prompts. The instructor's feedback on the proposal warned that generated code often checks transfers and permissions only in the user interface, and the interim review rated concurrency, server-side authorisation and reproducibility as the highest implementation risks (review points 3-1, 3-3, 3-5). The design answers these risks with six principles.

- **D1 A pure domain core.** Every business rule is a function that takes an in-memory model of the bank (the `Bank` object) and either changes it or returns the reason it refuses (`ops.ts`, `core.ts`). The core has no database, network or browser code, so every rule can be tested directly and behaves the same wherever it runs.
- **D2 Every change runs on the server.** The browser can only ask the server to run one of 25 named operations. The server identifies the user from the session, validates the arguments against a schema (`registry.ts`), runs the operation for that user and nobody else (`run.ts`), and returns either nothing or the reason for refusal (CR-02).
- **D3 Each user receives only what they may see.** After every change the server sends the user a projection of the bank (`project.ts`) containing only their own accounts and routers, the groups in which they are active, and, in private groups, other members' contributions without names or source accounts (DR-07, NFR-09).
- **D4 Atomic, serialised changes.** A change loads the bank, runs the operation, and writes back only the rows that changed, in one database transaction, on condition that no other change has been committed in the meantime; otherwise it is re-run on the newer data (CR-04, CR-07).
- **D5 Tables closed to browsers.** All tables have row-level security enabled and no policy; only the server, with its service key, reads and writes them.
- **D6 Time rules at request time.** The login block, the 30-minute idle limit, consent expiry and the 7-day rule for unanswered consent requests are decided by comparing stored times with the current time when a request arrives (CR-06). No scheduled job exists.

With these principles the generated pages are a client of a fixed, tested interface: they can be regenerated or restyled without being able to break a balance, a permission or a privacy rule.

**Cohesion and coupling.** Each operation implements one use case step and has functional cohesion. Operations communicate only through their parameters and the `Bank` object, which is data coupling. Shared logic exists once: the split algorithm (`splitPlan`) is used by the preview, transfers and deposits, and the query helper `View` answers questions such as balances, roles and the reason an action is blocked, both for the operations and for the pages.

### B. Architecture

Fig. A shows the deployment. The browser loads a React application, routed with TanStack Router, from Lovable's hosting over HTTPS. The same deployment runs a TanStack Start server, whose server functions are the only entry points to the data (Table I1). They call the domain core and a storage adapter, which uses Lovable Cloud's managed PostgreSQL database, built on the open-source Supabase foundation [9]. Authentication is implemented by the application itself rather than by the platform's sign-in service, because UC-02 requires an exact five-attempt lockout and an exact 30-minute idle limit, and the platform's own session settings cannot express the latter exactly [11].

<p align="center"><img src="figures/architecture.png" alt="Fig. A. Architecture" width="80%"></p>
<p align="center"><em>Fig. A. Architecture (deployment view).</em></p>

The system has three layers, which correspond to the stereotypes of the class diagram:

- **Boundary:** fifteen pages (Table IX). They hold no business rule; they show what the server sends and ask the server to act.
- **Control:** the server functions, the operation runner, the operations grouped by area, the projection and the storage adapter (Fig. C).
- **Entity:** the domain types of the `Bank` model, stored in sixteen tables (Section V-C).

Lovable records every change of the database structure as a migration file in the project's code [10]. The schema of this system was built in five migrations: the initial storage, one table per collection, rule versions with the fields added for the final requirements, restricted execution rights on the database functions, and the integrity constraints.

### C. Database Design

Fig. B shows the entity-relationship diagram. The domain model of the requirements maps onto the tables as follows: User → `bank_users`, with administrator rights in `bank_roles`; Account → `bank_accounts`; Group → `bank_groups`; Membership → `bank_memberships`; Router and RouterRule → `bank_routers`, `bank_router_rules` and `bank_router_versions`; Transaction → `bank_transactions`; TransactionFlag → `bank_flags` and `bank_flag_notes`; Consent → `bank_consents`; AuditEvent → `bank_audit_log`; LoginAttempt → `bank_login_attempts`. Sessions (`bank_sessions`) and the version row (`bank_version`) support principles D2 and D4.

Three choices should be read with the tables. First, balances are not stored: the balance of an account is computed from the ledger, which makes an inconsistent balance impossible by construction (DR-02). Second, times are stored as milliseconds since 1970, the representation the domain core uses. Third, the column `pos` keeps the order of each collection, on which the core relies, for example for the order of router rules.

The relationships drawn in Fig. B are enforced twice: by the operations of the domain core and by the database. A hardening migration added 23 foreign keys, check constraints on every column with a fixed set of values (types, states, roles, modes, scopes, visibilities, templates, categories), `amount > 0`, a check that an account belongs to exactly one owner or one group and that only OWT accounts belong to groups, and NOT NULL on every column that is always filled. The foreign keys are deferred to the end of the transaction, so `bank_apply` can write the tables in a fixed order. Three columns have no foreign key because they may refer to either an account or a router: `bank_router_rules.target`, `bank_transactions.from_id` and `bank_transactions.to_id`; for these the domain core is the only check.

<p align="center"><img src="figures/er.png" alt="Fig. B. Entity-relationship diagram" width="100%"></p>
<p align="center"><em>Fig. B. Entity-relationship diagram.</em></p>

*bank_users.* Registered users and their login state (UC-01, UC-02). Password hashes never leave the server.

**Table D1. bank_users**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | User identifier |
| pos | integer | 4 B | — | Position in the collection, keeps list order |
| name | text | variable | — | Full name |
| email | text | variable | — | Login name; unique ignoring case (checked by the operation) |
| hue | bigint | 8 B | — | Colour of the user's avatar |
| created | boolean | 1 B | — | Registered through the app rather than seeded |
| salt | text | variable | — | Random salt of the password hash |
| hash | text | variable | — | Salted, stretched password hash |
| fails | bigint | 8 B | — | Consecutive failed logins |
| blocked_until | bigint | 8 B | — | End of the login block, time in milliseconds since 1970 (UTC) |

*bank_accounts.* Personal spending and savings accounts and group (OWT) accounts (UC-03, UC-04, UC-06). Balances are not stored; they are derived from the ledger.

**Table D2. bank_accounts**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Account identifier |
| pos | integer | 4 B | — | Position in the collection |
| type | text | variable | — | spending, savings or owt |
| number | text | variable | — | Account number shown to users |
| name | text | variable | — | Name chosen by the owner |
| created | bigint | 8 B | — | Time of opening, time in milliseconds since 1970 (UTC) |
| owner | text | variable | FK→bank_users | Owner of a personal account |
| group_id | text | variable | FK→bank_groups | Group of an OWT account |
| closed | boolean | 1 B | — | Closed accounts neither send nor receive (DR-04) |

*bank_groups.* Groups created from a template (UC-04, UC-06).

**Table D3. bank_groups**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Group identifier |
| pos | integer | 4 B | — | Position in the collection |
| name | text | variable | — | Group name |
| template | text | variable | — | couple, club, church or custom |
| visibility | text | variable | — | members or private (DR-07) |
| owner | text | variable | FK→bank_users | Group owner |
| created | bigint | 8 B | — | Time of creation |
| dissolved | bigint | 8 B | — | Time of dissolution; history is kept (AC-06.14) |

*bank_memberships.* Members of each group other than the owner (UC-06, Fig. D).

**Table D4. bank_memberships**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Membership identifier |
| pos | integer | 4 B | — | Position in the collection |
| group_id | text | variable | FK→bank_groups | Group |
| user_id | text | variable | FK→bank_users | Member or invitee |
| role | text | variable | — | payer or contributor |
| state | text | variable | — | invited, active, declined, left or removed |
| invited | bigint | 8 B | — | Time of the latest invitation |
| joined | bigint | 8 B | — | Time of acceptance |
| offer_mode | text | variable | — | Couple: mode of the rule offered to the partner (AC-04.10) |
| offer_value | bigint | 8 B | — | Couple: value of the offered rule |

*bank_routers.* Personal routers and group routers; a router never holds money (UC-05, DR-05).

**Table D5. bank_routers**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Router identifier |
| pos | integer | 4 B | — | Position in the collection |
| number | text | variable | — | Router number money can be sent to |
| rest_id | text | variable | FK→bank_accounts | Remainder account |
| owner | text | variable | FK→bank_users | Owner of a personal router |
| group_id | text | variable | FK→bank_groups | Group of a group router |
| scope | text | variable | — | all or salary (AC-05.11) |

*bank_router_rules.* The current rules of each router, in order (UC-05).

**Table D6. bank_router_rules**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Rule identifier |
| pos | integer | 4 B | — | Order of application |
| router_id | text | variable | FK→bank_routers | Router |
| target | text | variable | FK→accounts or routers | Target account, or a group router (AC-05.12) |
| mode | text | variable | — | pct or fixed |
| value | bigint | 8 B | — | Whole percentage 1–100 or fixed amount in won |

*bank_router_versions.* Every saved version of a router's rules (AC-05.10).

**Table D7. bank_router_versions**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Version identifier |
| pos | integer | 4 B | — | Position in the collection |
| router_id | text | variable | FK→bank_routers | Router |
| n | bigint | 8 B | — | Version number, 1, 2, … |
| ts | bigint | 8 B | — | Time the version was saved |
| rest_id | text | variable | — | Remainder account of the version |
| scope | text | variable | — | Scope of the version |
| rules | text | variable | — | The version's rules, as JSON text |

*bank_transactions.* The ledger: deposits, transfers (including router splits) and payments. Entries are never modified (DR-04).

**Table D8. bank_transactions**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Transaction identifier |
| pos | integer | 4 B | — | Position in the collection |
| ts | bigint | 8 B | — | Time of the transaction |
| type | text | variable | — | deposit, transfer or payment |
| amount | bigint | 8 B | — | Amount in won, above zero |
| actor | text | variable | FK→bank_users | User who initiated it; a split carries the actor of its cause |
| from_id | text | variable | FK→accounts or routers | Source account, or the router of a split |
| to_id | text | variable | FK→accounts or routers | Destination |
| payer | text | variable | — | Sender name of a deposit |
| payee | text | variable | — | Payee of a payment |
| reference | text | variable | — | Payment reference, e.g. cash withdrawal |
| memo | text | variable | — | Message, or the explanation of a split |
| via | text | variable | FK→bank_transactions | For a split: the incoming transaction that caused it |
| category | text | variable | — | Payment category; required for group payments (AC-09.9) |
| salary | boolean | 1 B | — | Deposit marked as salary (AC-05.11) |
| router_version | bigint | 8 B | — | Rule version applied by a split (AC-05.10) |

*bank_flags.* Reports that a transaction was not authorised (UC-11, UC-12).

**Table D9. bank_flags**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Flag identifier |
| pos | integer | 4 B | — | Position in the collection |
| tx_id | text | variable | FK→bank_transactions | Flagged transaction |
| reporter | text | variable | FK→bank_users | Client, member or administrator who flagged it |
| reason | text | variable | — | Reason given |
| ts | bigint | 8 B | — | Time of flagging |
| state | text | variable | — | open, review or resolved |
| outcome | text | variable | — | confirmed or rejected, when resolved |

*bank_flag_notes.* Each step of a flag with the administrator's note (AC-11.4, AC-12.4).

**Table D10. bank_flag_notes**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Note identifier |
| pos | integer | 4 B | — | Position in the collection |
| flag_id | text | variable | FK→bank_flags | Flag |
| ts | bigint | 8 B | — | Time of the step |
| by_user | text | variable | FK→bank_users | Who made the step |
| state | text | variable | — | State after the step |
| outcome | text | variable | — | Outcome when resolved |
| note | text | variable | — | Required note |

*bank_consents.* Requests to see a client's personal details (UC-13).

**Table D11. bank_consents**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Consent identifier |
| pos | integer | 4 B | — | Position in the collection |
| flag_id | text | variable | FK→bank_flags | Flag under review |
| subject | text | variable | FK→bank_users | Client whose details are requested; the only one who can answer |
| admin_id | text | variable | FK→bank_users | Requesting administrator |
| state | text | variable | — | pending, granted, denied or revoked; expiry and the 7-day rule are derived |
| ts | bigint | 8 B | — | Time of the request |
| expires_at | bigint | 8 B | — | Granted: time of granting + 72 hours |
| reason | text | variable | — | Reason shown to the client (AC-13.8) |

*bank_audit_log.* Change log of groups and log of every display of unmasked details (CR-03, AC-13.5).

**Table D12. bank_audit_log**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Entry identifier |
| pos | integer | 4 B | — | Position in the collection |
| kind | text | variable | — | log (group change) or access (unmasked display) |
| ts | bigint | 8 B | — | Time |
| actor | text | variable | FK→bank_users | Who acted |
| text | text | variable | — | Description of the change |
| group_id | text | variable | FK→bank_groups | Group of a change log entry |
| subject | text | variable | FK→bank_users | Client whose details were shown |
| flag_id | text | variable | FK→bank_flags | Flag the access belongs to |

*bank_login_attempts.* Every login attempt, including unknown e-mail addresses and blocked attempts (AC-02.1).

**Table D13. bank_login_attempts**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | text | variable | PK | Attempt identifier |
| pos | integer | 4 B | — | Position in the collection |
| ts | bigint | 8 B | — | Time of the attempt |
| email | text | variable | — | E-mail address entered |
| ok | boolean | 1 B | — | Whether the login succeeded |
| note | text | variable | — | e.g. blocked |

*bank_sessions.* Login sessions; the cookie holds a random token, the table only its SHA-256 hash (UC-02).

**Table D14. bank_sessions**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| token_hash | text | variable | PK | Hash of the session token |
| user_id | text | variable | FK→bank_users | Logged-in user |
| last_seen | bigint | 8 B | — | Time of the previous request; more than 30 minutes ago ends the session |
| created_at | timestamptz | 8 B | — | Time of login |

*bank_roles.* Administrator rights, kept apart from the user records (FR-12, AC-12.6).

**Table D15. bank_roles**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| user_id | text | variable | PK, FK→bank_users | User |
| role | text | variable | PK | admin (CHECK) |

*bank_version.* One row whose version number serialises all changes (Section V-H).

**Table D16. bank_version**

| Attribute | Type | Length | Key | Description |
|-----------|------|--------|-----|-------------|
| id | integer | 4 B | PK | Always 1 (CHECK) |
| version | bigint | 8 B | — | Incremented by every committed change |
| seq | bigint | 8 B | — | Counter for new identifiers |
| updated_at | timestamptz | 8 B | — | Time of the last change |


The former single-record table `bank_state`, used before the storage was split into tables, is kept read-only as a backup and is not used by the application.

### D. User Interface Design

The screens designed during requirements engineering (interim report, Section VI) were implemented as fifteen pages (Table IX). Every disabled action shows its reason as text, and every refusal of the server is shown as the sentence it returns.

**Table IX. Pages of the Web Application**

| Route | Page | Content | Use cases |
|-------|------|---------|-----------|
| `/` | Landing and login | E-mail and password form; block message with the time login reopens; example users | UC-02 |
| `/signup` | Create a user | Full name, e-mail, password | UC-01 |
| `/home` | Accounts | Personal accounts with balances, router summary, groups, invitations with the offered rule | UC-03, UC-06 |
| `/new` | Open an account | Spending or savings account; link to group setup | UC-03 |
| `/account/$id` | Account | History with period, money in / money out and counterparty filters; rename, close, flag | UC-03, UC-10, UC-11 |
| `/transfer` | Transfer | Source, destination, amount; split preview for routers; reason when blocked | UC-07 |
| `/deposit` | Deposit | Target, sender, amount, "This is my salary"; split preview | UC-08 |
| `/pay` | Pay | Payment with category for group accounts; cash withdrawal | UC-09 |
| `/router` | Router | Ordered rules, scope, remainder, live preview, versions, recent income | UC-05 |
| `/setup` | Set up a group | Template choice and proposed settings | UC-04 |
| `/group/$id` | Group | Accounts, balances, contributions chart and ranking, activity | UC-10 |
| `/group/$id/settings` | Members & settings | Members and roles, invitations, visibility, accounts, change log, dissolve, leave | UC-06 |
| `/group/$id/router` | Group number | The group router's rules | UC-05 |
| `/reports` | Reports & consent | Flags I reported with their steps; consent requests with the administrator's reason; grant, deny, revoke | UC-11, UC-13 |
| `/admin` | Administration | Transaction search with masked names; flag on any transaction; flags and their next step; consent requests; client details | UC-12, UC-13 |

Figs. U1 to U12 show the main pages of the published system, captured on December 2, 2026 with the example data.

<p align="center"><img src="screens/01-landing.png" alt="Fig. U1" width="100%"></p>
<p align="center"><em>Fig. U1. Landing page with the login form and the example users (UC-02).</em></p>

<p align="center"><img src="screens/02-home-minji.png" alt="Fig. U2" width="100%"></p>
<p align="center"><em>Fig. U2. Accounts of Minji: personal accounts, her router and its rules, and her groups (UC-03, UC-05).</em></p>

<p align="center"><img src="screens/11-setup.png" alt="Fig. U3" width="100%"></p>
<p align="center"><em>Fig. U3. Setting up a group from a template; the Couple template proposes an account, a partner and a share (UC-04).</em></p>

<p align="center"><img src="screens/03-router-minji.png" alt="Fig. U4" width="100%"></p>
<p align="center"><em>Fig. U4. Minji's router: ordered rules, scope, remainder account and live preview (UC-05).</em></p>

<p align="center"><img src="screens/04-deposit-salary-jiho.png" alt="Fig. U5" width="100%"></p>
<p align="center"><em>Fig. U5. Deposit marked as salary to Ji-ho's router; the preview shows the second-level split by the club router (UC-08, AC-05.12).</em></p>

<p align="center"><img src="screens/12-transfer-jiho.png" alt="Fig. U6" width="100%"></p>
<p align="center"><em>Fig. U6. Transfer with the table of what can go where (UC-07, Table VI).</em></p>

<p align="center"><img src="screens/13-pay-hana.png" alt="Fig. U7" width="100%"></p>
<p align="center"><em>Fig. U7. Payment and cash withdrawal with the rules of who can pay from what (UC-09).</em></p>

<p align="center"><img src="screens/05-club-jiho.png" alt="Fig. U8" width="100%"></p>
<p align="center"><em>Fig. U8. Seoul Trail Club seen by a contributor: budgets fed by the group number and contributions by member (UC-10).</em></p>

<p align="center"><img src="screens/07-church-private-minji.png" alt="Fig. U9" width="100%"></p>
<p align="center"><em>Fig. U9. Grace Church, visibility private, seen by a contributor: only her own giving and the total of the others (DR-07, AC-10.5).</em></p>

<p align="center"><img src="screens/06-club-settings-hana.png" alt="Fig. U10" width="100%"></p>
<p align="center"><em>Fig. U10. Members and settings of the club for its owner: visibility, members, roles and invitations (UC-06).</em></p>

<p align="center"><img src="screens/08-reports-seoyeon.png" alt="Fig. U11" width="100%"></p>
<p align="center"><em>Fig. U11. Reports and consent: the administrator's reason and the choice to grant for 72 hours or deny (UC-13).</em></p>

<p align="center"><img src="screens/09-admin.png" alt="Fig. U12" width="100%"></p>
<p align="center"><em>Fig. U12. Administration: a flag under review with masked client details and the consent request (UC-12, UC-13).</em></p>


### E. Class Diagram

Fig. C is the design class diagram. Boundary classes are the pages; they depend only on the server functions. Control classes are the server functions, the operation runner, the operations grouped by area, the projection and the storage adapter; every operation of the registry (Section V-G) appears in exactly one operation group. Entity classes are the domain types of `core.ts`; `Bank` is composed of all collections, and `View` is a read-only helper over a `Bank`.

<p align="center"><img src="figures/class.png" alt="Fig. C. Design class diagram" width="100%"></p>
<p align="center"><em>Fig. C. Design class diagram (boundary, control and entity classes).</em></p>

### F. Sequence Diagrams

Every change follows the same pipeline (Fig. S0): the page calls `bankOp` with the operation's name and arguments; `runOp` checks the session and the arguments; `mutateBank` loads the data, runs the operation and writes the changed rows atomically, retrying if another change was committed first; finally the page receives its new projection. Figs. S1 to S13 show, for each function, what happens inside that pipeline.

<p align="center"><img src="figures/seq-00-pipeline.png" alt="Fig. S0" width="100%"></p>
<p align="center"><em>Fig. S0. The operation pipeline shared by every change.</em></p>

<p align="center"><img src="figures/seq-01-register.png" alt="Fig. S1" width="95%"></p>
<p align="center"><em>Fig. S1. UC-01 Register User.</em></p>

<p align="center"><img src="figures/seq-02-login.png" alt="Fig. S2" width="95%"></p>
<p align="center"><em>Fig. S2. UC-02 Log In and Log Out, with lockout and idle limit.</em></p>

<p align="center"><img src="figures/seq-03-accounts.png" alt="Fig. S3" width="95%"></p>
<p align="center"><em>Fig. S3. UC-03 Manage Personal Accounts.</em></p>

<p align="center"><img src="figures/seq-04-template.png" alt="Fig. S4" width="95%"></p>
<p align="center"><em>Fig. S4. UC-04 Set Up Group from Template; any failed check saves nothing (CR-04).</em></p>

<p align="center"><img src="figures/seq-05-router.png" alt="Fig. S5" width="95%"></p>
<p align="center"><em>Fig. S5. UC-05 Manage Router; every save is a new version.</em></p>

<p align="center"><img src="figures/seq-06-group.png" alt="Fig. S6" width="95%"></p>
<p align="center"><em>Fig. S6. UC-06 Manage Group, including the offered rule.</em></p>

<p align="center"><img src="figures/seq-07-transfer.png" alt="Fig. S7" width="95%"></p>
<p align="center"><em>Fig. S7. UC-07 Transfer Funds.</em></p>

<p align="center"><img src="figures/seq-08-deposit.png" alt="Fig. S8" width="95%"></p>
<p align="center"><em>Fig. S8. UC-08 Deposit Funds with the router split of DR-05 (EXT-01).</em></p>

<p align="center"><img src="figures/seq-09-pay.png" alt="Fig. S9" width="95%"></p>
<p align="center"><em>Fig. S9. UC-09 Make Payment or Withdrawal.</em></p>

<p align="center"><img src="figures/seq-10-history.png" alt="Fig. S10" width="95%"></p>
<p align="center"><em>Fig. S10. UC-10 View History and Contributions; visibility is applied on the server.</em></p>

<p align="center"><img src="figures/seq-11-flag.png" alt="Fig. S11" width="95%"></p>
<p align="center"><em>Fig. S11. UC-11 Flag Unauthorised Transaction.</em></p>

<p align="center"><img src="figures/seq-12-investigate.png" alt="Fig. S12" width="95%"></p>
<p align="center"><em>Fig. S12. UC-12 Investigate Transactions.</em></p>

<p align="center"><img src="figures/seq-13-consent.png" alt="Fig. S13" width="95%"></p>
<p align="center"><em>Fig. S13. UC-13 Manage Data-Access Consent; expiry is decided at request time.</em></p>

### G. Interface Design

Table I1 defines the server functions, the only interface between the pages and the server. Tables I2 to I6 define the 25 operations that `bankOp` can run: their arguments as validated by the schema in `registry.ts`, their purpose, the main reasons they refuse, and the requirement they implement. Every operation returns an empty result on success or one sentence explaining the refusal, and a refused operation changes nothing (CR-04).

**Table I1. Server functions**

| Function | Method | Arguments | Result | FR |
|----------|--------|-----------|--------|----|
| getBank | GET | — | The caller's projection of the bank, or nothing without a valid session | FR-10, CR-01 |
| bankOp | POST | operation name; arguments | Runs one operation of the registry for the session's user | CR-02 |
| bankLogin | POST | e-mail; password | Checks the password, records the attempt, applies the lockout, opens a session | FR-02 |
| bankRegister | POST | full name; e-mail; password | Creates a user and opens a session | FR-01 |
| bankLogout | POST | — | Deletes the session and its cookie | FR-02 |
| bankDetails | POST | flag id; client id | Unmasked details under a valid consent, logged; otherwise masked | FR-13 |
| bankReset | POST | — | Restores the demonstration data (administrator only) | — |

**Table I2. Operations: Accounts**

| Operation | Arguments | Purpose | Rejected when | FR |
|-----------|-----------|---------|---------------|----|
| openAccount | type: spending or savings; name: text | Opens a personal account with a new number | invalid name | FR-03 |
| renameAccount | account id; name | Renames an own account, or a group account by its owner | not found | FR-03, FR-06 |
| closeAccount | account id | Closes an account at ₩0 with no open flag and no router pointing to it | balance not zero; router target; open flag; last group account | FR-03, FR-06 |

**Table I3. Operations: Groups**

| Operation | Arguments | Purpose | Rejected when | FR |
|-----------|-----------|---------|---------------|----|
| createGroup | template; name; visibility; partner e-mail and share (Couple); budgets (Club) | Creates a group with its accounts, router, rules and invitations in one operation | invalid share; unknown partner; budgets ≠ 100 % | FR-04 |
| invite | group id; e-mail; role | Invites a registered user as payer or contributor, or again after declining, leaving or removal | not owner; unknown user; already invited or member | FR-06 |
| answerInvite | group id; accept; with rule (optional) | Accepts or declines; may add the offered rule in the same operation | no invitation; rule cannot be added | FR-06, AC-04.10 |
| removeMember | group id; user id | Removes a member, or withdraws a pending invitation | not owner; owner cannot be removed | FR-06 |
| setRole | group id; user id; role | Changes a member between payer and contributor | not owner | FR-06 |
| setVisibility | group id; members or private | Sets contribution visibility | not owner | FR-06 |
| addGroupAccount | group id; name | Adds a group account | not owner | FR-06 |
| leaveGroup | group id | Leaves a group | owner cannot leave | FR-06 |
| dissolveGroup | group id | Dissolves a group whose accounts all hold ₩0 | not owner; money left | FR-06 |

**Table I4. Operations: Routers**

| Operation | Arguments | Purpose | Rejected when | FR |
|-----------|-----------|---------|---------------|----|
| createRouter | — | Creates the caller's personal router | already exists | FR-05 |
| createGroupRouter | group id | Creates a group router | not owner | FR-05 |
| addRule | target id; pct or fixed; value | Adds one rule (used for the offered rule) | target not allowed; 10 rules | FR-05 |
| saveRouter | router id; rules; remainder; scope | Saves all rules as a new version | target not allowed; more than 10 rules; invalid value | FR-05 |

**Table I5. Operations: Money**

| Operation | Arguments | Purpose | Rejected when | FR |
|-----------|-----------|---------|---------------|----|
| transfer | source id; destination id; amount; message | Transfers between accounts or to a router, splitting at the router | flow rule; not a member; closed; insufficient balance | FR-07 |
| deposit | target id; amount; sender; message; salary (optional) | Deposits fictitious money to the own spending account or router | target not allowed; amount ≤ 0 | FR-08 |
| pay | source id; payee; reference; amount; category | Pays an external payee | savings; no pay right; no category for a group account; insufficient balance | FR-09 |
| withdraw | source id; amount | Cash withdrawal from the own spending account | not own spending account; insufficient balance | FR-09 |

**Table I6. Operations: Flags and consent**

| Operation | Arguments | Purpose | Rejected when | FR |
|-----------|-----------|---------|---------------|----|
| flagTx | transaction id; reason | Flags a transaction (owner, active member, or administrator) | no access; already flagged; empty reason | FR-11, FR-12 |
| moveFlag | flag id; review or confirmed or rejected; note | Moves a flag to its next state | not administrator; invalid transition; empty note | FR-12 |
| requestConsent | flag id; client id; reason | Asks the reporter or the actor for consent | not administrator; flag not under review; client not involved; empty reason; pending already | FR-13 |
| decideConsent | consent id; grant | The client grants (72 h) or denies | not the client; answered or older than 7 days | FR-13 |
| revokeConsent | consent id | The client revokes a granted consent | not the client; not granted | FR-13 |


### H. Detailed Design

This section gives the procedural design of the parts on which correctness depends most.

**1) Atomic, serialised changes (D4).** The server never edits a table directly. It loads the whole bank, runs the operation on the in-memory model, computes which rows changed, and asks the database to apply them only if the version it loaded is still current.

```
mutateBank(operation):
  repeat at most 60 times:
     (bank, v) := bank_load()                     -- every table as one Bank object, and version v
     (save, result) := operation(bank)            -- pure; refuses by returning a reason
     if not save: return result                   -- nothing is written
     changes := rows inserted, updated or deleted, per table (storage.changedRows)
     if bank_apply(v, changes): return result     -- one database transaction
     wait a short random time                     -- another change was committed first
  fail "The bank is busy. Try again."

bank_apply(expected, changes):                    -- PL/pgSQL, one transaction
  UPDATE bank_version SET version = version + 1 WHERE id = 1 AND version = expected
  if no row was updated: return false
  for each table: DELETE the deleted ids; INSERT ... ON CONFLICT (id) DO UPDATE the changed rows
  return true
```

Because the version row is updated first, two changes that load the same version cannot both commit: the second finds the version changed, writes nothing, and is re-run on the result of the first. Every check of an operation, including the balance check of DR-01, is therefore made against the latest committed state. This serialises all changes to the bank, which is acceptable for the size of the demonstration (NFR-01) and is noted as a limitation in Section IX-B.

**2) Router split (DR-05, EXT-01, AC-05.10 to AC-05.12).**

```
splitPlan(router, A, salary):
  if router.scope = salary and not salary: return [(router.rest, A)]
  left := A
  for rule in router.rules in order:
     skip rule unless active(rule)                -- target open; owner still active in the target's group
     share := floor(A * rule.value / 100) if pct else rule.value
     take := min(share, left); if take > 0: emit (rule.to, take); left -= take
  if left > 0: emit (router.rest, left)

routeIn(router, incoming, level = 1):
  version := current rule version of router (a new version 1 if none)
  for (target, take) in splitPlan(router, incoming.amount, incoming.salary):
     t := record transfer from router to target, amount take,
          actor = incoming.actor, via = incoming.id, router_version = version
     if level = 1 and target is a group router: routeIn(target, t, 2)
```

Only a personal router's rule may target a group router, and a group router may target only its own group's accounts, so splitting ends after two levels.

**3) Login and session (UC-02).**

```
login(email, password, now):
  u := user with this e-mail (case ignored)
  if u.blockedUntil > now: record attempt (blocked); refuse "blocked until ..."
  if u is unknown or not scryptVerify(password, u.hash):
     record attempt (failed); if u: u.fails += 1
     if u.fails = 5: u.fails := 0; u.blockedUntil := now + 24 h
     refuse "E-mail or password is incorrect."   -- same text for an unknown e-mail (AC-02.2)
  u.fails := 0; record attempt (ok)
  token := random bytes; store sha256(token) with last_seen = now; set cookie (httpOnly, secure)

every request:
  session := bank_sessions[sha256(cookie)]
  if none or now - session.last_seen > 30 min: treat as logged out ("session ended")
  else session.last_seen := now
```

**4) Projection (DR-07, NFR-09, AC-10.5, AC-11.2).** `project(bank, user)` builds the user's view: their accounts and routers; the groups in which they are active, where owners also see invited and former members; counterparties by name only, without numbers or balances; and consent requests addressed to them with the administrator's reason. In a group whose visibility is private, for a contributor, each incoming entry made by another member keeps only its amount and date: the actor and the source account are removed. Flags on group accounts reach other members as a state only, without the reporter or the reason. An administrator receives every transaction with clients' names and e-mail addresses masked.

**5) Consent (UC-13).** The state of a consent is derived when it is read: a pending request older than 7 days is shown and treated as denied, and a granted consent is valid while the current time is before `expires_at`. `bankDetails` returns a client's details unmasked only under a valid consent of that administrator, for that flag and client, and writes an access entry to the audit log; otherwise the details stay masked.

**External libraries and services.** React 19.2 and TanStack Router 1.170 for the pages; TanStack Start 1.168 for the server functions; zod 4.6 for argument validation; Supabase JS 2.119 with the service key for database access; Node's `crypto.scrypt` for password hashing; Lovable Cloud (PostgreSQL) for storage [9]; Vitest 4.1 for tests.

### I. State Models

Figs. D1 to D3 show the life cycles of a flag, a consent and a membership. States marked "derived" are not stored; they are decided from stored times when the record is read (D6).

<p align="center"><img src="figures/state-flag.png" alt="Fig. D1" width="70%"></p>
<p align="center"><em>Fig. D1. State diagram of a flag.</em></p>

<p align="center"><img src="figures/state-consent.png" alt="Fig. D2" width="75%"></p>
<p align="center"><em>Fig. D2. State diagram of a consent.</em></p>

<p align="center"><img src="figures/state-membership.png" alt="Fig. D3" width="75%"></p>
<p align="center"><em>Fig. D3. State diagram of a membership.</em></p>

### J. Security Design

**Table X. Security Measures**

| Concern | Measure | Requirement |
|---------|---------|-------------|
| Direct access to data | Row-level security on every table with no policy; the database functions can be executed only with the server's service key | CR-02, NFR-03 |
| Requests that bypass the pages | Every change is a named operation validated by schema and run for the session's user only; a request naming another user's account is refused and writes nothing | AC-07.11, CR-02 |
| Data shown to a user | Server-side projection per user (Section V-H) | DR-07, NFR-09, AC-10.7 |
| Passwords | scrypt (N = 16384, r = 8, p = 1, 16-byte random salt, 64-byte key) on the server only; hashes in the older format are upgraded at the next successful login; no salt or hash is ever sent to the browser | NFR-03, AC-01.5 |
| Sessions | Random token in an httpOnly, secure cookie; only its hash is stored; 30-minute idle limit checked on every request | UC-02, AC-02.7 |
| Credential guessing | Five consecutive failures block login for 24 hours; same message for an unknown e-mail and a wrong password | UC-02, P8 |
| Administrator rights | Kept in a separate table; administrators see masked names and need the client's consent for details | FR-12, FR-13 |
| Change log | Group changes and every unmasked display are recorded; active members see their group's change log | CR-03, AC-13.5 |

One weakness remains and is listed in Section IX-B: the session cookie uses `SameSite=None`, which the platform's preview frame requires. The published site redirects plain HTTP to HTTPS (301) and sends a Strict-Transport-Security header for one year.

### K. Requirements Traceability

Table XI traces every functional requirement to its use case, design elements and tests, as the course recommends [1]. Every requirement has at least one operation and one test file, and every operation belongs to a requirement.

**Table XI. Requirements Traceability Matrix**

| FR | Use case | Operations / server functions | Tables | Sequence | Automated tests |
|----|----------|-------------------------------|--------|----------|-----------------|
| FR-01 | UC-01 | bankRegister → register | bank_users | S1 | bank-requirements (FR-01) |
| FR-02 | UC-02 | bankLogin, bankLogout, session check | bank_users, bank_sessions, bank_login_attempts | S2 | bank-requirements (FR-02) |
| FR-03 | UC-03 | openAccount, renameAccount, closeAccount | bank_accounts | S3 | bank-requirements (FR-03) |
| FR-04 | UC-04 | createGroup | bank_groups, bank_memberships, bank_accounts, bank_routers, bank_router_rules | S4 | bank-requirements (FR-04); bank-gaps (AC-04.10) |
| FR-05 | UC-05 | createRouter, createGroupRouter, addRule, saveRouter | bank_routers, bank_router_rules, bank_router_versions | S5 | bank-rules; bank-requirements (FR-05); bank-gaps (AC-05.9 to 05.12) |
| FR-06 | UC-06 | invite, answerInvite, removeMember, setRole, setVisibility, addGroupAccount, leaveGroup, dissolveGroup | bank_memberships, bank_groups, bank_accounts, bank_audit_log | S6 | bank-requirements (FR-06); bank-final (6, 7) |
| FR-07 | UC-07 | transfer | bank_transactions | S7 | bank-requirements (FR-07); bank-final (2, 10) |
| FR-08 | UC-08 | deposit | bank_transactions | S8 | bank-requirements (FR-08); bank-final (1); bank-gaps (AC-05.11) |
| FR-09 | UC-09 | pay, withdraw | bank_transactions | S9 | bank-requirements (FR-09); bank-final (3, 5) |
| FR-10 | UC-10 | getBank → project | all collections a user may read | S10 | bank-requirements (FR-10); bank-gaps (AC-10.3) |
| FR-11 | UC-11 | flagTx | bank_flags | S11 | bank-requirements (FR-11); bank-final (4) |
| FR-12 | UC-12 | moveFlag; flagTx by an administrator | bank_flags, bank_flag_notes | S12 | bank-requirements (FR-12); bank-gaps (AC-12.7) |
| FR-13 | UC-13 | requestConsent, decideConsent, revokeConsent, bankDetails | bank_consents, bank_audit_log | S13 | bank-requirements (FR-13); bank-final (8); bank-gaps (AC-13.8) |



---

## VI. Implementation by Vibe Coding

### A. Toolchain

The system was generated with Lovable, the vibe coding tool of the course, using its built-in backend Lovable Cloud, which provides a managed PostgreSQL database, storage and server functions on Supabase's open-source foundation [9]. Each project has its own isolated database, and Lovable records every structural change as a migration file in the project's code [10]. Lovable synchronises the generated code with a private GitHub repository; every change made in Lovable is a commit, which gives the project a complete history of the generated system.

### B. Development History

The system was built iteratively by prompting, in steps that follow the project's documents. Table XII summarises the main increments, taken from the commit history of the generated repository.

**Table XII. Main Increments of the Generated System**

| Step | Prompt input | Result |
|------|--------------|--------|
| 1 | The clickable prototype (`/demo`) and its use cases | A banking application with all prototype functions, first in the browser only |
| 2 | Requirements FR-01 to FR-13 | Rules as checked operations in a pure domain core; data and sign-in moved online with server-run operations and per-user views; screens for login, flags, reports, administration and consent; tests per acceptance criterion |
| 3 | The interim report | Club budgets share the whole payment; couple partners are offered a router rule; reconciliation and 10,000-transaction tests |
| 4 | The use case model (UC-01 to UC-13, INC-01 to INC-03) | History shows the amount behind a router transfer; money checks in the order of INC-01 |
| 5 | Correction of the router rule | Percentages taken of the amount received, as specified, after an intermediate change had taken them of the remainder |
| 6 | The final requirements | No deposit limit; savings, cash and category rules; any member may flag with the reporter hidden; dissolving groups; five membership states; the 7-day consent rule; storage split from one record into one table per collection; concurrency and server-path tests |
| 7 | Gaps found by the independent evaluation (Section VII-C) | Ten-rule limit, rule versions, salary-only scope, rules to a group router, offered rule in the invitation, consent reason, administrator flags, money in / money out |

Two lessons of this history shaped the final prompt. First, the generated system followed the documents it was given closely, including their mistakes: when an instruction in the chat contradicted the specification, the system followed the chat until the specification was given again (step 5). The specification must therefore be the single source the prompt points to. Second, the assistant asked before changing the storage structure and accepted "keep it as it is" (one stored record) until the final requirements asked explicitly for one table per collection (step 6). Design decisions that matter for the course, such as the number of tables, must be stated in the prompt rather than left to the tool.

### C. Final Prompt

The course defines a prompt for vibe coding by six components: project goal, user roles, core features, data structure, pages and domain rules [12]. The final prompt follows this structure. Because the system is too large for the rules to fit into one message, the prompt refers to two attached documents that are part of it: the functional requirement specification (Appendix A), whose acceptance criteria every function must meet, and the automated test files of Section VII-B, which every regenerated system must pass without editing them. The tests make reproduction measurable: a regeneration either passes them or names the criteria it misses.

The final prompt is given in full below. It is one message, sent once to a new Lovable project together with its two attachments; no follow-up prompt is part of a regeneration run. A run is scored by the number of attached tests that pass and by a walk-through of scenarios S1 to S4 on the preview (Section VII-E, NFR-06).

#### Attachments

1. `FRS.md` — the functional requirement specification (Appendix A): 13 requirements, 113 acceptance criteria.
2. `src/test/*.test.ts` — the seven automated test files of Section VII-B.

#### The prompt

> **Project Goal.** Build FBD Bank, a web bank with fictitious Korean won in which couples, clubs and churches manage shared money. The attached FRS.md is the specification: every acceptance criterion (AC-xx.n) must hold. The attached test files are the acceptance test: create them unchanged under src/test/ and make every test pass without editing any test. If a test and FRS.md disagree, the test decides. Interface text is in English; amounts are whole won with thousands separators.
>
> **Technology and architecture.** Before writing any code, enable Lovable Cloud; the bank must be stored in its PostgreSQL database as described under Data Structure, never only in server memory. If Lovable Cloud cannot be enabled, stop and say so instead of building without it. TanStack Start (React, TanStack Router) on Lovable Cloud (PostgreSQL). Put every business rule in pure TypeScript with no database, network or browser code: src/lib/bank/core.ts (types, the example data `seed()`, the query helper class `View`, `splitPlan`, `deposit`) and src/lib/bank/ops.ts (one function per operation, each taking the Bank object and the user id and returning "" on success or one sentence explaining the refusal). src/lib/bank/registry.ts lists the 25 operations with a zod schema for their arguments; src/lib/bank/run.ts has `parseOp` and `runOp`, which check the session and run one operation for that user only. src/lib/bank/project.ts has `project(bank, uid)`, which returns only what that user may see. src/lib/bank/storage.ts converts between the Bank object and table rows and computes changed rows; src/lib/bank/bank.server.ts has `loadBank` and `mutateBank`; src/lib/bank/bank.functions.ts has the server functions getBank, bankOp, bankLogin, bankRegister, bankLogout, bankDetails and bankReset. Use the same module and export names as the attached tests import. The browser never decides a rule and never touches a table.
>
> **User Roles.** Visitor (can register). Client (personal accounts, router, groups). In a group: owner (manages members, accounts, group router, visibility; can pay), payer (member who can pay from group accounts), contributor (member who can send money in and see balances and payments). Administrator (stored in a separate roles table; investigates flags; sees clients' names and e-mails masked unless the client consents).
>
> **Core Features.** FR-01 to FR-13 of FRS.md: register; log in and out with a five-failure, 24-hour lockout and a 30-minute idle limit; personal spending and savings accounts; groups from the templates Couple, Club, Church and Custom; personal and group routers with ordered rules, versions and the scopes "every incoming amount" and "salary only"; group management with invitations and the five membership states; transfers; deposits; payments, withdrawals and payment categories; history with direction filter and contributions ranked by total; flags; administrator investigation; data-access consent with reason, 72-hour expiry and the 7-day rule. Provide example data with the users Minji, Joon, Hana, Ji-ho, Seo-yeon, Choi, Daniel, Grace, Tae-min and the administrator Ara Shin (all with the password demo1234, the value of DEMO_PASSWORD), the groups "Our home" (Couple), Seoul Trail Club (Club: Marketing 20 %, Materials 30 %, Joint exercises 50 %) and Grace Church (Church, private), Ji-ho's salary-only router sending ₩30,000 to the club router, and a flag under review with a pending consent request. Add an administrator-only "Reset demo data" and a "Self-test" page that runs the concurrency and ledger checks of the tests against the real database.
>
> **Data Structure.** Sixteen tables in schema public, each closed to browsers (row-level security on, no policy; only the service role): bank_users, bank_roles, bank_sessions (hash of a random token, last_seen), bank_login_attempts, bank_groups, bank_memberships (role, state, offer_mode, offer_value), bank_accounts (type spending/savings/owt; owner or group_id, never both; owt only for groups; no stored balance — balances are computed from the ledger), bank_routers (number, owner or group_id, rest_id, scope), bank_router_rules (ordered by pos; target is an account or a group router; mode pct/fixed; value), bank_router_versions, bank_transactions (type deposit/transfer/payment; amount > 0; actor; from_id; to_id; via = cause of a split; category; salary; router_version), bank_flags, bank_flag_notes, bank_consents (reason, expires_at), bank_audit_log, and bank_version (one row). Every table has text id and integer pos. Add deferred foreign keys for every reference except router_rules.target, transactions.from_id and transactions.to_id, CHECK constraints for every fixed set of values, and NOT NULL for columns that are always filled. Add two database functions executable only by the service role: bank_load() returns all tables and the version; bank_apply(expected, seq, changes) increments the version only if it still equals expected and then deletes and upserts the changed rows of every table in one transaction, returning false otherwise. mutateBank loads, runs the operation, and calls bank_apply with the changed rows, retrying up to 60 times on false.
>
> **Pages.** / (landing and login, with the block message), /signup, /home (personal accounts, router summary, groups, invitations with the offered rule), /new, /account/$id (history with period, money in / money out and counterparty filters; rename, close, flag), /transfer, /deposit (with "This is my salary", unticked by default), /pay (category for group accounts; withdrawal), /router (rules reordered by drag and drop and by up and down buttons, scope, remainder, preview, versions), /setup, /group/$id (accounts, contributions chart and ranking, activity), /group/$id/settings, /group/$id/router, /reports (flags, steps, consent requests with reason; grant, deny, revoke), /admin (masked search, flag any transaction, flag steps, consent requests, client details, Self-test, Reset demo data). Every disabled action states its reason; every refusal shows the sentence returned by the server. Mobile-first layout with a bottom tab bar.
>
> **Domain Rules.** Follow DR-01 to DR-07 and CR-01 to CR-08 of FRS.md exactly; in particular:
> - No balance below zero; the balance check is made inside the operation, so mutateBank serialises it.
> - Router split: each percentage is taken of the full amount received, rounded down to whole won, and no rule takes more than what is left; the rest goes to the remainder account; a rule is inactive while its target is closed or its owner is not an active member of the target's group; a personal rule may target a group router, which splits again once (never a third level); every split records the actor of the incoming amount, the incoming transaction as its cause and the rule version.
> - Flow rules: savings send only to the owner's own spending or savings accounts; deposits go only to the own spending account or own personal router; money enters a group account only by transfer from an active member or by a split, and leaves only as a payment by the owner or a payer with a category; withdrawals only from the own spending account.
> - Private visibility: for a contributor, other members' incoming entries carry neither actor nor source account; the owner and payers see everything.
> - Passwords with crypto.scrypt (N 16384, r 8, p 1, 16-byte salt, 64-byte key) stored as scrypt$salt$hash; same message for an unknown e-mail and a wrong password; session cookie httpOnly and secure.
> - All time rules (block, idle limit, consent expiry, 7-day rule) are decided by comparing stored times with the current time; no scheduled jobs.
> - No e-mail, SMS or push notifications.
>
> When everything is built, run the whole test suite and report the number of tests passing out of the total and, for any failure, the acceptance criterion it checks.


**Regeneration run.** The prompt was sent once, with its attachments, to a new and empty Lovable project. At the end of the run the assistant reported that all 117 attached tests pass — the six bank test files and the routing check — and, in the preview, it signed in as Minji, sent ₩30,000 to the club router after the split preview, opened her router and the church's contributions, and ran the administrator's self-test, whose checks all passed. The regenerated system also offered every page of Table IX, with an inbox in place of the reports page.

The run also showed three deviations, none of which the attached tests could detect:

- **No database.** The new project was built without Lovable Cloud, so the bank was kept in server memory and reset whenever the server restarted. The tests did not notice, because they run against an in-memory stand-in for the database by design.
- **Demonstration password.** The example users received a different password (`fbdbank2026`); the tests read the constant rather than its value.
- **Rule order.** Rules could be moved with arrow buttons only, not dragged; this still satisfies AC-05.13, which allows either.

**Refinement after the run.** The prompt above includes three corrections made after this run: it now requires Lovable Cloud to be enabled before any code is written and forbids keeping the bank only in memory, it fixes the demonstration password, and it names both ways of reordering rules. The corrected prompt was not run again for lack of time. The run therefore supports two conclusions. The specification and the tests reproduce the system's behaviour, measured by 117 of 117 tests. The architecture, however — here the persistent storage that the course requires — is reproduced only if the prompt states it explicitly, because behavioural tests do not constrain it.

### D. Code and Execution Link

The generated code is submitted as an attached file and is not counted in the page limit.

- **Execution link:** https://nest-crew-moneyflow.lovable.app
- **Demonstration accounts:** the example users minji@, joon@, hana@, jiho@, seoyeon@ and choi@example.com (with further members such as daniel@ and grace@example.com), and the administrator admin@example.com, all with the password demo1234. The administrator can restore the example data with "Reset demo data".
- **Attached code:** `FBD_code_7c4e2f8.zip`, the generated repository at commit `7c4e2f8` (147 files, including the database migrations and the seven test files). It contains no secret: the server reads its service key from the environment, and the file `.env` holds only the publishable project keys.

---

## VII. Testing and Verification

### A. Strategy

Testing follows the course's distinction between testing against requirements and testing against structure [1]. Every acceptance criterion of Appendix A was written so that it can be checked by a test or a demonstration. Three kinds of verification were used:

- **The project's automated suite** (Section VII-B), written and extended together with the system and run on every change.
- **An independent evaluation** (Section VII-C), written by a team member directly from the final specification, without reference to the code, and run against the generated domain core.
- **Checks of the running system and of the non-functional requirements** (Sections VII-D and VII-E).

Because the domain core is pure (principle D1), the business rules can be tested directly on an in-memory bank, with time-dependent rules tested by passing a chosen time rather than by waiting (CR-06).

### B. Automated Test Suite

The suite has 117 tests in seven files (Table XIII), run with Vitest 4.1. All pass at the submitted commit. The tests run the operations and the server path `parseOp` → `runOp` → `mutateBank` against an in-memory stand-in for the database; they do not render pages.

**Table XIII. Automated Test Suite**

| File | Tests | Content |
|------|-------|---------|
| `bank-requirements.test.ts` | 43+ | One group per functional requirement FR-01 to FR-13, citing the acceptance criteria, and checks of the example data |
| `bank-gaps.test.ts` | 22 | The criteria closed after the independent evaluation: AC-04.10, AC-05.9 to AC-05.12, AC-10.3, AC-12.7, AC-13.8 |
| `bank-final.test.ts` | 21 | The final requirements: no deposit limit, savings and cash rules, member flags, categories, dissolution, membership states, the 7-day rule, per-table storage, and the server-side guarantees |
| `bank-rules.test.ts` | 14 | The router split algorithm and the flow rules of Table VI |
| `bank-security.test.ts` | 7 | scrypt hashing, upgrade of older hashes, and that no salt or hash reaches a user's view or an operation's result |
| `bank-selftest.test.ts` | 6 | The checks of the administrator's Self-test page and the demonstration data |
| `app-routing.test.tsx` | 1 | The application's routes load |

Three tests address the instructor's feedback on server-side checks directly:

- **Concurrency (AC-07.10).** Twenty transfers of ₩1,000 are started at the same time through `mutateBank` from an account holding ₩10,000. Exactly ten succeed, ten are refused for insufficient balance, the balance ends at ₩0, and exactly ten transfers are recorded. The test runs against an in-memory implementation of the storage interface that behaves like `bank_apply`. The same check runs against the real database from the administrator's Self-test page (Section VII-D).
- **Bypass (AC-07.11).** A request to the server function that names another user's account as the source is refused and writes nothing.
- **Storage.** Loading the tables yields the same `Bank` object; only changed rows are written; a refused operation writes nothing.

**Coverage of the acceptance criteria.** The generated document `docs/AC_COVERAGE.md` lists, for each of the 113 acceptance criteria, the test that asserts it. A criterion counts as covered only if a test asserts its main statement. By this strict rule the suite covers 100 criteria. The independent evaluation of Section VII-C covers three more (AC-02.9, AC-04.8, AC-04.9). Of the remaining ten, three were checked on the published system (AC-02.8, AC-10.1, AC-10.4; Section VII-D). Seven are neither asserted by a test nor checked by hand: AC-04.7, AC-06.5, AC-06.11, AC-10.6 (the tie-break of the ranking), AC-10.8, AC-10.9 and AC-10.10. The code implementing them was read, but this is not evidence, and they are reported as open.

### C. Independent Evaluation

To check that the generated system meets the final specification rather than only its own tests, one member wrote 64 checks directly from the acceptance criteria of Appendix A and ran them against the generated domain core and server path. The first run passed 55 of the 64 checks. The nine failures identified eight criteria that were not met, and one criterion (AC-10.3) whose implementation counted some entries in neither "money in" nor "money out":

- AC-05.9: a router accepted more than ten rules.
- AC-05.10: rules had no versions.
- AC-05.11: there was no salary-only scope.
- AC-05.12: a personal rule could not target a group router.
- AC-04.10: the offered rule was accepted on the group's page rather than with the invitation.
- AC-13.8: a consent request had no reason and could be made before the flag was under review.
- AC-12.7: an administrator could not open a flag.
- AC-10.3: in + out did not equal all.

The gaps were given to the assistant as one prompt (Table XII, step 7). Ten behaviour checks were then written for the corrected criteria, for example that a split keeps the rule version it used after the rules change, that a salary-only router sends a non-salary deposit wholly to the remainder, and that a member's ₩30,000 rule to the club router is split again into ₩6,000, ₩9,000 and ₩15,000, is credited to the member, and stops when the member leaves. All ten pass, and the remaining checks of the first run still pass. The evaluation thus served as an acceptance test by a second party, which the team's process requires for every work item (Section III-A).

### D. Checks of the Running System

The system is published at https://nest-crew-moneyflow.lovable.app. A request to the plain HTTP address is answered with a permanent redirect (301) to HTTPS, and every response carries a Strict-Transport-Security header for one year.

**Self-test against the real database.** The administrator's Self-test page runs the concurrency and ledger checks against the production database of the published system, with its own test users and group, which it removes afterwards. Table XIV shows the run of December 2, 2026. All four checks pass. The retries show the serialisation of Section V-H at work: of twenty simultaneous transfers, each save that found the version changed was re-run on the newer data, which is why exactly ten succeed.

**Table XIV. Self-Test on the Published System (Dec. 2, 2026)**

| Check | Result | Time | Retries |
|-------|--------|------|---------|
| AC-07.10: 20 simultaneous ₩1,000 transfers from ₩10,000 | Pass: 10 succeeded, 10 refused for insufficient balance, balance ₩0, 10 transfers stored | 2,697 ms | 65 |
| AC-09.8: 20 simultaneous ₩1,000 payments by owner and payer from a group account holding ₩10,000 | Pass: 10 succeeded, 10 refused, balance ₩0, 10 payments stored | 1,709 ms | 59 |
| Crossing transfers: 10 A→B and 10 B→A at once | Pass: 20 of 20 completed; total unchanged at ₩20,000 | 2,556 ms | 84 |
| NFR-02: ledger, total and router splits | Pass: no account or router below ₩0; all balances ₩34,525,000 = deposits − payments; all 28 router arrivals equal their splits | 173 ms | 0 |

**Walk-through of the published system.** The features that had been verified only by tests, and the criteria not asserted by any test, were tried on the published system on December 2, 2026, using the example users. Afterwards the administrator restored the example data with "Reset demo data". Table XV lists the results.

**Table XV. Checks on the Published System**

| Criterion | What was done | Result |
|-----------|---------------|--------|
| AC-05.11 | Ji-ho opened the deposit form for his salary-only router | "This is my salary" was unticked by default, and the preview read "Not a salary: nothing is split" |
| AC-05.12, AC-05.10 | Ji-ho ticked "This is my salary" and deposited ₩3,000,000 | The preview and the router's "recently received" list showed ₩30,000 to the club router, split again into ₩6,000, ₩9,000 and ₩15,000, and ₩2,970,000 to his spending account, each with its rule version |
| AC-04.1, AC-04.10 | Ji-ho created a Couple group with Seo-yeon and a share of 25 %; Seo-yeon accepted with "Also add this rule to my router" | Ji-ho's router showed "25 % → Test couple" at the top; Seo-yeon's invitation showed the role, the visibility and the offered rule; after accepting, her new router showed "25 % → Test couple" |
| AC-12.7 | The administrator flagged a payment from the search with a reason | The flag was opened with the administrator as reporter |
| AC-13.8 | The administrator requested consent without a reason, then with one; and tried a flag still open | Without a reason the request was refused; with a reason it was recorded; for the open flag the page stated that consent can be requested once the flag is under review |
| AC-13.2, AC-13.5 | Seo-yeon read the administrator's reason under Reports and granted consent; the administrator opened her details | The consent showed its expiry 72 hours later; the details were shown and the access log recorded the display |
| AC-02.8 | A user logged out and then opened /home | The application returned to the login page |
| AC-10.1, AC-10.4 | Ji-ho, a contributor, opened Seoul Trail Club (visibility members) | Activity newest first with counterparty, purpose and acting member; contributions per member with names, ranked by total |

<p align="center"><img src="screens/10-selftest.png" alt="Fig. T1" width="100%"></p>
<p align="center"><em>Fig. T1. The administrator's Self-test page after a run against the production database. A second run on the same day also passed all four checks.</em></p>


### E. Non-functional Verification

**Table XVI. Verification of the Non-functional Requirements**

| NFR | Method | Result |
|-----|--------|--------|
| NFR-01 Performance | Test that a user's overview is prepared from a ledger of 10,000 transactions; load test on the published system: 10 simultaneous example users, each loading the account overview 10 times (100 page loads), timed until the accounts are shown | Overview test: about one second. Load test: median 1.20 s, 95th percentile 1.48 s, maximum 1.75 s; pass (limit 3 s). The production ledger held about 190 transactions, so the 10,000-transaction case rests on the automated test |
| NFR-02 Reliability | Reconciliation in the test suite and on the published system (Table XIV); availability | Reconciliation: pass on both. Availability: the system answered every request made during verification on December 2, 2026; a continuous monitor over the evaluation period was not set up, so the 99 % target is not demonstrated |
| NFR-03 Security | Tests of hashing, lockout, idle limit and bypass (Section VII-B); HTTP request to the published address | Pass; HTTP is redirected to HTTPS (301) with HSTS |
| NFR-04 Usability | Timed test with two first-time users | Not performed. As a substitute, a walkthrough of the task "set up a group for your household" counted one click to open the template page, the Couple template preselected with a proposed name and share, one field to fill (the partner's e-mail) and one click to create. The timed test with first-time users remains open |
| NFR-05 Maintainability | Traceability (Table XI); AC coverage document | Pass: every FR has tests; 103 of 113 criteria asserted by automated tests |
| NFR-06 Reproducibility | One regeneration run from the final prompt in a new project, scored by the attached tests | Behaviour: pass, 117 of 117 tests as reported at the end of the run. Storage: not reproduced; the run kept the bank in memory (Section VI-C), which led to a correction of the prompt that was not re-run. Only one run was possible, so the result shows that the prompt can reproduce the behaviour, not that it does so every time |
| NFR-07 Modeling standard | Review of every diagram against UML 2.5 notation | Pass |
| NFR-08 Documentation | Checklist: English, PDF, single spacing, 12 pt, 1-inch margins | Pass (generated by the report generator with these settings) |
| NFR-09 Privacy | Projection tests (Section VII-B, VII-C) | Pass |
| NFR-10 Ethics | Review: no real payment provider; only fictitious funds and example users | Pass |

---

## VIII. Project Management

### A. Risks

**Table XVII. Principal Risks and What Happened**

| ID | Risk | Mitigation | Outcome |
|----|------|------------|---------|
| R1 | Generated code differs between runs, so the prompt is not reproducible | Final prompt points to the specification and to the tests, which score each run | Partly realised: the regeneration passed all 117 tests but stored nothing persistently; the prompt was corrected (Section VI-C) |
| R2 | Templates and group features grow beyond the scope | Templates only configure the three blocks | Held: Church and Custom need no rules of their own |
| R3 | Router splitting produces rounding or atomicity errors | Exact algorithm (DR-05); integers; ledger checks | Held: verified by AC-05.1, AC-05.2, AC-08.2 and reconciliation; one regression (percentages of the remainder) was introduced by a chat instruction and corrected (Table XII, step 5) |
| R5 | Prototype and specification drift apart | Reviews at each sprint | The generated system is built from the specification; the prototype is no longer used |
| R6 | Hosting outage during evaluation | Managed platform; demonstration data can be restored by the administrator | Published on Lovable hosting; a Cloud backend can pause when the workspace's credits run out, so credits are checked before the presentation |
| R7 | A member becomes unavailable | Cross-functional team; one repository | The work continued from the shared repository and documents |

---

## IX. Conclusion

### A. Summary

The project delivered FBD Bank, a published web bank for shared group money in which couples, clubs and churches combine personal accounts, one-way group accounts and routers that split income automatically. All thirteen use cases are implemented and usable at https://nest-crew-moneyflow.lovable.app (G1). Every change is atomic and serialised; on the production database, twenty simultaneous transfers from ₩10,000 left exactly ten successes and a balance of ₩0, and every balance agreed with the ledger (G2). Each functional requirement is traced to its use case, design elements and tests, and 106 of the 113 acceptance criteria are verified by automated tests or on the published system (G3). A regeneration from the final prompt in an empty project passed all 117 attached tests, but kept its data only in memory, which showed that the prompt must state the architecture explicitly, since tests of behaviour do not constrain it (G4).

The main lesson concerns building software with an AI assistant. The generated system followed the documents it was given very closely, including their gaps: it implemented the interim specification faithfully, regressed once when a chat instruction contradicted it, and met the final specification only after an independent evaluation, written from the specification rather than from the code, found eight unmet criteria. Precise acceptance criteria, a design that keeps every rule on the server, and tests written by someone other than the generator were what turned a fast generator into a system that can be trusted with money.

### B. Limitations and Future Work

- **Group dues policy (R-3).** The group cannot state an amount owed per period; regular dues are paid by each member's own router rule. Existing group accounts address the same need with reminders [14].
- **Serialised changes.** All changes to the bank pass through one version check (Section V-H). This is correct and sufficient for a demonstration, but under heavy use changes would wait for each other; a production system would lock only the accounts involved.
- **Polymorphic references.** Three columns that may refer to an account or a router have no foreign key; only the domain core checks them.
- **Session cookie.** The cookie uses `SameSite=None` because the platform's preview frame requires it.
- **No undo, no notifications.** A mistaken transfer is corrected only by a new transfer, and users see invitations, consent requests and flag outcomes only inside the application.
- **Fictitious money.** No payment network, identity verification or anti-money-laundering control is connected.

---

## References

[1] D. A. Gustafson, *Schaum's Outline of Software Engineering*. New York, NY, USA: McGraw-Hill, 2002.

[2] I. Sommerville, *Software Engineering*, 10th ed. Boston, MA, USA: Pearson, 2016.

[3] Aju Business Daily, "KakaoBank launches group account using KakaoTalk invitations," Dec. 3, 2018 (in Korean). [Online]. Available: https://www.ajunews.com/view/20181203100755444

[4] CEO Score Daily, "Toss Bank challenges KakaoBank with a group account introducing co-leaders," Feb. 1, 2023 (in Korean). [Online]. Available: https://ceoscoredaily.com/page/view/2023020115195891703

[5] *IEEE Recommended Practice for Software Requirements Specifications*, IEEE Std 830-1998, 1998.

[6] *Systems and Software Engineering — Life Cycle Processes — Requirements Engineering*, ISO/IEC/IEEE 29148:2018, 2018.

[7] Project Management Institute, *Practice Standard for Work Breakdown Structures*, 3rd ed. Newtown Square, PA, USA: PMI, 2019.

[8] *IEEE Standard for Information Technology — Systems Design — Software Design Descriptions*, IEEE Std 1016-2009, 2009.

[9] Lovable, "Lovable Cloud," Lovable Documentation. [Online]. Available: https://docs.lovable.dev/integrations/cloud (accessed Dec. 1, 2026).

[10] Lovable, "Database," Lovable Documentation. [Online]. Available: https://docs.lovable.dev/features/database (accessed Dec. 1, 2026).

[11] Supabase, "User sessions," Supabase Docs. [Online]. Available: https://supabase.com/docs/guides/auth/sessions (accessed Dec. 1, 2026).

[12] W.-J. Kim, "Web development & deployment with Lovable," lecture slides, Software Engineering, Seoul National University of Science and Technology, 2026.

[13] Monzo, "Salary Sorter." [Online]. Available: https://monzo.com/salary-sorter/ (accessed Dec. 1, 2026).

[14] The Fact, "KakaoBank group account adds dues rules and living-expense management" (in Korean). [Online]. Available: https://news.tf.co.kr/read/ogmeta/1994958.htm

[15] Newspim, "Lock-in effect of KakaoBank's group account," Aug. 6, 2026 (in Korean). [Online]. Available: https://www.newspim.com/news/view/20260806000072

---

## Appendix A. Functional Requirement Specification


FBD Bank, final baseline, December 2, 2026. Changes since the interim baseline answer the instructor's review of the interim report and are listed in Section IV-A of the final report.

This document specifies the functional requirements FR-01 to FR-13 of the system described in the final report ([FBD_Final.md](FBD_Final.md)). Each requirement corresponds to exactly one use case with the same number and name; the use cases are described step by step in the [use case model](use-case-model/README.md). Non-functional requirements (NFR-01 to NFR-10) and domain requirements (DR-01 to DR-07) are specified in Section IV of the final report and are referred to here, not repeated.

**Status:** baseline for implementation, reviewed by the team on December 2, 2026.

---

#### 1. Conventions

- **"The system shall"** marks a binding requirement.
- **Priority.**
  - **Must:** required for the core system, implemented in Sprint 3.
  - **Should:** planned for Sprint 4. Dropped only if time runs out, which would be recorded as a deviation from G1.
- **Acceptance criteria** are numbered AC-xx.n, where xx is the FR number. Each criterion is written so that it can be checked by a test or a demonstration, and becomes at least one test case in the requirements traceability matrix (G3).
- **Example amounts** in the criteria are in Korean won and use the demo's example users where helpful: Minji, Joon, Hana (Seoul Trail Club treasurer), Ji-ho (club contributor), Choi (Grace Church treasurer).
- **Table II** refers to the table of building blocks in Section IV of the final report. It defines which account types money can come in to and go out of.

#### 2. Common rules

These rules apply to every functional requirement and are not repeated in each one.

| ID | Rule |
|----|------|
| CR-01 | Every function except FR-01 and logging in (FR-02) requires a valid session. A visitor can only register. |
| CR-02 | Every request is authorised on the server, regardless of what the user interface shows or hides (NFR-03). A request the actor is not allowed to make is rejected and changes nothing. |
| CR-03 | Every change of data is recorded with the acting user and a timestamp. |
| CR-04 | An operation that fails validation, or fails part-way, changes nothing: no transaction, balance, membership or setting is partly saved (DR-02). |
| CR-05 | Money amounts are whole won, stored as signed 64-bit integers (DR-03). An amount must be greater than zero. |
| CR-06 | Rules that depend on time (login blocks, session expiry, consent expiry, unanswered consent requests) are evaluated by comparing stored timestamps with the current time when a request arrives. No scheduled job is used. |
| CR-07 | Requests that change the same account, router, membership or consent are applied one after another. The first to commit wins, and every check of a later request is made against the state after that commit (C-1). |
| CR-08 | Amounts have no business upper limit. Any whole number of won above zero up to 9,007,199,254,740,991, the largest integer the server computes exactly, is accepted (decision of October 28, 2026). |

CR-02 is verified by sending requests directly to the server, bypassing the user interface, as required by AC-05.3, AC-06.8, AC-07.11, AC-09.4, AC-10.7 and AC-13.6. Every such request that the actor is not allowed to make must be rejected and change nothing.

#### 3. Overview and traceability

| FR | Name | Use case | Priority | Problems | Domain rules | Demo screens |
|----|------|----------|----------|----------|--------------|--------------|
| FR-01 | Register User | UC-01 | Must | — | — | 02 |
| FR-02 | Log In and Log Out | UC-02 | Must | P8 | — | 01 (placeholder) |
| FR-03 | Manage Personal Accounts | UC-03 | Must | — | DR-01, DR-04 | 03, 04, 16 |
| FR-04 | Set Up Group from Template | UC-04 | Must | P2, P5 | DR-05, DR-07 | 13, 14 |
| FR-05 | Manage Router | UC-05 | Must | P1, P2 | DR-05 | 05, 12 |
| FR-06 | Manage Group | UC-06 | Must | P3 | DR-07 | 11, 23 |
| FR-07 | Transfer Funds | UC-07 | Must | P4 | DR-01 to DR-06 | 17, 18 |
| FR-08 | Deposit Funds | UC-08 | Must | P1 | DR-02 to DR-05 | 21 |
| FR-09 | Make Payment or Withdrawal | UC-09 | Must | P4 | DR-01 to DR-04, DR-06 | 19, 20 |
| FR-10 | View History and Contributions | UC-10 | Must | P3, P4 | DR-05, DR-07 | 04, 06–10 |
| FR-11 | Flag Unauthorised Transaction | UC-11 | Should | P6 | DR-04 | — |
| FR-12 | Investigate Transactions | UC-12 | Should | P6, P7 | — | — |
| FR-13 | Manage Data-Access Consent | UC-13 | Should | P7 | — | — |

Each FR maps to exactly one use case and each use case UC-01 to UC-13 to exactly one FR. The supporting use cases INC-01 to INC-03 have no FR of their own: INC-01 is specified in FR-07, FR-08 and FR-09; EXT-01 in FR-05, FR-07 and FR-08; INC-03 in FR-10. Demo screen numbers refer to the [UI review](../ui-review/README.md).

---

#### 4. Requirements

##### FR-01 Register User

| | |
|---|---|
| **Use case** | UC-01 · **Priority** Must |
| **Actor** | Visitor |
| **Requirement** | The system shall let a visitor create a user by providing a full name, an e-mail address and a password. It shall accept the e-mail address only if no user has it already, ignoring upper and lower case. It shall accept the password only if it has at least eight characters, including at least one letter and one digit. It shall store the password only as a salted hash. |
| **Inputs** | Full name, e-mail address, password |
| **Outputs** | New user and an established session; or an error message naming the failed check |
| **Business rules** | NFR-03 (salted hashes), CR-04 |

**Acceptance criteria**
- **AC-01.1** Registering "Test User", "test@example.com", "abcd1234" creates a user and logs them in.
- **AC-01.2** Registering with "Minji@Example.COM" when "minji@example.com" exists is rejected; no user is created.
- **AC-01.3** The passwords "abc123" (too short), "abcdefgh" (no digit) and "12345678" (no letter) are each rejected.
- **AC-01.4** An empty name, or an e-mail address without a domain such as "test@", is rejected.
- **AC-01.5** The stored user record contains no plain-text password, and two users registered with the same password have different stored hashes.

##### FR-02 Log In and Log Out

| | |
|---|---|
| **Use case** | UC-02 · **Priority** Must |
| **Actor** | Client |
| **Requirement** | The system shall authenticate a client by e-mail address and password and record every login attempt. After five consecutive failed attempts, it shall block login for 24 hours by storing a `blocked_until` timestamp, and tell the user so with a message in the application. It shall send no e-mail or other message outside the application. It shall end a session when the client logs out, or when more than 30 minutes have passed since the session's previous request. |
| **Inputs** | E-mail address, password; log-out request; any request carrying a session |
| **Outputs** | Session; error message; block message stating when login reopens; login attempt records |
| **Business rules** | NFR-03, CR-06 |

**Acceptance criteria**
- **AC-02.1** Correct credentials establish a session, and a successful attempt is recorded.
- **AC-02.2** A wrong password and an unknown e-mail address produce the same message, so the message does not reveal whether the e-mail is registered. A failed attempt is recorded.
- **AC-02.3** After the fifth consecutive failed attempt, `blocked_until` equals the time of that attempt plus 24 hours, and the login screen says that login is blocked. No e-mail is sent.
- **AC-02.4** While the current time is before `blocked_until`, even the correct password is rejected. The attempt is recorded, and the message states when login is possible again.
- **AC-02.5** With `blocked_until` in the past, the correct password succeeds, with no background job having run.
- **AC-02.6** A successful login resets the count: four failures, one success and four more failures do not cause a block.
- **AC-02.7** A request 29 minutes after the previous one is accepted. A request more than 30 minutes after the previous one is rejected and asks the client to log in again.
- **AC-02.8** After log-out, the old session no longer authorises any request.
- **AC-02.9** When a block has ended, the count of failed attempts starts again from zero at the next attempt: after a block ends, four failures do not cause a new block (1-3).

##### FR-03 Manage Personal Accounts

| | |
|---|---|
| **Use case** | UC-03 · **Priority** Must |
| **Actor** | Client |
| **Requirement** | The system shall let a client open spending and savings accounts, each with a unique account number and a zero balance. It shall list the client's open personal accounts with their balances, and let the client rename them. It shall let the client close an account only if all three hold: its balance is zero, no router rule or remainder points to it, and it has no open dispute flag. |
| **Inputs** | Account type, name; new name; close request |
| **Outputs** | Account with number and balance; list of accounts; error naming the unmet condition |
| **Business rules** | Table II, DR-01, DR-04 |

**Acceptance criteria**
- **AC-03.1** A new account has an account number that no other account or router has, and a balance of ₩0.
- **AC-03.2** The list shows only the client's own open personal accounts. Each balance equals the sum of the account's transactions.
- **AC-03.3** Renaming changes the name and leaves the account number and history unchanged.
- **AC-03.4** Closing is rejected, with the reason shown, for an account with a balance other than ₩0, for an account that a router rule or remainder points to, and for an account with an open flag.
- **AC-03.5** A closed account keeps its history. Transfers to and from it are rejected.
- **AC-03.6** A spending account with a balance of ₩20,000 cannot be closed. After a transfer of ₩20,000 to another of the client's accounts it has ₩0 and can be closed.

##### FR-04 Set Up Group from Template

| | |
|---|---|
| **Use case** | UC-04 · **Priority** Must |
| **Actor** | Client (becomes the group owner) |
| **Requirement** | The system shall let a client create a group from one of the templates Couple, Club, Church or Custom. In one operation, it shall create the group with the client as owner, its OWT account or accounts, the chosen contribution visibility, and the template's router, rules and invitations. A template shall only create ordinary groups, accounts, routers, rules and invitations, and shall add no behaviour of its own. |
| **Inputs** | Template; group name; visibility; Couple: partner and share in percent; Club: budget names and percentages |
| **Outputs** | New group, shown to the owner; or an error naming the invalid setting |
| **Business rules** | DR-05, DR-07, CR-04 |

**Acceptance criteria**
- **AC-04.1** **Couple**, with partner Joon and a share of 30 %, creates:
  - one OWT account;
  - a pending invitation to Joon as payer;
  - visibility *members*;
  - a rule "30 % → the new account" at the top of the client's router.
- **AC-04.2** Couple for a client without a router also creates a router whose remainder is the client's spending account. If the client has no spending account, the group is still created, without a rule, and the client is told so.
- **AC-04.3** **Club** with budgets Marketing 20 %, Materials 30 % and Joint exercises 50 % creates:
  - three OWT accounts;
  - a group router with the rules 20 % → Marketing and 30 % → Materials, and Joint exercises as remainder;
  - visibility *members*.
- **AC-04.4** Club budgets adding up to 90 % or 110 %, or a budget without a name, are rejected and nothing is created.
- **AC-04.5** **Church** creates one OWT account with visibility *private*. **Custom** creates one OWT account with the visibility the client chose.
- **AC-04.6** Changing a proposed value before confirming (for example, setting a Club's visibility to *private*) is reflected in the created group.
- **AC-04.7** After creation, every part of the group can be changed with FR-05 and FR-06. A group's template has no effect on any later behaviour.
- **AC-04.8** A Couple share of 0 % or 101 % is rejected; 1 % and 100 % are accepted (5-3).
- **AC-04.9** A partner e-mail address that no user has, or the client's own address, is rejected and nothing is created (5-4).
- **AC-04.10** The Couple invitation carries the offered rule. The partner's rule is created in the partner's own router only if the partner accepts it together with the invitation (R-1, FR-06). If the rule cannot be added, for example because the partner's router already has ten rules, the invitation stays unanswered.

##### FR-05 Manage Router

| | |
|---|---|
| **Use case** | UC-05 · **Priority** Must |
| **Actor** | Client (personal router); Group owner (group router) |
| **Requirement** | The system shall let a client create and edit one personal router, and a group owner one router for the group. A router has a unique number, an ordered list of rules and a remainder account; each rule sends a percentage of the received amount, or a fixed amount, to a target account. Rules in a personal router shall target only the client's personal accounts and OWT accounts of groups the client is an active member of. Rules in a group router shall target only that group's OWT accounts. The remainder account of a personal router shall be one of the client's personal accounts, and that of a group router one of the group's OWT accounts. The system shall preview how a given amount would be split, and apply saved changes from the next amount the router receives. |
| **Inputs** | Rules (target, mode, value), order, remainder account; preview amount |
| **Outputs** | Saved router; split preview; list of recently received amounts with the transfers each caused |
| **Business rules** | DR-05, Table II |

**Acceptance criteria**
- **AC-05.1** With the rules 30 % → Our home and ₩200,000 → Rainy day, and remainder Everyday, the preview for ₩3,400,000 shows:
  - Our home ₩1,020,000;
  - Rainy day ₩200,000;
  - Everyday ₩2,180,000.
- **AC-05.2** The preview for ₩10,001 with a 33 % rule shows ₩3,300, rounded down, and the remaining ₩6,701 to the remainder account.
- **AC-05.3** The list of possible targets contains no account the client may not send to. A request to save such a target directly to the server is rejected.
- **AC-05.4** Saving a rule without a target, or with a value of 0, is rejected.
- **AC-05.5** Rules whose percentages add up to more than 100 % are saved with a warning. Later rules then receive only what is left, possibly nothing.
- **AC-05.6** A member who is not the owner can view the group router but not change it.
- **AC-05.7** Amounts received before a change keep their original split. The next amount uses the new rules.
- **AC-05.8** A rule whose target account is closed, or belongs to a group the client is no longer an active member of, is shown as inactive. When an amount arrives, the rule takes nothing and its share goes to the following rules and the remainder account; nothing is sent to the group (DR-05).
- **AC-05.9** A router has at most ten rules. A percentage is a whole number from 1 to 100 and a fixed amount at least ₩1. A router cannot be deleted; its rules can (1-6).
- **AC-05.10** Saving a router creates a new version. Each router split records the version it applied, so earlier splits can be explained after a change (R-2).
- **AC-05.11** A router whose scope is *salary only* applies its rules only to deposits marked as salary. Any other incoming amount goes wholly to the remainder account (R-4).
- **AC-05.12** A rule in a personal router may target the group router of a group the client is an active member of. The amount is then split again by the group router in the same transaction, with the client as actor; a group router can target only its own group's accounts, so splitting never goes deeper than two levels (R-8).
- **AC-05.13** The order of the rules can be changed by dragging a rule or with its up and down controls. For ₩300,000, a fixed rule of ₩50,000 followed by a 10 % rule sends ₩50,000 and ₩30,000, and ₩220,000 remains; in the opposite order the 10 % rule still takes ₩30,000.

##### FR-06 Manage Group

| | |
|---|---|
| **Use case** | UC-06 · **Priority** Must |
| **Actor** | Group owner; Member (invited client accepting or declining, or member leaving) |
| **Requirement** | The system shall let a group owner do the following: invite registered users as payer or contributor, and withdraw pending invitations; change members' roles and remove members; set the contribution visibility to *members* or *private*; add, rename and close OWT accounts. The group number is created and edited under FR-05. It shall show an invited user the group's name, the offered role and the group's visibility, and make the user a member only when they accept. It shall let a member who is not the owner leave the group. |
| **Inputs** | User and role; invitation answer; new role; visibility; account name; close request; leave request |
| **Outputs** | Updated group; invitation shown to the invited user; change log entries |
| **Business rules** | DR-07, NFR-09, CR-03 |

**Acceptance criteria**
- **AC-06.1** An invited user who has not accepted cannot open the group, cannot send money to it or pay from it, and does not appear in the member list or contribution figures.
- **AC-06.2** The invitation shows the group's name, the offered role and the group's visibility with its explanation.
- **AC-06.3** Accepting makes the user an active member with the offered role. Declining removes the pending invitation, the owner sees that it was declined, and the owner may invite the user again.
- **AC-06.4** After the owner withdraws a pending invitation, the invited user no longer sees it.
- **AC-06.5** A change of visibility applies to the next page any member opens (FR-10).
- **AC-06.6** Changing a member from contributor to payer lets them pay from the group's accounts straight away (FR-09). Changing back removes this.
- **AC-06.7** Closing a group account is rejected if any of these holds: its balance is not ₩0, a rule or the remainder of the group's own router points to it, or it is the group's only account. Rules in members' personal routers do not prevent closing; they become inactive (AC-05.8).
- **AC-06.8** A member who is not the owner cannot invite, change roles, change visibility, or add or close accounts. The server rejects such requests.
- **AC-06.9** The owner cannot leave the group or be removed from it.
- **AC-06.10** Every change appears in the group's change log with the acting user and time.
- **AC-06.11** Renaming a group account changes its name and leaves its number and history unchanged.
- **AC-06.12** After Joon leaves the group, or is removed from it, the rule "₩800,000 → Our home" in his router is inactive, and his next income sends nothing to the group (AC-05.8).
- **AC-06.13** A member's state is one of invited, active, declined, left or removed. A user who declined, left or was removed can be invited again (2-5).
- **AC-06.14** The owner can dissolve a group only when every group account holds ₩0. The accounts are closed, the history is kept, and the group is no longer shown (1-1).

##### FR-07 Transfer Funds

| | |
|---|---|
| **Use case** | UC-07 · **Priority** Must |
| **Actor** | Client (including group owners and members) |
| **Requirement** | The system shall let a client transfer an amount from one of their own open personal accounts to another open account or router, identified by its number or chosen from a list, as far as the flow rules of Table II allow. It shall reject a transfer larger than the balance of the source account (DR-01). It shall debit and credit both accounts in one atomic transaction and record the acting user, both accounts, the amount, the message and the time. If the destination is a router, it shall split the amount by the router's rules in the same transaction (DR-05). |
| **Inputs** | Source account, destination (account or router number), amount, message (optional) |
| **Outputs** | Recorded transfer, and any router splits; or an error naming the reason |
| **Business rules** | Table II, DR-01 to DR-06, INC-01, EXT-01 |

**Acceptance criteria**
- **AC-07.1** A transfer of ₩50,000 from Minji's spending account to Ji-ho's spending account, entered by account number, lowers Minji's balance and raises Ji-ho's by ₩50,000 in one transaction, with Minji recorded as the actor.
- **AC-07.2** From spending to the client's own savings is allowed. From spending to another user's savings is rejected.
- **AC-07.3** From savings to the client's own spending is allowed. From savings to another user's spending account, to any group account or group router, and to any router including the client's own, are rejected, so a router cannot be used to move savings into a group (2-1).
- **AC-07.4** To a group account or group number, only active members of that group may transfer. A transfer by a non-member, or by a user whose invitation is still pending, is rejected.
- **AC-07.5** A transfer of ₩30,000 to a club number with the rules 20 % and 30 %, and a remainder account, results in:
  - transfers of ₩6,000, ₩9,000 and ₩15,000 to the three accounts;
  - each with the sender as actor and the incoming transfer as cause;
  - the router's balance staying ₩0.
- **AC-07.6** A transfer whose source is not one of the client's own personal accounts is rejected. This includes a group account as source.
- **AC-07.7** Amounts of 0 or below, an unknown account number, and a closed account are rejected.
- **AC-07.8** With a spending account balance of ₩50,000, a transfer of ₩50,000 succeeds and leaves ₩0. A transfer of ₩50,001 is rejected with the reason "insufficient balance", and nothing is recorded (DR-01). The same holds for a savings account.
- **AC-07.9** When a transfer is rejected, no transaction is recorded and no balance changes.
- **AC-07.10** Twenty transfers of ₩1,000 each, sent at the same time from one spending account with a balance of ₩10,000, exactly ten succeed: ten transactions are recorded, the balance ends at ₩0 and is never below ₩0, the ten rejected transfers leave no record, and no update is lost (DR-01, DR-02).
- **AC-07.11** A transfer request sent directly to the server, bypassing the user interface, with another user's account as the source is rejected and changes nothing (CR-02).

##### FR-08 Deposit Funds

| | |
|---|---|
| **Use case** | UC-08 · **Priority** Must |
| **Actor** | Client |
| **Requirement** | The system shall let a client add fictitious funds to one of their own spending accounts, or to their own personal router. There is no business upper limit (CR-08). It shall record the sender's name, a message, whether the deposit is a salary, and the acting user. A deposit to a router shall be split by its rules in the same transaction. |
| **Inputs** | Target (own spending account or own router), sender's name, message, amount |
| **Outputs** | Recorded deposit, and any router splits; or an error naming the reason |
| **Business rules** | Table II, DR-02 to DR-05, INC-01, EXT-01 |

**Acceptance criteria**
- **AC-08.1** A deposit of ₩1,000,000 to the client's spending account raises its balance by ₩1,000,000 and records the sender's name and the client as actor.
- **AC-08.2** A deposit of ₩3,400,000 to Minji's router, with the rules of AC-05.1, records the deposit and three transfers (₩1,020,000, ₩200,000 and ₩2,180,000) in one transaction. Each transfer has Minji as actor and the deposit as cause.
- **AC-08.3** Deposits to a savings account, a group account, a group router, or another user's account or router are rejected (2-2).
- **AC-08.4** A deposit of ₩10,000,000,000 is accepted (CR-08).
- **AC-08.5** An amount of 0 or below is rejected.

##### FR-09 Make Payment or Withdrawal

| | |
|---|---|
| **Use case** | UC-09 · **Priority** Must |
| **Actor** | Client; Group owner or Member with the payer role |
| **Requirement** | The system shall let a client pay an external payee, identified by name and an optional reference, from one of their own spending accounts. It shall let the owner or a payer of a group pay from that group's OWT accounts. It shall record the payment on the sender's side only, with payee, reference, amount, acting user and time. It shall reject a payment from a savings account, and a payment larger than the balance of its source account, personal or OWT (DR-01). A payment from a group account shall carry a category. A withdrawal is a payment to the acting user and is possible only from the client's own spending account (2-9). |
| **Inputs** | Source account, payee, reference (optional), amount; or withdrawal and amount |
| **Outputs** | Recorded payment; or an error naming the reason |
| **Business rules** | Table II, DR-01 to DR-04, DR-06, INC-01 |

**Acceptance criteria**
- **AC-09.1** A payment of ₩65,000 to "SK Telecom" from Minji's spending account lowers its balance by ₩65,000, and records the payee, the reference and Minji as actor. No account in the system is credited.
- **AC-09.2** With a personal spending account balance of ₩30,000, a payment of ₩30,001 is rejected with the reason "insufficient balance", and nothing is recorded. A withdrawal larger than the balance is rejected in the same way (DR-01).
- **AC-09.3** A payment from a savings account is rejected.
- **AC-09.4** Hana (owner) and a payer can pay from a group account. Ji-ho (contributor) cannot; the server rejects his request.
- **AC-09.5** With a group account balance of ₩50,000, a payment of ₩50,000 succeeds and leaves ₩0. A payment of ₩50,001 is rejected and nothing is recorded.
- **AC-09.6** A withdrawal of ₩100,000 is recorded as a payment with the acting user as payee and the reference "cash withdrawal".
- **AC-09.7** A payment without a payee, or with an amount of 0 or below, is rejected.
- **AC-09.8** Twenty payments of ₩1,000 each, sent at the same time by Hana and a payer from a group account with a balance of ₩10,000: exactly ten succeed, the balance ends at ₩0 and is never below ₩0, and the ten rejected payments leave no record (DR-01).
- **AC-09.9** A payment from a group account without a category is rejected. A withdrawal from a group account is rejected (2-9).

##### FR-10 View History and Contributions

| | |
|---|---|
| **Use case** | UC-10 · **Priority** Must |
| **Actor** | Client, Member |
| **Requirement** | The system shall list the transactions of a personal account to its owner, and of a group's accounts to the group's active members. The list shall be newest first and show for each entry the date, amount, counterparty and acting user. It shall be filterable by period, type and counterparty. For groups, the system shall show each member's contributions, credited to the actor of the incoming amount, as far as the group's visibility allows (DR-07). Contributions shall be ranked by total, with equal totals ordered by earliest contribution. The system shall show no information about a group to anyone who is not an active member. |
| **Inputs** | Account or group; filters |
| **Outputs** | Transaction list; contributions graph and table |
| **Business rules** | DR-05, DR-07, INC-03, NFR-09 |

**Acceptance criteria**
- **AC-10.1** The list contains every transaction of the account, newest first, each with date, amount, counterparty and acting user.
- **AC-10.2** A transfer caused by a router shows the incoming amount that caused it. Dues paid to a club number appear under the member who paid them, not the router owner.
- **AC-10.3** Filtering by a period, by direction (all, money in, money out; money out includes outgoing transfers and payments) or by counterparty returns exactly the matching entries (1-7). Every entry falls into exactly one of *money in* or *money out*, so in + out = all; a router split is money in for the receiving account and money out for the router.
- **AC-10.4** Visibility *members*: every member sees every member's contributions with names.
- **AC-10.5** Visibility *private*:
  - a contributor sees their own contributions with their name, and other members' contributions as "a member" with amount and date; for these entries the acting user and the counterparty are both shown as "a member", so no account name reveals the giver (V-1);
  - in the contributions graph and table, the other members are shown only as one total;
  - the owner and payers see every contribution with names.
- **AC-10.6** The contributions table lists members by total, largest first. When two members have the same total, the one whose first contribution is earlier is listed first.
- **AC-10.7** No page or server endpoint returns a group's name, balance, transactions or contributions to a visitor, to a registered user who is not a member, or to an invited user who has not accepted. The only exception is the invitation itself (AC-06.2).
- **AC-10.8** A user without access to an account or group gets the same "not found" response whether or not it exists.
- **AC-10.9** Viewing changes no data.
- **AC-10.10** In the contributions table, members who left or were removed keep their past contributions and are marked as former members (1-9).

##### FR-11 Flag Unauthorised Transaction

| | |
|---|---|
| **Use case** | UC-11 · **Priority** Should |
| **Actor** | Client (owner of the account, or active member of the group) |
| **Requirement** | The system shall let the owner of a personal account, or any active member of a group, flag a transaction on that account or on the group's accounts as unauthorised, with a reason (V-3). The reporter is shown to administrators but not to the group owner. The flag starts in state *Open*. The reporter shall be able to follow its state and the administrator's notes until it is *Resolved*, as confirmed or rejected. |
| **Inputs** | Transaction, reason |
| **Outputs** | Flag with state, reporter and time; status view |
| **Business rules** | DR-04, CR-03 |

**Acceptance criteria**
- **AC-11.1** The account owner can flag a transaction with a non-empty reason. The flag is stored as *Open* with reporter and time.
- **AC-11.2** A contributor can flag a payment from the group's account. A user without access to the account cannot flag; the server answers "not found". The group owner does not see who flagged (V-3).
- **AC-11.3** A second flag on a transaction that already has an open flag is rejected, and the existing flag is shown.
- **AC-11.4** The reporter sees every change of state and every administrator note.
- **AC-11.5** Flagging does not change the transaction or any balance (DR-04).
- **AC-11.6** An account with an open flag cannot be closed (AC-03.4).

##### FR-12 Investigate Transactions

| | |
|---|---|
| **Use case** | UC-12 · **Priority** Should |
| **Actor** | Administrator |
| **Requirement** | The system shall let an administrator search transactions by time range, user identifier, account number and amount range, with clients' personal details masked; searching by name or e-mail address is not offered (1-5, Q-3). It shall let an administrator open a flag, as its reporter (M-1). It shall list open flags and let the administrator move a flag from *Open* to *Under Review* to *Resolved* (confirmed or rejected), with a note at each step. |
| **Inputs** | Time range or user; flag; new state; note |
| **Outputs** | Search results with masked personal details; updated flag |
| **Business rules** | NFR-09, CR-02, CR-03 |

**Acceptance criteria**
- **AC-12.1** Only users with the administrator role can use these functions. The server rejects anyone else.
- **AC-12.2** A search by time range returns all transactions in the range and no others. A search by user returns the transactions where the user is the actor, or owns one of the accounts.
- **AC-12.3** Names and e-mail addresses in the results are masked, for example "M\*\*\*\* P\*\*\*" and "m\*\*\*\*@example.com".
- **AC-12.4** Only the transitions Open → Under Review → Resolved (confirmed or rejected) are possible. Each requires a note. Any other transition is rejected.
- **AC-12.5** Each change is recorded with the administrator and time, and is visible to the reporter (AC-11.4).
- **AC-12.6** Resolving a flag records the outcome only. It moves no money; corrections, compensation and freezing are out of scope (M-2). Administrator accounts are created by seeding and cannot be created by registration (1-2).
- **AC-12.7** An administrator can open a flag on any transaction from the search, with a non-empty reason, and is then recorded as its reporter (M-1).

##### FR-13 Manage Data-Access Consent

| | |
|---|---|
| **Use case** | UC-13 · **Priority** Should |
| **Actor** | Administrator (request); Client (decision) |
| **Requirement** | The system shall let an administrator request consent to see the personal details of a client involved in a flag, that is, its reporter or the acting user of the flagged transaction, and let only that client grant or deny it. A granted consent shall expire 72 hours after it was granted, and the client shall be able to revoke it at any time. The system shall show unmasked personal details only under a granted consent that has not expired, checked when the details are requested, and shall log every such access. |
| **Inputs** | Flag; consent decision; revoke request |
| **Outputs** | Consent record with state and `expires_at`; unmasked details; access log entries |
| **Business rules** | NFR-09, CR-02, CR-06 |

**Acceptance criteria**
- **AC-13.1** Consent can only be requested for an existing flag. The request is stored as *Pending* and shown only to the client whose details are requested.
- **AC-13.2** Granting sets `expires_at` to the time of granting plus 72 hours. The details become visible to the requesting administrator for that flag only.
- **AC-13.3** A request for the details 71 hours 59 minutes after granting shows them. A request 72 hours or more after granting shows them masked, with no background job having run.
- **AC-13.4** After the client denies or revokes, the details are masked on the next request.
- **AC-13.5** Every display of unmasked details is logged with the administrator, the client, the flag and the time.
- **AC-13.6** Without a valid consent, no server endpoint returns unmasked personal details, including endpoints the user interface does not use.
- **AC-13.7** When Hana flags a payment that a payer made from the club's account, consent to see the payer's details is requested from the payer, not from Hana. A consent given by Hana never unmasks another member's details.
- **AC-13.8** Consent can be requested only for a flag *Under Review*, only from its reporter or the acting user of the flagged transaction, and only with a reason. A second request while one is pending is rejected. A request not answered within 7 days counts as denied (M-3, 5-7). When the administrator is the reporter, consent can be asked only from the user who made the transaction.

---

#### 5. Review

| Reviewer | Date | Result |
|----------|------|--------|
| | | |


## Appendix B. Use Case Descriptions


Use case model of the FBD Bank system, based on the final report ([FBD_Final.md](../FBD_Final.md), Section IV). It consists of the StarUML diagram and the use case descriptions below.

| File | Contents |
|------|----------|
| [`FBD_UseCases.mdj`](FBD_UseCases.mdj) | StarUML project: model and use case diagram. Open with *File → Open* in StarUML. |
| [`FBD_UseCases_model-only.mdj`](FBD_UseCases_model-only.mdj) | The same model without the diagram. Fallback if the full file does not open: create a use case diagram and drag the elements from the Model Explorer onto it. |
| [`build-mdj.mjs`](build-mdj.mjs) | Generates both files: `node docs/interim/use-case-model/build-mdj.mjs` (add `--no-views` for the model-only file). Once the diagram has been edited in StarUML, the `.mdj` is the source and should not be regenerated. |

**Status.** Draft for review. The `.mdj` is checked for unique IDs and resolved references. A first version was opened in StarUML; the second version, in this folder, fixes what that showed:
- squashed use cases with extension point compartments;
- lines stopping short of the ellipses;
- «include»/«extend» labels drifting from their lines.

Before it goes into the interim report, another team member reviews the model, and the diagram is exported from StarUML (*File → Export Diagram As → PNG/SVG*).

**Layout notes for editing in StarUML.**
- StarUML ends a line at a use case's bounding rectangle, not at the ellipse. A line that arrives at a shallow angle, roughly 5° to 20°, therefore stops a little short of the ellipse. Lines that arrive level or steeply touch it.
- The Client's use cases are arranged on an arc around the Client to keep these gaps small.
- The one remaining crossing, between UC-07/UC-08 and INC-01/EXT-01, cannot be avoided: both use cases relate to both supporting use cases.

---

#### 1. Diagram

**Actors.** Visitor, Client, Group owner, Group member (specialised as Payer) and Administrator, as defined in Section IV-C of the final report. Group owner and Group member are specialisations of Client (generalisation), so they take part in every use case a Client does, and additionally in UC-06; Payer is a Group member who can also pay from group accounts (review point A-1).

**System boundary.** One subject, *FBD Bank*, containing all use cases.

**Associations.**

| Actor | Use cases |
|-------|-----------|
| Visitor | UC-01 only. A visitor sees no group or account information. |
| Client | UC-02, UC-03, UC-04, UC-05, UC-07, UC-08, UC-09, UC-10, UC-11, UC-13 |
| Group owner | UC-06 (and, as a Client, all of the above) |
| Member | UC-06, to leave a group (and, as a Client, all of the above) |
| Administrator | UC-12, UC-13 |

**Include and extend relationships.** Three supporting use cases capture behaviour shared by several use cases. They have no functional requirement of their own and are numbered apart from the FR-mapped use cases: INC-01 and INC-03 are included, and EXT-01 (formerly INC-02) extends. After the interim review (4-4, 4-5), UC-11 and UC-13 no longer extend UC-10 and UC-12; each is started directly by its own actor. Extension points are named in the table below, in the descriptions in section 2 and in each use case's documentation. They are not drawn as extension point compartments, to keep the ellipses readable.

| Relationship | Meaning |
|--------------|---------|
| UC-07, UC-08, UC-09 «include» INC-01 Validate Money Movement | Every money movement is checked by the same rules. |
| EXT-01 Split Amount by Router «extend» UC-07, UC-08 | Extension point *Destination is a router*: an amount sent to a router or group number is split by its rules. |
| UC-10 «include» INC-03 Apply Contribution Visibility | Contributions are always filtered by the group's visibility. |

##### Mapping of functional requirements

Each functional requirement maps to exactly one use case of the same number and name. The requirements, with acceptance criteria, are in [FR_Specification.md](../FR_Specification.md).

| FR | Use case | FR | Use case |
|----|----------|----|----------|
| FR-01 | UC-01 Register User | FR-08 | UC-08 Deposit Funds |
| FR-02 | UC-02 Log In and Log Out | FR-09 | UC-09 Make Payment or Withdrawal |
| FR-03 | UC-03 Manage Personal Accounts | FR-10 | UC-10 View History and Contributions |
| FR-04 | UC-04 Set Up Group from Template | FR-11 | UC-11 Flag Unauthorised Transaction |
| FR-05 | UC-05 Manage Router | FR-12 | UC-12 Investigate Transactions |
| FR-06 | UC-06 Manage Group | FR-13 | UC-13 Manage Data-Access Consent |
| FR-07 | UC-07 Transfer Funds | — | INC-01 to INC-03 (part of FR-07 to FR-10 and DR-05 to DR-07) |

---

#### 2. Use case descriptions

Rules referred to as DR-xx are the domain requirements, and *Table II* is the table of building blocks, both in Section IV of the final report. Unless stated otherwise, every use case except UC-01 requires a logged-in session (UC-02), and every change is recorded with the acting user and a timestamp.

##### UC-01 Register User

| | |
|---|---|
| **Primary actor** | Visitor |
| **Preconditions** | The visitor is not logged in. |
| **Postconditions** | A user exists with a unique e-mail and a salted password hash, and a session is established. On failure, nothing is stored. |

**Main flow**
1. The visitor chooses to create a user.
2. The visitor enters full name, e-mail address and password.
3. The system checks that the name is not empty, the e-mail address is valid and not already registered, and the password has at least eight characters including letters and digits.
4. The system stores the user with a salted hash of the password.
5. The system establishes a session and shows the empty accounts overview.

**Exception flows**
- **E1 Invalid input** (step 3): the system names the first failed check and keeps the entered name and e-mail. Nothing is stored.
- **E2 E-mail already registered** (step 3): the system reports that a user with this e-mail exists.

##### UC-02 Log In and Log Out

| | |
|---|---|
| **Primary actor** | Client |
| **Preconditions** | The client is registered. |
| **Postconditions** | Every attempt is recorded. After a successful log-in a session exists; after log-out or expiry it does not. |

**Main flow (log in)**
1. The client enters e-mail address and password.
2. The system reads the user's `blocked_until` timestamp and compares it with the current time. The user is not blocked.
3. The system verifies the password against the stored hash.
4. The system records a successful attempt, resets the count of consecutive failures, and establishes a session.

**Alternative flows**
- **A1 Log out:** the client chooses *Log out*; the system ends the session.
- **A2 Idle session:** on every request, the system compares the current time with the time of the session's last request. If more than 30 minutes have passed, the session is ended and the client is asked to log in again. No scheduled job is used.

**Exception flows**
- **E1 Wrong password** (step 3): the system records a failed attempt and shows a message that does not reveal whether the e-mail is registered. If this is the fifth consecutive failure, the system sets `blocked_until` to the current time plus 24 hours and shows on the login screen that login is blocked. No e-mail is sent.
- **E2 Blocked** (step 2): the current time is before `blocked_until`. The system records the attempt, rejects it without checking the password, and shows when login will be possible again. The block ends by itself when the time has passed; no scheduled job lifts it.
- **E3 Unknown e-mail** (step 3): handled like E1, without a user to block.

##### UC-03 Manage Personal Accounts

| | |
|---|---|
| **Primary actor** | Client |
| **Preconditions** | The client is logged in. |
| **Postconditions** | The account exists with a unique number, or its name or state has changed. |

**Main flow (open an account)**
1. The client chooses to open an account and selects *spending* or *savings*.
2. The client enters a name.
3. The system creates the account with a unique account number and a zero balance, owned by the client.
4. The system shows the new account.

**Alternative flows**
- **A1 View accounts:** the system lists the client's open personal accounts with their balances.
- **A2 Rename:** the client enters a new name; the system saves it.
- **A3 Close:** the client chooses to close an account. Any money left in it must first be moved out by a transfer or withdrawal. The system checks that the balance is zero, that no router rule or remainder points to it, and that it has no open dispute flag, then marks the account closed (DR-04).

**Exception flows**
- **E1 Close not allowed** (A3): the system names the condition that is not met and leaves the account open.

##### UC-04 Set Up Group from Template

| | |
|---|---|
| **Primary actor** | Client (becomes the group owner) |
| **Preconditions** | The client is logged in. |
| **Postconditions** | A group exists with the client as owner, one or more OWT accounts, the chosen visibility, and the template's router and rules; for Couple, an invitation to the partner is pending. The whole setup is saved as one operation or not at all. |

**Main flow**
1. The client chooses to set up a group.
2. The system shows the templates Couple, Club, Church and Custom.
3. The client selects a template.
4. The system proposes a name, a visibility (Couple: *members*; Club: *members*; Church: *private*; Custom: *members*), and the template's settings:
   - **Couple:** a partner, and the share of every income that the client's router sends to the shared account (default 30 %).
   - **Club:** budgets with percentages (default Marketing 20 %, Materials 30 %, Joint exercises 50 %).
   - **Church, Custom:** no further settings.
5. The client adjusts the proposal and confirms.
6. The system validates the settings.
7. The system creates the group with the client as owner, and:
   - **Couple:** one OWT account; an invitation to the partner as payer, which the partner accepts or declines (UC-06, A7); a percentage rule at the top of the client's router, sending the chosen share to the account.
   - **Club:** one OWT account per budget, and a group router with a percentage rule for each budget except the last, which receives the remainder.
   - **Church, Custom:** one OWT account.
8. The system shows the new group.

**Alternative flows**
- **A1 No router yet** (Couple, step 7): the system creates a personal router for the client with the client's spending account as remainder, then adds the rule.

**Exception flows**
- **E1 Budgets invalid** (Club, step 6): a budget has no name, or the percentages do not add up to exactly 100 %. The system explains which, and nothing is created.
- **E2 Share invalid** (Couple, step 6): the share is not between 1 and 100 %.
- **E3 No spending account** (Couple, A1): the group is created without a router rule, and the client is told to open a spending account and add the rule in UC-05.

##### UC-05 Manage Router

| | |
|---|---|
| **Primary actor** | Client (personal router), Group owner (group router) |
| **Preconditions** | The client is logged in. For a group router, the client owns the group. |
| **Postconditions** | The router's rules and remainder account are saved and apply to the next amount it receives. |

**Main flow**
1. The client opens the personal router, or the group number from the group's settings.
2. If none exists, the client creates it: a personal router gets the client's spending account as remainder; a group router gets one of the group's OWT accounts.
3. The system shows the router number, the ordered rules, the remainder account, a split preview, and the most recent amounts received with the transfers each caused.
4. The client adds, edits or removes rules. A rule has a target account, a mode (percentage or fixed amount) and a value. Permitted targets: for a personal router, the client's personal accounts and the OWT accounts of groups the client is a member of; for a group router, only that group's OWT accounts.
5. The client chooses the remainder account: for a personal router, one of the client's personal accounts; for a group router, one of the group's OWT accounts.
6. The system updates the preview for a sample amount, using the algorithm of DR-05.
7. The client saves; the system stores the rules.

**Alternative flows**
- **A1 Read-only:** a member who is not the owner opens the group number; the system shows the rules and preview without editing controls.
- **A2 Discard:** the client discards the changes; the saved rules are shown again.
- **A3 Inactive rule:** a rule whose target is closed, or belongs to a group the client is no longer an active member of, is shown as inactive. It takes nothing (DR-05); the client may delete it.

**Exception flows**
- **E1 Incomplete rule** (step 7): a rule has no target or a value of zero. The system rejects the save and names the problem.
- **E2 Percentages over 100 %** (step 7): the system saves the rules and warns that later rules may receive nothing.

##### UC-06 Manage Group

| | |
|---|---|
| **Primary actor** | Group owner |
| **Secondary actor** | Member (an invited client accepting or declining, or a member leaving) |
| **Preconditions** | The actor is logged in and is the owner of the group; for A6, a member; for A7, an invited client. |
| **Postconditions** | The group's settings, members, invitations or accounts have changed, and the change is recorded. |

**Main flow (invite a member)**
1. The owner opens the group's members and settings.
2. The system shows the visibility, the members with their roles, the group's accounts with balances, and the group number.
3. The owner selects a registered user who is not yet a member or invited, and a role (payer or contributor).
4. The system records an invitation in state *invited* and shows it to the user, with the group's name, the role and the group's contribution visibility. The user does not see the group's balance or activity yet.
5. The invited user accepts (A7); the system makes the user a member with the chosen role and records the change.

**Alternative flows**
- **A1 Change visibility:** the owner selects *members* or *private*; the system applies it immediately (DR-07).
- **A2 Change role:** the owner changes a member between payer and contributor.
- **A3 Remove member:** the owner removes a member. Past contributions remain in the history. Rules in the member's router that target the group's accounts become inactive (DR-05).
- **A4 Add or rename account:** the owner enters a name; the system creates a new OWT account in the group, or renames an existing one and keeps its number and history.
- **A5 Close account:** the owner closes an account. The system checks that the group keeps at least one account, the balance is zero, and no rule or remainder of the group's own router points to it. Rules in members' personal routers that point to it become inactive (DR-05).
- **A6 Leave group:** a member who is not the owner leaves the group. Rules in the member's router that target the group's accounts become inactive (DR-05).
- **A7 Answer an invitation:** the invited client sees the group's name, the role and the contribution visibility, and accepts or declines. On accepting, the membership becomes *active*; on declining, the invitation is removed and the owner sees that it was declined.
- **A8 Withdraw an invitation:** the owner withdraws a pending invitation.

**Exception flows**
- **E1 Close not allowed** (A5): the system names the condition that is not met.
- **E2 Owner cannot leave or be removed:** the owner role is fixed; transferring ownership is outside the scope of this version.

##### UC-07 Transfer Funds

| | |
|---|---|
| **Primary actor** | Client (including Group owner and Member) |
| **Preconditions** | The client is logged in and owns at least one open personal account. |
| **Postconditions** | One transfer is recorded with source, destination, amount, message and acting user, and both balances have changed by the amount (DR-02). If the destination is a router, its splits are recorded too. On failure, nothing is recorded. |

**Main flow**
1. The client selects a source account among their own open personal accounts.
2. The client selects a destination: one of their own accounts, their own router, an OWT account or group number of a group they are a member of, or another account by its number.
3. The client enters an amount and, optionally, a message.
4. The system validates the transfer (**include INC-01**).
5. The system debits the source and credits the destination in one atomic transaction and records the acting user.
6. **Extension point *Destination is a router*:** EXT-01 splits the amount.
7. The system confirms the transfer and shows the destination (for a group: the group page).

**Alternative flows**
- **A1 By account number** (step 2): the client enters an account number; the system looks up the open account or router with that number.

**Exception flows**
- **E1 Number not found** (A1): no open account or router has the number.
- **E2 Not allowed** (step 4): INC-01 returns a reason, for example a balance lower than the amount, which the system shows. Nothing is recorded.

##### UC-08 Deposit Funds

| | |
|---|---|
| **Primary actor** | Client |
| **Preconditions** | The client is logged in and owns a spending account or a router. |
| **Postconditions** | One deposit is recorded with the sender's name and the acting user; if the target is a router, its splits are recorded in the same transaction. |

**Main flow**
1. The client selects the target: an own spending account or the own router.
2. The client enters the sender's name (for example an employer), a message and an amount.
3. The system validates the deposit (**include INC-01**). There is no upper limit (CR-08).
4. The system records the deposit and credits the target.
5. **Extension point *Destination is a router*:** EXT-01 splits the amount.
6. The system confirms the deposit.

**Exception flows**
- **E1 Not allowed** (step 3): for example a savings account, a group account or a group router as target. The system shows the reason; nothing is recorded.

##### UC-09 Make Payment or Withdrawal

| | |
|---|---|
| **Primary actor** | Client; Group owner or Member with the payer role, for group accounts |
| **Preconditions** | The actor is logged in. |
| **Postconditions** | One payment is recorded on the sender's side with payee, reference, amount and acting user, and the source balance has decreased. On failure, nothing is recorded. |

**Main flow**
1. The actor selects the source: an own spending account, or an OWT account of a group in which the actor is owner or payer.
2. The actor enters the payee's name, an optional reference and the amount.
3. The system validates the payment (**include INC-01**).
4. The system records the payment and debits the source.
5. The system confirms the payment and shows the source account or group.

**Alternative flows**
- **A1 Withdrawal** (step 2): the actor chooses *withdrawal*; the payee is the acting user and the reference is *cash withdrawal*.

**Exception flows**
- **E1 Not allowed** (step 3): for example a savings account, a contributor without the payer role, or a source account whose balance is lower than the amount. The system shows the reason; nothing is recorded.
- **E2 Missing payee** (step 3): no payee entered.

##### UC-10 View History and Contributions

| | |
|---|---|
| **Primary actor** | Client, Member |
| **Preconditions** | The actor owns the personal account, or is an active member of the group that holds it. |
| **Postconditions** | None; nothing changes. |

**Main flow**
1. The actor opens a personal account or a group.
2. The system lists its transactions, newest first. Each entry shows the date, the amount, the counterparty and the acting user. A transfer caused by a router shows the amount that caused it.
3. The actor filters by period, type (all, money in, payments) or counterparty.
4. For a group, the system shows the contributions per member as a graph and a table ranked by total (equal totals: earliest contribution first), and applies the group's visibility (**include INC-03**) to both and to the transaction list.
5. **Extension point *Transaction selected*:** the actor selects a transaction (UC-11 may extend here).

**Alternative flows**
- **A1 One account of a group:** the actor selects one of the group's accounts; the list shows only that account's transactions, including the splits it received from the group number.

**Exception flows**
- **E1 No access** (precondition): the actor is not the owner or an active member, for example a user whose invitation is still pending. The system shows that the page does not exist or is not accessible, without revealing whether the account or group exists.

##### UC-11 Flag Unauthorised Transaction

| | |
|---|---|
| **Primary actor** | Client (including Group owner) |
| **Preconditions** | The transaction belongs to a personal account of the client, or to an OWT account of a group the client owns. The transaction has no open flag. |
| **Postconditions** | A flag exists in state *Open*, with reporter, reason and time. While it is open, the account cannot be closed. |

**Main flow**
1. In the history (UC-10), the client selects a transaction and chooses *Flag as unauthorised*.
2. The client states a reason.
3. The system creates the flag in state *Open* and confirms.
4. The client follows the flag's state: *Open*, *Under Review*, *Resolved (confirmed)* or *Resolved (rejected)*, with the administrator's note.

**Exception flows**
- **E1 Already flagged** (precondition): the system shows the existing flag instead.
- **E2 Not the owner:** the option is not offered.

##### UC-12 Investigate Transactions

| | |
|---|---|
| **Primary actor** | Administrator |
| **Preconditions** | The administrator is logged in with the administrator role. |
| **Postconditions** | Flag states and notes are updated and recorded. |

**Main flow**
1. The administrator searches transactions by time range or by user.
2. The system lists matching transactions. Personal details of clients (name, e-mail) are masked.
3. The administrator opens the list of open flags and selects one.
4. The administrator sets the flag to *Under Review* and adds a note.
5. **Extension point *Personal details needed*:** UC-13 may extend here.
6. The administrator resolves the flag as *confirmed* or *rejected*, with a note.

**Exception flows**
- **E1 No results** (step 2): the system shows an empty result.

##### UC-13 Manage Data-Access Consent

| | |
|---|---|
| **Primary actor** | Administrator (request), Client (decision) |
| **Preconditions** | A flag exists; the client is its reporter or the acting user of the flagged transaction, and the administrator needs that client's details. |
| **Postconditions** | A consent record exists with state and expiry. Every access to personal details is logged. |

**Main flow**
1. During an investigation (UC-12), the administrator requests consent to see the personal details of one client involved in a flag: its reporter or the acting user of the flagged transaction.
2. The system records the request as *Pending* and shows it to that client only.
3. The client grants the request.
4. The system sets the state to *Granted* and `expires_at` to the current time plus 72 hours.
5. When the administrator opens the personal details, the system checks that the consent is granted and compares the current time with `expires_at`. The consent is valid, so the system shows the details and logs the access.

**Alternative flows**
- **A1 Deny** (step 3): the client denies; the state becomes *Denied* and the details stay masked.
- **A2 Revoke:** the client revokes a granted consent at any time; the state becomes *Revoked* with immediate effect.

**Exception flows**
- **E1 Expired** (step 5): the current time is at or after `expires_at`. The details stay masked; the administrator may request consent again. No scheduled job is used to expire consents.
- **E2 Not granted** (step 5): the consent is pending, denied or revoked; the details stay masked.

---

#### 3. Supporting use cases

##### INC-01 Validate Money Movement

Included by UC-07, UC-08 and UC-09. Returns either *allowed* or the first reason the movement is not allowed:

1. The amount is a whole number of won above zero that fits a signed 64-bit integer (CR-08).
2. The source and destination are open (DR-04).
3. The flow is allowed by Table II and the actor's rights:
   - **Transfer:** the source is the actor's own personal account. The destination is any spending account; the actor's own savings account, or, from a spending account only, the actor's own router (2-1); or an OWT account or group number of a group the actor is a member of. Savings may only go to the actor's own accounts.
   - **Deposit:** the target is the actor's own spending account or router.
   - **Payment:** the source is the actor's own spending account, or an OWT account of a group in which the actor is owner or payer. Savings accounts cannot pay.
4. For a transfer or payment, the balance of the source account is at least the amount, so no account goes below zero (DR-01). This applies to personal and OWT accounts alike, and the check is made in the same atomic transaction as the debit.

##### EXT-01 Split Amount by Router

Extends UC-07 and UC-08 at *Destination is a router*. Applies DR-05:

1. The rules are applied in order. A percentage rule takes that percentage of the received amount, rounded down to whole won; a fixed rule takes its amount. Each rule takes at most what is left.
2. Whatever remains goes to the remainder account.
3. Each resulting transfer records the actor of the incoming amount as its actor and the incoming transaction as its cause.
4. The incoming amount and all resulting transfers are committed together or not at all. The router's balance is zero afterwards.

##### INC-03 Apply Contribution Visibility

Included by UC-10. Applies DR-07 for the viewing user:

- **Members:** all members' contributions are shown with names.
- **Private,** for the owner and payers: all contributions with names.
- **Private,** for contributors: their own contributions with their name, and the group's total. Other members' contributions are shown without a name, as "a member", with amount and date, and in the contributions graph and table only as one total for all other members.
- Balances and payments are shown to all members in every case.

---

#### 4. Decisions recorded

The following questions from the first draft were decided by the team on October 14, 2026, and are reflected in the revised proposal and in the descriptions above.

| Question | Decision | Affects |
|----------|----------|---------|
| Must an invited user accept before joining a group? | Yes. Invitations are pending until accepted; the invitation shows the group's visibility. | UC-04, UC-06 (A7, A8), NFR-09, Membership entity (state) |
| In a private group, do contributors see other members' gifts? | Yes, with amount and date but without a name, as "a member". | DR-07, INC-03 |
| Idle session limit | 30 minutes without a request. | UC-02 (A2) |
| Order of tied contributors in the contributions ranking | Earliest contribution first. | UC-10, DR-07 |
| Who can see a group's details? | Only active members. Visitors can only register; there is no public page, and the *public* visibility level is removed (levels: *members*, *private*). | UC-01, UC-10, DR-07, Club template |

