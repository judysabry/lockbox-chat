//
//  BoardView.js
//  LockBox
//
//  The projector: QR code to join, how to join, every message exactly as it travels (LockBox Base64),
//  and everyone's public key. Nothing here can unlock a message: the private keys are only on the phones.
//

function BoardView(store, joinURL) {
  const seen = new Set();
  let firstLoad = true;
  const status = h('span', { class: 'pill' });
  const stat = h('span', { class: 'stat' });
  const board = h('div', { class: 'form board' });
  const people = h('div', {});
  const gameButton = h('span', {});
  const gameOver = h('div', {});
  let lastStolen = 0;

  // End Game asks first, in the page (no browser pop-up), then ends it for every phone.
  function askToEnd(anchor) {
    showPopover(anchor, [
      h('b', {}, 'End the game?'),
      h('p', {}, "Every phone shows the end screen and nobody can send more messages. All messages stay locked, and you can resume if you need to."),
      h('div', { class: 'row-line', style: 'justify-content:flex-end' },
        h('button', { class: 'gbtn', type: 'button', onclick: closePopover }, 'Cancel'),
        h('button', { class: 'pbtn danger', type: 'button', onclick: () => { closePopover(); store.endGame(); } }, icon('flag'), 'End Game')),
    ], 'end-game');
  }
  function renderGame() {
    const button = store.ended
      ? h('button', { class: 'gbtn', type: 'button', onclick: () => store.resumeGame() }, icon('play'), 'Resume Game')
      : h('button', { class: 'pbtn danger', type: 'button' }, icon('flag'), 'End Game');
    if (!store.ended) button.addEventListener('click', (e) => { e.stopPropagation(); askToEnd(button); });
    gameButton.replaceChildren(button);
    gameOver.replaceChildren(store.ended ? GameOverSummary(store, () => { Device.set('lockbox-host-code', newClassCode()); location.reload(); }) : '');
    document.body.classList.toggle('ended', store.ended);
  }

  const qr = () => QRCard(joinURL, 'LockBox Class ' + store.code, 'Turn Wi-Fi off · scan to join');
  const fullScreen = () => {
    const ov = h('div', { class: 'overlay', onclick: (e) => { if (e.target === ov) ov.remove(); } },
      h('button', { class: 'gbtn circ close', type: 'button', 'aria-label': 'Close', onclick: () => ov.remove() }, icon('x')), qr());
    document.body.append(ov);
  };
  addEventListener('keydown', (e) => { if (e.key === 'Escape') document.querySelectorAll('.overlay').forEach((o) => o.remove()); });
  const card = qr();
  card.append(h('button', { class: 'corner', type: 'button', 'aria-label': 'Show full screen', onclick: fullScreen }, icon('maximize-2')));

  const root = h('div', { class: 'host' },
    h('div', { class: 'top' }, shield(), h('div', { class: 'grow' }, h('h1', {}, 'LockBox'), h('div', { class: 'sub' }, 'Class Chat · 2048-bit RSA · everyone sees every message, only the receiver can read it')),
      h('span', { class: 'pill big' }, h('span', { class: 'stat' }, 'CODE'), h('span', { class: 'code' }, store.code)), status, gameButton),
    gameOver,
    h('div', { class: 'hgrid' },
      h('div', { class: 'form' },
        h('section', { class: 'sec' }, InfoHeader('Scan to Join', 'Students scan this with their phone camera. The link has the class code inside, so there is nothing to type.'), card),
        location.protocol === 'file:' ? section(null, [cell(h('span', { class: 'redl' }, icon('alert-circle'), "Opened from your computer, so phones can't use this QR code. Open the public link instead."))]) : null,
        section(h('div', { class: 'sh' }, 'How to Join'), [
          cell(h('span', { class: 'num' }, icon('wifi-off')), h('span', {}, h('b', {}, 'Turn Wi-Fi off'), ' and use mobile data')),
          cell(h('span', { class: 'num' }, icon('scan-line')), h('span', {}, h('b', {}, 'Scan'), ' the code with the camera')),
          cell(h('span', { class: 'num' }, icon('user-round')), h('span', {}, 'Type your ', h('b', {}, 'first name'))),
          cell(h('span', { class: 'num' }, icon('send')), h('span', {}, 'Tap a classmate and ', h('b', {}, 'send a secret'))),
        ], h('a', { href: joinURL, target: '_blank', rel: 'noopener' }, 'Open a student view to test')),
        section(null, [cell(h('button', { class: 'gbtn red', type: 'button', onclick: () => { store.clearMessages(); toast('Messages cleared'); } }, 'Clear messages'),
          h('button', { class: 'gbtn', type: 'button', onclick: () => { Device.set('lockbox-host-code', newClassCode()); location.reload(); } }, 'New class'))])),
      h('div', { class: 'form' },
        h('div', { class: 'lt' }, h('h2', {}, 'Public Board'), h('div', { class: 'row-line' }, stat,
          InfoHeader('', "Every message exactly as it travels: LockBox Base64, locked with the receiver's 2048-bit public key (e, n). This laptop has no private keys, so it can't read them either.", 'c = mᵉ mod n  (lock)\nm = cᵈ mod n  (unlock)').lastChild)),
        board),
      h('div', { class: 'right' }, people)));

  function renderStatus() {
    status.replaceChildren(h('span', { class: 'dot ' + (store.connection === 'on' ? 'on' : store.connection === 'error' ? 'err' : '') }),
      store.connection === 'on' ? 'Live' : store.connection === 'error' ? "Can't reach the database" : 'Connecting…');
  }
  function renderPeople() {
    const list = Object.values(store.users).sort((a, b) => a.name.localeCompare(b.name));
    const rows = list.map((u) => {
      const stolen = store.stolen[u.id];
      const current = stolen && stolen.modulo === u.n;   // false once they made a new key
      const line = stolen
        ? h('div', { class: 'small hacked' }, current ? 'Key stolen: their messages are readable' : 'Old key stolen · now using a new key')
        : h('div', { class: 'mono small dim' }, `n = ${shortNumber(u.n)} · ${digitCount(u.n)} digits`);
      const button = stolen
        ? h('button', { class: 'gbtn sm', type: 'button', onclick: () => store.uncrack(u.id) }, 'Undo')
        : h('button', { class: 'gbtn sm red', type: 'button', onclick: (e) => {
            e.currentTarget.disabled = true; e.currentTarget.lastChild.textContent = 'Cracking…';
            store.crack(u.id);
            toast(u.online ? `Cracking ${u.name}'s key…` : `${u.name}'s key will be stolen when their phone is back online`, 'skull');
          } }, icon('skull'), h('span', {}, 'Crack'));
      return cell(avatar(u.name, 'sm'), h('div', { class: 'grow' }, h('div', { class: 'pname' }, u.name, h('span', { class: 'dot' + (u.online ? ' on' : '') })), line), button);
    });
    people.replaceChildren(section(InfoHeader(`People · ${list.length}`, "Each person's public key (e, n). Splitting a 617-digit n back into p × q would take every computer on Earth longer than the age of the universe, so maths alone can't crack it. Crack acts out what real hackers do instead: steal the private key from the phone. Then every message sent to that key can be read."),
      rows.length ? rows : [h('div', { class: 'empty' }, icon('users'), 'Nobody has joined yet.')]));
  }
  function renderBoard() {
    const msgs = store.messages;
    const keyFor = (m) => (store.stolen[m.to] && store.stolen[m.to].modulo === m.n ? store.stolen[m.to] : null);
    const readable = msgs.filter(keyFor).length;
    stat.textContent = `${msgs.length} message${msgs.length === 1 ? '' : 's'} · readable here: ${readable}`;
    stat.classList.toggle('hacked', readable > 0);
    if (!msgs.length) { board.replaceChildren(section(null, [h('div', { class: 'empty' }, icon('messages-square'), 'No messages yet. Scan the code, pick someone, and send a secret.')])); return; }
    const name = (id) => (store.users[id] ? store.users[id].name : 'Someone');
    board.replaceChildren(...msgs.slice().reverse().slice(0, 60).map((m) => {
      const s = section(null, [
        cell(avatar(name(m.from), 'sm'), h('b', {}, name(m.from)), h('span', { class: 'dim' }, '→'), avatar(name(m.to), 'sm'), h('b', {}, name(m.to)), h('span', { class: 'grow' }), h('span', { class: 'dim small' }, timeOf(m.t))),
        columnCell(h('div', { class: 'b64 big clamp' }, m.c))]);
      const key = keyFor(m);
      if (key) {
        let text; try { text = key.decrypt(m.c); } catch (e) { text = e.message; }
        s.querySelector('.group').append(columnCell(h('span', { class: 'redl' }, icon('skull'), `Hacker read this with ${name(m.to)}'s stolen key`), h('div', { class: 'hackedtext' }, text)));
      }
      if (!firstLoad && !seen.has(m.id)) s.querySelector('.group').classList.add('new');
      return s;
    }));
    msgs.forEach((m) => seen.add(m.id));
    firstLoad = false;
  }

  store.onUpdate((what) => {
    if (what === 'connection') renderStatus();
    else if (what === 'meta') renderGame();
    else if (what === 'stolen') { renderPeople(); renderBoard(); const n = Object.keys(store.stolen).length; if (n > lastStolen) toast('Key stolen! Their messages are now readable', 'skull'); lastStolen = n; }
    else { renderPeople(); renderBoard(); if (store.ended) renderGame(); }
  });
  renderStatus(); renderPeople(); renderBoard(); renderGame();
  return root;
}

