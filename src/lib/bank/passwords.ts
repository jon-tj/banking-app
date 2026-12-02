/* How passwords are hashed and checked. The work itself needs Node's crypto,
   so it lives in passwords.server.ts and is plugged in here by the server
   (and by the tests). Nothing in this file, or in a browser, can hash. */

export type StoredPassword = { salt?: string | undefined; hash?: string | undefined };

export type Passwords = {
  /** A new stored value: "scrypt$<salt>$<hash>", with a fresh random salt. */
  hash(pw: string): string;
  /** Whether the password matches what is stored, in the current or the old format. */
  verify(pw: string, stored: StoredPassword): boolean;
};

export const SCRYPT_PREFIX = "scrypt$";
export const isCurrentFormat = (stored: StoredPassword) => !!stored.hash?.startsWith(SCRYPT_PREFIX);

let impl: Passwords | null = null;
export const setPasswords = (p: Passwords) => { impl = p; };
export function passwords(): Passwords {
  if (!impl) throw new Error("Passwords are hashed on the server only");
  return impl;
}
