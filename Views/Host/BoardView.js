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
    const all = Object.values(store.users).sort((a, b) => a.name.localeCompare(b.name));
    const inClass = all.filter((u) => !store.isRemoved(u.id));
    const out = all.filter((u) => store.isRemoved(u.id));
    const rows = inClass.map((u) => {
      const remove = h('button', { class: 'gbtn sm red', type: 'button', 'aria-label': `Remove ${u.name}` }, icon('user-x'), h('span', {}, 'Remove'));
      remove.addEventListener('click', (e) => {
        e.stopPropagation();
        showPopover(remove, [
          h('b', {}, `Remove ${u.name}?`),
          h('p', {}, `${u.name}'s phone shows "You were removed" and can't send or receive any more. Their old messages stay on the board, still locked.`),
          h('div', { class: 'row-line', style: 'justify-content:flex-end' },
            h('button', { class: 'gbtn', type: 'button', onclick: closePopover }, 'Cancel'),
            h('button', { class: 'pbtn danger', type: 'button', onclick: () => { closePopover(); store.removePerson(u.id); toast(`${u.name} was removed`, 'user-x'); } }, 'Remove')),
        ], 'remove-' + u.id);
      });
      return cell(avatar(u.name, 'sm'), h('div', { class: 'grow' }, h('div', { class: 'pname' }, u.name, h('span', { class: 'dot' + (u.online ? ' on' : '') })),
        h('div', { class: 'small dim', title: `n = ${u.n}` }, `${digitCount(u.n)}-digit public key`)), remove);
    });
    const sections = [section(InfoHeader(`People · ${inClass.length}`, "Each person's public key (e, n). n = p × q is public, but p and q are two secret 1024-bit primes. Splitting a 617-digit n back into p × q would take every computer on Earth longer than the age of the universe, so the private key d stays safe. Remove takes someone out of the class."),
      rows.length ? rows : [h('div', { class: 'empty' }, icon('users'), 'Nobody has joined yet.')])];
    if (out.length) sections.push(section(h('div', { class: 'sh' }, `Removed · ${out.length}`), out.map((u) => cell(avatar(u.name, 'sm'),
      h('div', { class: 'grow dim' }, u.name), h('button', { class: 'gbtn sm', type: 'button', onclick: () => { store.letBackIn(u.id); toast(`${u.name} can rejoin`, 'user-check'); } }, 'Let back in')))));
    people.replaceChildren(h('div', { class: 'form' }, ...sections));
  }
  function renderBoard() {
    const msgs = store.messages;
    stat.textContent = `${msgs.length} message${msgs.length === 1 ? '' : 's'} · readable here: 0`;
    if (!msgs.length) { board.replaceChildren(section(null, [h('div', { class: 'empty' }, icon('messages-square'), 'No messages yet. Scan the code, pick someone, and send a secret.')])); return; }
    const name = (id) => (store.users[id] ? store.users[id].name : 'Someone');
    board.replaceChildren(...msgs.slice().reverse().slice(0, 60).map((m) => {
      const s = section(null, [
        cell(avatar(name(m.from), 'sm'), h('b', {}, name(m.from)), h('span', { class: 'dim' }, '→'), avatar(name(m.to), 'sm'), h('b', {}, name(m.to)), h('span', { class: 'grow' }), h('span', { class: 'dim small' }, timeOf(m.t))),
        columnCell(h('div', { class: 'b64 big clamp' }, m.c))]);
      if (!firstLoad && !seen.has(m.id)) s.querySelector('.group').classList.add('new');
      return s;
    }));
    msgs.forEach((m) => seen.add(m.id));
    firstLoad = false;
  }

  store.onUpdate((what) => {
    if (what === 'connection') renderStatus();
    else if (what === 'meta') renderGame();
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
  const msgs = store.messages, people = store.activeUsers;
  const name = (id) => (store.users[id] ? store.users[id].name : 'Someone');
  const sentBy = {};
  msgs.forEach((m) => { sentBy[m.from] = (sentBy[m.from] || 0) + 1; });
  const top = Object.entries(sentBy).sort((a, b) => b[1] - a[1])[0];
  const pairs = new Set(msgs.map((m) => [m.from, m.to].sort().join('|')));
  const stat = (value, label) => h('div', { class: 'gstat' }, h('b', {}, String(value)), h('span', {}, label));
  return h('section', { class: 'gameover-banner' },
    h('div', { class: 'row-line' }, h('span', { class: 'gicon' }, icon('trophy')), h('div', { class: 'grow' }, h('h2', {}, 'Game Over'),
      h('p', {}, "Every message is still locked. Nobody, not even this laptop, can read the ones that weren't sent to them.")),
      h('button', { class: 'pbtn', type: 'button', onclick: onNewGame }, icon('rotate-ccw'), 'New Game')),
    h('div', { class: 'gstats' },
      stat(people.length, people.length === 1 ? 'player' : 'players'),
      stat(msgs.length, msgs.length === 1 ? 'secret sent' : 'secrets sent'),
      stat(pairs.size, pairs.size === 1 ? 'conversation' : 'conversations'),
      stat(0, 'read by anyone else'),
      top ? stat(name(top[0]), `most secrets (${top[1]})`) : null));
}
