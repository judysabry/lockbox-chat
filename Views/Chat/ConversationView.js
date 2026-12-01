//
//  ConversationView.js
//  LockBox
//
//  The right side of Messages. Two kinds:
//   • my chat with someone: I can read it, and I send by locking with their public key (PublicKey.encrypt)
//   • someone else's chat: everything stays LockBox Base64; "Try My Key" shows why it won't open
//

function ConversationView(model, ui, selection, actions) {
  const { store, me } = model;
  const isMine = selection.kind === 'chat';
  const nameOf = (id) => (store.users[id] ? store.users[id].name : 'Someone');
  const root = h('div', { class: 'convo' });
  const headerEl = h('div', { class: 'chead' });
  const scroller = h('div', { class: 'scroller' });
  const list = h('div', { class: 'bubbles' });
  scroller.append(list);
  root.append(headerEl, scroller);

  // Composer (built once, so typing survives live updates)
  let composer = null, preview = null, textarea = null, sendButton = null;
  if (isMine) {
    textarea = h('textarea', { rows: '1', placeholder: 'LockBox Message', maxlength: '500', 'aria-label': 'Message' });
    textarea.value = ui.drafts[selection.id] || '';
    sendButton = h('button', { class: 'send', type: 'button', 'aria-label': 'Send' }, icon('arrow-up'));
    preview = h('div', { class: 'willsend' });
    const plus = h('button', { class: 'plus', type: 'button', 'aria-label': 'Encryption details' }, icon('plus'));
    plus.addEventListener('click', (e) => { e.stopPropagation(); showDetails(plus); });
    composer = h('div', { class: 'composer' }, preview, h('div', { class: 'cbar' }, plus, h('div', { class: 'pillbox' }, textarea, sendButton)));
    root.append(composer);
    const refreshDraft = () => {
      const text = textarea.value;
      ui.drafts[selection.id] = text;
      const to = store.users[selection.id];
      sendButton.hidden = !text.trim();
      let c = '';
      if (to && text) { try { c = new PublicKey(to.e, to.n).encrypt(text); } catch (e) { c = e.message; } }
      preview.replaceChildren(...(c ? [icon('lock'), h('span', {}, 'Sends as '), h('span', { class: 'mono' }, c)] : []));
      preview.hidden = !c;
    };
    const send = () => {
      const text = textarea.value.trim(), to = store.users[selection.id];
      if (!text || !to) return;
      try { store.send(me.id, to, text); } catch (e) { toast(e.message, 'alert-circle'); return; }
      textarea.value = '';
      refreshDraft();
      textarea.focus();
    };
    textarea.addEventListener('input', refreshDraft);
    textarea.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(); } });
    sendButton.addEventListener('click', send);
    refreshDraft();
  }

  function showDetails(anchor) {
    const to = store.users[selection.id];
    showPopover(anchor, [
      h('b', {}, 'How your message is locked'),
      h('p', {}, `Your phone locks each message with ${to ? to.name : 'their'}'s public key before it leaves. Only their private key d can unlock it.`),
      to ? h('pre', {}, `Public key (e, n), ${bitWidth(to.n)} bits\n  e = ${to.e}\n  n = ${shortNumber(to.n)} (${digitCount(to.n)} digits)\nBlock size = ${plainBlockSize(to.n)} bytes\nc = mᵉ mod n, then Base64`) : null,
      h('button', { class: 'gbtn', type: 'button', onclick: () => { ui.showEncrypted = !ui.showEncrypted; closePopover(); update(); } },
        icon(ui.showEncrypted ? 'eye' : 'eye-off'), ui.showEncrypted ? 'Show messages' : 'Show what everyone sees'),
    ], 'details');
  }

  function header() {
    const back = h('button', { class: 'gbtn circ back', type: 'button', 'aria-label': 'Back', onclick: () => actions.open(null) }, icon('chevron-left'));
    if (isMine) {
      const other = store.users[selection.id];
      const name = other ? other.name : 'Someone';
      const pill = h('button', { class: 'namepill', type: 'button' }, name, icon('chevron-right'));
      pill.addEventListener('click', (e) => {
        e.stopPropagation();
        showPopover(pill, [h('b', {}, `${name}'s public key`), h('p', {}, `Everyone can see this. It locks messages for ${name}, but it can't unlock them.`),
          other ? h('pre', {}, `e = ${other.e}\nn = ${other.n}\n(${digitCount(other.n)} digits, ${bitWidth(other.n)} bits)`) : null], 'pubkey');
      });
      return [back, h('div', { class: 'cwho' }, avatar(name, 'lg'), pill, h('div', { class: 'csub' }, h('b', {}, 'LockBox'), h('span', {}, icon('lock'), ' Encrypted')))];
    }
    const a = nameOf(selection.a), b = nameOf(selection.b);
    return [back, h('div', { class: 'cwho' }, h('span', { class: 'pair lg' }, avatar(a), avatar(b)), h('span', { class: 'namepill static' }, `${a} & ${b}`),
      h('div', { class: 'csub' }, h('b', {}, 'LockBox'), h('span', {}, icon('lock'), " Encrypted · you're not in this chat")))];
  }

  function bubbleFor(m, isLastMine) {
    if (isMine) {
      const fromMe = m.from === me.id;
      const opened = model.read(m);
      const flipped = ui.showEncrypted || ui.flipped.has(m.id);
      const b = h('button', { class: 'bubble ' + (fromMe ? 'me' : 'them') + (flipped || opened.text == null ? ' cipher' : ''), type: 'button',
        title: 'Tap to switch between the message and what everyone sees',
        onclick: () => { ui.flipped.has(m.id) ? ui.flipped.delete(m.id) : ui.flipped.add(m.id); update(); } });
      if (!flipped && opened.text != null) b.append(h('span', { class: 'text' }, opened.text));
      else {
        b.append(h('span', { class: 'b64 clamp' }, m.c));
        if (opened.error && !flipped) b.append(h('span', { class: 'berr' }, icon('alert-circle'), opened.error));
      }
      const wrap = h('div', { class: 'brow ' + (fromMe ? 'me' : 'them') }, b);
      if (fromMe && isLastMine) wrap.append(h('div', { class: 'status' }, 'Delivered'));
      return wrap;
    }
    // Someone else's chat
    const left = m.from === selection.a;
    const tried = ui.tried[m.id];
    const b = h('button', { class: 'bubble them cipher', type: 'button', onclick: () => {
      if (ui.tried[m.id]) delete ui.tried[m.id];
      else { try { ui.tried[m.id] = { text: model.settings.key.decrypt(m.c) }; } catch (e) { ui.tried[m.id] = { error: e.message }; } }
      update();
    } }, h('span', { class: 'b64 clamp' }, m.c));
    if (tried) b.append(tried.error
      ? h('span', { class: 'berr' }, icon('x-circle'), h('span', {}, "This key doesn't match the message. ", tried.error))
      : h('span', { class: 'berr' }, icon('alert-triangle'), h('span', {}, 'Your key turns it into “', tried.text, '”. Not the real message.')));
    else b.append(h('span', { class: 'hint' }, icon('key'), 'Tap to try my key'));
    return h('div', { class: 'brow ' + (left ? 'them' : 'me-side') }, h('div', { class: 'from' }, `${nameOf(m.from)} → ${nameOf(m.to)}`), b);
  }

  function update() {
    headerEl.replaceChildren(...header());
    const msgs = isMine
      ? store.messages.filter((m) => (m.from === me.id && m.to === selection.id) || (m.from === selection.id && m.to === me.id))
      : store.messages.filter((m) => [m.from, m.to].sort().join('|') === [selection.a, selection.b].sort().join('|'));
    if (isMine) model.markRead(selection.id);
    const atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight < 80;
    const lastMine = [...msgs].reverse().find((m) => m.from === me.id);
    const items = [];
    let lastDay = '';
    msgs.forEach((m, i) => {
      const day = dayOf(m.t);
      const gap = i > 0 && m.t - msgs[i - 1].t > 15 * 60 * 1000;
      if (day !== lastDay || gap) { items.push(h('div', { class: 'daylabel' }, h('b', {}, day), ' at ', timeOf(m.t))); lastDay = day; }
      items.push(bubbleFor(m, lastMine && lastMine.id === m.id && i === msgs.length - 1));
    });
    if (!msgs.length) items.push(h('div', { class: 'empty' }, icon(isMine ? 'send' : 'lock'),
      isMine ? `Send ${nameOf(selection.id)} the first secret. It's locked with their public key before it leaves your phone.` : 'No messages yet.'));
    list.replaceChildren(...items);
    if (atBottom || !update.done) requestAnimationFrame(() => { scroller.scrollTop = scroller.scrollHeight; });
    update.done = true;
    if (sendButton && !store.users[selection.id]) sendButton.disabled = true;
    if (composer) {
      // After End Game the chat is read-only.
      // After End Game, or if they were removed, the chat is read-only.
      const gone = store.isRemoved(selection.id);
      const closed = store.ended || gone;
      composer.querySelector('.cbar').hidden = closed;
      composer.querySelectorAll('.endednote').forEach((n) => n.remove());
      if (closed) composer.append(h('div', { class: 'endednote' }, icon(store.ended ? 'flag' : 'user-x'),
        store.ended ? 'The game has ended. Messages stay locked.' : `${nameOf(selection.id)} was removed from the class.`));
      preview.hidden = closed || !preview.childNodes.length;
    }
  }

  update();
  return { el: root, update, focus: () => textarea && textarea.focus() };
}
