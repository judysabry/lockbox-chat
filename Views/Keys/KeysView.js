//
//  KeysView.js
//  LockBox
//
//  JavaScript version of KeysView.swift: Summary and Edit (Step 1 · First Prime … Step 5 · Decryption Exponent).
//  rerender() is called after anything changes.
//

function KeysView(settings, state, rerender) {
  // What's typed in the Edit steps. A value is only saved to the key once it's valid.
  const sync = () => { state.pText = String(settings.firstPrime); state.qText = String(settings.secondPrime); state.eText = String(settings.encryptionExponent); };
  if (state.pText == null) { state.mode = 'Summary'; state.editStep = 0; sync(); }
  const go = (step) => { state.editStep = step; rerender(); };
  const after = (fn) => () => { fn(); sync(); rerender(); };

  const picker = h('div', { class: 'seg', role: 'group', 'aria-label': 'Mode' },
    ...['Summary', 'Edit'].map((m) => h('button', { type: 'button', 'aria-pressed': state.mode === m ? 'true' : 'false', onclick: () => { state.mode = m; rerender(); } }, m)));
  // Picks two random 1024-bit primes and a valid e, then calculates d.
  const generate = h('button', { class: 'gbtn circ', type: 'button', 'aria-label': 'Generate Key', title: 'Generate a new 2048-bit key' }, icon('refresh-cw'));
  generate.addEventListener('click', async () => {
    generate.disabled = true;
    toast('Making a new 2048-bit key…', 'refresh-cw');
    await settings.generateKeyAsync();
    sync();
    rerender();
    toast('New key made and shared with the class', 'check-circle-2');
  });

  return h('div', { class: 'form' }, h('div', { class: 'toolbar' }, picker, generate), state.mode === 'Summary' ? summary() : edit());

  // MARK: - Summary mode
  function summary() {
    const cells = [
      labeledContent('First Prime (p)', settings.firstPrime), labeledContent('Second Prime (q)', settings.secondPrime),
      labeledContent('Modulo (n)', settings.modulo), labeledContent("Euler's Totient (φ)", settings.totient),
      labeledContent('Encryption Exponent (e)', settings.encryptionExponent), labeledContent('Decryption Exponent (d)', settings.decryptionExponent),
    ];
    if (!settings.key.isConfigured) cells.push(cell(h('span', { class: 'redl' }, icon('badge-x'), "This key isn't valid yet. Fix it in Edit mode.")));
    cells.push(cell(h('button', { class: 'gbtn', type: 'button', onclick: () => { state.mode = 'Edit'; rerender(); } }, icon('pencil'), 'Edit Key')));
    return h('div', { class: 'form' },
      section(InfoHeader('Summary', 'The public key (e, n) is shared with the class so they can encrypt messages to you. The private key (d, n) stays on this device and is the only way to decrypt them.', 'Encrypt: c = mᵉ mod n\nDecrypt: m = cᵈ mod n'),
        [cell(h('div', { class: 'grid2' },
          h('b', { class: 'dim' }, 'Public'), h('span', { class: 'sel dim mono' }, `(${settings.encryptionExponent}, ${shortNumber(settings.modulo)})`),
          h('span', { class: 'div' }),
          h('b', {}, 'Private'), h('span', { class: 'sel mono' }, `(${shortNumber(settings.decryptionExponent)}, ${shortNumber(settings.modulo)})`)))]),
      section(null, [labeledContent('Key size', `${bitWidth(settings.modulo)} bits · n has ${digitCount(settings.modulo)} digits`)]),
      section(InfoHeader('Key Values', 'Every number behind this key. Switch to Edit mode to change the primes or e; n, φ(n) and d are recalculated automatically. A changed key is shared with the class right away.'), cells));
  }

  // MARK: - Edit mode
  function edit() {
    const f = h('div', { class: 'form' });
    const footer = 'gcd(n, e) = 1  |  1 < e < φ(n)';
    const pError = () => KeyValidation.firstPrimeError(state.pText);
    const qError = () => KeyValidation.secondPrimeError(state.qText, settings.firstPrime);
    const eError = () => KeyValidation.encryptionExponentError(state.eText, settings.totient);
    const save = (text, error, current, apply) => { if (!error) { const v = BigInt(text.trim()); if (v !== current) apply(v); } };

    // Step 1
    const h1 = InfoHeader('Step 1 · First Prime', 'A random prime number, called p. Together with q it is the secret behind the whole key: anyone who knows p and q can work out the private key.', `p = ${settings.firstPrime}\nOnly divisible by 1 and itself`);
    if (state.editStep === 0) {
      const nav = StepNavigation({ nextEnabled: !pError(), next: () => go(1) });
      f.append(section(h1, [NumberStepperRow({
        title: 'First Prime (p)', text: state.pText, error: pError,
        setText: (t) => { state.pText = t; save(t, pError(), settings.firstPrime, (v) => { settings.firstPrime = v; }); },
        onValidityChange: (ok) => { nav.querySelector('.pbtn').disabled = !ok; },
        onIncrement: after(() => { settings.firstPrime = nextPrime(settings.firstPrime); }),
        onDecrement: after(() => { settings.firstPrime = previousPrime(settings.firstPrime) ?? settings.firstPrime; }),
      }), nav], footer));
    } else f.append(section(h1, [CompletedStepRow(`p = ${settings.firstPrime}`, () => go(0))]));

    // Step 2
    if (state.editStep >= 1) {
      const h2 = InfoHeader('Step 2 · Second Prime', 'A second random prime, called q. It must be different from p, otherwise there is no valid key.', `q = ${settings.secondPrime}\nq ≠ p`);
      if (state.editStep === 1) {
        const nav = StepNavigation({ back: () => go(0), nextEnabled: !qError(), next: () => go(2) });
        f.append(section(h2, [NumberStepperRow({
          title: 'Second Prime (q)', text: state.qText, error: qError,
          setText: (t) => { state.qText = t; save(t, qError(), settings.secondPrime, (v) => { settings.secondPrime = v; }); },
          onValidityChange: (ok) => { nav.querySelector('.pbtn').disabled = !ok; },
          onIncrement: after(() => { settings.secondPrime = nextPrime(settings.secondPrime); }),
          onDecrement: after(() => { settings.secondPrime = previousPrime(settings.secondPrime) ?? settings.secondPrime; }),
        }), nav], footer));
      } else f.append(section(h2, [CompletedStepRow(`q = ${settings.secondPrime}`, () => go(1))]));
    }

    // Step 3
    if (state.editStep >= 2) {
      const h3 = InfoHeader('Step 3 · Modulo & Totient', 'n is part of both keys and is public; every encrypted block must be smaller than it. φ(n) counts the numbers below n that share no factor with n. It stays secret and is used to find d.',
        `n = p × q\n  = ${settings.firstPrime} × ${settings.secondPrime}\n  = ${settings.modulo}\n\nφ(n) = (p − 1) × (q − 1)\n     = ${settings.totient}`);
      if (state.editStep === 2) {
        f.append(section(h3, [labeledContent('Modulo (n)', settings.modulo), labeledContent("Euler's Totient (φ)", settings.totient),
          StepNavigation({ back: () => go(1), next: () => go(3) })]));
      } else f.append(section(h3, [CompletedStepRow(`n = ${settings.modulo}, φ(n) = ${settings.totient}`, () => go(2))]));
    }

    // Step 4
    if (state.editStep >= 3) {
      const h4 = InfoHeader('Step 4 · Encryption Exponent', 'Called e, and part of the public key used to lock messages. It must share no factor with φ(n), otherwise there is no matching d. 65537 is the usual choice.',
        `gcd(e, φ(n)) = gcd(${settings.encryptionExponent}, ${settings.totient})\n             = ${greatestCommonDivisor(settings.encryptionExponent, settings.totient)}`);
      if (state.editStep === 3) {
        const ok = () => !eError() && settings.decryptionExponent > 0n;
        const nav = StepNavigation({ back: () => go(2), nextEnabled: ok(), next: () => go(4) });
        f.append(section(h4, [NumberStepperRow({
          title: 'Encryption Exponent (e)', text: state.eText, error: eError,
          setText: (t) => { state.eText = t; save(t, eError(), settings.encryptionExponent, (v) => { settings.encryptionExponent = v; }); },
          onValidityChange: () => { nav.querySelector('.pbtn').disabled = !ok(); },
          onIncrement: after(() => settings.nextEncryptionExponent()),
          onDecrement: after(() => settings.previousEncryptionExponent()),
        }), nav], footer));
      } else f.append(section(h4, [CompletedStepRow(`e = ${settings.encryptionExponent}`, () => go(3))]));
    }

    // Step 5
    if (state.editStep >= 4) {
      const t = settings.totient;
      f.append(section(InfoHeader('Step 5 · Decryption Exponent', 'Called d, and part of the private key used to unlock messages. It is the number that undoes e, found with the extended Euclidean algorithm.',
        `d = e⁻¹ mod φ(n) = ${settings.decryptionExponent}\nCheck: (e × d) mod φ(n) = ${t > 0n ? (settings.encryptionExponent * settings.decryptionExponent) % t : 0n}`),
        [labeledContent('Decryption Exponent (d)', settings.decryptionExponent),
          StepNavigation({ back: () => go(3), nextTitle: 'Done', nextIcon: 'check', next: () => { state.mode = 'Summary'; state.editStep = 0; rerender(); } })],
        'd = e⁻¹ mod φ(n), so (e × d) mod φ(n) = 1'));
    }
    return f;
  }
}
