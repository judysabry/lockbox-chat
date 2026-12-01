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
    if (ui.selection && ui.selection.kind === 'key') { if (what === 'connection') return; return; }
    renderDetail(false);
  });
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

  renderSidebar();
  renderDetail(true);
  return root;
}
