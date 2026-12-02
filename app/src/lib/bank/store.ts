import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useCallback, useEffect, useMemo, useSyncExternalStore } from "react";

import { bankDetails, bankLogin, bankLogout, bankOp, bankRegister, bankReset, getBank } from "./bank.functions";
import { SESSION_ENDED, View, type Bank, type Settings } from "./core";
import type { OpArgs, OpName } from "./registry";

/* The bank lives on the server. The browser holds only what the server sent
   for the logged-in user, and asks the server to run every change. */

export const BANK_KEY = ["bank"] as const;
const FAILED = "Something went wrong. Try again.";

export function useBankState(): { v: View | null; loaded: boolean } {
  const fetchBank = useServerFn(getBank);
  const q = useQuery({
    queryKey: BANK_KEY,
    queryFn: async (): Promise<Bank | null> => {
      const r = await fetchBank();
      if (r.expired) toast(SESSION_ENDED, "error");
      return r.bank;
    },
    staleTime: 5000,
  });
  const bank = q.data ?? null;
  const v = useMemo(() => (bank ? new View(bank) : null), [bank]);
  return { v, loaded: q.isFetched };
}

/** The bank as seen by the logged-in user; null for a visitor and while loading. */
export const useBank = () => useBankState().v;

/** Same, but visitors are sent to the login page. */
export function useAuthed(): View | null {
  const { v, loaded } = useBankState();
  const navigate = useNavigate();
  useEffect(() => {
    if (loaded && !v) void navigate({ to: "/", replace: true });
  }, [loaded, v, navigate]);
  return v;
}

/**
 * Ask the server to run an operation. Shows the rejection, or `done`, as a
 * toast. Resolves to null when rejected, else to the id of what was created
 * ('' when nothing was).
 */
export function useAct() {
  const call = useServerFn(bankOp);
  const qc = useQueryClient();
  return useCallback(
    async <K extends OpName>(name: K, args: OpArgs<K>, done?: string): Promise<string | null> => {
      try {
        // A refresh already under way would bring back the state from before this change.
        await qc.cancelQueries({ queryKey: BANK_KEY });
        const r = await call({ data: { name, args } });
        if (r.bank !== undefined) {
          await qc.cancelQueries({ queryKey: BANK_KEY });
          qc.setQueryData(BANK_KEY, r.bank);
        }
        if (r.error) {
          toast(r.error, "error");
          return null;
        }
        toast(done ?? "");
        return r.id;
      } catch {
        toast(FAILED, "error");
        return null;
      }
    },
    [call, qc],
  );
}

/** Logging in and out, registering, and the administrator's extras. Each resolves to '' or an error message. */
export function useSession() {
  const qc = useQueryClient();
  const loginFn = useServerFn(bankLogin);
  const registerFn = useServerFn(bankRegister);
  const logoutFn = useServerFn(bankLogout);
  const resetFn = useServerFn(bankReset);
  const detailsFn = useServerFn(bankDetails);
  return useMemo(() => {
    const settle = (r: { error: string; bank?: Bank | null }) => {
      if (r.bank !== undefined) {
        void qc.cancelQueries({ queryKey: BANK_KEY });
        qc.setQueryData(BANK_KEY, r.bank);
      }
      return r.error;
    };
    const safe = async (fn: () => Promise<string>) => {
      try {
        return await fn();
      } catch {
        return FAILED;
      }
    };
    return {
      login: (email: string, password: string) => safe(async () => settle(await loginFn({ data: { email, password } }))),
      register: (name: string, email: string, password: string) =>
        safe(async () => settle(await registerFn({ data: { name, email, password } }))),
      logout: () =>
        safe(async () => {
          await logoutFn();
          await qc.cancelQueries({ queryKey: BANK_KEY });
          qc.setQueryData(BANK_KEY, null);
          return "";
        }),
      reset: () => safe(async () => settle(await resetFn())),
      details: async (flag: string, subject: string) => {
        try {
          const r = await detailsFn({ data: { flag, subject } });
          settle(r);
          return r;
        } catch {
          return { error: FAILED, name: "", email: "" };
        }
      },
    };
  }, [qc, loginFn, registerFn, logoutFn, resetFn, detailsFn]);
}

/* ---------- display preferences (kept in this browser) ---------- */

const PREFS_KEY = "fbd-bank-prefs";
const defaultPrefs: Settings = { collapse: false, period: "90", showOut: true };
let prefs: Settings | null = null;
const prefListeners = new Set<() => void>();
function readPrefs(): Settings {
  if (!prefs) {
    prefs = defaultPrefs;
    try {
      prefs = { ...defaultPrefs, ...(JSON.parse(localStorage.getItem(PREFS_KEY) ?? "{}") as Partial<Settings>) };
    } catch {
      /* storage unavailable */
    }
  }
  return prefs;
}
export function usePrefs(): [Settings, (patch: Partial<Settings>) => void] {
  const value = useSyncExternalStore(
    (cb) => {
      prefListeners.add(cb);
      return () => {
        prefListeners.delete(cb);
      };
    },
    readPrefs,
    () => defaultPrefs,
  );
  const set = useCallback((patch: Partial<Settings>) => {
    prefs = { ...readPrefs(), ...patch };
    try {
      localStorage.setItem(PREFS_KEY, JSON.stringify(prefs));
    } catch {
      /* storage unavailable */
    }
    prefListeners.forEach((l) => l());
  }, []);
  return [value, set];
}

/* ---------- toasts ---------- */

export type Toast = { id: number; msg: string; kind: "success" | "error"; hide: boolean };
let toasts: Toast[] = [];
let toastSeq = 0;
const toastListeners = new Set<() => void>();
const emitToasts = () => toastListeners.forEach((l) => l());

export function toast(msg: string, kind: Toast["kind"] = "success") {
  if (!msg) return;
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
