"""
Database table specification (Section V-C) and interface specification (Section V-G)
of the implemented system, from its migrations (drizzle/migrations/0000-0002) and its
operation registry (src/lib/bank/registry.ts) at commit 2005cb7.
Run: python3 docs/final/design/gen_app_spec.py
"""
import os
OUT = os.path.join(os.path.dirname(__file__), "generated")
os.makedirs(OUT, exist_ok=True)

LEN = {"text": "variable", "bigint": "8 B", "integer": "4 B", "boolean": "1 B", "jsonb": "variable", "timestamptz": "8 B"}
EPOCH = "time in milliseconds since 1970 (UTC)"

# table -> (purpose, [(column, type, key, description)])
T = {
 "bank_users": ("Registered users and their login state (UC-01, UC-02). Password hashes never leave the server.", [
   ("id", "text", "PK", "User identifier"), ("pos", "integer", "", "Position in the collection, keeps list order"),
   ("name", "text", "", "Full name"), ("email", "text", "", "Login name; unique ignoring case (checked by the operation)"),
   ("hue", "bigint", "", "Colour of the user's avatar"), ("created", "boolean", "", "Registered through the app rather than seeded"),
   ("salt", "text", "", "Random salt of the password hash"), ("hash", "text", "", "Salted, stretched password hash"),
   ("fails", "bigint", "", "Consecutive failed logins"), ("blocked_until", "bigint", "", "End of the login block, " + EPOCH)]),
 "bank_accounts": ("Personal spending and savings accounts and group (OWT) accounts (UC-03, UC-04, UC-06). Balances are not stored; they are derived from the ledger.", [
   ("id", "text", "PK", "Account identifier"), ("pos", "integer", "", "Position in the collection"),
   ("type", "text", "", "spending, savings or owt"), ("number", "text", "", "Account number shown to users"),
   ("name", "text", "", "Name chosen by the owner"), ("created", "bigint", "", "Time of opening, " + EPOCH),
   ("owner", "text", "FK→bank_users", "Owner of a personal account"), ("group_id", "text", "FK→bank_groups", "Group of an OWT account"),
   ("closed", "boolean", "", "Closed accounts neither send nor receive (DR-04)")]),
 "bank_groups": ("Groups created from a template (UC-04, UC-06).", [
   ("id", "text", "PK", "Group identifier"), ("pos", "integer", "", "Position in the collection"),
   ("name", "text", "", "Group name"), ("template", "text", "", "couple, club, church or custom"),
   ("visibility", "text", "", "members or private (DR-07)"), ("owner", "text", "FK→bank_users", "Group owner"),
   ("created", "bigint", "", "Time of creation"), ("dissolved", "bigint", "", "Time of dissolution; history is kept (AC-06.14)")]),
 "bank_memberships": ("Members of each group other than the owner (UC-06, Fig. D).", [
   ("id", "text", "PK", "Membership identifier"), ("pos", "integer", "", "Position in the collection"),
   ("group_id", "text", "FK→bank_groups", "Group"), ("user_id", "text", "FK→bank_users", "Member or invitee"),
   ("role", "text", "", "payer or contributor"), ("state", "text", "", "invited, active, declined, left or removed"),
   ("invited", "bigint", "", "Time of the latest invitation"), ("joined", "bigint", "", "Time of acceptance"),
   ("offer_mode", "text", "", "Couple: mode of the rule offered to the partner (AC-04.10)"), ("offer_value", "bigint", "", "Couple: value of the offered rule")]),
 "bank_routers": ("Personal routers and group routers; a router never holds money (UC-05, DR-05).", [
   ("id", "text", "PK", "Router identifier"), ("pos", "integer", "", "Position in the collection"),
   ("number", "text", "", "Router number money can be sent to"), ("rest_id", "text", "FK→bank_accounts", "Remainder account"),
   ("owner", "text", "FK→bank_users", "Owner of a personal router"), ("group_id", "text", "FK→bank_groups", "Group of a group router"),
   ("scope", "text", "", "all or salary (AC-05.11)")]),
 "bank_router_rules": ("The current rules of each router, in order (UC-05).", [
   ("id", "text", "PK", "Rule identifier"), ("pos", "integer", "", "Order of application"),
   ("router_id", "text", "FK→bank_routers", "Router"), ("target", "text", "FK→accounts or routers", "Target account, or a group router (AC-05.12)"),
   ("mode", "text", "", "pct or fixed"), ("value", "bigint", "", "Whole percentage 1–100 or fixed amount in won")]),
 "bank_router_versions": ("Every saved version of a router's rules (AC-05.10).", [
   ("id", "text", "PK", "Version identifier"), ("pos", "integer", "", "Position in the collection"),
   ("router_id", "text", "FK→bank_routers", "Router"), ("n", "bigint", "", "Version number, 1, 2, …"),
   ("ts", "bigint", "", "Time the version was saved"), ("rest_id", "text", "", "Remainder account of the version"),
   ("scope", "text", "", "Scope of the version"), ("rules", "text", "", "The version's rules, as JSON text")]),
 "bank_transactions": ("The ledger: deposits, transfers (including router splits) and payments. Entries are never modified (DR-04).", [
   ("id", "text", "PK", "Transaction identifier"), ("pos", "integer", "", "Position in the collection"),
   ("ts", "bigint", "", "Time of the transaction"), ("type", "text", "", "deposit, transfer or payment"),
   ("amount", "bigint", "", "Amount in won, above zero"), ("actor", "text", "FK→bank_users", "User who initiated it; a split carries the actor of its cause"),
   ("from_id", "text", "FK→accounts or routers", "Source account, or the router of a split"), ("to_id", "text", "FK→accounts or routers", "Destination"),
   ("payer", "text", "", "Sender name of a deposit"), ("payee", "text", "", "Payee of a payment"),
   ("reference", "text", "", "Payment reference, e.g. cash withdrawal"), ("memo", "text", "", "Message, or the explanation of a split"),
   ("via", "text", "FK→bank_transactions", "For a split: the incoming transaction that caused it"),
   ("category", "text", "", "Payment category; required for group payments (AC-09.9)"),
   ("salary", "boolean", "", "Deposit marked as salary (AC-05.11)"), ("router_version", "bigint", "", "Rule version applied by a split (AC-05.10)")]),
 "bank_flags": ("Reports that a transaction was not authorised (UC-11, UC-12).", [
   ("id", "text", "PK", "Flag identifier"), ("pos", "integer", "", "Position in the collection"),
   ("tx_id", "text", "FK→bank_transactions", "Flagged transaction"), ("reporter", "text", "FK→bank_users", "Client, member or administrator who flagged it"),
   ("reason", "text", "", "Reason given"), ("ts", "bigint", "", "Time of flagging"),
   ("state", "text", "", "open, review or resolved"), ("outcome", "text", "", "confirmed or rejected, when resolved")]),
 "bank_flag_notes": ("Each step of a flag with the administrator's note (AC-11.4, AC-12.4).", [
   ("id", "text", "PK", "Note identifier"), ("pos", "integer", "", "Position in the collection"),
   ("flag_id", "text", "FK→bank_flags", "Flag"), ("ts", "bigint", "", "Time of the step"),
   ("by_user", "text", "FK→bank_users", "Who made the step"), ("state", "text", "", "State after the step"),
   ("outcome", "text", "", "Outcome when resolved"), ("note", "text", "", "Required note")]),
 "bank_consents": ("Requests to see a client's personal details (UC-13).", [
   ("id", "text", "PK", "Consent identifier"), ("pos", "integer", "", "Position in the collection"),
   ("flag_id", "text", "FK→bank_flags", "Flag under review"), ("subject", "text", "FK→bank_users", "Client whose details are requested; the only one who can answer"),
   ("admin_id", "text", "FK→bank_users", "Requesting administrator"), ("state", "text", "", "pending, granted, denied or revoked; expiry and the 7-day rule are derived"),
   ("ts", "bigint", "", "Time of the request"), ("expires_at", "bigint", "", "Granted: time of granting + 72 hours"),
   ("reason", "text", "", "Reason shown to the client (AC-13.8)")]),
 "bank_audit_log": ("Change log of groups and log of every display of unmasked details (CR-03, AC-13.5).", [
   ("id", "text", "PK", "Entry identifier"), ("pos", "integer", "", "Position in the collection"),
   ("kind", "text", "", "log (group change) or access (unmasked display)"), ("ts", "bigint", "", "Time"),
   ("actor", "text", "FK→bank_users", "Who acted"), ("text", "text", "", "Description of the change"),
   ("group_id", "text", "FK→bank_groups", "Group of a change log entry"), ("subject", "text", "FK→bank_users", "Client whose details were shown"),
   ("flag_id", "text", "FK→bank_flags", "Flag the access belongs to")]),
 "bank_login_attempts": ("Every login attempt, including unknown e-mail addresses and blocked attempts (AC-02.1).", [
   ("id", "text", "PK", "Attempt identifier"), ("pos", "integer", "", "Position in the collection"),
   ("ts", "bigint", "", "Time of the attempt"), ("email", "text", "", "E-mail address entered"),
   ("ok", "boolean", "", "Whether the login succeeded"), ("note", "text", "", "e.g. blocked")]),
 "bank_sessions": ("Login sessions; the cookie holds a random token, the table only its SHA-256 hash (UC-02).", [
   ("token_hash", "text", "PK", "Hash of the session token"), ("user_id", "text", "FK→bank_users", "Logged-in user"),
   ("last_seen", "bigint", "", "Time of the previous request; more than 30 minutes ago ends the session"),
   ("created_at", "timestamptz", "", "Time of login")]),
 "bank_roles": ("Administrator rights, kept apart from the user records (FR-12, AC-12.6).", [
   ("user_id", "text", "PK, FK→bank_users", "User"), ("role", "text", "PK", "admin (CHECK)")]),
 "bank_version": ("One row whose version number serialises all changes (Section V-H).", [
   ("id", "integer", "PK", "Always 1 (CHECK)"), ("version", "bigint", "", "Incremented by every committed change"),
   ("seq", "bigint", "", "Counter for new identifiers"), ("updated_at", "timestamptz", "", "Time of the last change")]),
}

