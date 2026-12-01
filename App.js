//
//  App.js
//  LockBox
//
//  Like LockBoxApp.swift: decides which screen to show.
//    ?host=1        → the projector board (BoardView)
//    ?room=ABCDE    → a student's phone (JoinView, then MessagesView)
//    nothing        → a start page with both
//

(function main() {
  const app = document.getElementById('app');
  const params = new URLSearchParams(location.search);
  const room = (params.get('room') || '').toUpperCase().replace(/[^A-Z]/g, '');
  const dbParam = params.get('db');
  const databaseURL = (dbParam && DB_PATTERN.test(dbParam) ? dbParam : DEFAULT_DB).replace(/\/$/, '');

  if (typeof firebase === 'undefined' || typeof QRCode === 'undefined') {
    app.append(h('div', { class: 'page' }, h('div', { class: 'hero' }, shield(), h('h1', {}, 'LockBox')),
      section(null, [cell(h('span', { class: 'redl' }, icon('wifi-off'), "Couldn't load. Turn Wi-Fi off, use mobile data, and reload."))])));
    return;
  }

  if (params.has('host')) return startProjector();
  if (room) return startStudent();
  return startPage();

  function startPage() {
    const input = h('input', { placeholder: 'Class code, e.g. KQZTM', maxlength: '5', autocomplete: 'off', autocapitalize: 'characters', class: 'mono codeinput', 'aria-label': 'Class code' });
    const go = () => { const c = input.value.toUpperCase().replace(/[^A-Z]/g, ''); if (c.length === 5) location.search = '?room=' + c; };
    input.addEventListener('keydown', (e) => { if (e.key === 'Enter') go(); });
    app.append(h('div', { class: 'page' }, h('div', { class: 'hero' }, shield(), h('h1', {}, 'LockBox'), h('p', {}, 'Class Chat')),
      section(InfoHeader('Join a Class', 'Scan the QR code on the projector, or type the 5-letter class code.'), [cell(input), StepNavigation({ next: go, nextTitle: 'Join' })]),
      section(h('div', { class: 'sh' }, "I'm the Teacher"), [
        cell(h('span', {}, "Open the class board on the projector laptop. Connect the laptop to your phone's hotspot; students use mobile data.")),
        cell(h('a', { class: 'pbtn wide', href: '?host=1' }, 'Start Class Board', icon('arrow-right')))])));
  }

  function startProjector() {
    let code = (params.get('code') || '').toUpperCase().replace(/[^A-Z]/g, '');
    if (code.length === 5) Device.set('lockbox-host-code', code);
    else code = Device.get('lockbox-host-code');
    if (!code) { code = newClassCode(); Device.set('lockbox-host-code', code); }
    const store = new ChatStore(code, databaseURL);
    store.createRoom();
    store.watchConnection();
    store.subscribe();
    const joinURL = location.origin + location.pathname + '?room=' + code + (databaseURL !== DEFAULT_DB ? '&db=' + encodeURIComponent(databaseURL) : '');
    document.body.classList.add('projector');
    app.append(BoardView(store, joinURL));
  }

  function startStudent() {
    // My LockBox key: saved on this phone, or a fresh one from Settings.generateKey.
    // A real-size key: two 1024-bit primes, so n is 2048 bits (about 617 digits).
    const settings = Settings.load(Device.get('lockbox-key'));
    const needsKey = !Device.get('lockbox-key') || !settings.key.isConfigured || !settings.isFullSize;
    const keyReady = (needsKey ? settings.generateKeyAsync() : Promise.resolve()).then(() => {
      Device.set('lockbox-key', settings.toJSON());
      Device.rememberKey(settings);
    });

    const meKey = 'lockbox-me-' + room;
    let me = Device.get(meKey);
    if (me && me.name) {
      if (!needsKey) return openChat();
      app.append(KeyLoadingView());
      keyReady.then(() => { app.replaceChildren(); openChat(); });
      return;
    }
    app.append(JoinView(room, settings, keyReady, (name) => {
      me = { id: randomID(), name };
      Device.set(meKey, me);
      app.replaceChildren();
      openChat();
    }));

    function openChat() {
      const store = new ChatStore(room, databaseURL);
      const readKey = 'lockbox-read-' + room;
      const readUpTo = Device.get(readKey) || {};
      const opened = new Map(); // message id → result, since unlocking with a 2048-bit key takes a moment
      const model = {
        store, me, settings,
        /** What I can see of a message: my sent copy, my decrypted message, or an error. */
        read(m) {
          if (m.from === me.id) {
            const t = Device.sentText(m.id);
            return t != null ? { text: t } : { error: 'Sent from another device, so only the receiver can read it.' };
          }
          if (m.to === me.id) {
            if (opened.has(m.id)) return opened.get(m.id);
            const key = Device.privateKeyFor(m.n);
            let result;
            if (!key) result = { error: 'Locked with a key that is no longer on this phone.' };
            else { try { result = { text: key.decrypt(m.c) }; } catch (e) { result = { error: e.message }; } }
            opened.set(m.id, result);
            return result;
          }
          return {};
        },
        unreadFrom(id) { const last = readUpTo[id] || ''; return store.messages.filter((m) => m.from === id && m.to === me.id && m.id > last).length; },
        markRead(id) {
          const mine = store.messages.filter((m) => m.from === id && m.to === me.id);
          if (mine.length && readUpTo[id] !== mine[mine.length - 1].id) { readUpTo[id] = mine[mine.length - 1].id; Device.set(readKey, readUpTo); }
        },
      };

      // When the key changes in My Key, save it and share the new public key with the class.
      let timer = 0;
      settings.onChange = () => {
        Device.set('lockbox-key', settings.toJSON());
        Device.rememberKey(settings);
        clearTimeout(timer);
        timer = setTimeout(() => { if (settings.key.isConfigured) store.updatePublicKey(me.id, settings.key.publicKey); }, 400);
      };

      store.watchConnection();
      store.exists().then((ok) => {
        if (!ok) {
          app.replaceChildren(h('div', { class: 'page' }, h('div', { class: 'hero' }, shield(), h('h1', {}, 'LockBox')),
            section(null, [cell(h('span', { class: 'redl' }, icon('alert-circle'), `Can't find class ${room}. Scan the QR code on the projector again.`))])));
          return;
        }
        store.join(me, settings.key.publicKey);
        store.subscribe();
      }).catch(() => toast("Can't reach the class. Turn Wi-Fi off and use mobile data.", 'wifi-off'));
      document.body.classList.add('chat');
      app.replaceChildren(MessagesView(model));
    }
  }
})();
