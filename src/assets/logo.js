// The publisher's mark: a rat in a maid's cap, cut from a dozen flat shapes.
// MARK is the rat alone (posters, the rats hidden around town); LOGO puts
// today's spelling of the company underneath (splash screen). The name comes
// from brand.js and is different every time the game loads.

const INK = '#1d1d26';

function mark(accent = '#e0607a') {
  return `
  <polygon points="12,8 45,22 37,52 6,38" fill="#7d7d8a"/>
  <polygon points="88,8 55,22 63,52 94,38" fill="#7d7d8a"/>
  <polygon points="17,17 38,26 33,44 13,35" fill="${accent}"/>
  <polygon points="83,17 62,26 67,44 87,35" fill="${accent}"/>
  <polygon points="24,36 76,36 84,60 50,94 16,60" fill="#a4a4b0"/>
  <polygon points="50,94 16,60 24,36 50,36" fill="#8f8f9c"/>
  <polygon points="28,37 34,24 42,33 50,21 58,33 66,24 72,37" fill="#ffffff" stroke="${INK}" stroke-width="2.5" stroke-linejoin="round"/>
  <rect x="25" y="35" width="50" height="6" fill="${INK}"/>
  <rect x="33" y="52" width="9" height="9" fill="${INK}"/>
  <rect x="58" y="52" width="9" height="9" fill="${INK}"/>
  <path d="M30 72 L8 68 M30 77 L8 82 M70 72 L92 68 M70 77 L92 82" stroke="${INK}" stroke-width="2.5" stroke-linecap="round"/>
  <polygon points="43,81 57,81 50,93" fill="${accent}"/>`;
}

export function markSvg(accent) {
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="200" height="200">${mark(accent)}</svg>`;
}

// The name goes into markup, so it goes in as text whatever it contains.
const esc = (t) => String(t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export function logoSvg(name, accent, ink = 'currentColor') {
  const size = Math.min(17, Math.round(230 / name.length));
  name = esc(name);
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="-20 0 140 124" width="280" height="248" role="img" aria-label="${name}">${mark(accent)}
  <text x="50" y="116" text-anchor="middle" font-family="'Trebuchet MS','Arial Rounded MT Bold',Verdana,sans-serif" font-weight="700" font-size="${size}" letter-spacing="-0.4" fill="${ink}">${name}</text>
</svg>`;
}

export function svgUrl(svg) {
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

/** Load an SVG string as an HTMLImageElement (for drawing into canvas textures). */
export function loadSvgImage(svg) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = svgUrl(svg);
  });
}