lines = []
for i, (t, (purpose, cols)) in enumerate(T.items(), 1):
    lines.append(f"*{t}.* {purpose}\n")
    lines.append(f"**Table D{i}. {t}**\n")
    lines.append("| Attribute | Type | Length | Key | Description |")
    lines.append("|-----------|------|--------|-----|-------------|")
    for c, ty, k, d in cols:
        lines.append(f"| {c} | {ty} | {LEN[ty]} | {k or '—'} | {d} |")
    lines.append("")
open(os.path.join(OUT, "db_tables.md"), "w").write("\n".join(lines))

# ---------------------------------------------------------------- interface
# operation -> (arguments as validated by zod, FR, purpose, main rejections)
OPS = [
 ("Accounts", [
  ("openAccount", "type: spending | savings; name: text", "FR-03", "Opens a personal account with a new number", "invalid name"),
  ("renameAccount", "account id; name", "FR-03, FR-06", "Renames an own account, or a group account by its owner", "not found"),
  ("closeAccount", "account id", "FR-03, FR-06", "Closes an account at ₩0 with no open flag and no router pointing to it", "balance not zero; router target; open flag; last group account")]),
 ("Groups", [
  ("createGroup", "template; name; visibility; partner e-mail and share (Couple); budgets (Club)", "FR-04", "Creates a group with its accounts, router, rules and invitations in one operation", "invalid share; unknown partner; budgets ≠ 100 %"),
  ("invite", "group id; e-mail; role", "FR-06", "Invites a registered user as payer or contributor, or again after declining, leaving or removal", "not owner; unknown user; already invited or member"),
  ("answerInvite", "group id; accept; with rule (optional)", "FR-06, AC-04.10", "Accepts or declines; may add the offered rule in the same operation", "no invitation; rule cannot be added"),
  ("removeMember", "group id; user id", "FR-06", "Removes a member, or withdraws a pending invitation", "not owner; owner cannot be removed"),
  ("setRole", "group id; user id; role", "FR-06", "Changes a member between payer and contributor", "not owner"),
  ("setVisibility", "group id; members | private", "FR-06", "Sets contribution visibility", "not owner"),
  ("addGroupAccount", "group id; name", "FR-06", "Adds a group account", "not owner"),
  ("leaveGroup", "group id", "FR-06", "Leaves a group", "owner cannot leave"),
  ("dissolveGroup", "group id", "FR-06", "Dissolves a group whose accounts all hold ₩0", "not owner; money left")]),
 ("Routers", [
  ("createRouter", "—", "FR-05", "Creates the caller's personal router", "already exists"),
  ("createGroupRouter", "group id", "FR-05", "Creates a group router", "not owner"),
  ("addRule", "target id; pct | fixed; value", "FR-05", "Adds one rule (used for the offered rule)", "target not allowed; 10 rules"),
  ("saveRouter", "router id; rules; remainder; scope", "FR-05", "Saves all rules as a new version", "target not allowed; more than 10 rules; invalid value")]),
 ("Money", [
  ("transfer", "source id; destination id; amount; message", "FR-07", "Transfers between accounts or to a router, splitting at the router", "flow rule; not a member; closed; insufficient balance"),
  ("deposit", "target id; amount; sender; message; salary (optional)", "FR-08", "Deposits fictitious money to the own spending account or router", "target not allowed; amount ≤ 0"),
  ("pay", "source id; payee; reference; amount; category", "FR-09", "Pays an external payee", "savings; no pay right; no category for a group account; insufficient balance"),
  ("withdraw", "source id; amount", "FR-09", "Cash withdrawal from the own spending account", "not own spending account; insufficient balance")]),
 ("Flags and consent", [
  ("flagTx", "transaction id; reason", "FR-11, FR-12", "Flags a transaction (owner, active member, or administrator)", "no access; already flagged; empty reason"),
  ("moveFlag", "flag id; review | confirmed | rejected; note", "FR-12", "Moves a flag to its next state", "not administrator; invalid transition; empty note"),
  ("requestConsent", "flag id; client id; reason", "FR-13", "Asks the reporter or the actor for consent", "not administrator; flag not under review; client not involved; empty reason; pending already"),
  ("decideConsent", "consent id; grant", "FR-13", "The client grants (72 h) or denies", "not the client; answered or older than 7 days"),
  ("revokeConsent", "consent id", "FR-13", "The client revokes a granted consent", "not the client; not granted")]),
]
SF = [
 ("getBank", "GET", "—", "The caller's projection of the bank, or nothing without a valid session", "FR-10, CR-01"),
 ("bankOp", "POST", "operation name; arguments", "Runs one operation of the registry for the session's user", "CR-02"),
 ("bankLogin", "POST", "e-mail; password", "Checks the password, records the attempt, applies the lockout, opens a session", "FR-02"),
 ("bankRegister", "POST", "full name; e-mail; password", "Creates a user and opens a session", "FR-01"),
 ("bankLogout", "POST", "—", "Deletes the session and its cookie", "FR-02"),
 ("bankDetails", "POST", "flag id; client id", "Unmasked details under a valid consent, logged; otherwise masked", "FR-13"),
 ("bankReset", "POST", "—", "Restores the demonstration data (administrator only)", "—"),
]
lines = ["**Table I1. Server functions**\n", "| Function | Method | Arguments | Result | FR |", "|----------|--------|-----------|--------|----|"]
for n, m, a, r, fr in SF:
    lines.append(f"| {n} | {m} | {a} | {r} | {fr} |")
lines.append("")
k = 1
for group, ops in OPS:
    k += 1
    lines.append(f"**Table I{k}. Operations: {group}**\n")
    lines.append("| Operation | Arguments | Purpose | Rejected when | FR |")
    lines.append("|-----------|-----------|---------|---------------|----|")
    for n, a, fr, p, e in ops:
        lines.append(f"| {n} | {a.replace(' | ', ' or ')} | {p} | {e} | {fr} |")
    lines.append("")
open(os.path.join(OUT, "interface.md"), "w").write("\n".join(lines))
print(len(T), "tables;", sum(len(o) for _, o in OPS), "operations;", len(SF), "server functions")
