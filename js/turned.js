// js/turned.js: menus and sliders while the game is drawn turned (view.js: a phone locked to portrait).
// The browser draws a <select>'s list itself, upright on the SCREEN, so in the turned game it lay on its side: while
// turned, a tap on a select opens the list drawn here instead. The sliders are moved here too: a finger on one also
// scrolled the window it is in, and that kept the slider from following. And typing: the phone's keyboard comes up
// upright, so a tap on a text field opens an upright page to type in (openType).

import { View } from './view.js';
import { t } from './i18n.js';

// a screen rectangle -> the same in game coordinates
export function gameRect(r) {
  const a = View.toView(r.left, r.top), b = View.toView(r.right, r.bottom);
  return { left: Math.min(a.x, b.x), top: Math.min(a.y, b.y), right: Math.max(a.x, b.x), bottom: Math.max(a.y, b.y) };
}
// where the list goes: below the select if there is room for it (or more than above), never off the game area
export function placeMenu(r, w, h, vw, vh) {
  const M = 6, below = vh - M - (r.bottom + 4), above = r.top - 4 - M;
  const down = h <= below || below >= above, max = Math.max(60, down ? below : above), high = Math.min(h, max);
  return { left: Math.max(M, Math.min(vw - M - w, r.left)), top: down ? r.bottom + 4 : r.top - 4 - high, max };
}
// the value of a slider for a finger at x (game coordinates)
export const sliderValue = (r, x, min, max) => min + Math.max(0, Math.min(1, (x - r.left) / Math.max(1, r.right - r.left))) * (max - min);

let menu = null;
export function closeMenu() { if (menu) { menu.remove(); menu = null; } }
function openMenu(sel) {
  closeMenu();
  const doc = sel.ownerDocument, host = sel.closest('#hangar') || doc.getElementById('app');
  menu = doc.createElement('div');
  menu.className = 'tMenu';
  menu.onclick = closeMenu;                              // (beside the list: just close it)
  const list = doc.createElement('div');
  list.className = 'tList';
  let picked = null;
  for (const o of sel.options) {
    if (o.hidden || o.disabled) continue;
    const b = doc.createElement('button');
    b.className = 'tOpt' + (o.selected ? ' on' : '');
    b.textContent = o.textContent;
    b.onclick = e => {
      e.stopPropagation();
      const other = !o.selected;
      closeMenu();
      if (other) { sel.value = o.value; sel.dispatchEvent(new Event('change', { bubbles: true })); }
    };
    if (o.selected) picked = b;
    list.appendChild(b);
  }
  menu.appendChild(list);
  host.appendChild(menu);
  const r = gameRect(sel.getBoundingClientRect());
  list.style.minWidth = Math.round(r.right - r.left) + 'px';
  const p = placeMenu(r, list.offsetWidth, list.offsetHeight, View.w, View.h);
  list.style.left = p.left + 'px'; list.style.top = p.top + 'px'; list.style.maxHeight = p.max + 'px';
  if (picked) list.scrollTop = picked.offsetTop - list.clientHeight / 2 + picked.offsetHeight / 2;
}

// can be typed into: these get the upright field
export const isTextField = el => !!el && !el.disabled && !el.readOnly
  && (el.tagName === 'TEXTAREA' || el.tagName === 'INPUT' && /^(text|search)?$/.test(el.type || ''));

