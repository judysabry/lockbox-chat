//
//  UI.js
//  LockBox
//
//  Small building blocks shared by every screen.
//

/** Makes an element: h('div', { class: 'x', onclick: fn }, 'text', child). Text is always safe text, never HTML. */
function h(tag, attrs, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs || {})) {
    if (v === false || v == null) continue;
    if (k === 'class') el.className = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v);
    else el.setAttribute(k, v === true ? '' : v);
  }
  for (const c of children.flat()) {
    if (c == null || c === false) continue;
    el.append(c instanceof Node ? c : String(c));
  }
  return el;
}

/** An icon (lucide), e.g. icon('lock'). Drawn automatically after it's added to the page. */
const icon = (name) => h('i', { 'data-lucide': name });
let iconsQueued = false;
new MutationObserver(() => {
  if (iconsQueued || !window.lucide) return;
  iconsQueued = true;
  requestAnimationFrame(() => { iconsQueued = false; try { lucide.createIcons(); } catch (e) { /* ignore */ } });
}).observe(document.documentElement, { childList: true, subtree: true });

/** lock.shield.fill */
const SHIELD_SVG = '<path d="M32 3 55 11.5v17.8c0 14.6-9.6 26-23 31.7C18.6 55.3 9 43.9 9 29.3V11.5Z" fill="currentColor"/><rect x="21.5" y="29" width="21" height="15.5" rx="3.6" fill="var(--cut)"/><path d="M26 29.6v-4.3a6 6 0 0 1 12 0v4.3" fill="none" stroke="var(--cut)" stroke-width="3.6" stroke-linecap="round"/><circle cx="32" cy="36.4" r="2.3" fill="currentColor"/>';
function shield(cls = '') {
  const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
  s.setAttribute('viewBox', '0 0 64 64');
  s.setAttribute('class', 'shield ' + cls);
  s.setAttribute('aria-hidden', 'true');
  s.innerHTML = SHIELD_SVG;
  return s;
}

/** Initials in a coloured circle, like Messages. */
function avatar(name, size = '') {
  let hue = 0;
  for (const c of String(name)) hue = (hue * 31 + c.codePointAt(0)) % 360;
  const letters = String(name).trim().split(/\s+/).map((w) => Array.from(w)[0] || '').join('').slice(0, 2).toUpperCase() || '?';
  return h('span', { class: 'avatar ' + size, style: `--hue:${hue}` }, letters);
}

function toast(text, iconName = 'check-circle-2', onClick) {
  document.querySelectorAll('.toast').forEach((t) => t.remove());
  const t = h('div', { class: 'toast', role: 'status', onclick: () => { t.remove(); onClick && onClick(); } }, icon(iconName), text);
  document.body.append(t);
  setTimeout(() => t.remove(), 3500);
}

/** 24047424…09213827, so a 617-digit number fits on one line. */
function shortNumber(n) {
  const s = n.toString();
  return s.length > 16 ? `${s.slice(0, 8)}…${s.slice(-8)}` : s;
}

const timeOf = (t) => (t ? new Date(t).toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) : '');
function dayOf(t) {
  if (!t) return '';
  const d = new Date(t), today = new Date();
  if (d.toDateString() === today.toDateString()) return 'Today';
  return d.toLocaleDateString([], { weekday: 'short', month: 'short', day: 'numeric' });
}
const randomID = (n = 12) => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => 'abcdefghijkmnpqrstuvwxyz23456789'[b % 32]).join('');
const newClassCode = () => Array.from(crypto.getRandomValues(new Uint8Array(5)), (b) => 'ABCDEFGHJKLMNPQRSTUVWXYZ'[b % 24]).join('');

/** A Form section: header, a rounded group of cells, optional footer. */
function section(header, cells, footer) {
  return h('section', { class: 'sec' }, header || null, h('div', { class: 'group' }, ...cells), footer ? h('div', { class: 'foot' }, footer) : null);
}
const cell = (...k) => h('div', { class: 'cell' }, ...k);
const columnCell = (...k) => h('div', { class: 'cell col' }, ...k);
const labeledContent = (label, value) => h('div', { class: 'cell lc' }, h('span', {}, label), h('span', { class: 'v' }, String(value)));

/** One popover at a time; a click anywhere else closes it. */
let openPopover = null;
function closePopover() { if (openPopover) { openPopover.remove(); openPopover = null; } }
document.addEventListener('click', (e) => { if (openPopover && !openPopover.contains(e.target)) closePopover(); });
addEventListener('resize', closePopover);
function showPopover(anchor, content, id) {
  const mine = openPopover && openPopover.dataset.for === id;
  closePopover();
  if (mine) return;
  const p = h('div', { class: 'pop', role: 'dialog', 'data-for': id }, ...content);
  document.body.append(p);
  openPopover = p;
  const r = anchor.getBoundingClientRect(), w = p.offsetWidth;
  p.style.left = Math.max(12, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 12)) + scrollX + 'px';
  const below = r.bottom + 8;
  p.style.top = (below + p.offsetHeight > innerHeight - 12 ? Math.max(12, r.top - p.offsetHeight - 8) : below) + scrollY + 'px';
}
