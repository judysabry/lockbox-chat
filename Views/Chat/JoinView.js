//
//  JoinView.js
//  LockBox
//
//  First screen on a student's phone: just a name. The key is already made with Settings.generateKey.
//

function JoinView(classCode, onJoin) {
  const input = h('input', { placeholder: 'Your first name', maxlength: '24', autocomplete: 'off', autocapitalize: 'words', 'aria-label': 'Your first name' });
  const nav = StepNavigation({ nextTitle: 'Join Class', nextEnabled: false, next: () => join() });
  const join = () => { const name = input.value.trim(); if (name) onJoin(name); };
  input.addEventListener('input', () => { nav.querySelector('.pbtn').disabled = !input.value.trim(); });
  input.addEventListener('keydown', (e) => { if (e.key === 'Enter') join(); });
  setTimeout(() => input.focus(), 60);
  return h('div', { class: 'page' },
    h('div', { class: 'hero' }, shield(), h('h1', {}, 'LockBox'), h('p', {}, `Joining class ${classCode}`)),
    section(InfoHeader('Your Name', 'This is how classmates find you. Your phone has already made your LockBox key: the public part (e, n) goes to the class, the private part d stays on this phone.'),
      [cell(input), nav]));
}
