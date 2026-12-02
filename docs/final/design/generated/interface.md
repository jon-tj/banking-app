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
