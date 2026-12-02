# Acceptance criteria coverage

One row for every acceptance criterion in `docs/FRS.md` (AC-01.1 to AC-13.8, 113 criteria).

How to read the "Covered by" column:

- **A test** is named as `file › describe › test`. All test files are in `src/test/`. File names are shortened:
  `requirements` = `bank-requirements.test.ts`, `final` = `bank-final.test.ts`, `gaps` = `bank-gaps.test.ts`,
  `rules` = `bank-rules.test.ts`, `security` = `bank-security.test.ts`, `selftest` = `bank-selftest.test.ts`.
- **Checked in the running app** means the behaviour was tried by hand in the preview or on the published address during development. It is not repeated automatically.
- **Not covered** means no test asserts the criterion and it was not tried in the running app. The note says what the code does, which is not evidence.

A criterion counts as covered only if a test asserts its main statement. Where a test covers part of a criterion, the note names the part that is not asserted.

The tests run the operations of `ops.ts` and the server path `parseOp` → `runOp` → `mutateBank` against an in-memory stand-in for the database. They do not render pages, so statements about what a screen shows are not covered by tests unless the note says so.

Last full run: 117 tests in 7 files, all passed (Vitest 4.1.12).

## Summary

| | Count |
|---|---|
| Covered by a test | 100 |
| Not covered | 13 |
| Total | 113 |

Many covered rows carry a note naming a part of the criterion that no test asserts; read the note before relying on a row. AC-12.6 is covered in part only.

Seven criteria were also checked in the running app: AC-02.1, AC-05.13, AC-07.5, AC-07.10, AC-09.8, AC-09.9, AC-10.2.

Not covered (13): AC-02.8, AC-02.9, AC-04.7, AC-04.8, AC-04.9, AC-06.5, AC-06.11, AC-10.1, AC-10.4, AC-10.6, AC-10.8, AC-10.9, AC-10.10.

## FR-01 Register User

| AC | Covered by | Note |
|---|---|---|
| AC-01.1 | requirements › FR-01 register › creates a user and logs them in (AC-01.1), rejects duplicates and weak input (AC-01.2 to 01.4) | Asserts the user exists and is the acting user. The session cookie itself is set in `bankRegister`, which no test calls. |
| AC-01.2 | same test | Asserts the rejection and that the number of users is unchanged. |
| AC-01.3 | same test | All three passwords. |
| AC-01.4 | same test | Empty name and "test@". |
| AC-01.5 | security › AC-01.5 passwords are stored as scrypt hashes › gives two users with the same password different hashes, in the form scrypt$<salt>$<hash>; requirements › FR-01 register › hashes like SHA-256 and stores only salted hashes (AC-01.5) | Also: security › uses scrypt with N=16384, r=8, p=1 and a 64-byte key. |

## FR-02 Log In and Log Out

| AC | Covered by | Note |
|---|---|---|
| AC-02.1 | requirements › FR-02 log in › gives the same message for a wrong password and an unknown e-mail, and records attempts (AC-02.1, 02.2); checked in the running app | The test asserts the login and the recorded attempt. Creating the session row and cookie (`startSession`) is not tested; logging in was checked on the published address. |
| AC-02.2 | same test | |
| AC-02.3 | requirements › FR-02 log in › blocks for 24 hours after five failures, by stored time only (AC-02.3 to 02.5) | Asserts `blockedUntil` = time of the fifth attempt + 24 h and that the message contains "blocked". "No e-mail is sent" is not asserted; the project contains no code that sends e-mail. |
| AC-02.4 | same test | Asserts that the correct password is rejected during the block. Not asserted: that this attempt is recorded, and that the message contains the time. |
| AC-02.5 | same test | |
| AC-02.6 | requirements › FR-02 log in › resets the count on success (AC-02.6) | |
| AC-02.7 | requirements › FR-02 log in › ends a session after more than 30 minutes without a request (AC-02.7) | Tests the 30-minute rule on the in-memory bank (`sessionExpired`). The server applies the same limit in `sessionUser` with a query on `bank_sessions`; that query is not tested. |
| AC-02.8 | not covered | `endSession` deletes the session row and the cookie; no test, and not tried in the running app. |
| AC-02.9 | not covered | `login` sets the failure count to 0 when it sets the block, so the count restarts; no test asserts four failures after a block. |

