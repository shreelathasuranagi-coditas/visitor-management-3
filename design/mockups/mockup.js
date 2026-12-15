/* Gatehouse mockups — icon sprite + theme/density toggles.
   Mockups are static: nothing here implements product behaviour. */

const ICONS = {
  'shield':        '<path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z"/>',
  'briefcase':     '<rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v2"/>',
  'sliders':       '<path d="M4 21v-7M4 10V3M12 21v-9M12 8V3M20 21v-5M20 12V3M1 14h6M9 8h6M17 16h6"/>',
  'clock':         '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'user-check':    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m16 11 2 2 4-4"/>',
  'clock-plus':    '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2M19 3v6M22 6h-6"/>',
  'clock-alert':   '<circle cx="12" cy="12" r="9"/><path d="M12 8v4.5M12 16h.01"/>',
  'alert-octagon': '<path d="M7.9 2h8.2L22 7.9v8.2L16.1 22H7.9L2 16.1V7.9L7.9 2Z"/><path d="M12 8v5M12 17h.01"/>',
  'logout':        '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5M21 12H9"/>',
  'user-slash':    '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="m2 2 20 20"/>',
  'circle-slash':  '<circle cx="12" cy="12" r="9"/><path d="m6 18 12-12"/>',
  'camera':        '<path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2Z"/><circle cx="12" cy="13" r="4"/>',
  'rotate-ccw':    '<path d="M3 2v6h6"/><path d="M3.5 13a9 9 0 1 0 2.1-6.4L3 8"/>',
  'plus-circle':   '<circle cx="12" cy="12" r="9"/><path d="M12 8v8M8 12h8"/>',
  'list-tree':     '<path d="M21 12h-8M21 6h-8M21 18h-8M3 4v12a2 2 0 0 0 2 2h3M3 10h5"/>',
  'eraser':        '<path d="M7 21h12M20 13.5 13.5 20a2 2 0 0 1-2.8 0l-6.7-6.7a2 2 0 0 1 0-2.8L10.5 4a2 2 0 0 1 2.8 0L20 10.7a2 2 0 0 1 0 2.8Z"/>',
  'bell':          '<path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  'search':        '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  'chevron-down':  '<path d="m6 9 6 6 6-6"/>',
  'x':             '<path d="M18 6 6 18M6 6l12 12"/>',
  'check':         '<path d="m20 6-11 11-5-5"/>',
  'download':      '<path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/><path d="m7 10 5 5 5-5M12 15V3"/>',
  'lock':          '<rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/>',
  'info':          '<circle cx="12" cy="12" r="9"/><path d="M12 16v-4M12 8h.01"/>',
  'arrow-left':    '<path d="M19 12H5M12 19l-7-7 7-7"/>',
  'calendar':      '<rect x="3" y="4" width="18" height="18" rx="2"/><path d="M16 2v4M8 2v4M3 10h18"/>',
  'users':         '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.9"/><path d="M16 3.1a4 4 0 0 1 0 7.8"/>',
  'home':          '<path d="m3 10 9-7 9 7v10a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z"/><path d="M9 22V12h6v10"/>',
  'file-text':     '<path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8Z"/><path d="M14 2v6h6M8 13h8M8 17h5"/>',
  'plus':          '<path d="M12 5v14M5 12h14"/>',
  'cog':           '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.6 1.6 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.6 1.6 0 0 0-2.7 1.1V21a2 2 0 1 1-4 0v-.1A1.6 1.6 0 0 0 7.5 19.4l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1A1.6 1.6 0 0 0 3 15.4H3a2 2 0 1 1 0-4h.1A1.6 1.6 0 0 0 4.6 8.5l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1A1.6 1.6 0 0 0 10 4.6V4a2 2 0 1 1 4 0v.1a1.6 1.6 0 0 0 2.6 1.1l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.6 1.6 0 0 0 1.1 2.7H21a2 2 0 1 1 0 4h-.1a1.6 1.6 0 0 0-1.5 1Z"/>',
  'sun':           '<circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
  'moon':          '<path d="M21 12.8A9 9 0 1 1 11.2 3a7 7 0 0 0 9.8 9.8Z"/>',
  'eye':           '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z"/><circle cx="12" cy="12" r="3"/>',
  'filter':        '<path d="M22 3H2l8 9.5V19l4 2v-8.5L22 3Z"/>'
};

function sprite() {
  const defs = Object.entries(ICONS)
    .map(([k, v]) => `<symbol id="i-${k}" viewBox="0 0 24 24">${v}</symbol>`)
    .join('');
  const el = document.createElement('div');
  el.style.display = 'none';
  el.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg">${defs}</svg>`;
  document.body.prepend(el);
}

/* <i-icon name="shield" size="20"></i-icon> -> inline svg */
function icons() {
  document.querySelectorAll('i-icon').forEach(node => {
    const name = node.getAttribute('name');
    const size = node.getAttribute('size') || 20;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.setAttribute('width', size);
    svg.setAttribute('height', size);
    svg.setAttribute('fill', 'none');
    svg.setAttribute('stroke', 'currentColor');
    svg.setAttribute('stroke-width', '1.75');
    svg.setAttribute('stroke-linecap', 'round');
    svg.setAttribute('stroke-linejoin', 'round');
    svg.setAttribute('aria-hidden', 'true');
    svg.style.flex = 'none';
    const use = document.createElementNS('http://www.w3.org/2000/svg', 'use');
    use.setAttribute('href', `#i-${name}`);
    svg.appendChild(use);
    node.replaceWith(svg);
  });
}

function prefs() {
  const root = document.documentElement;
  const saved = {
    theme: localStorage.getItem('gh-theme'),
    density: localStorage.getItem('gh-density')
  };
  if (saved.theme) root.dataset.theme = saved.theme;
  if (saved.density) root.dataset.density = saved.density;

  document.querySelectorAll('[data-set-theme]').forEach(b => {
    b.addEventListener('click', () => {
      const v = b.dataset.setTheme;
      root.dataset.theme = v;
      localStorage.setItem('gh-theme', v);
      sync();
    });
  });
  document.querySelectorAll('[data-set-density]').forEach(b => {
    b.addEventListener('click', () => {
      const v = b.dataset.setDensity;
      root.dataset.density = v;
      localStorage.setItem('gh-density', v);
      sync();
    });
  });

  function sync() {
    document.querySelectorAll('[data-set-theme]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.setTheme === root.dataset.theme)));
    document.querySelectorAll('[data-set-density]').forEach(b =>
      b.setAttribute('aria-pressed', String(b.dataset.setDensity === (root.dataset.density || 'office'))));
  }
  sync();
}

document.addEventListener('DOMContentLoaded', () => { sprite(); icons(); prefs(); });
