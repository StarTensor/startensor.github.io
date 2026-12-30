'use strict';

// Run in the document head on the city site, map and editor before styles load.
(() => {
  const key = 'qiulu-theme';
  const system = matchMedia('(prefers-color-scheme: dark)');
  const icons = {system: '#monitor', light: '#sun', dark: '#moon'};
  let mode;
  let trigger, menu, items;

  function apply(value) {
    mode = value === 'dark' || value === 'light' ? value : 'system';
    const dark = mode === 'system' ? system.matches : mode === 'dark';
    document.documentElement.classList.toggle('dark', dark);
    if (!trigger) return;
    for (const item of items) {
      const selected = item.dataset.mode === mode;
      item.setAttribute('aria-checked', String(selected));
      if (selected) trigger.title = '网页配色 · ' + item.textContent.trim();
    }
    trigger.querySelector('use').setAttribute('href', icons[mode]);
  }

  let saved;
  try { saved = localStorage.getItem(key); } catch { /* Storage is optional. */ }
  apply(saved);
  system.addEventListener('change', () => {
    if (mode === 'system') apply(mode);
  });
  window.addEventListener('storage', event => {
    if (event.key === key || event.key === null) apply(event.newValue);
  });

  document.addEventListener('DOMContentLoaded', () => {
    trigger = document.getElementById('theme');
    if (!trigger) return;
    menu = document.getElementById('theme-menu');
    items = [...menu.querySelectorAll('[data-mode]')];
    const picker = trigger.parentElement;
    apply(mode);

    function open() {
      menu.hidden = false;
      trigger.setAttribute('aria-expanded', 'true');
      items.find(item => item.dataset.mode === mode).focus({preventScroll:true});
    }
    function close(returnFocus = false) {
      if (menu.hidden) return;
      menu.hidden = true;
      trigger.setAttribute('aria-expanded', 'false');
      if (returnFocus) trigger.focus({preventScroll:true});
    }
    trigger.addEventListener('click', () => menu.hidden ? open() : close());
    trigger.addEventListener('keydown', event => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
        event.preventDefault();
        open();
      }
    });
    menu.addEventListener('keydown', event => {
      const i = items.indexOf(event.target);
      const last = items.length - 1;
      const next = {ArrowDown: i === last ? 0 : i+1, ArrowUp: i === 0 ? last : i-1, Home:0, End:last};
      if (event.key === 'Escape' || event.key === 'Tab') {
        if (event.key === 'Escape') event.preventDefault();
        close(true);
      } else if (Object.hasOwn(next, event.key)) {
        event.preventDefault();
        items[next[event.key]].focus();
      }
    });
    menu.addEventListener('click', event => {
      const item = event.target.closest('[data-mode]');
      if (!item) return;
      apply(item.dataset.mode);
      try {
        if (mode === 'system') localStorage.removeItem(key);
        else localStorage.setItem(key, mode);
      } catch { /* Keep the in-memory selection in this document. */ }
      close(true);
    });
    const outside = event => { if (!picker.contains(event.target)) close(); };
    document.addEventListener('pointerdown', outside);
    document.addEventListener('focusin', outside);
    window.addEventListener('blur', () => close());
    window.addEventListener('hashchange', () => close());
  });
})();