## FR-03 Manage Personal Accounts

| AC | Covered by | Note |
|---|---|---|
| AC-03.1 | requirements › FR-03 personal accounts › opens with a unique number and ₩0, renames, and closes only when allowed (AC-03.1 to 03.6) | |
| AC-03.2 | requirements › FR-10 what each user is sent › never sends password hashes or other users' account numbers; requirements › example data › reconciles: all balances together equal deposits minus payments, and routers hold ₩0 (DR-02, DR-05) | Asserts that a user is sent their own accounts and no other user's number, and that balances come from the ledger. Not asserted: that closed accounts are left out of the list. |
| AC-03.3 | requirements › FR-03 personal accounts › opens with a unique number … (AC-03.1 to 03.6) | Asserts the new name and that another user cannot rename. Not asserted: number and history unchanged. |
| AC-03.4 | same test; requirements › FR-03 personal accounts › cannot close an account with an open flag (AC-03.4, AC-11.6) | All three reasons. |
| AC-03.5 | requirements › FR-03 personal accounts › opens with a unique number … (AC-03.1 to 03.6) | History kept; transfers to and from the closed account rejected. |
| AC-03.6 | same test | With ₩20,000. |

## FR-04 Set Up Group from Template

| AC | Covered by | Note |
|---|---|---|
| AC-04.1 | requirements › FR-04 group from a template › Couple creates the account, the invitation and the top router rule (AC-04.1) | |
| AC-04.2 | requirements › FR-04 … › Couple creates a router when there is none, or no rule without a spending account (AC-04.2); requirements › FR-10 … › sets up a couple without a router rule when there is no spending account (UC-04 E3) | "The client is told so" is a message on the set-up screen; not tested and not tried in the running app. |
| AC-04.3 | requirements › FR-04 … › Club creates budgets and a group router; bad budgets create nothing (AC-04.3, 04.4, 04.6) | The test sets visibility to *private* (for AC-04.6), so the proposed default *members* is not asserted. |
| AC-04.4 | same test | 90 %, 110 % and a budget without a name. Each is tried on a copy; "nothing is created" is not asserted separately. |
| AC-04.5 | requirements › FR-04 … › Church is private by default; Custom uses the chosen visibility (AC-04.5) | The test passes *private* for Church itself, so the default proposed by the template is not asserted. |
| AC-04.6 | requirements › FR-04 … › Club creates budgets and a group router … | Club created as *private*. |
| AC-04.7 | not covered | After creation the template is read only for labels (`core.ts`, `project.ts`); no test. |
| AC-04.8 | not covered | `createGroup` rejects a share outside 1–100; no test uses 0, 1, 100 or 101. |
| AC-04.9 | not covered | `createGroup` rejects an unknown e-mail and the client's own; no test. |
| AC-04.10 | gaps › AC-04.10 the Couple partner's invitation carries the offered rule › shows the offered rule to the invited partner; › accepting with the option joins the group and adds the rule in one operation; › accepting without it, or declining, adds no rule; › is all or nothing: when the rule can't be added, the invitation stays unanswered | The all-or-nothing test uses a partner without a spending account. The ten-rule case is covered for `addRule` by gaps › AC-05.9 › does not let an offered rule become the 11th. |

## FR-05 Manage Router

