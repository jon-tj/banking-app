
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

