/* Server only: password hashing with Node's scrypt. Importing this file
   plugs it into passwords.ts. */

import { randomBytes, scryptSync, timingSafeEqual } from "node:crypto";

import { sha256 } from "./hash";
import { SCRYPT_PREFIX, setPasswords, type Passwords } from "./passwords";

const PARAMS = { N: 16384, r: 8, p: 1 };
const SALT_BYTES = 16;
const KEY_BYTES = 64;

const same = (a: Buffer, b: Buffer) => a.length === b.length && timingSafeEqual(a, b);

/** The format of earlier versions: 201 rounds of salted SHA-256, with the salt stored beside it. Only ever checked, never written. */
export function legacyHash(pw: string, salt: string): string {
  let h = sha256(salt + pw);
  for (let i = 0; i < 200; i++) h = sha256(salt + h);
  return h;
}

export const scryptPasswords: Passwords = {
  hash(pw) {
    const salt = randomBytes(SALT_BYTES);
    return `${SCRYPT_PREFIX}${salt.toString("hex")}$${scryptSync(pw, salt, KEY_BYTES, PARAMS).toString("hex")}`;
  },
  verify(pw, stored) {
    const { hash, salt } = stored;
    if (!hash) return false;
    if (hash.startsWith(SCRYPT_PREFIX)) {
      const [saltHex, keyHex, ...rest] = hash.slice(SCRYPT_PREFIX.length).split("$");
      if (!saltHex || !keyHex || rest.length) return false;
      const key = Buffer.from(keyHex, "hex");
      if (key.length !== KEY_BYTES) return false;
      return same(scryptSync(pw, Buffer.from(saltHex, "hex"), KEY_BYTES, PARAMS), key);
    }
    return !!salt && same(Buffer.from(legacyHash(pw, salt)), Buffer.from(hash));
  },
};

setPasswords(scryptPasswords);