| AC | Covered by | Note |
|---|---|---|
| AC-05.1 | requirements › FR-05 router › previews the split (AC-05.1, 05.2) | |
| AC-05.2 | same test | |
| AC-05.3 | requirements › FR-05 router › rejects targets the client may not send to, empty targets and zero values; only owners edit (AC-05.3, 05.4, 05.6) | Asserts the server-side rejection. The list of targets offered on the screen is not tested. |
| AC-05.4 | same test | |
| AC-05.5 | same test; rules › router split › caps percentages over 100% in rule order, skips inactive rules and rounds down | Asserts that the rules are saved and that later rules get only what is left. The warning on the screen is not tested. |
| AC-05.6 | requirements › FR-05 router › rejects targets … only owners edit (AC-05.3, 05.4, 05.6) | Asserts that a member cannot change the group router. That a member is sent the group router to view is not asserted. |
| AC-05.7 | requirements › FR-05 router › saves rules through the operation schema and applies them to the next deposit; gaps › AC-05.10 … › records on every split transaction the version it applied | |
| AC-05.8 | rules › router split › skips rules for a group the router's owner has left; rules › router split › caps percentages over 100% in rule order, skips inactive rules and rounds down; gaps › AC-05.12 … › makes the rule inactive while the owner is not an active member | The skipped target in the test does not exist; a closed target account is not tested. "Shown as inactive" on the screen is not tested. |
| AC-05.9 | gaps › AC-05.9 a router holds at most 10 rules › saves 10 rules and rejects 11, changing nothing; › does not let an offered rule become the 11th | A value of 0 is rejected in the AC-05.4 test. Not asserted: a percentage above 100 is rejected. "Cannot be deleted": `registry.ts` has no operation that removes a router; not tested. |
| AC-05.10 | gaps › AC-05.10 every save is a new, timestamped rule version › adds a version on each save and never changes a past one; › records on every split transaction the version it applied; › gives new routers a first version, keeps versions in storage and sends them to the owner | |
| AC-05.11 | gaps › AC-05.11 router scope: every incoming amount, or salary only › splits every amount by default; › with salary only, sends anything that is not a salary deposit entirely to the remainder account; › takes the checkbox from the request, keeps the scope when a save does not name one, and refuses it for a group router | |
| AC-05.12 | gaps › AC-05.12 a personal rule may point to the router of a group the owner belongs to › splits the share again in the same operation, with the sender as actor and the first split as cause; › accepts only group routers of the owner's own groups, and no router inside a group router; › makes the rule inactive while the owner is not an active member | |
| AC-05.13 | rules › router split › takes every percentage of the amount received, whatever came before (DR-05); checked in the running app | The test asserts the ₩300,000 example in both orders. Dragging and the up and down controls were tried in the running app only. |

## FR-06 Manage Group

| AC | Covered by | Note |
|---|---|---|
| AC-06.1 | requirements › FR-06 group › keeps invited users out until they accept (AC-06.1, 06.3, 06.4); requirements › FR-10 … › sends nothing about a group to non-members and invited users, except the invitation (AC-10.7) | Asserts: cannot send money, not in the member list, is sent no group account or transaction. Paying from the group as an invited user is not asserted. |
| AC-06.2 | requirements › FR-10 … › sends nothing about a group to non-members and invited users, except the invitation (AC-10.7) | Asserts that the invited user is sent the group's name and their own invitation. The role, the visibility and its explanation on the screen are not asserted. |
| AC-06.3 | requirements › FR-06 group › keeps invited users out until they accept (AC-06.1, 06.3, 06.4); final › 7. membership states › moves through invited, active, declined, left and removed, and each ended state can be invited again | Accepting with the offered role is asserted in gaps › AC-04.10 › accepting with the option …. |
| AC-06.4 | requirements › FR-06 group › keeps invited users out until they accept (AC-06.1, 06.3, 06.4) | |
| AC-06.5 | not covered | Visibility is read from the group on every request (`seesAll`, `project`); no test changes it and then reads. |
| AC-06.6 | requirements › FR-06 group › applies role changes straight away (AC-06.6) | |
| AC-06.7 | requirements › FR-06 group › closes a group account only when empty, unused by the group number and not the last (AC-06.7) | Balance and only-account are asserted. The case "the group router points to it" is not isolated (the account in the test also holds money). The second sentence, about members' personal rules, is not asserted. |
| AC-06.8 | requirements › FR-06 group › lets only the owner manage, and never lets the owner leave or be removed (AC-06.8, 06.9) | Asserts each rejection and that nothing changed. |
| AC-06.9 | same test | |
| AC-06.10 | requirements › FR-06 group › logs changes with actor and time (AC-06.10) and makes a leaver's router rule inactive (AC-06.12); final › 6. dissolving a group › closes the accounts, keeps the history, and stops all further use | Asserted for leaving and dissolving, with actor and group. Not asserted for every kind of change, and the time is not asserted. |
| AC-06.11 | not covered | `renameAccount` is tested for a personal account only (AC-03.3). The same function serves group accounts, for the group's owner. |
| AC-06.12 | requirements › FR-06 group › logs changes with actor and time (AC-06.10) and makes a leaver's router rule inactive (AC-06.12) | Asserted for leaving. The "removed" case is not asserted. |
| AC-06.13 | final › 7. membership states › moves through invited, active, declined, left and removed, and each ended state can be invited again; final › 7. membership states › shows former members to the owner only | |
| AC-06.14 | final › 6. dissolving a group › is refused while any account holds money, and for anyone but the owner; › closes the accounts, keeps the history, and stops all further use | Dissolving was not tried in the running app. |