/** The join QR card, in the LockBox QRCodeCard style. */
function QRCard(text, caption, subtitle) {
  const square = h('div', { class: 'qrsq' });
  const matrix = qrMatrix(text);
  if (matrix) square.innerHTML = `<svg viewBox="0 0 ${matrix.count} ${matrix.count}" role="img" aria-label="QR code to join">${qrPatternSVG(matrix)}</svg>`;
  return h('div', { class: 'qrcard' }, square, h('div', { class: 'qrcap' }, shield(), h('div', {}, h('b', {}, caption), h('span', {}, subtitle))));
}

/** The projector's end screen: what happened in the game. */
function GameOverSummary(store, onNewGame) {
  const msgs = store.messages, people = Object.values(store.users);
  const name = (id) => (store.users[id] ? store.users[id].name : 'Someone');
  const sentBy = {};
  msgs.forEach((m) => { sentBy[m.from] = (sentBy[m.from] || 0) + 1; });
  const top = Object.entries(sentBy).sort((a, b) => b[1] - a[1])[0];
  const pairs = new Set(msgs.map((m) => [m.from, m.to].sort().join('|')));
  const stat = (value, label) => h('div', { class: 'gstat' }, h('b', {}, String(value)), h('span', {}, label));
  return h('section', { class: 'gameover-banner' },
    h('div', { class: 'row-line' }, h('span', { class: 'gicon' }, icon('trophy')), h('div', { class: 'grow' }, h('h2', {}, 'Game Over'),
      h('p', {}, Object.keys(store.stolen).length
        ? 'Messages sent to stolen keys were read. Everything else is still locked: 2048-bit keys only fall when the key itself is stolen.'
        : "Every message is still locked. Nobody, not even this laptop, can read the ones that weren't sent to them.")),
      h('button', { class: 'pbtn', type: 'button', onclick: onNewGame }, icon('rotate-ccw'), 'New Game')),
    h('div', { class: 'gstats' },
      stat(people.length, people.length === 1 ? 'player' : 'players'),
      stat(msgs.length, msgs.length === 1 ? 'secret sent' : 'secrets sent'),
      stat(pairs.size, pairs.size === 1 ? 'conversation' : 'conversations'),
      stat(msgs.filter((m) => store.stolen[m.to] && store.stolen[m.to].modulo === m.n).length, 'read with stolen keys'),
      top ? stat(name(top[0]), `most secrets (${top[1]})`) : null));
}
