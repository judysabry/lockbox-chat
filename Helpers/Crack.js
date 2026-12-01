//
//  Crack.js
//  LockBox
//
//  New for the classroom: how a hacker splits a public n back into p × q (Pollard's rho),
//  then works out the private key d. Works because LockBox keys use 32-bit primes.
//

function crackKey(publicKey) {
  const n = publicKey.modulo;
  if (n % 2n === 0n) return finish(2n, n / 2n, 1);
  let steps = 0;
  for (let c = 1n; c < 40n; c++) {
    let x = 2n, y = 2n, d = 1n;
    const f = (v) => (v * v + c) % n;
    while (d === 1n) {
      x = f(x); y = f(f(y));
      d = greatestCommonDivisor(x > y ? x - y : y - x, n);
      if (++steps > 3000000) return null;
    }
    if (d !== n) return finish(d < n / d ? d : n / d, d < n / d ? n / d : d, steps);
  }
  return null;

  function finish(p, q, steps) {
    const d = inverse(publicKey.encryption, (p - 1n) * (q - 1n));
    return { p, q, steps, key: new DecryptionKey(d ?? 0n, n) };
  }
}
