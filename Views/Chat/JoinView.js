//
//  JoinView.js
//  LockBox
//
//  First screen on a student's phone: just a name. Meanwhile the phone makes a 2048-bit LockBox key.
//

function JoinView(classCode, settings, keyReady, onJoin) {
  const input = h('input', { placeholder: 'Your first name', maxlength: '24', autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'Your first name' });
  const keyStatus = h('div', { class: 'cell keystatus' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('span', {}, 'Making your 2048-bit key…'));
  let ready = false, waiting = false;
  const nav = StepNavigation({ nextTitle: 'Join Class', nextEnabled: false, next: () => join() });
  const button = nav.querySelector('.pbtn');
  const refresh = () => { button.disabled = !input.value.trim() || waiting; };
  const join = async () => {
    const name = input.value.trim();
    if (!name || waiting) return;
    if (!ready) { waiting = true; refresh(); button.firstChild.textContent = 'Finishing your key…'; await keyReady; }
    onJoin(name);
  };
  input.addEventListener('input', refresh);
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  keyReady.then(() => {
    ready = true;
    keyStatus.replaceChildren(h('span', { class: 'ok' }, icon('check-circle-2')),
      h('span', {}, `Your key is ready: n has ${digitCount(settings.modulo)} digits (${bitWidth(settings.modulo)} bits)`));
  });
  setTimeout(() => input.focus(), 60);
  return h('div', { class: 'page' },
    h('div', { class: 'hero' }, shield(), h('h1', {}, 'LockBox'), h('p', {}, `Joining class ${classCode}`)),
    section(InfoHeader('Your Name', 'This is how classmates find you. Your phone makes your LockBox key from two secret 1024-bit primes: the public part (e, n) goes to the class, the private part d never leaves this phone.'),
      [cell(input), keyStatus, nav]));
}

/** Shown while an already-joined phone upgrades to a 2048-bit key. */
function KeyLoadingView() {
  return h('div', { class: 'page' }, h('div', { class: 'hero' }, shield(), h('h1', {}, 'LockBox')),
    section(null, [h('div', { class: 'cell keystatus' }, h('span', { class: 'spinner', 'aria-hidden': 'true' }), h('span', {}, 'Making your 2048-bit key…'))]));
}
