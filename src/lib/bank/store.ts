import { useNavigate } from "@tanstack/react-router";
import { useEffect, useMemo, useSyncExternalStore } from "react";

import { STORE_KEY, VERSION, View, seed, type Bank } from "./core";

/* The whole bank lives in the visitor's browser (localStorage), as in the demo.
   Nothing is read at module scope, so server rendering stays safe. */

let state: Bank | null = null;
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

function load(): Bank {
  try {
    const s = JSON.parse(localStorage.getItem(STORE_KEY) ?? "null") as Bank | null;
    if (s && s.v === VERSION) return s;
  } catch {
    /* storage unavailable: fall back to fresh data */
  }
  return seed();
}

function save() {
  try {
    localStorage.setItem(STORE_KEY, JSON.stringify(state));
  } catch {
    /* demo keeps working in memory */
  }
}

export function getState(): Bank {
  if (!state) state = load();
  return state;
}

function subscribe(cb: () => void) {
  listeners.add(cb);
  return () => {
    listeners.delete(cb);
  };
}

/** Apply a change to a copy of the state, save it and re-render. */
export function update(fn: (s: Bank) => void) {
  const next = structuredClone(getState());
  fn(next);
  state = next;
  save();
  emit();
}

export function resetBank() {
  const me = getState().me;
  const fresh = seed();
  fresh.me = fresh.users.some((u) => u.id === me) ? me : null;
  state = fresh;
  save();
  emit();
}

const serverSnapshot = () => null;

/** The bank as seen by the current user; null on the server and before hydration. */
export function useBank(): View | null {
  const s = useSyncExternalStore(subscribe, getState, serverSnapshot);
  return useMemo(() => (s ? new View(s) : null), [s]);
}

/** Same, but only for a logged-in user; visitors are sent to the landing page. */
export function useAuthed(): View | null {
  const v = useBank();
  const navigate = useNavigate();
  const authed = !!v && !!v.me && !!v.user(v.me);
  useEffect(() => {
    if (v && !authed) void navigate({ to: "/", replace: true });
  }, [v, authed, navigate]);
  return authed ? v : null;
}

/* ---------- toasts ---------- */

export type Toast = { id: number; msg: string; kind: "success" | "error"; hide: boolean };
let toasts: Toast[] = [];
let toastSeq = 0;
const toastListeners = new Set<() => void>();
const emitToasts = () => toastListeners.forEach((l) => l());

export function toast(msg: string, kind: Toast["kind"] = "success") {
  const id = ++toastSeq;
  toasts = [...toasts, { id, msg, kind, hide: false }];
  emitToasts();
  setTimeout(() => {
    toasts = toasts.map((t) => (t.id === id ? { ...t, hide: true } : t));
    emitToasts();
  }, 3200);
  setTimeout(() => {
    toasts = toasts.filter((t) => t.id !== id);
    emitToasts();
  }, 3600);
}

const noToasts: Toast[] = [];
export function useToasts() {
  return useSyncExternalStore(
    (cb) => {
      toastListeners.add(cb);
      return () => {
        toastListeners.delete(cb);
      };
    },
    () => toasts,
    () => noToasts,
  );
}
