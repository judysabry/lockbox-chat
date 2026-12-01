//
//  KeyValidation.js
//  LockBox
//
//  JavaScript version of KeyValidation.swift. Each function returns an error message, or null when the value is valid.
//

const KeyValidation = {
  /** Smallest modulo that still fits one byte per block. */
  minimumModulo: 256n,

  number(text) {
    const trimmed = text.trim();
    if (!trimmed) return { error: 'Enter a number.' };
    if (!/^[0-9]+$/.test(trimmed)) return { error: 'Only digits 0–9 are allowed.' };
    return { value: BigInt(trimmed) };
  },

  firstPrimeError(text) {
    const r = KeyValidation.number(text);
    return r.error || KeyValidation.primeError(r.value);
  },

  secondPrimeError(text, p) {
    const r = KeyValidation.number(text);
    if (r.error) return r.error;
    const q = r.value;
    const error = KeyValidation.primeError(q);
    if (error) return error;
    if (q === p) return `q must be different from p (${p}).`;
    if (p * q < KeyValidation.minimumModulo) {
      return `p × q = ${p * q} is too small. It must be at least ${KeyValidation.minimumModulo} so each byte fits in a block.`;
    }
    return null;
  },

  encryptionExponentError(text, totient) {
    const r = KeyValidation.number(text);
    if (r.error) return r.error;
    const e = r.value;
    if (e <= 1n) return 'e must be greater than 1.';
    const gcd = greatestCommonDivisor(e, totient);
    if (gcd !== 1n) return `e shares a factor with φ(n) = ${totient} (gcd = ${gcd}). It must be 1, so there is a matching d.`;
    return null;
  },

  primeError(value) {
    if (value < 2n) return 'Must be 2 or more.';
    if (!isPrime(value)) return `${value} isn't prime. It must only be divisible by 1 and itself.`;
    return null;
  },
};