## FR-07 Transfer Funds

| AC | Covered by | Note |
|---|---|---|
| AC-07.1 | requirements › FR-07 transfer › moves money by account number, with the sender as actor (AC-07.1) | |
| AC-07.2 | requirements › FR-07 transfer › rejects what the flow rules forbid and changes nothing (AC-07.2 to 07.4, 07.6, 07.7, 07.9, 07.11) | |
| AC-07.3 | same test; final › 2. savings send only to the owner's own spending or savings › allows own spending and own savings, and rejects every router and everything else | |
| AC-07.4 | requirements › FR-07 transfer › rejects what the flow rules forbid … ; rules › what can go where › stops people who are not members from sending to a group | |
| AC-07.5 | requirements › FR-07 transfer › splits a transfer to a club number in the same step (AC-07.5); checked in the running app | |
| AC-07.6 | requirements › FR-07 transfer › rejects what the flow rules forbid … | |
| AC-07.7 | same test; requirements › FR-03 personal accounts › opens with a unique number … (closed account) | |
| AC-07.8 | requirements › FR-07 transfer › never lets an account go below ₩0, also for many requests in a row (AC-07.8, 07.10) | Asserts that the whole balance can be sent, that the next transfer is rejected with "Insufficient balance" and that nothing is recorded, with ₩10,000 in steps of ₩1,000 rather than ₩50,000 and ₩50,001. A savings account as source is not asserted. |
| AC-07.9 | requirements › FR-07 transfer › rejects what the flow rules forbid and changes nothing … | Compares the whole bank before and after. |
| AC-07.10 | final › 10. server-side guarantees › 20 simultaneous ₩1,000 transfers from ₩10,000 give exactly 10 successes and ₩0; checked in the running app | The test runs 20 requests at once through `mutateBank` on the in-memory backend. On the real database it was checked with the Self-test page (administrator), which sends 20 separate requests through `mutateBank` and `bank_apply`. |
| AC-07.11 | final › 10. server-side guarantees › rejects requests to the server function that name another user's account as the source | Sends the requests through `parseOp` and `runOp`, as the server function does. |

## FR-08 Deposit Funds

| AC | Covered by | Note |
|---|---|---|
| AC-08.1 | requirements › FR-08 deposit › rejects other targets and amounts that are not positive whole won; there is no upper limit (AC-08.3 to 08.5); requirements › FR-08 deposit › records the deposit and splits one to a router (AC-08.1, 08.2) | The first asserts the balance of a spending account; the second asserts sender's name and actor, on a deposit to the router. |
| AC-08.2 | requirements › FR-08 deposit › records the deposit and splits one to a router (AC-08.1, 08.2) | |
| AC-08.3 | requirements › FR-08 deposit › rejects other targets … (AC-08.3 to 08.5); rules › what can go where › accepts deposits only to your own spending account or router | Savings, group account, another user's account and another user's router. A group router as target is not asserted. |
| AC-08.4 | final › 1. deposits have no upper limit › accepts any positive whole amount and nothing else | Uses ₩999,999,999,999, which is above ₩10,000,000,000. |
| AC-08.5 | same test; requirements › FR-08 deposit › rejects other targets … | |

## FR-09 Make Payment or Withdrawal

