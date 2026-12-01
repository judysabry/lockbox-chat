//
//  ChatStore.js
//  LockBox
//
//  The class chat backend. People and messages live in a Firebase Realtime Database:
//    rooms/<CODE>/meta                 { created, ended }  ← ended is set by End Game
//    rooms/<CODE>/users/<id>          { name, e, n, online }   ← public keys only
//    rooms/<CODE>/msgs/<id>           { from, to, c, e, n, t } ← c is LockBox Base64, never plain text
//    rooms/<CODE>/crack/<id>          set by the teacher's Crack button
//    rooms/<CODE>/stolen/<id>         { d, n } ← only after a Crack: the phone hands over its private key
//  Otherwise private keys never leave the phone: see Device below.
//

const DEFAULT_DB = 'https://euler-chat-default-rtdb.firebaseio.com';
const DB_PATTERN = /^https:\/\/[a-z0-9-]+(\.[a-z0-9-]+)*\.(firebaseio\.com|firebasedatabase\.app)\/?$/i;

class ChatStore {
  static database(url) {
    if (!ChatStore._db) {
      firebase.initializeApp({ databaseURL: url });
      ChatStore._db = firebase.database();
    }
    return ChatStore._db;
  }

  constructor(code, databaseURL = DEFAULT_DB) {
    this.code = code;
    this.ref = ChatStore.database(databaseURL).ref('rooms/' + code);
    this.users = {};
    this.messages = [];
    this.meta = {};
    this.stolen = {};
    this.connection = 'connecting';
    this.listeners = new Set();
  }

  onUpdate(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); }
  notify(what) { this.listeners.forEach((fn) => fn(what)); }

  /** 'connecting' → 'on', or 'error' if Google's database can't be reached within 12 seconds. */
  watchConnection() {
    let ever = false;
    ChatStore._db.ref('.info/connected').on('value', (s) => {
      if (s.val()) ever = true;
      this.connection = s.val() ? 'on' : (ever ? 'connecting' : this.connection);
      this.notify('connection');
    });
    setTimeout(() => { if (!ever) { this.connection = 'error'; this.notify('connection'); } }, 12000);
  }

  createRoom() { return this.ref.child('meta').update({ created: firebase.database.ServerValue.TIMESTAMP }); }
  async exists() { return (await this.ref.child('meta').once('value')).exists(); }

  /** Starts live updates of people and messages. */
  subscribe() {
    this.ref.child('meta').on('value', (s) => { this.meta = s.val() || {}; this.notify('meta'); });
    this.ref.child('stolen').on('value', (s) => {
      this.stolen = {};
      for (const [id, k] of Object.entries(s.val() || {})) {
        const d = ChatStore.big(k && k.d), n = ChatStore.big(k && k.n);
        if (d && n) this.stolen[id] = new DecryptionKey(d, n);
      }
      this.notify('stolen');
    });
    this.ref.child('users').on('value', (s) => { this.users = ChatStore.parseUsers(s.val()); this.notify('users'); },
      () => { this.connection = 'error'; this.notify('connection'); });
    this.ref.child('msgs').limitToLast(500).on('value', (s) => { this.messages = ChatStore.parseMessages(s.val()); this.notify('messages'); });
  }

  /** Shares my name and public key (e, n) with the class. */
  join(me, publicKey) {
    const ref = this.ref.child('users/' + me.id);
    ref.set({ name: me.name, e: String(publicKey.encryption), n: String(publicKey.modulo), online: true });
    ref.child('online').onDisconnect().set(false);
    ChatStore._db.ref('.info/connected').on('value', (s) => { if (s.val()) ref.child('online').set(true); });
  }

  updatePublicKey(id, publicKey) {
    return this.ref.child('users/' + id).update({ e: String(publicKey.encryption), n: String(publicKey.modulo) });
  }

  /** Locks the text with the receiver's public key (LockBox PublicKey.encrypt), then sends only the Base64. */
  send(fromId, to, text) {
    if (this.ended) throw new Error('The game has ended, so no more messages can be sent.');
    const publicKey = new PublicKey(to.e, to.n);
    const c = publicKey.encrypt(text);
    const ref = this.ref.child('msgs').push();
    Device.rememberSent(ref.key, text);
    ref.set({ from: fromId, to: to.id, c, e: String(to.e), n: String(to.n), t: firebase.database.ServerValue.TIMESTAMP });
    return ref.key;
  }

  clearMessages() { return this.ref.child('msgs').remove(); }

  /** End Game: every phone shows the end screen and stops sending. Messages stay as they are (locked). */
  /**
   * Crack (a classroom demo). A 2048-bit key can't be cracked with maths, so this acts out the real-world
   * attack instead: the key is stolen from the phone. The teacher's Crack makes that phone hand over its private key.
   */
  crack(id) { return this.ref.child('crack/' + id).set(firebase.database.ServerValue.TIMESTAMP); }
  uncrack(id) { this.ref.child('crack/' + id).remove(); return this.ref.child('stolen/' + id).remove(); }
  watchCrack(id, fn) { this.ref.child('crack/' + id).on('value', (s) => fn(s.val())); }
  handOverKey(id, decryptionKey) {
    return this.ref.child('stolen/' + id).set({ d: String(decryptionKey.decryption), n: String(decryptionKey.modulo) });
  }

  get ended() { return !!this.meta.ended; }
  endGame() { return this.ref.child('meta/ended').set(firebase.database.ServerValue.TIMESTAMP); }
  resumeGame() { return this.ref.child('meta/ended').remove(); }

  static parseUsers(value) {
    const out = {};
    for (const [id, u] of Object.entries(value || {})) {
      const e = ChatStore.big(u && u.e), n = ChatStore.big(u && u.n);
      if (!e || !n) continue;
      out[id] = { id, name: String(u.name || '').slice(0, 24) || 'Someone', e, n, online: !!u.online };
    }
    return out;
  }
  static parseMessages(value) {
    return Object.entries(value || {}).map(([id, m]) => ({
      id, from: String((m && m.from) || ''), to: String((m && m.to) || ''), t: Number(m && m.t) || 0,
      c: String((m && m.c) || '').slice(0, 6000), e: ChatStore.big(m && m.e), n: ChatStore.big(m && m.n),
    })).filter((m) => m.c && m.n).sort((a, b) => (a.id < b.id ? -1 : 1));
  }
  static big(v) { try { const x = BigInt(String(v)); return x > 0n ? x : null; } catch (e) { return null; } }
}

/** What stays on this phone only: my private keys and the messages I typed. */
const Device = {
  get(k) { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } },
  set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) { /* private window */ } },

  /** Every private key this phone has had, by n, so older messages still open after a new key. */
  keyring() { return Device.get('lockbox-keyring') || {}; },
  rememberKey(settings) {
    if (!settings.key.isConfigured) return;
    const ring = Device.keyring();
    ring[String(settings.modulo)] = String(settings.decryptionExponent);
    Device.set('lockbox-keyring', ring);
  },
  privateKeyFor(n) { const d = Device.keyring()[String(n)]; return d ? new DecryptionKey(BigInt(d), n) : null; },

  /** A sent message is locked with the other person's key, so I keep my own copy to show it. */
  rememberSent(id, text) { const s = Device.get('lockbox-sent') || {}; s[id] = text; Device.set('lockbox-sent', s); },
  sentText(id) { const s = Device.get('lockbox-sent') || {}; return s[id] ?? null; },
};
