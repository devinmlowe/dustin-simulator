// blonchmaid — fictional games publisher. Mascot: a rat in a maid outfit.
// MARK is the mascot alone (used for in-world posters and collectibles);
// LOGO adds the wordmark (used on the splash screen and README).

const mark = `
  <path d="M152 198 C 204 204 222 160 194 146 C 178 138 168 154 182 160" fill="none" stroke="#e79aa8" stroke-width="7" stroke-linecap="round"/>
  <ellipse cx="100" cy="215" rx="17" ry="7" fill="#e79aa8"/>
  <ellipse cx="140" cy="215" rx="17" ry="7" fill="#e79aa8"/>
  <path d="M70 150 L56 176" stroke="#8d8d99" stroke-width="10" stroke-linecap="round"/>
  <circle cx="55" cy="178" r="7" fill="#e79aa8"/>
  <path d="M168 148 L190 122" stroke="#8d8d99" stroke-width="10" stroke-linecap="round"/>
  <path d="M190 122 L206 88" stroke="#7a5230" stroke-width="5" stroke-linecap="round"/>
  <g fill="#f2c94c" stroke="#c99a1e" stroke-width="1.5">
    <ellipse cx="200" cy="74" rx="8" ry="15" transform="rotate(-28 200 74)"/>
    <ellipse cx="211" cy="72" rx="8" ry="16"/>
    <ellipse cx="221" cy="77" rx="8" ry="15" transform="rotate(28 221 77)"/>
  </g>
  <circle cx="191" cy="121" r="7" fill="#e79aa8"/>
  <path d="M90 128 L150 128 L178 208 L62 208 Z" fill="#1d1d26"/>
  <g fill="#ffffff">
    <circle cx="68" cy="208" r="8"/><circle cx="83" cy="209" r="8"/><circle cx="98" cy="210" r="8"/>
    <circle cx="113" cy="210" r="8"/><circle cx="128" cy="210" r="8"/><circle cx="143" cy="210" r="8"/>
    <circle cx="158" cy="209" r="8"/><circle cx="172" cy="208" r="8"/>
  </g>
  <path d="M101 134 L139 134 L150 196 Q120 208 90 196 Z" fill="#ffffff"/>
  <path d="M120 176 c -4 -8 -15 -3 -9 5 l 9 9 l 9 -9 c 6 -8 -5 -13 -9 -5 Z" fill="#e0607a"/>
  <circle cx="84" cy="138" r="14" fill="#1d1d26"/>
  <circle cx="156" cy="138" r="14" fill="#1d1d26"/>
  <circle cx="78" cy="56" r="27" fill="#8d8d99"/><circle cx="78" cy="56" r="17" fill="#e79aa8"/>
  <circle cx="162" cy="56" r="27" fill="#8d8d99"/><circle cx="162" cy="56" r="17" fill="#e79aa8"/>
  <ellipse cx="120" cy="92" rx="49" ry="43" fill="#9a9aa6"/>
  <path d="M82 62 Q120 32 158 62 L152 72 Q120 48 88 72 Z" fill="#1d1d26"/>
  <g fill="#ffffff" stroke="#d9d9e2" stroke-width="1">
    <circle cx="88" cy="56" r="9"/><circle cx="103" cy="47" r="9"/><circle cx="120" cy="43" r="9"/>
    <circle cx="137" cy="47" r="9"/><circle cx="152" cy="56" r="9"/>
  </g>
  <ellipse cx="120" cy="110" rx="25" ry="18" fill="#c9c9d2"/>
  <g stroke="#55555f" stroke-width="2" stroke-linecap="round">
    <path d="M99 107 L64 100"/><path d="M99 112 L64 116"/>
    <path d="M141 107 L176 100"/><path d="M141 112 L176 116"/>
  </g>
  <rect x="114" y="115" width="12" height="10" rx="2" fill="#ffffff" stroke="#8a8a95" stroke-width="1.5"/>
  <path d="M120 115 L120 125" stroke="#8a8a95" stroke-width="1.5"/>
  <ellipse cx="120" cy="101" rx="8" ry="5.5" fill="#e0607a"/>
  <circle cx="100" cy="84" r="7.5" fill="#15151c"/><circle cx="102.5" cy="81.5" r="2.4" fill="#ffffff"/>
  <circle cx="140" cy="84" r="7.5" fill="#15151c"/><circle cx="142.5" cy="81.5" r="2.4" fill="#ffffff"/>
  <path d="M106 128 L120 140 L134 128 Z" fill="#ffffff"/>
  <path d="M120 134 L108 127 L108 141 Z M120 134 L132 127 L132 141 Z" fill="#e0607a"/>
  <circle cx="120" cy="134" r="3.5" fill="#b8405a"/>
`;

export const MARK_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="20 16 220 212" width="220" height="212">${mark}</svg>`;

export const LOGO_SVG = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 240 290" width="240" height="290" role="img" aria-label="blonchmaid">${mark}
  <text x="120" y="268" text-anchor="middle" font-family="'Trebuchet MS','Arial Rounded MT Bold',Verdana,sans-serif" font-weight="700" font-size="38" letter-spacing="-1" fill="currentColor">blonchmaid</text>
</svg>`;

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