| AC | Covered by | Note |
|---|---|---|
| AC-09.1 | requirements › FR-09 payment and withdrawal › records a payment on the sender's side only (AC-09.1) and a withdrawal as a payment to the user (AC-09.6) | |
| AC-09.2 | requirements › FR-09 … › rejects more than the balance, savings, contributors and missing payees (AC-09.2 to 09.5, 09.7) | Uses the balance + ₩1 instead of ₩30,000 and ₩30,001. |
| AC-09.3 | same test; rules › what can go where › never pays from savings | |
| AC-09.4 | same test; requirements › FR-06 group › applies role changes straight away (AC-06.6); final › 10. server-side guarantees › rejects requests to the server function that name another user's account as the source | Owner pays, payer pays, contributor rejected, also through the server path. |
| AC-09.5 | requirements › FR-09 … › rejects more than the balance, savings, contributors and missing payees (AC-09.2 to 09.5, 09.7) | Uses the account's whole balance and the balance + ₩1. |
| AC-09.6 | requirements › FR-09 … › records a payment on the sender's side only (AC-09.1) and a withdrawal as a payment to the user (AC-09.6) | |
| AC-09.7 | requirements › FR-09 … › rejects more than the balance, savings, contributors and missing payees … | |
| AC-09.8 | selftest › self-test › payment: passes on a correct bank and leaves every other row as it was; checked in the running app | The test runs the 20 payments one after another and checks the verdict (10 succeed, 10 "Insufficient balance", ₩0). Simultaneous payments were run only on the real database, with the Self-test page. They use the same `mutateBank` path as the simultaneous transfers of AC-07.10. |
| AC-09.9 | final › 5. payments from a group account need a category › accepts exactly the seven categories and records the one chosen; › is required through the server's argument check too; final › 3. cash only from the user's own spending account › rejects savings, group accounts and other users' accounts, even for a payer or owner; checked in the running app | |

## FR-10 View History and Contributions

| AC | Covered by | Note |
|---|---|---|
| AC-10.1 | not covered | No test asserts that the list is complete, newest first, or which fields a row shows. |
| AC-10.2 | requirements › FR-10 … › shows the amount that caused a router transfer (UC-10 step 2, AC-10.2); › credits dues to the member who paid and ranks contributions (AC-10.2, 10.6); checked in the running app | |
| AC-10.3 | gaps › AC-10.3 every history entry is money in or money out › in + out = all, with no entry in both, for every kind of account; › counts a router split as money in for the receiving account and money out for the router | Direction and its partition are asserted, for three periods. Filtering by counterparty is not asserted, and that a period returns exactly the entries in it is not asserted. |
| AC-10.4 | not covered | No test reads a *members* group as a member who is not the owner. |
| AC-10.5 | requirements › FR-10 … › hides who contributed in a private group from contributors, not from the owner (AC-10.5); rules › what can go where › hides other members' giving in a private group from contributors only | Asserts that a contributor is sent other members' gifts without actor or source account, and that the owner is sent them with names. The words "a member" on the screen and the single total in the graph are not asserted. Payers are not asserted. |
| AC-10.6 | not covered | The test named "… ranks contributions (AC-10.2, 10.6)" asserts the members' totals only. The order and the tie-break (`byContribution`) are not asserted. |
| AC-10.7 | requirements › FR-10 … › sends nothing about a group to non-members and invited users, except the invitation (AC-10.7) | Tests `project`, which every server function uses for what it returns. A visitor gets no bank at all (`getBank` returns null without a session); not tested. |
| AC-10.8 | not covered | Operations answer "Not found." for an account or group the user has no access to; no test compares an existing with a non-existing id. |
| AC-10.9 | not covered | `getBank` only loads; it never calls `mutateBank`. Each request does update `last_seen` of the session, which is not bank data. No test. |
| AC-10.10 | not covered | final › 7. membership states › shows former members to the owner only asserts that the owner is sent the former member's state, not the contributions table. |

## FR-11 Flag Unauthorised Transaction