let typing = null;
export function closeType() { if (typing) { const t = typing; typing = null; t.remove(); } }
// A page with one upright field, over the whole screen: with the turned game still showing around it, there were two
// fields and two directions at once. In the hangar's look (light / dark), titled like its window. What is typed goes into the game's own field at once (its
// handlers run as if typed there), so closing it any way loses nothing. Call it inside a touch: only then does an iPhone
// open the keyboard.
export function openType(field) {
  closeMenu(); closeType();
  const doc = field.ownerDocument, bar = typing = doc.createElement('div'), long = field.tagName === 'TEXTAREA';
  const hangar = doc.getElementById('hangar'), win = field.closest('.hgModal'), head = win && win.querySelector('.hgHead');
  bar.className = 'tType' + (hangar && hangar.classList.contains('light') ? ' light' : '');
  const top = doc.createElement('div'), title = doc.createElement('span');
  top.className = 'tTop';
  title.setAttribute('data-raw', '');
  title.textContent = head ? head.textContent.trim() : '';
  const box = doc.createElement(long ? 'textarea' : 'input'), done = doc.createElement('button');
  if (!long) box.type = field.type === 'search' ? 'search' : 'text';
  for (const a of ['placeholder', 'maxlength', 'autocapitalize', 'autocomplete', 'spellcheck']) {
    const v = field.getAttribute(a);
    if (v !== null) box.setAttribute(a, v);
  }
  box.setAttribute('data-raw', '');
  box.value = field.value;
  done.textContent = t('Done');
  const send = composing => {
    if (field.value !== box.value) {
      field.value = box.value;
      field.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (!composing && box.value !== field.value) box.value = field.value;      // (a room code is cleaned up while typing)
  };
  box.oninput = e => send(!!e.isComposing);
  bar.onkeydown = bar.onkeyup = e => {
    e.stopPropagation();                                   // (the game's own keys)
    if (e.type !== 'keydown' || e.isComposing) return;
    if (e.key === 'Escape') closeType();
    else if (e.key === 'Enter' && !long && e.target === box) {
      e.preventDefault();
      send(false); closeType();
      field.dispatchEvent(new KeyboardEvent('keydown', { key: 'Enter' }));      // (search, load, restore: what Enter does there)
    }
  };
  done.onclick = () => { send(false); closeType(); };
  // the keyboard was put away: the field goes too (not when the player only went to another app to copy something)
  box.onblur = () => setTimeout(() => { if (typing === bar && !doc.hidden && doc.activeElement !== box) { send(false); closeType(); } }, 200);
  bar.onclick = e => { if (e.target === bar) { send(false); closeType(); } };      // (beside the field)
  top.append(title, done);
  bar.append(top, box);
  doc.body.appendChild(bar);
  box.focus();
  if (box.setSelectionRange) box.setSelectionRange(box.value.length, box.value.length);
}

export function installTurnedControls(doc = globalThis.document) {
  if (!doc || !doc.addEventListener) return;
  const at = t => View.toView(t.clientX, t.clientY);
  let tap = null, slide = null;
  const move = (t, type) => {
    const s = slide.el, r = gameRect(s.getBoundingClientRect());
    s.value = sliderValue(r, at(t).x, +s.min || 0, s.max === '' ? 100 : +s.max);
    s.dispatchEvent(new Event(type, { bubbles: true }));
  };
  doc.addEventListener('touchstart', e => {
    tap = slide = null;
    if (!View.rot || e.touches.length !== 1) return;
    const t = e.touches[0], el = e.target;
    if (el.tagName === 'INPUT' && el.type === 'range') { if (!el.disabled) { slide = { el }; e.preventDefault(); move(t, 'input'); } return; }
    if (isTextField(el)) { tap = { field: el, x: t.clientX, y: t.clientY }; return; }
    // (while turned the selects take no touches themselves, see index.html, so the browser's own list never opens:
    // the touch lands on what is around the select)
    const sel = [...doc.querySelectorAll('select')].find(s => {
      if (s.disabled || !el.contains(s)) return false;
      const r = s.getBoundingClientRect();
      return r.width > 0 && t.clientX >= r.left && t.clientX <= r.right && t.clientY >= r.top && t.clientY <= r.bottom;
    });
    if (sel) tap = { sel, x: t.clientX, y: t.clientY };
  }, { passive: false });
  doc.addEventListener('touchmove', e => {
    const t = e.touches[0];
    if (slide) { e.preventDefault(); move(t, 'input'); }
    else if (tap && Math.hypot(t.clientX - tap.x, t.clientY - tap.y) > 8) tap = null;      // scrolling, not a tap
  }, { passive: false });
  doc.addEventListener('touchend', e => {
    if (slide) { e.preventDefault(); move(e.changedTouches[0], 'change'); slide = null; }
    else if (tap) { e.preventDefault(); if (tap.field) openType(tap.field); else openMenu(tap.sel); tap = null; }
  }, { passive: false });
  doc.addEventListener('touchcancel', () => { if (slide) slide.el.dispatchEvent(new Event('change', { bubbles: true })); tap = slide = null; });
  if (typeof addEventListener === 'function') addEventListener('resize', closeMenu);
}
