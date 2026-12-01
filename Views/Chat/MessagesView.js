//
//  MessagesView.js
//  LockBox
//
//  The student's app: chat list on the left, the open conversation (or My Key) on the right.
//  On a phone the two sides become two screens.
//

function MessagesView(model) {
  const { store, me, settings } = model;
  const ui = { selection: null, search: '', drafts: {}, flipped: new Set(), tried: {}, showEncrypted: false, keyState: {} };
  const root = h('div', { class: 'messages' });
  const sidebar = h('aside', { class: 'sidebar' });
  const detail = h('main', { class: 'detail' });
  root.append(sidebar, detail);

  const searchInput = h('input', { type: 'search', placeholder: 'Search', 'aria-label': 'Search' });
  searchInput.addEventListener('input', () => { ui.search = searchInput.value; renderSidebar(); });

  let current = null; // { key, view }
  const actions = {
    open(selection) {
      closePopover();
      ui.selection = selection;
      renderDetail(true);   // first, so opening a chat marks it read
      renderSidebar();
    },
  };

  function renderSidebar() {
    sidebar.replaceChildren(...ChatListView(model, ui, searchInput, actions));
  }

  function renderDetail(forceNew) {
    const sel = ui.selection;
    root.classList.toggle('open', !!sel);
    const key = sel ? JSON.stringify(sel) : 'none';
    if (!forceNew && current && current.key === key && current.view && current.view.update) { current.view.update(); return; }
    if (!sel) {
      current = { key };
      detail.replaceChildren(h('div', { class: 'placeholder' }, shield(), h('p', {}, 'Pick someone to send a secret'),
        h('span', {}, 'Every message is locked with LockBox RSA. Other people’s chats stay locked.')));
      return;
    }
    if (sel.kind === 'key') {
      const rerender = () => { renderDetail(true); };
      current = { key, view: { update: rerender } };
      detail.replaceChildren(h('div', { class: 'keypane' },
        h('div', { class: 'chead plain' }, h('button', { class: 'gbtn circ back', type: 'button', 'aria-label': 'Back', onclick: () => actions.open(null) }, icon('chevron-left')),
          h('div', { class: 'cwho' }, h('span', { class: 'namepill static' }, 'My Key'))),
        h('div', { class: 'page' }, h('div', { class: 'hero' }, shield(), h('h1', {}, 'LockBox'), h('p', {}, 'Key Creation')), KeysView(settings, ui.keyState, rerender))));
      return;
    }
    const view = ConversationView(model, ui, sel, actions);
    current = { key, view };
    detail.replaceChildren(view.el);
    if (matchMedia('(min-width: 761px)').matches) view.focus();
  }

  store.onUpdate((what) => {
    renderSidebar();
    if (what === 'meta') showGameOver();
    if (ui.selection && ui.selection.kind === 'key') return;
    renderDetail(false);
  });

  // End Game: show the end screen once; "See my chats" closes it, but sending stays off.
  let gameOverShown = false;
  function showGameOver() {
    document.body.classList.toggle('ended', store.ended);
    if (!store.ended) { gameOverShown = false; document.querySelectorAll('.gameover').forEach((g) => g.remove()); return; }
    if (gameOverShown) return;
    gameOverShown = true;
    closePopover();
    const overlay = GameOverView(model, () => overlay.remove());
    document.body.append(overlay);
  }
  // A new secret for me while I'm looking elsewhere
  let known = null;
  store.onUpdate((what) => {
    if (what !== 'messages') return;
    const mine = store.messages.filter((m) => m.to === me.id);
    if (known) {
      const fresh = mine.filter((m) => !known.has(m.id));
      const last = fresh[fresh.length - 1];
      if (last && !(ui.selection && ui.selection.kind === 'chat' && ui.selection.id === last.from)) {
        toast(`New secret from ${store.users[last.from] ? store.users[last.from].name : 'someone'}`, 'lock', () => actions.open({ kind: 'chat', id: last.from }));
        try { navigator.vibrate && navigator.vibrate(60); } catch (e) { /* not supported */ }
      }
    }
    known = new Set(mine.map((m) => m.id));
  });

  // Removed by the teacher: a screen that can't be closed. If the teacher lets me back in, it goes away.
  store.watchRemoved(me.id, (removed) => {
    document.querySelectorAll('.removed-screen').forEach((o) => o.remove());
    if (!removed) return;
    closePopover();
    try { navigator.vibrate && navigator.vibrate(200); } catch (e) { /* not supported */ }
    document.body.append(RemovedView(store.code));
  });

  renderSidebar();
  renderDetail(true);
  return root;
}

/** A student's end screen. */
function GameOverView(model, onClose) {
  const { store, me } = model;
  const sent = store.messages.filter((m) => m.from === me.id).length;
  const got = store.messages.filter((m) => m.to === me.id).length;
  const friends = new Set(store.messages.filter((m) => m.from === me.id || m.to === me.id).map((m) => (m.from === me.id ? m.to : m.from))).size;
  const stat = (value, label) => h('div', { class: 'gstat' }, h('b', {}, String(value)), h('span', {}, label));
  return h('div', { class: 'gameover', role: 'dialog', 'aria-label': 'Game over' },
    h('div', { class: 'gcard' },
      shield(),
      h('h1', {}, 'Game Over'),
      h('p', { class: 'dim' }, 'Your teacher ended the game.'),
      h('div', { class: 'gstats' }, stat(sent, 'secrets you sent'), stat(got, 'secrets you got'), stat(friends, friends === 1 ? 'person you talked to' : 'people you talked to'), stat(store.messages.length, 'in the whole class')),
      h('p', { class: 'gnote' }, icon('lock'), h('span', {}, 'Every message is still locked with 2048-bit RSA. Only your phone has your private key, so only you could read what was sent to you.')),
      h('button', { class: 'pbtn wide', type: 'button', onclick: onClose }, 'See My Chats')));
}

/** Shown on a phone the teacher removed from the class. */
function RemovedView(classCode) {
  return h('div', { class: 'gameover removed-screen', role: 'alertdialog', 'aria-label': 'You were removed' },
    h('div', { class: 'gcard' },
      h('span', { class: 'bigicon' }, icon('user-x')),
      h('h1', {}, 'You were removed'),
      h('p', { class: 'dim' }, `Your teacher removed you from class ${classCode}. You can't send or receive messages any more.`),
      h('p', { class: 'gnote' }, icon('lock'), h('span', {}, 'Your private key stays on this phone, so messages that were sent to you are still yours alone.'))));
}
