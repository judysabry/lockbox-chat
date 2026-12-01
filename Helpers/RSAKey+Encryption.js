//
//  RSAKey+Encryption.js
//  LockBox
//
//  JavaScript version of RSAKey+Encryption.swift: UTF-8 bytes in blocks, each block m → c = mᵉ mod n,
//  blocks joined and written as Base64.
//

const RSAError = {
  keyNotReady: "Key isn't ready. Pick two different primes and a valid encryption exponent.",
  modulusTooSmall: 'Modulo is too small. It must be at least 256.',
  invalidCiphertext: "This isn't a valid encrypted message for the current key.",
  notUTF8: "Decrypted bytes aren't valid text. The key may not match.",
};

const plainBlockSize = (n) => Math.floor((bitWidth(n) - 1) / 8);
const cipherBlockSize = (n) => Math.floor((bitWidth(n) + 7) / 8);

/** BigUInt.serialize(): big-endian bytes, no leading zeros. */
function serialize(n) {
  if (n === 0n) return [];
  let hex = n.toString(16);
  if (hex.length % 2) hex = '0' + hex;
  return hex.match(/../g).map((x) => parseInt(x, 16));
}
/** BigUInt(Data(...)) */
function fromBytes(bytes) {
  let n = 0n;
  for (const b of bytes) n = (n << 8n) | BigInt(b);
  return n;
}
/** Data.leftPadded(to:) */
function leftPadded(bytes, length) {
  return bytes.length >= length ? bytes : new Array(length - bytes.length).fill(0).concat(bytes);
}
function base64EncodedString(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.slice(i, i + 0x8000));
  return btoa(s);
}
/** Data(base64Encoded:) — null when it isn't valid Base64. */
function dataFromBase64(text) {
  if (text.length % 4 !== 0 || !/^[A-Za-z0-9+/]*={0,2}$/.test(text)) return null;
  try { return Array.from(atob(text), (c) => c.charCodeAt(0)); } catch (e) { return null; }
}

/** The shared block loop, used by RSAKey.encrypt and PublicKey.encrypt. */
function encryptBlocks(text, encryption, modulus) {
  const pbs = plainBlockSize(modulus), cbs = cipherBlockSize(modulus);
  if (pbs <= 0) throw new Error(RSAError.modulusTooSmall);
  const bytes = Array.from(new TextEncoder().encode(text));
  let output = [];
  for (let start = 0; start < bytes.length; start += pbs) {
    const m = fromBytes(bytes.slice(start, start + pbs));
    const c = power(m, encryption, modulus);
    output = output.concat(leftPadded(serialize(c), cbs));
  }
  return base64EncodedString(output);
}

RSAKey.prototype.encrypt = function (text) {
  if (!this.isConfigured) throw new Error(RSAError.keyNotReady);
  return encryptBlocks(text, this.exponents.encryption, this.modulus);
};

RSAKey.prototype.decrypt = function (ciphertext) {
  if (!this.isConfigured) throw new Error(RSAError.keyNotReady);
  return this.decryptionKey.decrypt(ciphertext);
};

/** New for the class chat: lock text with someone else's public key. */
PublicKey.prototype.encrypt = function (text) {
  if (!(this.encryption > 1n && this.modulo > 0n)) throw new Error(RSAError.keyNotReady);
  return encryptBlocks(text, this.encryption, this.modulo);
};

DecryptionKey.prototype.decrypt = function (ciphertext) {
  if (!(this.decryption > 0n && this.modulo > 0n)) throw new Error(RSAError.keyNotReady);
  const pbs = plainBlockSize(this.modulo), cbs = cipherBlockSize(this.modulo);
  if (pbs <= 0) throw new Error(RSAError.modulusTooSmall);

  const data = dataFromBase64(String(ciphertext).trim());
  if (!data || data.length % cbs !== 0) throw new Error(RSAError.invalidCiphertext);

  let output = [];
  for (let start = 0; start < data.length; start += cbs) {
    const c = fromBytes(data.slice(start, start + cbs));
    if (c >= this.modulo) throw new Error(RSAError.invalidCiphertext);
    const m = serialize(power(c, this.decryption, this.modulo));
    const isLast = start + cbs === data.length;
    output = output.concat(isLast ? m : leftPadded(m, pbs));
  }
  try { return new TextDecoder('utf-8', { fatal: true }).decode(new Uint8Array(output)); }
  catch (e) { throw new Error(RSAError.notUTF8); }
};
