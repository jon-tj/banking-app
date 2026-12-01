/* Synchronous SHA-256 and salted password hashing. Kept dependency-free so the
   same code runs in the browser, on a server and in tests. */

const frac = (x: number) => ((x - Math.floor(x)) * 0x100000000) >>> 0;
const primes: number[] = [];
for (let n = 2; primes.length < 64; n++) if (primes.every((p) => n % p)) primes.push(n);
const K = primes.map((p) => frac(Math.cbrt(p)));
const H0 = primes.slice(0, 8).map((p) => frac(Math.sqrt(p)));
const rotr = (x: number, n: number) => (x >>> n) | (x << (32 - n));

export function sha256(msg: string): string {
  const bytes = new TextEncoder().encode(msg);
  const l = bytes.length;
  const size = ((l + 9 + 63) >> 6) << 6;
  const p = new Uint8Array(size);
  p.set(bytes);
  p[l] = 0x80;
  const dv = new DataView(p.buffer);
  dv.setUint32(size - 8, Math.floor(l / 0x20000000));
  dv.setUint32(size - 4, (l * 8) >>> 0);
  const h = H0.slice();
  const w = new Array<number>(64).fill(0);
  for (let i = 0; i < size; i += 64) {
    for (let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t * 4);
    for (let t = 16; t < 64; t++) {
      const a = w[t - 15]!, b = w[t - 2]!;
      const s0 = rotr(a, 7) ^ rotr(a, 18) ^ (a >>> 3);
      const s1 = rotr(b, 17) ^ rotr(b, 19) ^ (b >>> 10);
      w[t] = (w[t - 16]! + s0 + w[t - 7]! + s1) >>> 0;
    }
    let [a, b, c, d, e, f, g, hh] = h as [number, number, number, number, number, number, number, number];
    for (let t = 0; t < 64; t++) {
      const S1 = rotr(e, 6) ^ rotr(e, 11) ^ rotr(e, 25);
      const ch = (e & f) ^ (~e & g);
      const t1 = (hh + S1 + ch + K[t]! + w[t]!) >>> 0;
      const S0 = rotr(a, 2) ^ rotr(a, 13) ^ rotr(a, 22);
      const maj = (a & b) ^ (a & c) ^ (b & c);
      const t2 = (S0 + maj) >>> 0;
      hh = g; g = f; f = e; e = (d + t1) >>> 0; d = c; c = b; b = a; a = (t1 + t2) >>> 0;
    }
    [a, b, c, d, e, f, g, hh].forEach((x, j) => { h[j] = (h[j]! + x) >>> 0; });
  }
  return h.map((x) => x.toString(16).padStart(8, "0")).join("");
}

export function newSalt(): string {
  const b = new Uint8Array(16);
  crypto.getRandomValues(b);
  return Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
}

/** Salted, stretched hash; the plain password is never stored. */
export function hashPassword(pw: string, salt: string): string {
  let h = sha256(salt + pw);
  for (let i = 0; i < 200; i++) h = sha256(salt + h);
  return h;
}
