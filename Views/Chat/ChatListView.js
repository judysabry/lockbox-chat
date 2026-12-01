//
//  ChatListView.js
//  LockBox
//
//  The left side of Messages: search, everyone in the class as big avatars, then every conversation.
//  My conversations show the unlocked text; other people's stay as LockBox Base64.
//

function ChatListView(model, ui, searchInput, actions) {
  const { store, me } = model;
  const people = Object.values(store.users).filter((u) => u.id !== me.id);
  const query = ui.search.trim().toLowerCase();
  const matches = (name) => !query || name.toLowerCase().includes(query);
  const nameOf = (id) => (store.users[id] ? store.users[id].name : 'Someone');

  // Group messages into conversations.
  const conversations = {};
  for (const m of store.messages) {
    const mine = m.from === me.id || m.to === me.id;
    const key = mine ? 'chat:' + (m.from === me.id ? m.to : m.from) : 'class:' + [m.from, m.to].sort().join('|');
    (conversations[key] = conversations[key] || []).push(m);
  }

  const header = h('div', { class: 'sbhead' },
    shield(), h('div', { class: 'grow' }, h('h1', {}, 'LockBox'), h('div', { class: 'sub' }, `Class ${store.code} · ${me.name}`)),
    h('span', { class: 'dot ' + (store.connection === 'on' ? 'on' : store.connection === 'error' ? 'err' : ''), title: store.connection === 'on' ? 'Connected' : 'Not connected' }),
    h('button', { class: 'gbtn circ' + (ui.selection && ui.selection.kind === 'key' ? ' active' : ''), type: 'button', 'aria-label': 'My Key', title: 'My Key', onclick: () => actions.open({ kind: 'key' }) }, icon('key')));

  const search = h('label', { class: 'search' }, icon('search'), searchInput);

  const pinned = h('div', { class: 'pinned' }, ...people.filter((u) => matches(u.name))
    .sort((a, b) => (b.online - a.online) || a.name.localeCompare(b.name))
    .map((u) => h('button', { class: 'pin', type: 'button', onclick: () => actions.open({ kind: 'chat', id: u.id }) },
      h('span', { class: 'pinav' }, avatar(u.name, 'xl'), u.online ? h('span', { class: 'online' }) : null), h('span', { class: 'pinname' }, u.name))));

  const rows = Object.entries(conversations)
    .map(([key, list]) => ({ key, list, last: list[list.length - 1] }))
    .filter(({ key }) => {
      if (key.startsWith('chat:')) return matches(nameOf(key.slice(5)));
      const [a, b] = key.slice(6).split('|');
      return matches(nameOf(a)) || matches(nameOf(b));
    })
    .sort((a, b) => (a.last.id < b.last.id ? 1 : -1))
    .map(({ key, list, last }) => {
      if (key.startsWith('chat:')) {
        const id = key.slice(5), name = nameOf(id);
        const opened = model.read(last);
        const preview = (last.from === me.id ? 'You: ' : '') + (opened.text != null ? opened.text : last.c);
        const unread = model.unreadFrom(id);
        const selected = ui.selection && ui.selection.kind === 'chat' && ui.selection.id === id;
        return h('button', { class: 'crow' + (selected ? ' selected' : ''), type: 'button', onclick: () => actions.open({ kind: 'chat', id }) },
          h('span', { class: 'unread' + (unread ? ' on' : '') }), avatar(name, 'lg'),
          h('span', { class: 'grow' }, h('span', { class: 'top-line' }, h('b', {}, name), h('span', { class: 'when' }, dayOrTime(last.t))),
            h('span', { class: 'preview' + (opened.text == null ? ' mono' : '') }, preview)));
      }
      const [a, b] = key.slice(6).split('|');
      const selected = ui.selection && ui.selection.kind === 'class' && ui.selection.a === a && ui.selection.b === b;
      return h('button', { class: 'crow' + (selected ? ' selected' : ''), type: 'button', onclick: () => actions.open({ kind: 'class', a, b }) },
        h('span', { class: 'unread' }), h('span', { class: 'pair' }, avatar(nameOf(a), 'sm'), avatar(nameOf(b), 'sm')),
        h('span', { class: 'grow' }, h('span', { class: 'top-line' }, h('b', {}, `${nameOf(a)} & ${nameOf(b)}`), h('span', { class: 'when' }, dayOrTime(last.t))),
          h('span', { class: 'preview mono' }, h('i', { 'data-lucide': 'lock', class: 'tiny' }), ' ', last.c)));
    });

  const list = h('div', { class: 'clist' }, ...(rows.length ? rows : [h('div', { class: 'empty' }, icon('messages-square'),
    people.length ? 'No messages yet. Tap someone above to send a secret.' : 'Nobody else has joined yet. Ask a classmate to scan the QR code.')]));

  return [header, search, pinned.childNodes.length ? pinned : null, list].filter(Boolean);
}

function dayOrTime(t) {
  if (!t) return '';
  return new Date(t).toDateString() === new Date().toDateString() ? timeOf(t) : dayOf(t);
}
