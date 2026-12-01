//
//  BoardView.js
//  LockBox
//
//  The projector: QR code to join, how to join, every message as it travels (Base64), and the people list
//  with a Crack button that shows what a hacker could do with a small key.
//

function BoardView(store, joinURL) {
  const cracked = {};       // user id → result of crackKey
  const seen = new Set();
  let firstLoad = true;
  const status = h('span', { class: 'pill' });
  const stat = h('span', { class: 'stat' });
  const board = h('div', { class: 'form board' });
  const people = h('div', {});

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
    h('div', { class: 'top' }, shield(), h('div', { class: 'grow' }, h('h1', {}, 'LockBox'), h('div', { class: 'sub' }, 'Class Chat · everyone sees every message, only the receiver can read it')),
      h('span', { class: 'pill big' }, h('span', { class: 'stat' }, 'CODE'), h('span', { class: 'code' }, store.code)), status),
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
          InfoHeader('', "Every message exactly as it travels: LockBox Base64, locked with the receiver's public key (e, n). This laptop has no private keys, so it can't read them either.", 'c = mᵉ mod n  (lock)\nm = cᵈ mod n  (unlock)').lastChild)),
        board),
      h('div', { class: 'right' }, people)));

  function renderStatus() {
    status.replaceChildren(h('span', { class: 'dot ' + (store.connection === 'on' ? 'on' : store.connection === 'error' ? 'err' : '') }),
      store.connection === 'on' ? 'Live' : store.connection === 'error' ? "Can't reach the database" : 'Connecting…');
  }
  const crackedFor = (id, n) => (cracked[id] && cracked[id].key.modulo === n ? cracked[id] : null);
  function renderPeople() {
    const list = Object.values(store.users).sort((a, b) => a.name.localeCompare(b.name));
    const rows = list.map((u) => {
      const c = crackedFor(u.id, u.n);
      return cell(avatar(u.name, 'sm'),
        h('div', { class: 'grow' }, h('div', { class: 'pname' }, u.name, h('span', { class: 'dot' + (u.online ? ' on' : '') })),
          h('div', { class: 'mono small ' + (c ? 'hacked' : 'dim') }, c ? `n = ${c.p} × ${c.q}` : `n = ${u.n}`)),
        c ? h('button', { class: 'gbtn sm', type: 'button', onclick: () => { delete cracked[u.id]; renderPeople(); renderBoard(); } }, 'Undo')
          : h('button', { class: 'gbtn sm red', type: 'button', onclick: (ev) => {
            const b = ev.currentTarget; b.disabled = true; b.textContent = 'Cracking…';
            setTimeout(() => {
              const r = crackKey(new PublicKey(u.e, u.n));
              if (r) { cracked[u.id] = r; toast(`Cracked ${u.name}'s key in ${r.steps.toLocaleString()} steps`, 'skull'); }
              renderPeople(); renderBoard();
            }, 30);
          } }, icon('skull'), 'Crack'));
    });
    people.replaceChildren(section(InfoHeader(`People · ${list.length}`, "Each person's public key. n = p × q is public; p and q are secret. Crack splits n back into p × q (Pollard's rho), then works out the private key d. LockBox keys use 32-bit primes, so this takes a moment. Real RSA keys are about 617 digits long."),
      rows.length ? rows : [h('div', { class: 'empty' }, icon('users'), 'Nobody has joined yet.')]));
  }
  function renderBoard() {
    const msgs = store.messages;
    const readable = msgs.filter((m) => crackedFor(m.to, m.n)).length;
    stat.textContent = `${msgs.length} message${msgs.length === 1 ? '' : 's'} · readable here: ${readable}`;
    stat.classList.toggle('hacked', readable > 0);
    if (!msgs.length) { board.replaceChildren(section(null, [h('div', { class: 'empty' }, icon('messages-square'), 'No messages yet. Scan the code, pick someone, and send a secret.')])); return; }
    const name = (id) => (store.users[id] ? store.users[id].name : 'Someone');
    board.replaceChildren(...msgs.slice().reverse().slice(0, 80).map((m) => {
      const c = crackedFor(m.to, m.n);
      const cells = [cell(avatar(name(m.from), 'sm'), h('b', {}, name(m.from)), h('span', { class: 'dim' }, '→'), avatar(name(m.to), 'sm'), h('b', {}, name(m.to)), h('span', { class: 'grow' }), h('span', { class: 'dim small' }, timeOf(m.t))),
        columnCell(h('div', { class: 'b64 big' }, m.c))];
      if (c) {
        let text; try { text = c.key.decrypt(m.c); } catch (e) { text = e.message; }
        cells.push(columnCell(h('span', { class: 'redl' }, icon('skull'), 'Hacker read this'), h('div', { class: 'hackedtext' }, text)));
      }
      const s = section(null, cells);
      if (!firstLoad && !seen.has(m.id)) s.querySelector('.group').classList.add('new');
      return s;
    }));
    msgs.forEach((m) => seen.add(m.id));
    firstLoad = false;
  }

  store.onUpdate((what) => { if (what === 'connection') renderStatus(); else { renderPeople(); renderBoard(); } });
  renderStatus(); renderPeople(); renderBoard();
  return root;
}

/** The join QR card, in the LockBox QRCodeCard style. */
function QRCard(text, caption, subtitle) {
  const square = h('div', { class: 'qrsq' });
  const matrix = qrMatrix(text);
  if (matrix) square.innerHTML = `<svg viewBox="0 0 ${matrix.count} ${matrix.count}" role="img" aria-label="QR code to join">${qrPatternSVG(matrix)}</svg>`;
  return h('div', { class: 'qrcard' }, square, h('div', { class: 'qrcap' }, shield(), h('div', {}, h('b', {}, caption), h('span', {}, subtitle))));
}
