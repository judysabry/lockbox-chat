//
//  BigUInt+Prime.js
//  LockBox
//
//  JavaScript version of BigUInt+Prime.swift. Numbers are BigInt (written 61n, 53n…).
//

/** Number of bits in n (BigUInt.bitWidth). */
function bitWidth(n) {
  return n === 0n ? 0 : n.toString(2).length;
}

/** (base ^ exponent) mod modulus (BigUInt.power(_:modulus:)). */
function power(base, exponent, modulus) {
  if (modulus === 1n) return 0n;
  let result = 1n;
  base %= modulus;
  while (exponent > 0n) {
    if (exponent & 1n) result = (result * base) % modulus;
    exponent >>= 1n;
    base = (base * base) % modulus;
  }
  return result;
}

/** BigUInt.greatestCommonDivisor(with:) */
function greatestCommonDivisor(a, b) {
  while (b) [a, b] = [b, a % b];
  return a;
}

/** BigUInt.areCoprime(_:) */
function areCoprime(a, b) {
  return greatestCommonDivisor(a, b) === 1n;
}

/** BigUInt.inverse(_:): the number x with (a × x) mod m = 1, or null if there isn't one. */
function inverse(a, m) {
  if (m <= 0n) return null;
  let [oldR, r] = [a % m, m];
  let [oldS, s] = [1n, 0n];
  while (r) {
    const q = oldR / r;
    [oldR, r] = [r, oldR - q * r];
    [oldS, s] = [s, oldS - q * s];
  }
  if (oldR !== 1n) return null;
  return ((oldS % m) + m) % m;
}

/** Small primes, used to throw out most candidates quickly before the slower test. */
const SMALL_PRIMES = (() => {
  const out = [], limit = 2000, sieve = new Uint8Array(limit + 1);
  for (let i = 2; i <= limit; i++) if (!sieve[i]) { out.push(BigInt(i)); for (let j = i * i; j <= limit; j += i) sieve[j] = 1; }
  return out;
})();

/** BigUInt.isPrime(): Miller–Rabin. Exact below 3.3 × 10²⁴; for 2048-bit keys the chance of a mistake is far below 1 in 10⁶⁰. */
const PRIME_BASES = [2n, 3n, 5n, 7n, 11n, 13n, 17n, 19n, 23n, 29n, 31n, 37n];
function isPrime(n) {
  if (n < 2n) return false;
  for (const p of SMALL_PRIMES) {
    if (n === p) return true;
    if (n % p === 0n) return false;
  }
  let d = n - 1n, s = 0;
  while ((d & 1n) === 0n) { d >>= 1n; s++; }
  witness: for (const a of PRIME_BASES) {
    let x = power(a, d, n);
    if (x === 1n || x === n - 1n) continue;
    for (let i = 1; i < s; i++) {
      x = (x * x) % n;
      if (x === n - 1n) continue witness;
    }
    return false;
  }
  return true;
}

function nextPrime(value) {
  if (value < 2n) return 2n;
  let candidate = value + 1n;
  if (candidate % 2n === 0n) candidate += 1n;
  while (!isPrime(candidate)) candidate += 2n;
  return candidate;
}

function previousPrime(value) {
  if (value <= 2n) return null;
  if (value === 3n) return 2n;
  let candidate = value - 1n;
  if (candidate % 2n === 0n) candidate -= 1n;
  while (!isPrime(candidate)) {
    if (candidate <= 3n) break;
    candidate -= 2n;
  }
  return candidate;
}

/** BigUInt.randomInteger(withExactWidth:) */
function randomInteger(bits) {
  const bytes = crypto.getRandomValues(new Uint8Array(Math.ceil(bits / 8)));
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  n &= (1n << BigInt(bits)) - 1n;
  return n | (1n << BigInt(bits - 1));
}

function randomPrime(bits) {
  while (true) {
    const candidate = randomInteger(bits) | 1n;
    if (candidate % 3n === 0n || candidate % 5n === 0n || candidate % 7n === 0n || candidate % 11n === 0n) {
      if (candidate > 11n) continue;
    }
    if (isPrime(candidate)) return candidate;
  }
}

/** Same as randomPrime, but lets the page breathe between tries, so the screen doesn't freeze on big primes. */
async function randomPrimeAsync(bits) {
  let tries = 0;
  // The top two bits are set (like real RSA), so two 1024-bit primes always multiply to a full 2048 bits.
  const topTwo = 1n << BigInt(bits - 2);
  while (true) {
    const candidate = randomInteger(bits) | topTwo | 1n;
    if (isPrime(candidate)) return candidate;
    if (++tries % 8 === 0) await new Promise((r) => setTimeout(r, 0));
  }
}

/** How many decimal digits a number has. */
const digitCount = (n) => n.toString().length;
