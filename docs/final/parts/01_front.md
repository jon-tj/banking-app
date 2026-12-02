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

