//
//  Settings.js
//  LockBox
//
//  JavaScript version of Settings.swift. Also remembers the key on this phone, and calls
//  onChange so the class sees a new public key straight away.
//

class Settings {
  constructor(key = new RSAKey(new PrimeFactorPair(61n, 53n))) {
    this.key = key;
    this.onChange = null;
    this.updateDecryptionExponent();
  }

  get firstPrime() { return this.key.factors.p; }
  set firstPrime(v) { this.key.factors.p = v; this.updateDecryptionExponent(); }

  get secondPrime() { return this.key.factors.q; }
  set secondPrime(v) { this.key.factors.q = v; this.updateDecryptionExponent(); }

  get encryptionExponent() { return this.key.exponents.encryption; }
  set encryptionExponent(v) {
    if (!(v > 1n && areCoprime(v, this.totient))) return;
    this.key.exponents.encryption = v;
    this.updateDecryptionExponent();
  }

  get decryptionExponent() { return this.key.exponents.decryption; }
  get modulo() { return this.firstPrime * this.secondPrime; }
  get totient() {
    if (!(this.firstPrime > 1n && this.secondPrime > 1n)) return 0n;
    return (this.firstPrime - 1n) * (this.secondPrime - 1n);
  }

  updateDecryptionExponent() {
    const t = this.totient;
    this.key.exponents.decryption = t > 0n ? (inverse(this.key.exponents.encryption, t) ?? 0n) : 0n;
    if (this.onChange) this.onChange();
  }

  generateKey(bits = 32) {
    this.firstPrime = randomPrime(bits);
    let q = randomPrime(bits);
    while (q === this.firstPrime) q = randomPrime(bits);
    this.secondPrime = q;
    this.key.exponents.encryption = 65537n;
    this.updateDecryptionExponent();
    if (this.decryptionExponent === 0n) this.nextEncryptionExponent();
  }

  nextEncryptionExponent() {
    const t = this.totient;
    if (t <= 0n) return;
    let candidate = this.encryptionExponent + 1n;
    while (!areCoprime(candidate, t)) candidate += 1n;
    this.encryptionExponent = candidate;
  }

  previousEncryptionExponent() {
    const t = this.totient;
    if (t <= 0n) return;
    let candidate = this.encryptionExponent - 1n;
    while (candidate > 2n && !areCoprime(candidate, t)) candidate -= 1n;
    if (candidate > 2n) this.encryptionExponent = candidate;
  }

  // Saving on this phone (the iOS app keeps it in memory).
  toJSON() { return { p: String(this.firstPrime), q: String(this.secondPrime), e: String(this.encryptionExponent) }; }
  static load(json) {
    const s = new Settings();
    if (json && json.p) {
      try {
        s.key = new RSAKey(new PrimeFactorPair(BigInt(json.p), BigInt(json.q)), new CryptographicExponents(BigInt(json.e)));
        s.updateDecryptionExponent();
      } catch (e) { /* fall back to the default key */ }
    }
    return s;
  }
}
