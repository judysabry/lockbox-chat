//
//  RSAKey.js
//  LockBox
//
//  JavaScript version of RSAKey.swift.
//

class PrimeFactorPair {
  constructor(p = 0n, q = 0n) { this.p = p; this.q = q; }
  get isValid() { return this.p > 1n && this.q > 1n && this.p !== this.q; }
}

class CryptographicExponents {
  constructor(encryption = 65537n, decryption = 0n) { this.encryption = encryption; this.decryption = decryption; }
}

class RSAKey {
  constructor(factors = new PrimeFactorPair(), exponents = new CryptographicExponents()) {
    this.factors = factors;
    this.exponents = exponents;
  }
  get modulus() { return this.factors.p * this.factors.q; }
  get totient() {
    if (!(this.factors.p > 0n && this.factors.q > 0n)) return 0n;
    return (this.factors.p - 1n) * (this.factors.q - 1n);
  }
  get isConfigured() { return this.factors.isValid && this.exponents.decryption > 0n && this.modulus > 0n; }
  get decryptionKey() { return new DecryptionKey(this.exponents.decryption, this.modulus); }
  /** New for the class chat: the half of the key that is shared with everyone. */
  get publicKey() { return new PublicKey(this.exponents.encryption, this.modulus); }
}

class DecryptionKey {
  constructor(decryption, modulo) { this.decryption = decryption; this.modulo = modulo; }
}

/** New for the class chat: someone else's public key (e, n), used to lock a message for them. */
class PublicKey {
  constructor(encryption, modulo) { this.encryption = encryption; this.modulo = modulo; }
}