| AC | Covered by | Note |
|---|---|---|
| AC-11.1 | requirements › FR-11 to FR-13 flags, administrator, consent › lets the account owner or an active group member flag, once, without touching balances (AC-11.1 to 11.5) | State, reporter and reason asserted; the time is not. The flag in the test is on a group account; a personal account is flagged in requirements › FR-03 › cannot close an account with an open flag. |
| AC-11.2 | final › 4. any active member may flag; the owner does not learn who › lets a contributor flag, and keeps invited users and outsiders out; › sends the owner and other members the flag's state without the reporter or the reason | The rejection is asserted; that its text is "Not found." is not. |
| AC-11.3 | requirements › FR-11 to FR-13 … › lets the account owner or an active group member flag, once … | The rejection is asserted. "The existing flag is shown" is a screen statement; not tested. |
| AC-11.4 | requirements › FR-11 to FR-13 … › moves flags only Open → Under review → Resolved, with a note, by an administrator (AC-12.1, 12.4, 12.5) | Asserts the history the reporter is sent, by state and author. |
| AC-11.5 | requirements › FR-11 to FR-13 … › lets the account owner or an active group member flag, once, without touching balances (AC-11.1 to 11.5) | |
| AC-11.6 | requirements › FR-03 personal accounts › cannot close an account with an open flag (AC-03.4, AC-11.6) | |

## FR-12 Investigate Transactions

| AC | Covered by | Note |
|---|---|---|
| AC-12.1 | requirements › FR-11 to FR-13 … › moves flags only Open → Under review → Resolved … (AC-12.1, 12.4, 12.5); › shows details only under an unexpired consent … | A client is rejected for `moveFlag`, `requestConsent` and `viewDetails`. The administrator-only checks in `bankReset` and the Self-test functions are not tested; a client's "Nothing here." on the Self-test page was checked in the running app. |
| AC-12.2 | requirements › FR-11 to FR-13 … › masks clients for the administrator and searches by time and user (AC-12.2, 12.3) | |
| AC-12.3 | same test | |
| AC-12.4 | requirements › FR-11 to FR-13 … › moves flags only Open → Under review → Resolved, with a note, by an administrator (AC-12.1, 12.4, 12.5) | |
| AC-12.5 | same test | Administrator and state asserted in the reporter's view; the time is not. |
| AC-12.6 | final › 9. storage: one table per collection › loads the rows back into the same Bank object | Covered in part: asserts that administrator rights are not on user rows. Not asserted: resolving a flag changes no balance, and a registered user is never an administrator (`register` never sets it). |
| AC-12.7 | gaps › AC-12.7 an administrator can open a flag on any transaction › records the administrator as reporter, through the same request a browser sends; › still refuses everyone else for a transaction that is not theirs | |

## FR-13 Manage Data-Access Consent

| AC | Covered by | Note |
|---|---|---|
| AC-13.1 | requirements › FR-11 to FR-13 … › shows details only under an unexpired consent from the right client, and logs it (AC-13.1 to 13.5, 13.7) | |
| AC-13.2 | same test | `expiresAt` = time of granting + 72 h. "For that flag only" and "the requesting administrator only" are not asserted (the example data has one administrator). |
| AC-13.3 | same test | Shown at 72 h minus one minute, refused at exactly 72 h. |
| AC-13.4 | same test | Revoking is asserted. Denying followed by a request for the details is not asserted. |
| AC-13.5 | same test | Administrator, client and flag asserted; the time is not. |
| AC-13.6 | requirements › FR-11 to FR-13 … › masks clients for the administrator and searches by time and user (AC-12.2, 12.3); › shows details only under an unexpired consent … | The administrator's whole view contains no client name or e-mail, and `viewDetails` refuses without a valid consent. The server function `bankDetails` itself is not called by a test. |
| AC-13.7 | requirements › FR-11 to FR-13 … › shows details only under an unexpired consent from the right client, and logs it (AC-13.1 to 13.5, 13.7) | |
| AC-13.8 | gaps › AC-13.8 a consent request needs a reason, a flag under review, and the reporter or the acting user › is rejected while the flag is open and after it is resolved; › needs a non-empty reason, which the client sees; › is allowed only from the flag's reporter or the user who made the transaction; final › 8. a consent request unanswered for 7 days counts as denied › is still pending at exactly 7 days and denied just after, without anything being written; › can no longer be granted, is shown as denied, and the administrator may ask again; › can be granted on the last day; gaps › AC-12.7 … › records the administrator as reporter … | The second request while one is pending is asserted in "can be granted on the last day". The 7-day expiry was not tried in the running app. |
