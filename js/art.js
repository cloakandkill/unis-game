/* =====================================================================
   UNIS — ART
   All art is drawn in code: Unis are assembled from parts (body, ears,
   wings, hats...) listed in each Uni's `look` in data.js. To add a new
   part, add a case to the matching function below and use its name in
   data.js. Nothing here needs editing to add Unis that reuse parts.
   ===================================================================== */
const ART = (() => {
  let clipN = 0;

  /* ---------- colour helpers ---------- */
  function hex(c) { c = c.replace('#', ''); if (c.length === 3) c = c.split('').map(x => x + x).join(''); const n = parseInt(c, 16); return [n >> 16 & 255, n >> 8 & 255, n & 255]; }
  function toHex(r, g, b) { return '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join(''); }
  function shade(c, amt) { const [r, g, b] = hex(c); return amt < 0 ? toHex(r * (1 + amt), g * (1 + amt), b * (1 + amt)) : toHex(r + (255 - r) * amt, g + (255 - g) * amt, b + (255 - b) * amt); }
  function mix(a, b, t) { const A = hex(a), B = hex(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); }

  /* ---------- body geometry per shape ----------
     hy = top of head, w = half width, fy = eye line, path = outline */
  const SHAPES = {
    round:  { hy: 34, w: 30, fy: 60, path: 'M20,62 A30,28 0 1,1 80,62 A30,28 0 1,1 20,62Z' },
    egg:    { hy: 29, w: 27, fy: 57, path: 'M23,62 C23,40 34,29 50,29 C66,29 77,40 77,62 C77,82 66,91 50,91 C34,91 23,82 23,62Z' },
    blob:   { hy: 38, w: 31, fy: 64, path: 'M19,80 C17,52 30,38 50,38 C70,38 83,52 81,80 C81,90 70,92 50,92 C30,92 19,90 19,80Z' },
    square: { hy: 34, w: 28, fy: 60, path: 'M32,34 H68 Q78,34 78,44 V80 Q78,90 68,90 H32 Q22,90 22,80 V44 Q22,34 32,34Z' },
    tall:   { hy: 25, w: 24, fy: 50, path: 'M26,58 C26,36 36,25 50,25 C64,25 74,36 74,58 C74,80 68,92 50,92 C32,92 26,80 26,58Z' },
  };

  const mirror = (s) => `${s}<g transform="translate(100,0) scale(-1,1)">${s}</g>`;
  const OL = 'stroke="#1e1a24" stroke-width="1.6" stroke-linejoin="round"';

  function ears(k, hy, c) {
    const b = c.body_c, a = c.accent, inner = '#ffb8c8';
    switch (k) {
      case 'cat': return mirror(`<path d="M29,${hy + 12} L27,${hy - 12} L45,${hy + 2}Z" fill="${b}" ${OL}/><path d="M31,${hy + 7} L30,${hy - 5} L40,${hy + 2}Z" fill="${inner}"/>`);
      case 'bat': return mirror(`<path d="M28,${hy + 12} L14,${hy - 18} L26,${hy - 9} L33,${hy - 6} L42,${hy + 3}Z" fill="${b}" ${OL}/><path d="M29,${hy + 6} L21,${hy - 9} L36,${hy + 1}Z" fill="${shade(a, 0.2)}"/>`);
      case 'wolf': return mirror(`<path d="M27,${hy + 12} L25,${hy - 15} L35,${hy - 6} L45,${hy + 3}Z" fill="${b}" ${OL}/><path d="M30,${hy + 5} L29,${hy - 6} L38,${hy + 2}Z" fill="${c.belly}"/>`);
      case 'round': return mirror(`<circle cx="31" cy="${hy + 3}" r="9" fill="${b}" ${OL}/><circle cx="31" cy="${hy + 3}" r="5" fill="${inner}"/>`);
      case 'long': return mirror(`<ellipse cx="38" cy="${hy - 10}" rx="6" ry="17" transform="rotate(-14 38 ${hy - 10})" fill="${b}" ${OL}/><ellipse cx="38" cy="${hy - 9}" rx="3" ry="11" transform="rotate(-14 38 ${hy - 9})" fill="${inner}"/>`);
      case 'jackal': return mirror(`<path d="M30,${hy + 10} L31,${hy - 26} L44,${hy + 2}Z" fill="${b}" ${OL}/><path d="M33,${hy + 3} L33,${hy - 15} L40,${hy + 2}Z" fill="${a}"/>`);
      case 'fin': return mirror(`<path d="M24,${hy + 18} C10,${hy + 8} 12,${hy - 8} 22,${hy - 12} C24,${hy} 30,${hy + 6} 32,${hy + 10}Z" fill="${a}" ${OL}/>`);
      case 'leaf': return mirror(`<path d="M30,${hy + 8} C16,${hy} 16,${hy - 14} 24,${hy - 18} C32,${hy - 10} 34,${hy} 30,${hy + 8}Z" fill="#5cbf4a" ${OL}/>`);
      case 'antenna': return mirror(`<path d="M42,${hy + 2} C40,${hy - 10} 34,${hy - 16} 30,${hy - 20}" stroke="#1e1a24" stroke-width="2" fill="none"/><circle cx="30" cy="${hy - 21}" r="4.5" fill="${a}" ${OL}/>`);
      default: return '';
    }
  }

  function horns(k, hy, c) {
    const a = c.accent;
    switch (k) {
      case 'small': return mirror(`<path d="M37,${hy + 4} L39,${hy - 9} L45,${hy + 3}Z" fill="${shade(a, 0.3)}" ${OL}/>`);
      case 'dragon': return mirror(`<path d="M36,${hy + 5} C31,${hy - 4} 26,${hy - 10} 20,${hy - 14} C30,${hy - 12} 38,${hy - 6} 44,${hy + 3}Z" fill="${shade(a, 0.45)}" ${OL}/>`);
      case 'uni': return `<path d="M45,${hy + 3} L50,${hy - 24} L55,${hy + 3}Z" fill="#ffe8a0" ${OL}/><path d="M47,${hy - 4} L53,${hy - 7} M46,${hy - 11} L52,${hy - 14}" stroke="#d8a840" stroke-width="1.4"/>`;
      case 'antler': return mirror(`<path d="M38,${hy + 3} L32,${hy - 14} M34,${hy - 8} L26,${hy - 12} M33,${hy - 12} L36,${hy - 20}" stroke="${shade(a, -0.2)}" stroke-width="3.2" stroke-linecap="round" fill="none"/>`);
      case 'spikes': return [30, 40, 50, 60, 70].map((x, i) => `<path d="M${x - 5},${hy + 6 + Math.abs(i - 2) * 3} L${x},${hy - 10 + Math.abs(i - 2) * 4} L${x + 5},${hy + 6 + Math.abs(i - 2) * 3}Z" fill="${shade(a, 0.3)}" ${OL}/>`).join('');
      case 'ram': return mirror(`<path d="M30,${hy + 10} C18,${hy + 8} 16,${hy - 6} 26,${hy - 6} C32,${hy - 6} 32,${hy + 2} 27,${hy + 2}" stroke="${shade(c.body_c, -0.35)}" stroke-width="5" stroke-linecap="round" fill="none"/>`);
      default: return '';
    }
  }

  function wings(k, c) {
    const a = c.accent, b = c.body_c;
    switch (k) {
      case 'bat': return mirror(`<path d="M28,58 C14,40 4,38 0,46 C6,50 4,56 4,60 C10,58 12,62 12,68 C18,64 22,66 26,72Z" fill="${shade(a, -0.2)}" ${OL}/>`);
      case 'dragon': return mirror(`<path d="M28,56 C16,36 4,32 0,40 L6,46 L2,54 L10,56 L8,64 L16,64 L26,72Z" fill="${shade(a, 0.15)}" ${OL}/><path d="M24,58 L6,46 M22,62 L10,56 M24,66 L16,64" stroke="${shade(a, -0.3)}" stroke-width="1.2"/>`);
      case 'feather': return c.mythic   // mythicals: a grand wing of five feathers with accent tips
        ? mirror([0, 1, 2, 3, 4].map((i) => { const r = -62 + i * 22, w = c.wing || shade(b, 0.3); return `<g transform="rotate(${r} 30 62)"><path d="M30,62 C28,56 26,40 30,24 C34,40 33,56 31,62Z" fill="${w}" ${OL}/><path d="M29.6,36 C29,32 29.4,27 30,24 C31.6,28 31.6,33 30.8,36Z" fill="${shade(a, 0.1 * (i % 2))}"/></g>`; }).join(''))
        : mirror(`<path d="M28,56 C12,46 2,50 2,60 C6,62 6,66 6,70 C12,70 12,74 14,78 C20,74 24,72 28,70Z" fill="${shade(b, 0.25)}" ${OL}/><path d="M24,62 L8,62 M24,66 L10,70" stroke="${shade(b, -0.25)}" stroke-width="1.2"/>`);
      case 'shell': return `<path d="M14,78 C8,44 30,30 50,30 C70,30 92,44 86,78Z" fill="${shade(a, 0.1)}" ${OL}/><path d="M30,40 L36,76 M50,32 L50,76 M70,40 L64,76 M18,60 L82,60" stroke="${shade(a, -0.3)}" stroke-width="1.6" fill="none"/>`;
      case 'fairy': return mirror(`<ellipse cx="16" cy="52" rx="14" ry="9" transform="rotate(-30 16 52)" fill="#dff4ff" opacity=".7" ${OL}/>`);
      default: return '';
    }
  }

  function tail(k, c) {
    const a = c.accent, b = c.body_c;
    switch (k) {
      case 'dragon': return `<path d="M68,82 C84,88 92,80 92,68 L98,62 L96,72 L100,76 L92,76 C90,88 80,92 68,88Z" fill="${b}" ${OL}/>`;
      case 'fluffy': return `<ellipse cx="80" cy="74" rx="13" ry="9" transform="rotate(-40 80 74)" fill="${shade(b, 0.2)}" ${OL}/><ellipse cx="86" cy="66" rx="5" ry="4" fill="${c.belly}"/>`;
      case 'fox': return [-55, -30, -5].map((r, i) => `<ellipse cx="82" cy="${70 + i * 2}" rx="15" ry="7" transform="rotate(${r} 72 80)" fill="${b}" ${OL}/><ellipse cx="94" cy="${70 + i * 2}" rx="4" ry="4" transform="rotate(${r} 72 80)" fill="${a}"/>`).join('');
      case 'bolt': return `<path d="M70,80 L84,72 L80,68 L96,58 L88,70 L92,72 L76,86Z" fill="#ffe14a" ${OL}/>`;
      case 'serpent': return `<path d="M66,86 C80,96 88,80 82,74 C76,68 86,58 96,62" stroke="${shade(b, -0.08)}" stroke-width="9" stroke-linecap="round" fill="none"/><path d="M66,86 C80,96 88,80 82,74 C76,68 86,58 96,62" stroke="${a}" stroke-width="2" stroke-dasharray="2 5" fill="none"/>`;
      case 'plume': return [[-14, 0], [0, 1], [14, 0]].map(([d, k]) => `<path d="M68,84 C80,82 ${86 + d * .3},${70 + d * .2} ${92 + d * .5},${46 + d}" stroke="${k ? a : shade(a, -0.12)}" stroke-width="3.6" stroke-linecap="round" fill="none"/><ellipse cx="${92 + d * .5}" cy="${44 + d}" rx="3.4" ry="4.4" fill="${c.extra || '#ffffff'}" ${OL}/>`).join('');
      case 'flame': return `<path d="M68,84 C84,86 90,74 86,62 C92,66 96,56 92,48 C100,56 102,70 94,80 C88,90 76,92 68,90Z" fill="#ffb02a" ${OL}/><path d="M74,86 C84,84 88,76 86,68 C92,74 90,84 82,88Z" fill="#ffe86a"/>`;
      default: return '';
    }
  }

  function topBack(k, hy, c) {
    if (k === 'sundisc') return `<g>${Array.from({ length: 12 }, (_, i) => { const t = i * Math.PI / 6; return `<path d="M${50 + Math.cos(t) * 16},${hy - 4 + Math.sin(t) * 16} L${50 + Math.cos(t + 0.13) * 24},${hy - 4 + Math.sin(t + 0.13) * 24} L${50 + Math.cos(t - 0.13) * 24},${hy - 4 + Math.sin(t - 0.13) * 24}Z" fill="#ffd24a"/>`; }).join('')}<circle cx="50" cy="${hy - 4}" r="16" fill="#ffcf3a" ${OL}/></g>`;
    if (k === 'halo') return `<ellipse cx="50" cy="${hy - 9}" rx="15" ry="4.5" fill="none" stroke="#ffd24a" stroke-width="3.2"/>`;
    return '';
  }

  function top(k, hy, c) {
    const a = c.accent, ex = c.extra || '#ffffff';
    switch (k) {
      case 'wizard': return `<path d="M30,${hy + 4} L52,${hy - 34} L70,${hy + 4}Z" fill="${a}" ${OL}/><ellipse cx="50" cy="${hy + 4}" rx="25" ry="5" fill="${shade(a, -0.15)}" ${OL}/><path d="M50,${hy - 12} l2,4 4,1 -3,3 1,4 -4,-2 -4,2 1,-4 -3,-3 4,-1Z" fill="#ffe14a"/>`;
      case 'crown': return `<path d="M36,${hy + 3} L35,${hy - 11} L43,${hy - 3} L50,${hy - 14} L57,${hy - 3} L65,${hy - 11} L64,${hy + 3}Z" fill="#ffcf3a" ${OL}/><circle cx="50" cy="${hy - 1}" r="2.4" fill="#e8402a"/>`;
      case 'viking': return `<path d="M27,${hy + 14} C27,${hy - 8} 73,${hy - 8} 73,${hy + 14}Z" fill="${a}" ${OL}/><path d="M28,${hy + 4} C18,${hy} 14,${hy - 10} 18,${hy - 18} C22,${hy - 8} 26,${hy - 4} 32,${hy - 2}Z" fill="#fff6e0" ${OL}/><path d="M72,${hy + 4} C82,${hy} 86,${hy - 10} 82,${hy - 18} C78,${hy - 8} 74,${hy - 4} 68,${hy - 2}Z" fill="#fff6e0" ${OL}/><rect x="27" y="${hy + 9}" width="46" height="5" fill="${shade(a, -0.25)}"/>`;
      case 'cap': return `<path d="M26,${hy + 12} C26,${hy - 10} 74,${hy - 10} 74,${hy + 12}Z" fill="${a}" ${OL}/><path d="M60,${hy + 10} C76,${hy + 8} 88,${hy + 10} 90,${hy + 14} C80,${hy + 16} 66,${hy + 15} 58,${hy + 14}Z" fill="${shade(a, -0.2)}" ${OL}/><circle cx="50" cy="${hy + 2}" r="6" fill="#ffffff"/><path d="M50,${hy - 2} l1.4,3 3,.5 -2.2,2 .6,3 -2.8,-1.5 -2.8,1.5 .6,-3 -2.2,-2 3,-.5Z" fill="${a}"/>`;
      case 'flame': return `<path d="M38,${hy + 6} C32,${hy - 6} 42,${hy - 12} 44,${hy - 22} C50,${hy - 12} 54,${hy - 18} 56,${hy - 26} C64,${hy - 12} 68,${hy} 62,${hy + 6}Z" fill="#ff8a2a" ${OL}/><path d="M44,${hy + 4} C42,${hy - 4} 48,${hy - 8} 50,${hy - 14} C54,${hy - 6} 58,${hy - 2} 56,${hy + 4}Z" fill="#ffe86a"/>`;
      case 'sprout': return `<path d="M50,${hy + 2} L50,${hy - 8}" stroke="#3a8a3a" stroke-width="2.4"/><path d="M50,${hy - 8} C42,${hy - 20} 30,${hy - 14} 32,${hy - 8} C38,${hy - 4} 46,${hy - 4} 50,${hy - 8}Z" fill="${a}" ${OL}/><path d="M50,${hy - 8} C58,${hy - 22} 70,${hy - 16} 68,${hy - 10} C62,${hy - 5} 54,${hy - 5} 50,${hy - 8}Z" fill="${shade(a, 0.2)}" ${OL}/>`;
      case 'mushroom': return `<path d="M14,${hy + 18} C14,${hy - 22} 86,${hy - 22} 86,${hy + 18} C64,${hy + 10} 36,${hy + 10} 14,${hy + 18}Z" fill="${a}" ${OL}/><circle cx="34" cy="${hy}" r="6" fill="${ex}"/><circle cx="58" cy="${hy - 6}" r="7" fill="${ex}"/><circle cx="74" cy="${hy + 8}" r="4" fill="${ex}"/>`;
      case 'laurel': return mirror(`<path d="M26,${hy + 14} C24,${hy + 2} 30,${hy - 4} 40,${hy - 6}" stroke="#4a9a3a" stroke-width="2" fill="none"/>${[0, 1, 2, 3].map(i => `<ellipse cx="${27 + i * 3.5}" cy="${hy + 10 - i * 5}" rx="4" ry="2.2" transform="rotate(${-60 + i * 18} ${27 + i * 3.5} ${hy + 10 - i * 5})" fill="#6cc84a" ${OL}/>`).join('')}`);
      case 'flattop': return `<path d="M27,${hy + 12} L27,${hy - 6} L73,${hy - 6} L73,${hy + 12} L66,${hy + 7} L60,${hy + 12} L53,${hy + 7} L47,${hy + 12} L40,${hy + 7} L34,${hy + 12}Z" fill="${shade(a, 0.05)}" ${OL}/>`;
      case 'slick': return `<path d="M21,${hy + 22} C19,${hy - 4} 81,${hy - 4} 79,${hy + 22} L68,${hy + 12} L50,${hy + 22} L32,${hy + 12}Z" fill="${c.extra || '#2b2233'}" ${OL}/><path d="M36,${hy + 4} C44,${hy} 56,${hy} 64,${hy + 4}" stroke="#ffffff" stroke-opacity=".35" stroke-width="2" fill="none"/>`;
      case 'cloud': return `<g fill="#ffffff" ${OL}><circle cx="38" cy="${hy - 4}" r="9"/><circle cx="52" cy="${hy - 10}" r="11"/><circle cx="64" cy="${hy - 3}" r="8"/></g><circle cx="52" cy="${hy - 10}" r="9" fill="#ffffff"/>`;
      case 'crest': return [-30, -12, 6, 24].map((r, i) => `<ellipse cx="50" cy="${hy - 12}" rx="4" ry="13" transform="rotate(${r} 50 ${hy + 4})" fill="${i % 2 ? c.accent : '#ffd24a'}" ${OL}/>`).join('');
      case 'snakes': return [28, 40, 52, 64, 74].map((x, i) => `<path d="M${x},${hy + 8} C${x - 6},${hy - 2} ${x + 6},${hy - 8} ${x - 2},${hy - 16}" stroke="${i % 2 ? a : shade(a, 0.3)}" stroke-width="5" stroke-linecap="round" fill="none"/><circle cx="${x - 2}" cy="${hy - 16}" r="3.4" fill="${shade(a, 0.3)}" ${OL}/><circle cx="${x - 3}" cy="${hy - 17}" r=".9" fill="#1e1a24"/>`).join('');
      case 'hood': return `<path d="M20,${hy + 30} C14,${hy - 10} 86,${hy - 10} 80,${hy + 30} C72,${hy + 10} 28,${hy + 10} 20,${hy + 30}Z" fill="${a}" ${OL}/>`;
      case 'pumpkin': return `<path d="M24,${hy + 12} C20,${hy - 14} 80,${hy - 14} 76,${hy + 12} C64,${hy + 6} 36,${hy + 6} 24,${hy + 12}Z" fill="#f08a2a" ${OL}/><path d="M40,${hy - 6} Q50,${hy + 6} 60,${hy - 6}" stroke="#b8561a" stroke-width="1.6" fill="none"/><path d="M50,${hy - 8} L52,${hy - 18}" stroke="#3a8a3a" stroke-width="3"/>`;
      case 'helmet': return `<path d="M26,${hy + 14} C26,${hy - 8} 74,${hy - 8} 74,${hy + 14} L66,${hy + 14} L66,${hy + 4} L34,${hy + 4} L34,${hy + 14}Z" fill="#d8b04a" ${OL}/><path d="M30,${hy - 2} C36,${hy - 22} 64,${hy - 22} 70,${hy - 2}" stroke="${a}" stroke-width="7" fill="none" stroke-linecap="round"/>`;
      case 'crescent': { const y = hy - 17, g = c.extra || '#fff2b0'; return `<circle cx="50" cy="${y}" r="13" fill="${g}" opacity=".28"/><path d="M38,${y - 4} A12,12 0 0,0 62,${y - 4} A15,15 0 0,1 38,${y - 4}Z" fill="${g}" ${OL}/>${sparkle(36, y - 10, .22, '#fff6c8')}${sparkle(65, y - 13, .18, '#fff6c8')}`; }
      case 'starcrown': { const g = c.extra || '#ffe14a', star = (x, y, r) => `<path d="${Array.from({ length: 10 }, (_, i) => { const t = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? r * .45 : r; return (i ? 'L' : 'M') + (x + Math.cos(t) * q).toFixed(1) + ',' + (y + Math.sin(t) * q).toFixed(1); }).join(' ')}Z" fill="${g}" ${OL}/>`;
        return `<path d="M36,${hy + 4} L35,${hy - 9} L42.5,${hy - 2} L50,${hy - 12} L57.5,${hy - 2} L65,${hy - 9} L64,${hy + 4}Z" fill="#ffcf3a" ${OL}/>${star(35, hy - 12, 3.6)}${star(65, hy - 12, 3.6)}${star(50, hy - 16, 4.6)}${star(50, hy + .5, 3)}`; }
      case 'nightcap': return `<path d="M26,${hy + 12} C26,${hy - 10} 60,${hy - 14} 78,${hy - 4} C88,${hy} 92,${hy + 12} 88,${hy + 18} C80,${hy + 8} 76,${hy + 6} 74,${hy + 12}Z" fill="${a}" ${OL}/><circle cx="88" cy="${hy + 20}" r="5" fill="#ffffff" ${OL}/>`;
      default: return '';
    }
  }

  function pattern(k, c, clip) {
    const a = c.accent;
    let g = '';
    switch (k) {
      case 'stitches': g = `<path d="M24,48 L76,58" stroke="${a}" stroke-width="1.8" fill="none"/>${[30, 40, 50, 60, 70].map(x => `<path d="M${x},${45 + (x - 24) * 0.19} l0,8" stroke="${a}" stroke-width="1.6"/>`).join('')}<path d="M64,74 L78,84" stroke="${a}" stroke-width="1.6"/><path d="M67,73 l-3,5 M72,77 l-3,5" stroke="${a}" stroke-width="1.4"/>`; break;
      case 'bandages': g = [36, 50, 64, 78].map((y, i) => `<path d="M10,${y + (i % 2 ? 6 : -4)} L90,${y + (i % 2 ? -6 : 6)}" stroke="#fffaf0" stroke-width="8" opacity=".95"/><path d="M10,${y + (i % 2 ? 6 : -4)} L90,${y + (i % 2 ? -6 : 6)}" stroke="${shade('#efe4c6', -0.25)}" stroke-width="8" stroke-dasharray="1 7" opacity=".7"/>`).join(''); break;
      case 'scales': g = [[30, 46], [38, 42], [62, 42], [70, 46], [26, 56], [74, 56]].map(([x, y]) => `<path d="M${x - 4},${y} Q${x},${y + 5} ${x + 4},${y}" stroke="${shade(c.body_c, -0.3)}" stroke-width="1.4" fill="none"/>`).join(''); break;
      case 'stars': g = [[28, 50], [72, 48], [66, 78], [34, 80]].map(([x, y]) => `<path d="M${x},${y - 3} l1,2 2,.5 -1.6,1.4 .4,2.2 -1.8,-1 -1.8,1 .4,-2.2 -1.6,-1.4 2,-.5Z" fill="#fff2a0"/>`).join(''); break;
      case 'spots': g = [[30, 50, 4], [70, 48, 5], [74, 70, 3], [26, 72, 3.4]].map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${shade(c.body_c, -0.18)}"/>`).join(''); break;
      case 'pixels': for (let y = 30; y < 96; y += 8) for (let x = 16; x < 86; x += 8) if (((x + y) / 8) % 2 === 0) g += `<rect x="${x}" y="${y}" width="8" height="8" fill="#000" opacity=".06"/>`; break;
      case 'stripes': g = [0, 1, 2, 3, 4].map(i => `<path d="M${10 + i * 18},30 L${-10 + i * 18},96" stroke="${a}" stroke-width="5" opacity=".75"/>`).join(''); break;
      default: return '';
    }
    return `<g clip-path="url(#${clip})">${g}</g>`;
  }

  function eyes(k, fy, c) {
    const e = c.eye || '#1e1a24';
    switch (k) {
      case 'sleepy': return mirror(`<path d="M35,${fy} Q40,${fy + 4} 45,${fy}" stroke="${e}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`);
      case 'glow': return mirror(`<ellipse cx="40" cy="${fy}" rx="5.4" ry="6.4" fill="${e}" ${OL}/><ellipse cx="40" cy="${fy}" rx="2.4" ry="3.4" fill="#ffffff" opacity=".85"/>`);
      case 'pixel': return mirror(`<rect x="37" y="${fy - 5}" width="6" height="10" fill="${e}"/><rect x="40" y="${fy - 4}" width="2" height="3" fill="#ffffff"/>`);
      case 'one': return `<ellipse cx="50" cy="${fy - 2}" rx="9" ry="9.5" fill="#ffffff" ${OL}/><circle cx="51" cy="${fy - 1}" r="5" fill="${e}"/><circle cx="53" cy="${fy - 3}" r="1.8" fill="#fff"/>`;
      case 'star': return mirror(`<path d="M40,${fy - 6} l1.9,4.1 4.4,.5 -3.3,3 .9,4.4 -3.9,-2.2 -3.9,2.2 .9,-4.4 -3.3,-3 4.4,-.5Z" fill="${e}"/>`);
      default: return mirror(`<ellipse cx="40" cy="${fy}" rx="4.8" ry="6" fill="${e}"/><circle cx="41.6" cy="${fy - 2.4}" r="1.8" fill="#ffffff"/><circle cx="38.6" cy="${fy + 2.4}" r=".9" fill="#ffffff"/>`);
    }
  }

  function mouth(k, fy, c) {
    const y = fy + 8;
    switch (k) {
      case 'fang': return `<path d="M45,${y} Q50,${y + 4} 55,${y}" stroke="#1e1a24" stroke-width="1.8" fill="none" stroke-linecap="round"/><path d="M46,${y + .6} l1.4,3.2 1.4,-2.6Z M54,${y + .6} l-1.4,3.2 -1.4,-2.6Z" fill="#ffffff" stroke="#1e1a24" stroke-width=".6"/>`;
      case 'beak': return `<path d="M45,${y - 3} L55,${y - 3} L50,${y + 4}Z" fill="#ffa52a" ${OL}/>`;
      case 'grin': return `<path d="M43,${y - 1} Q50,${y + 9} 57,${y - 1}Z" fill="#3a1a2a" ${OL}/><path d="M46,${y + 3} Q50,${y + 6} 54,${y + 3}" fill="#ff7a8a"/>`;
      case 'cat': return `<path d="M44,${y} Q47,${y + 3} 50,${y} Q53,${y + 3} 56,${y}" stroke="#1e1a24" stroke-width="1.7" fill="none" stroke-linecap="round"/>`;
      case 'o': return `<ellipse cx="50" cy="${y + 1}" rx="3" ry="3.6" fill="#3a1a2a"/>`;
      default: return `<path d="M45,${y} Q50,${y + 5} 55,${y}" stroke="#1e1a24" stroke-width="1.8" fill="none" stroke-linecap="round"/>`;
    }
  }

  /* ---------- mythicals (look.mythic): nimbus, mane, crystals, storm, runes, sigil ---------- */
  function mythicBack(S, c, auraC) {
    const g = c.extra || '#ffe14a', a = auraC || g, cy = S.hy + 22;
    let s = `<circle cx="50" cy="${cy + 8}" r="50" fill="${a}" opacity=".16"/><circle cx="50" cy="${cy}" r="36" fill="none" stroke="${g}" stroke-width="2.6" opacity=".95"/><circle cx="50" cy="${cy}" r="31" fill="none" stroke="${shade(g, 0.4)}" stroke-width="1" opacity=".8"/>`;
    for (let i = 0; i < 12; i++) { const t = -Math.PI / 2 + i * Math.PI / 6, L = i % 2 ? 5 : 9, x = 50 + Math.cos(t) * 37.5, y = cy + Math.sin(t) * 37.5, nx = Math.cos(t), ny = Math.sin(t);
      s += `<path d="M${(x - ny * 1.8).toFixed(1)},${(y + nx * 1.8).toFixed(1)} L${(x + nx * L).toFixed(1)},${(y + ny * L).toFixed(1)} L${(x + ny * 1.8).toFixed(1)},${(y - nx * 1.8).toFixed(1)}Z" fill="${g}"/>`; }
    return s;
  }
  function extrasBack(list, c, S) {
    let s = '';
    if (list.includes('starmane') && S) { const cy = S.hy + 24; for (let i = 0; i < 13; i++) { const t = Math.PI * (0.95 + i * 1.1 / 12), x = 50 + Math.cos(t) * 31, y = cy + Math.sin(t) * 29, r = t * 180 / Math.PI + 90; s += `<ellipse cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" rx="5.6" ry="11" transform="rotate(${r.toFixed(0)} ${x.toFixed(1)} ${y.toFixed(1)})" fill="${i % 2 ? shade(c.accent, 0.3) : c.accent}" ${OL}/>`; } }
    if (list.includes('runes')) s += `<path d="M6,74 A44,9 0 0,1 94,74" fill="none" stroke="${c.extra || '#7fe8ff'}" stroke-width="1.8" opacity=".9"/>`;
    if (list.includes('cape')) s += `<path d="M30,52 C18,70 14,86 16,94 L84,94 C86,86 82,70 70,52Z" fill="${c.accent}" ${OL}/>`;
    return s;
  }
  function extrasFront(list, fy, c) {
    const ex = c.extra || c.accent;
    let s = '';
    if (list.includes('runes')) s += `<path d="M6,74 A44,9 0 0,0 94,74" fill="none" stroke="${ex}" stroke-width="1.8"/>` + [[14, 79], [32, 82.5], [50, 83.4], [68, 82.5], [86, 79]].map(([x, y]) => `<rect x="${x - 2.4}" y="${y - 3}" width="4.8" height="6" rx="1" fill="${shade(ex, 0.3)}" stroke="${shade(ex, -0.4)}" stroke-width=".8"/>`).join('');
    if (list.includes('crystals')) s += [[7, 46, 1], [93, 52, .85], [88, 22, .7]].map(([x, y, k]) => `<path d="M${x},${y - 9 * k} L${x + 4 * k},${y} L${x},${y + 9 * k} L${x - 4 * k},${y}Z" fill="${ex}" stroke="${shade(ex, -0.45)}" stroke-width="1"/><path d="M${x},${y - 9 * k} L${x + 1.2 * k},${y} L${x},${y + 9 * k}" fill="${shade(ex, 0.5)}"/>`).join('');
    if (list.includes('storm')) s += [[8, 30, 1], [92, 30, -1]].map(([x, y, d]) => `<path d="M${x},${y - 12} L${x + 7 * d},${y - 3} L${x + 2 * d},${y - 2} L${x + 8 * d},${y + 9} L${x - 1 * d},${y + 1} L${x + 4 * d},${y}Z" fill="${shade(c.accent, 0.15)}" ${OL}/>`).join('');
    if (list.includes('mane')) s += mirror(`<path d="M22,${fy + 4} C16,${fy + 8} 18,${fy + 14} 24,${fy + 16} C20,${fy + 20} 24,${fy + 24} 30,${fy + 22}" fill="${shade(c.body_c, 0.35)}" ${OL}/>`);
    if (list.includes('collar')) s += mirror(`<path d="M34,${fy + 16} L18,${fy - 6} L22,${fy + 20}Z" fill="${c.accent}" ${OL}/>`);
    if (list.includes('bolts')) s += mirror(`<rect x="13" y="${fy + 8}" width="9" height="6" rx="1.5" fill="${ex}" ${OL}/>`);
    if (list.includes('scarf')) s += `<path d="M28,${fy + 18} Q50,${fy + 26} 72,${fy + 18} L72,${fy + 23} Q50,${fy + 31} 28,${fy + 23}Z" fill="${ex}" ${OL}/><path d="M64,${fy + 23} L70,${fy + 36} L76,${fy + 34} L70,${fy + 22}Z" fill="${ex}" ${OL}/>`;
    if (list.includes('gem')) s += `<path d="M50,${fy - 15} L54,${fy - 11} L50,${fy - 7} L46,${fy - 11}Z" fill="${ex}" ${OL}/>`;
    if (list.includes('whiskers')) s += mirror(`<path d="M34,${fy + 7} L22,${fy + 5} M34,${fy + 9} L22,${fy + 11}" stroke="${c.accent}" stroke-width="1.2"/>`);
    if (list.includes('mask')) s += `<path d="M50,${fy - 10} L70,${fy - 10} Q74,${fy + 8} 60,${fy + 12} Q52,${fy + 8} 50,${fy + 4}Z" fill="#f6f2ea" ${OL}/>`;
    if (list.includes('bowtie')) s += `<path d="M50,${fy + 20} L40,${fy + 15} L40,${fy + 25}Z M50,${fy + 20} L60,${fy + 15} L60,${fy + 25}Z" fill="${ex}" ${OL}/>`;
    if (list.includes('glasses')) s += mirror(`<circle cx="40" cy="${fy}" r="7" fill="${ex}" fill-opacity="${ex === '#1a1a1a' ? .9 : .15}" stroke="${ex === '#1a1a1a' ? '#1a1a1a' : c.accent}" stroke-width="1.8"/>`) + `<path d="M47,${fy} L53,${fy}" stroke="#1a1a1a" stroke-width="1.6"/>`;
    return s;
  }

  /* ---------- evolved-form extras (look.stage / look.brows, extras claws · armor · aura) ---------- */
  function aura(c) {
    const a = c.accent || '#ffd84a';
    return `<ellipse cx="50" cy="58" rx="47" ry="44" fill="${a}" opacity=".13"/><ellipse cx="50" cy="58" rx="40" ry="37" fill="none" stroke="${shade(a, 0.45)}" stroke-width="1.6" stroke-dasharray="3 5" opacity=".75"/>` +
      [[8, 30], [92, 34], [14, 80], [88, 78]].map(([x, y], i) => `<circle cx="${x}" cy="${y}" r="${1.6 + (i % 2)}" fill="${shade(a, 0.6)}" opacity=".9"/>`).join('');
  }
  function claws() { return mirror(`<path d="M30,92 l1.5,4 1.5,-4 M35,93 l1.5,4 1.5,-4 M40,92 l1.5,4 1.5,-4" stroke="#1e1a24" stroke-width="1.1" fill="#f6f2ea" stroke-linejoin="round"/>`); }
  function armour(S, c, clip) {
    const m = '#d6dbe4', d = shade(m, -0.35), by = S.fy + 25;   // steel belt with a buckle, and shoulder guards
    return `<g clip-path="url(#${clip})"><path d="M10,${by} Q50,${by + 7} 90,${by} L90,${by + 6} Q50,${by + 13} 10,${by + 6}Z" fill="${m}" stroke="${d}" stroke-width="1.2"/></g><rect x="45" y="${by + 1.5}" width="10" height="8" rx="2" fill="${shade(c.accent || m, 0.1)}" ${OL}/>` +
      mirror(`<path d="M${50 - S.w - 5},${S.fy + 12} Q${50 - S.w + 1},${S.fy + 4} ${50 - S.w + 8},${S.fy + 10} L${50 - S.w + 6},${S.fy + 17} Q${50 - S.w},${S.fy + 15} ${50 - S.w - 4},${S.fy + 18}Z" fill="${shade(c.accent || m, -0.05)}" stroke="${m}" stroke-width="1.6" stroke-linejoin="round"/>`);
  }
  function brows(kind, eyesK, fy, c) {
    const col = shade(c.body_c, -0.55), y = fy - 9;
    if (eyesK === 'one') return `<path d="M42,${y - 3} Q50,${y - (kind === 'fierce' ? 1 : 6)} 58,${y - 3}" stroke="${col}" stroke-width="2.4" stroke-linecap="round" fill="none"/>`;
    return mirror(kind === 'fierce' ? `<path d="M34,${y - 2} L45,${y + 1.5}" stroke="${col}" stroke-width="2.4" stroke-linecap="round"/>` : `<path d="M35,${y} Q40,${y - 3.5} 45,${y - .5}" stroke="${col}" stroke-width="2" stroke-linecap="round" fill="none"/>`);
  }

  function sparkle(x, y, s, col) {
    return `<g transform="translate(${x} ${y}) scale(${s})"><path d="M0,-10 C1,-3 3,-1 10,0 C3,1 1,3 0,10 C-1,3 -3,1 -10,0 C-3,-1 -1,-3 0,-10Z" fill="${col}" stroke="#7a5a00" stroke-width="1"/><circle r="2.2" fill="#ffffff"/></g>`;
  }

  /* ---------- the Uni builder ----------
     sp    : species entry from UNIS
     opts  : { shiny, back, size, noMarker } */
  /* address of a Uni's 2D icon, or null when it has none (js/uni-pics.js lists them; docs/ICONS.md) */
  const PIC_OF = new Map();   // address -> [Uni, shiny], so a picture that fails can be drawn instead
  function picUrl(sp, shiny) {
    const P = typeof UNI_PICS !== 'undefined' && UNI_PICS, own = sp && (shiny ? sp.shinyIcon : sp.icon);   // own: a designer's own icon
    let url = own || null; if (!url && P && sp && !sp.model) { P.set ||= new Set(P.ids.split(' ')); if (P.set.has(sp.id)) url = P.dir + sp.id + (shiny ? '-s' : '') + '.webp?v=' + P.v; }
    if (url) PIC_OF.set(url, [sp, !!shiny]); return url;
  }
  /* An icon that did not load (weak signal): the drawn Uni takes its place at once, and the icon is asked for again
     after each of these waits, in seconds. The moment it loads, it goes back in. Works for every icon on the page. */
  const PIC_RETRY = [2, 6, 20, 60], PIC_TRIES = new Map();   // address -> a promise: did it load after all?
  function again(url) {
    if (!PIC_TRIES.has(url)) PIC_TRIES.set(url, new Promise((done) => {
      const go = (n) => { if (n >= PIC_RETRY.length) { PIC_TRIES.delete(url); return done(null); }
        setTimeout(() => { const u = url + (url.includes('?') ? '&' : '?') + 'try=' + (n + 1), im = new Image(); im.onload = () => done(u); im.onerror = () => go(n + 1); im.src = u; }, PIC_RETRY[n] * 1000); };
      go(0);
    }));
    return PIC_TRIES.get(url);
  }
  function noPic(el) {
    const at = el.tagName.toLowerCase() === 'image' ? 'href' : 'src', url = el.getAttribute(at), of = PIC_OF.get(url); if (!of) return;
    const drawn = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(uni(of[0], { shiny: of[1], noMarker: true, drawn: true }));
    el.setAttribute(at, drawn); again(url).then((ok) => { if (ok && el.getAttribute(at) === drawn) el.setAttribute(at, ok); });
  }
  if (typeof document !== 'undefined') document.addEventListener('error', (e) => { const t = e.target; if (t && t.getAttribute && /^(img|image)$/i.test(t.tagName)) noPic(t); }, true);   // error events do not bubble, so listen on the way down
  function uni(sp, opts = {}) {
    // the 2D icon, drawn from the 3D model (tools/unis/look.mjs --icons); the drawing below stands in where there is none
    const pic = !opts.drawn && picUrl(sp, opts.shiny);
    if (pic) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" ${opts.size ? `width="${opts.size}" height="${opts.size}"` : ''}><image href="${pic}" width="100" height="100" ${opts.back ? 'transform="matrix(-1 0 0 1 100 0)"' : ''}/>${opts.shiny && !opts.noMarker ? sparkle(90, 10, 0.9, SHINY.marker) : ''}</svg>`;
    const look = sp.look;
    const c = Object.assign({ eye: '#1e1a24' }, look, opts.shiny ? sp.shiny : {});
    const S = SHAPES[look.body] || SHAPES.round;
    const id = 'uc' + (clipN++);
    const ex = look.extras || [];
    const back = !!opts.back;
    const b = c.body_c;
    let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${look.mythic ? '-15 -24 130 130' : '-4 -14 108 112'}" ${opts.size ? `width="${opts.size}" height="${opts.size}"` : ''}><defs><clipPath id="${id}"><path d="${S.path}"/></clipPath></defs>`;
    s += `<ellipse cx="50" cy="94" rx="24" ry="4" fill="#000" opacity=".18"/>`;
    if (ex.includes('aura')) s += aura(c);
    const myth = !!look.mythic; if (myth) c.mythic = true;
    if (myth && look.nimbus !== false) s += mythicBack(S, c, sp.aura?.[0]);
    // evolved forms: everything grows a little (taller body, bigger ears/horns/wings/tail)
    const st = look.stage || (myth ? 2 : 0), grow = (svg, x, y, k) => (st && svg ? `<g transform="translate(${x} ${y}) scale(${k}) translate(${-x} ${-y})">${svg}</g>` : svg);
    const pk = 1 + 0.12 * st;
    if (st) s += `<g transform="translate(50 92) scale(${1 + 0.025 * st} ${1 + 0.05 * st}) translate(-50 -92)">`;
    s += topBack(look.top, S.hy, c);
    s += extrasBack(ex, c, S);
    s += grow(wings(look.wings, c), 50, 62, pk);
    s += grow(tail(look.tail, c), 66, 86, pk);
    if (ex.includes('dorsal') && look.horns !== 'spikes') s += [24, 76, 18, 82].map((x, i) => `<path d="M${x - 4},${S.hy + 26 + i * 10} L${x + (x < 50 ? -9 : 9)},${S.hy + 16 + i * 10} L${x + 4},${S.hy + 24 + i * 10}Z" fill="${shade(c.accent, 0.25)}" ${OL}/>`).join('');
    s += `<ellipse cx="37" cy="90" rx="9" ry="5" fill="${shade(b, -0.25)}" ${OL}/><ellipse cx="63" cy="90" rx="9" ry="5" fill="${shade(b, -0.25)}" ${OL}/>`;
    if (ex.includes('claws')) s += claws();
    s += grow(ears(look.ears, S.hy, c), 50, S.hy + 8, 1 + 0.08 * st);
    s += grow(horns(look.horns, S.hy, c), 50, S.hy + 6, pk);
    s += `<path d="${S.path}" fill="${b}" ${OL}/>`;
    if (!back) {
      s += `<g clip-path="url(#${id})"><ellipse cx="50" cy="${S.fy + 26}" rx="18" ry="15" fill="${c.belly}"/></g>`;
    } else {
      s += `<g clip-path="url(#${id})"><ellipse cx="50" cy="${S.hy + 8}" rx="22" ry="10" fill="#ffffff" opacity=".12"/></g>`;
    }
    s += pattern(look.pattern, c, id);
    s += `<g clip-path="url(#${id})"><ellipse cx="36" cy="${S.hy + 12}" rx="9" ry="5" fill="#ffffff" opacity=".22"/></g>`;
    s += mirror(`<ellipse cx="${50 - S.w + 1}" cy="${S.fy + 16}" rx="5.5" ry="7.5" fill="${shade(b, -0.12)}" ${OL}/>`);
    if (!back) {
      if (ex.includes('armor')) s += armour(S, c, id);
      s += extrasFront(ex, S.fy, c);
      if (myth) { const g = c.extra || '#ffe14a', y = S.fy + 24; s += `<path d="M50,${y - 6} L51.6,${y - 1.6} L56,${y} L51.6,${y + 1.6} L50,${y + 6} L48.4,${y + 1.6} L44,${y} L48.4,${y - 1.6}Z" fill="${g}" stroke="${shade(g, -0.4)}" stroke-width=".8"/>`; }   // the chest sigil
      s += `<ellipse cx="33" cy="${S.fy + 7}" rx="4.4" ry="2.6" fill="#ff7a9a" opacity=".45"/><ellipse cx="67" cy="${S.fy + 7}" rx="4.4" ry="2.6" fill="#ff7a9a" opacity=".45"/>`;
      const ek = 1 - 0.05 * st;   // evolved forms: slightly smaller, more grown-up eyes
      s += ek < 1 ? `<g transform="translate(50 ${S.fy}) scale(${ek}) translate(-50 ${-S.fy})">${eyes(look.eyes, S.fy, c)}</g>` : eyes(look.eyes, S.fy, c);
      if (look.brows) s += brows(look.brows, look.eyes, S.fy, c);
      s += mouth(look.mouth, S.fy, c);
    } else if (ex.includes('collar')) {
      s += mirror(`<path d="M34,${S.fy + 16} L18,${S.fy - 6} L22,${S.fy + 20}Z" fill="${c.accent}" ${OL}/>`);
    }
    s += top(look.top, S.hy, c);
    if (st) s += '</g>';
    if (opts.shiny && !opts.noMarker) s += sparkle(92, -4, 0.9, SHINY.marker);
    return s + '</svg>';
  }

  /* ---------- the ancient coin ---------- */
  function coin(col = '#c9a04a', size) {
    const d = shade(col, -0.35), l = shade(col, 0.4);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" ${size ? `width="${size}" height="${size}"` : ''}><circle cx="20" cy="20" r="18" fill="${d}"/><circle cx="20" cy="19" r="17" fill="${col}" stroke="${d}" stroke-width="1"/><circle cx="20" cy="19" r="13.5" fill="none" stroke="${d}" stroke-width="1" stroke-dasharray="1.5 2"/>
      <path d="M20,19 m0,-1.5 a1.5,1.5 0 1,1 -1.5,1.5 a3,3 0 1,1 3,3 a4.5,4.5 0 1,1 -4.5,-4.5 a6,6 0 1,1 6,6 a7.5,7.5 0 1,1 -7.5,-7.5" fill="none" stroke="${d}" stroke-width="1.3" stroke-linecap="round"/>
      <path d="M8,12 A13,13 0 0,1 26,6" stroke="${l}" stroke-width="2" fill="none" stroke-linecap="round" opacity=".8"/></svg>`;
  }

  /* ---------- item icons ---------- */
  function item(it, size = 40) {
    const c = it.colour || '#c9a04a';
    const wrap = (g) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${size}" height="${size}">${g}</svg>`;
    switch (it.icon) {
      case 'coin': return coin(c, size);
      case 'potion': return wrap(`<rect x="16" y="5" width="8" height="7" rx="1" fill="#c9a074" ${OL}/><path d="M16,12 L16,16 C9,18 7,24 8,29 C9,35 14,37 20,37 C26,37 31,35 32,29 C33,24 31,18 24,16 L24,12Z" fill="#e8f4ff" ${OL}/><path d="M9.5,26 C10,33 15,35 20,35 C25,35 30,33 30.5,26Z" fill="${c}"/><circle cx="15" cy="22" r="2" fill="#fff" opacity=".7"/>`);
      case 'feather': return wrap(`<path d="M10,36 C14,24 20,12 32,4 C34,14 28,26 14,32Z" fill="${c}" ${OL}/><path d="M10,36 L26,14" stroke="${shade(c, -0.4)}" stroke-width="1.4"/>`);
      case 'scroll': return wrap(`<rect x="8" y="8" width="24" height="24" fill="#f6ebcf" ${OL}/><rect x="5" y="5" width="30" height="5" rx="2.5" fill="${c}" ${OL}/><rect x="5" y="30" width="30" height="5" rx="2.5" fill="${c}" ${OL}/><path d="M12,15 H28 M12,20 H26 M12,25 H24" stroke="${shade(c, -0.3)}" stroke-width="1.5"/>`);
      case 'dust': return wrap(`<path d="M10,16 C8,26 10,36 20,36 C30,36 32,26 30,16Z" fill="#8a6ab0" ${OL}/><path d="M12,16 L28,16 L24,11 L16,11Z" fill="#6a4a90" ${OL}/>${sparkle(14, 8, .35, c)}${sparkle(26, 6, .45, c)}${sparkle(20, 25, .5, '#fff')}`);
      case 'lantern': return wrap(`<path d="M14,8 H26 L28,12 H12Z" fill="#5a4a3a" ${OL}/><rect x="12" y="12" width="16" height="20" rx="3" fill="${c}" ${OL}/><rect x="16" y="15" width="8" height="14" rx="2" fill="#fff6c0"/><path d="M14,32 H26 L24,36 H16Z" fill="#5a4a3a" ${OL}/><path d="M20,8 C20,4 24,3 24,5" stroke="#5a4a3a" stroke-width="1.8" fill="none"/>`);
      case 'smoke': return wrap(`<g fill="${c}" ${OL}><circle cx="14" cy="24" r="8"/><circle cx="24" cy="18" r="9"/><circle cx="28" cy="28" r="7"/></g><circle cx="24" cy="18" r="7" fill="${shade(c, 0.3)}"/>`);
      case 'berry': return wrap(`<path d="M20,10 C14,4 8,6 8,10 C12,10 16,10 20,12Z" fill="#3a9a3a" ${OL}/><circle cx="20" cy="24" r="12" fill="${c}" ${OL}/><circle cx="15" cy="20" r="3" fill="#fff" opacity=".6"/>`);
      case 'food': return wrap(`<path d="M6,20 C12,10 26,10 32,20 C26,30 12,30 6,20Z" fill="${c}" ${OL}/><path d="M32,20 L38,13 L38,27Z" fill="${c}" ${OL}/><circle cx="12" cy="18" r="1.6" fill="#1e1a24"/><path d="M18,15 Q21,20 18,25 M23,15 Q26,20 23,25" stroke="${shade(c, -0.3)}" stroke-width="1.2" fill="none"/>`);
      case 'stone': return wrap(`<path d="M20,4 L31,13 L27,33 L13,33 L9,13Z" fill="${c}" ${OL}/><path d="M20,4 L22,16 L31,13 M22,16 L27,33 M22,16 L9,13" stroke="${shade(c, -0.3)}" stroke-width="1" fill="none"/><path d="M14,14 L19,8" stroke="#fff" stroke-width="2" stroke-linecap="round" opacity=".75"/>${sparkle(32, 6, .35, '#fff')}`);
      case 'relic': return wrap(`<circle cx="20" cy="21" r="15" fill="${shade(c, -0.35)}" ${OL}/><path d="M20,8 L30,21 L20,34 L10,21Z" fill="${c}" ${OL}/><path d="M20,8 L20,34 M10,21 L30,21" stroke="${shade(c, -0.35)}" stroke-width="1"/><circle cx="20" cy="21" r="3.4" fill="#ffe14a" ${OL}/>${sparkle(33, 7, .4, '#ffe14a')}`);
      case 'cake': return wrap(`<path d="M6,24 L34,24 L31,34 L9,34Z" fill="#d8a060" ${OL}/><path d="M6,24 C6,16 34,16 34,24Z" fill="${c}" ${OL}/><circle cx="20" cy="14" r="4" fill="#e8402a" ${OL}/>`);
      default: return wrap(`<circle cx="20" cy="20" r="14" fill="${c}" ${OL}/>`);
    }
  }

  /* ---------- chests (one style per land) ---------- */
  function chest(landId, size = 56, open = false) {
    const L = LANDS[landId], ch = L.chest, b = ch.body, t = ch.trim;
    const lid = open ? `transform="translate(0,-10) rotate(-18 10 18)"` : '';
    let emblem = '';
    if (landId === 'gloom') emblem = `<path d="M30,27 C26,23 22,24 20,26 C22,26 24,28 24,30 C26,29 28,30 30,32 C32,30 34,29 36,30 C36,28 38,26 40,26 C38,24 34,23 30,27Z" fill="${t}"/>`;
    else if (landId === 'dragon') emblem = `<path d="M30,23 C26,28 26,32 30,35 C34,32 34,28 30,23Z" fill="#ff8a2a"/><circle cx="30" cy="31" r="1.8" fill="#ffe86a"/>`;
    else if (landId === 'arcane') emblem = `<path d="M30,22 l2.4,5 5.4,.7 -4,3.7 1,5.4 -4.8,-2.6 -4.8,2.6 1,-5.4 -4,-3.7 5.4,-.7Z" fill="${t}"/>`;
    else if (landId === 'pixel') emblem = `<rect x="25" y="24" width="10" height="10" fill="#fff"/><rect x="27" y="26" width="6" height="6" fill="${t}"/>`;
    else emblem = `<circle cx="30" cy="29" r="5" fill="none" stroke="${t}" stroke-width="2"/><circle cx="30" cy="29" r="1.6" fill="${t}"/>`;
    const square = landId === 'pixel';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 60 50" width="${size}" height="${size * 50 / 60}">
      <ellipse cx="30" cy="46" rx="24" ry="3.5" fill="#000" opacity=".22"/>
      ${open ? `<ellipse cx="30" cy="20" rx="20" ry="8" fill="${ch.glow}" opacity=".9"/>` : ''}
      <rect x="8" y="20" width="44" height="24" rx="${square ? 0 : 3}" fill="${b}" ${OL}/>
      <rect x="8" y="38" width="44" height="4" fill="${shade(b, -0.25)}"/>
      <g ${lid}><path d="${square ? 'M8,20 L8,8 L52,8 L52,20Z' : 'M8,20 C8,6 52,6 52,20Z'}" fill="${shade(b, 0.12)}" ${OL}/>
      <path d="M14,${square ? 8 : 10} L14,20 M46,${square ? 8 : 10} L46,20" stroke="${t}" stroke-width="3"/></g>
      <path d="M14,20 L14,44 M46,20 L46,44" stroke="${t}" stroke-width="3"/>
      ${emblem}</svg>`;
  }

  /* ---------- small UI icons ---------- */
  function shinyBadge(size = 16) {
    return `<svg class="shinymark" xmlns="http://www.w3.org/2000/svg" viewBox="-12 -12 24 24" width="${size}" height="${size}" aria-label="Shiny">${sparkle(0, 0, 1.05, SHINY.marker).replace(/<g transform="[^"]*">/, '<g>')}</svg>`;
  }

  /* ---------- explorer avatar for the map (canvas) ---------- */
  function drawPlayer(ctx, x, y, dir, t, col, moving) {
    const bob = moving ? Math.sin(t * 14) * 2 : 0;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.beginPath(); ctx.ellipse(0, 14, 13, 5, 0, 0, 7); ctx.fill();
    ctx.translate(0, bob);
    ctx.lineWidth = 2.2; ctx.strokeStyle = '#1e1a24';
    ctx.fillStyle = col; ctx.beginPath(); ctx.ellipse(0, 2, 11, 13, 0, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#ffe2c8'; ctx.beginPath(); ctx.arc(0, -14, 10, 0, 7); ctx.fill(); ctx.stroke();
    ctx.fillStyle = shade(col, -0.3); ctx.beginPath(); ctx.ellipse(0, -20, 11, 6, 0, Math.PI, 0); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#1e1a24';
    const ex = Math.cos(dir) * 3;
    ctx.beginPath(); ctx.arc(-3.5 + ex, -13, 1.7, 0, 7); ctx.arc(3.5 + ex, -13, 1.7, 0, 7); ctx.fill();
    ctx.restore();
  }

  /* ---------- map pen: shapes with hand-drawn wobble ---------- */
  function makePen(ctx, st, seed) {
    let s = seed >>> 0 || 1;
    const rnd = () => (s = (s * 1664525 + 1013904223) >>> 0) / 4294967296;
    const j = () => (rnd() - 0.5) * st.wobble;
    const poly = (pts, fill, close = true, lw = 2) => {
      ctx.beginPath();
      pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + j(), y + j()) : ctx.moveTo(x + j(), y + j())));
      if (close) ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      ctx.lineWidth = lw; ctx.strokeStyle = st.line; ctx.stroke();
      if (st.wobble > 2 && fill) { ctx.save(); ctx.globalAlpha = 0.35; ctx.beginPath(); pts.forEach(([x, y], i) => (i ? ctx.lineTo(x + j(), y + j()) : ctx.moveTo(x + j(), y + j()))); if (close) ctx.closePath(); ctx.lineWidth = 1; ctx.stroke(); ctx.restore(); }
    };
    const circle = (x, y, r, fill, lw = 2) => { const n = 16, p = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; p.push([x + Math.cos(a) * r, y + Math.sin(a) * r]); } poly(p, fill, true, lw); };
    const rect = (x, y, w, h, fill, lw = 2) => poly([[x, y], [x + w, y], [x + w, y + h], [x, y + h]], fill, true, lw);
    const hatch = (x, y, w, h) => { if (!st.hatch) return; ctx.save(); ctx.globalAlpha = 0.5; ctx.strokeStyle = st.line; ctx.lineWidth = 1; for (let i = 0; i < w + h; i += 5) { ctx.beginPath(); ctx.moveTo(x + i, y); ctx.lineTo(x + i - h, y + h); ctx.stroke(); } ctx.restore(); };
    return { poly, circle, rect, hatch, rnd };
  }

  /* ---------- map decorations (canvas) ----------
     Each takes (pen, ctx, x, y, size, fillColour, style). Add a new one
     here and list its name in a land's `decor` in data.js. */
  const DECOR = {
    deadtree(p, c, x, y, s, f, st) { p.poly([[x - 3, y], [x - 2, y - 30 * s], [x - 14 * s, y - 44 * s], [x - 1, y - 34 * s], [x + 2, y - 50 * s], [x + 4, y - 34 * s], [x + 14 * s, y - 42 * s], [x + 3, y - 28 * s], [x + 4, y]], mix(st.line, f, 0.5)); },
    tomb(p, c, x, y, s, f) { p.poly([[x - 9 * s, y], [x - 9 * s, y - 16 * s], [x - 5 * s, y - 22 * s], [x + 5 * s, y - 22 * s], [x + 9 * s, y - 16 * s], [x + 9 * s, y]], f); p.poly([[x, y - 18 * s], [x, y - 8 * s]], null, false, 1.6); p.poly([[x - 4 * s, y - 14 * s], [x + 4 * s, y - 14 * s]], null, false, 1.6); },
    castle(p, c, x, y, s, f) { s *= 1.6; p.rect(x - 22 * s, y - 30 * s, 44 * s, 30 * s, f); p.hatch(x + 6 * s, y - 30 * s, 16 * s, 30 * s); p.poly([[x - 28 * s, y], [x - 28 * s, y - 44 * s], [x - 16 * s, y - 44 * s], [x - 16 * s, y]], f); p.poly([[x - 31 * s, y - 44 * s], [x - 22 * s, y - 62 * s], [x - 13 * s, y - 44 * s]], f); p.poly([[x + 16 * s, y], [x + 16 * s, y - 50 * s], [x + 28 * s, y - 50 * s], [x + 28 * s, y]], f); p.poly([[x + 13 * s, y - 50 * s], [x + 22 * s, y - 70 * s], [x + 31 * s, y - 50 * s]], f); p.poly([[x - 5 * s, y], [x - 5 * s, y - 12 * s], [x, y - 16 * s], [x + 5 * s, y - 12 * s], [x + 5 * s, y]], '#1e1a24'); },
    lamp(p, c, x, y, s, f, st) { p.poly([[x, y], [x, y - 30 * s]], null, false, 2.4); p.rect(x - 4 * s, y - 38 * s, 8 * s, 8 * s, '#ffd86a'); },
    pine(p, c, x, y, s, f) { p.poly([[x - 3, y], [x - 3, y - 8 * s], [x + 3, y - 8 * s], [x + 3, y]], mix(f, '#5a3a1a', 0.5)); p.poly([[x - 16 * s, y - 8 * s], [x, y - 30 * s], [x + 16 * s, y - 8 * s]], f); p.poly([[x - 12 * s, y - 22 * s], [x, y - 42 * s], [x + 12 * s, y - 22 * s]], f); },
    rock(p, c, x, y, s, f) { p.poly([[x - 16 * s, y], [x - 12 * s, y - 12 * s], [x - 2 * s, y - 18 * s], [x + 10 * s, y - 14 * s], [x + 16 * s, y]], mix(f, '#8a8a8a', 0.5)); },
    longhouse(p, c, x, y, s, f) { s *= 1.3; p.rect(x - 24 * s, y - 14 * s, 48 * s, 14 * s, mix(f, '#8a5a32', 0.6)); p.poly([[x - 28 * s, y - 14 * s], [x, y - 32 * s], [x + 28 * s, y - 14 * s]], mix(f, '#5a3a1a', 0.5)); p.poly([[x - 4 * s, y - 34 * s], [x, y - 28 * s], [x + 4 * s, y - 34 * s]], null, false); p.rect(x - 4 * s, y - 10 * s, 8 * s, 10 * s, '#2a1a10'); },
    sea(p, c, x, y, s, f, st) { const col = st.sea || mix(f, '#4a8ac8', 0.6); p.poly([[x - 40 * s, y], [x - 30 * s, y - 16 * s], [x, y - 22 * s], [x + 34 * s, y - 14 * s], [x + 42 * s, y], [x + 10 * s, y + 10 * s]], col); for (let i = -1; i <= 1; i++) p.poly([[x + i * 16 * s - 6, y - 6], [x + i * 16 * s, y - 10], [x + i * 16 * s + 6, y - 6]], null, false, 1.4); },
    crookedhouse(p, c, x, y, s, f) { s *= 1.3; p.poly([[x - 12 * s, y], [x - 14 * s, y - 26 * s], [x + 10 * s, y - 28 * s], [x + 12 * s, y]], mix(f, '#e8dcc0', 0.4)); p.poly([[x - 18 * s, y - 24 * s], [x - 4 * s, y - 50 * s], [x + 16 * s, y - 26 * s]], mix(f, '#3a2a4a', 0.6)); p.rect(x - 5 * s, y - 18 * s, 7 * s, 7 * s, '#ffd86a'); p.rect(x + 6 * s, y - 46 * s, 5 * s, 12 * s, mix(f, '#5a3a3a', 0.5)); },
    cauldron(p, c, x, y, s, f) { p.circle(x, y - 10 * s, 12 * s, '#2a2a2a'); p.rect(x - 14 * s, y - 22 * s, 28 * s, 4 * s, '#3a3a3a'); p.circle(x - 4 * s, y - 28 * s, 3 * s, '#7fe07a', 1); p.circle(x + 4 * s, y - 32 * s, 2.4 * s, '#7fe07a', 1); },
    owltree(p, c, x, y, s, f) { p.rect(x - 5 * s, y - 26 * s, 10 * s, 26 * s, mix(f, '#6a4a2a', 0.6)); p.circle(x, y - 40 * s, 20 * s, mix(f, '#3a7a3a', 0.6)); p.circle(x - 4 * s, y - 42 * s, 2.4 * s, '#ffd86a', 1); p.circle(x + 4 * s, y - 42 * s, 2.4 * s, '#ffd86a', 1); },
    block(p, c, x, y, s, f) { p.rect(x - 12 * s, y - 24 * s, 24 * s, 24 * s, '#e8702a'); p.rect(x - 12 * s, y - 12 * s, 24 * s, 2 * s, '#a8420c', 1); p.rect(x - 1 * s, y - 24 * s, 2 * s, 12 * s, '#a8420c', 1); },
    hill(p, c, x, y, s, f) { p.poly([[x - 34 * s, y], [x - 26 * s, y - 26 * s], [x, y - 36 * s], [x + 26 * s, y - 26 * s], [x + 34 * s, y]], '#3fae3a'); p.rect(x - 14 * s, y - 14 * s, 6 * s, 6 * s, '#5fd85a', 1); p.rect(x + 8 * s, y - 20 * s, 6 * s, 6 * s, '#5fd85a', 1); },
    flowerpix(p, c, x, y, s, f) { p.rect(x - 1.5 * s, y - 12 * s, 3 * s, 12 * s, '#2a8a2a', 1); p.rect(x - 6 * s, y - 20 * s, 12 * s, 8 * s, '#ff5a6a'); p.rect(x - 2 * s, y - 18 * s, 4 * s, 4 * s, '#ffe14a', 1); },
    towerpix(p, c, x, y, s, f) { s *= 1.4; p.rect(x - 14 * s, y - 40 * s, 28 * s, 40 * s, '#d8d8e8'); for (let i = -2; i <= 1; i++) p.rect(x + i * 7 * s, y - 46 * s, 5 * s, 6 * s, '#d8d8e8'); p.rect(x - 5 * s, y - 14 * s, 10 * s, 14 * s, '#1a1a1a'); p.rect(x - 4 * s, y - 32 * s, 8 * s, 8 * s, '#5fb8ff'); },
    cloudpix(p, c, x, y, s, f) { p.rect(x - 20 * s, y - 40 * s, 40 * s, 10 * s, '#ffffff'); p.rect(x - 12 * s, y - 48 * s, 24 * s, 10 * s, '#ffffff'); },
    column(p, c, x, y, s, f) { p.rect(x - 7 * s, y - 34 * s, 14 * s, 34 * s, mix(f, '#f2efe6', 0.6)); p.rect(x - 10 * s, y - 38 * s, 20 * s, 5 * s, mix(f, '#f2efe6', 0.6)); p.rect(x - 10 * s, y - 3 * s, 20 * s, 3 * s, mix(f, '#f2efe6', 0.6)); },
    hedge(p, c, x, y, s, f) { p.poly([[x - 20 * s, y], [x - 20 * s, y - 10 * s], [x - 10 * s, y - 16 * s], [x + 10 * s, y - 16 * s], [x + 20 * s, y - 10 * s], [x + 20 * s, y]], mix(f, '#4a9a4a', 0.6)); },
    /* ---- hub landmarks (used by LANDMARKS in data.js) ---- */
    gate(p, c, x, y, s, f, st) { const g = mix(f, '#f2efe6', .5); p.rect(x - 90 * s, y - 50 * s, 22 * s, 50 * s, g); p.rect(x + 68 * s, y - 50 * s, 22 * s, 50 * s, g); p.poly([[x - 96 * s, y - 50 * s], [x - 60 * s, y - 80 * s], [x + 60 * s, y - 80 * s], [x + 96 * s, y - 50 * s]], mix(f, '#d4a520', .6)); },
    clockspire(p, c, x, y, s, f, st) { const g = mix(f, '#e8dcc0', .5); p.poly([[x - 14 * s, y], [x - 8 * s, y - 90 * s], [x + 8 * s, y - 90 * s], [x + 14 * s, y]], g); p.circle(x, y - 70 * s, 22 * s, null, 2.4); p.circle(x, y - 70 * s, 32 * s, null, 1.4); p.circle(x, y - 98 * s, 9 * s, '#ffd24a'); p.poly([[x, y - 70 * s], [x + 12 * s, y - 76 * s]], null, false, 2); },
    overlook(p, c, x, y, s, f, st) { p.circle(x, y - 8 * s, 34 * s, mix(f, '#f2efe6', .4)); p.circle(x, y - 8 * s, 22 * s, st.night ? '#2a5a9a' : '#7fc0e8'); p.rect(x - 4 * s, y - 40 * s, 8 * s, 30 * s, '#e8e4dc'); p.circle(x, y - 46 * s, 9 * s, '#f6f0d0'); p.circle(x + 4 * s, y - 48 * s, 6 * s, st.night ? '#0f1838' : mix(f, '#f2efe6', .4), 1); },
    carousel(p, c, x, y, s, f, st) { p.circle(x, y, 70 * s, st.night ? '#2a5a9a' : '#7fc0e8', 3); p.circle(x, y - 6 * s, 46 * s, mix(f, '#f2efe6', .5)); p.poly([[x - 50 * s, y - 6 * s], [x - 30 * s, y - 50 * s], [x, y - 64 * s], [x + 30 * s, y - 50 * s], [x + 50 * s, y - 6 * s]], mix(f, '#4a6ad8', .5)); p.circle(x, y - 66 * s, 7 * s, '#ffd24a'); for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; p.circle(x + Math.cos(a) * 58 * s, y + Math.sin(a) * 58 * s, 3.4 * s, '#ffffff', 1); } },
    pool(p, c, x, y, s, f, st) { const n = 18, pts = []; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; pts.push([x + Math.cos(a) * 70 * s * (1 + Math.sin(i * 1.7) * .08), y + Math.sin(a) * 38 * s]); } p.poly(pts, st.night ? '#21487e' : '#8cc8ec', true, 2.4); for (let i = -1; i <= 1; i++) p.poly([[x + i * 26 * s - 8, y + 2], [x + i * 26 * s, y - 4], [x + i * 26 * s + 8, y + 2]], null, false, 1.2); },
    hotel(p, c, x, y, s, f, st) { const g = mix(f, '#f2e6c8', .55); p.rect(x - 120 * s, y - 70 * s, 240 * s, 70 * s, g); p.rect(x - 40 * s, y - 110 * s, 80 * s, 110 * s, g); p.circle(x, y - 116 * s, 20 * s, '#ffd24a'); for (let r = 0; r < 2; r++) for (let i = -5; i <= 4; i++) p.rect(x + i * 22 * s + 4, y - 60 * s + r * 26 * s, 10 * s, 12 * s, st.night ? '#ffd86a' : '#7fa8d8', 1); p.rect(x - 14 * s, y - 24 * s, 28 * s, 24 * s, '#3a2a1a'); },
    coaster(p, c, x, y, s, f, st) { const col = st.pixel > 1 ? '#e8402a' : mix(st.line, '#e8402a', .5); const t1 = [], t2 = []; for (let i = 0; i <= 40; i++) { const t = i / 40 * Math.PI * 2; t1.push([x + Math.sin(t) * 70 * s + Math.sin(t * 3) * 14, y + Math.cos(t) * 240 * s]); t2.push([x + Math.sin(t) * 90 * s - Math.sin(t * 2) * 12, y + Math.cos(t) * 260 * s]); } c.save(); c.globalAlpha = .9; p.poly(t1, null, true, 4); c.strokeStyle = col; p.poly(t2, null, true, 3); c.restore(); p.circle(x + 70 * s, y + 100 * s, 9 * s, col); },
    portal(p, c, x, y, s, f, st) { const g = mix(f, '#f2efe6', .25); p.rect(x - 34 * s, y - 60 * s, 12 * s, 60 * s, g); p.rect(x + 22 * s, y - 60 * s, 12 * s, 60 * s, g); p.poly([[x - 40 * s, y - 60 * s], [x, y - 92 * s], [x + 40 * s, y - 60 * s]], f); p.circle(x, y - 100 * s, 7 * s, '#ffd24a'); },
    tree(p, c, x, y, s, f, st) { p.rect(x - 3, y - 10 * s, 6, 10 * s, mix(f, '#5a3a1a', .6), 1.4); p.circle(x, y - 22 * s, 16 * s, f, 1.6); },
    constellation(p, c, x, y, s, f, st) { const pts = [[x - 20, y - 30], [x - 6, y - 40], [x + 8, y - 26], [x + 22, y - 36]]; p.poly(pts, null, false, 1); pts.forEach(([a, b]) => p.circle(a, b, 2.6, st.night ? '#f6e3a1' : '#e8c35a', 1)); },
  };

  return { uni, picUrl, noPic, coin, item, chest, shinyBadge, drawPlayer, makePen, DECOR, shade, mix, sparkle };
})();

/* ---------- eggs & incubators (used by the Eggs sheet and the hatch) ----------
   ART.egg(colour, spots, size, { cracks, shiny })  -> an egg SVG.
   cracks:true draws the crack lines (the hatch animation fades them in
   through the .cracks class). ART.incubator(colour, size, egg) draws an
   incubator capsule, optionally holding an egg SVG.                   */
(() => {
  const OLE = 'stroke="#1e1a24" stroke-width="2" stroke-linejoin="round"';
  ART.egg = function egg(colour = '#f2efe6', spots = '#c9a04a', size = 60, o = {}) {
    const d = ART.shade(colour, -0.18), id = 'eg' + Math.random().toString(36).slice(2, 8);
    const shape = 'M50,8 C72,8 86,40 86,64 C86,86 70,98 50,98 C30,98 14,86 14,64 C14,40 28,8 50,8Z';
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 106" width="${size}" height="${size * 1.06}">
      <defs><clipPath id="${id}"><path d="${shape}"/></clipPath></defs>
      <ellipse cx="50" cy="100" rx="30" ry="5" fill="#000" opacity=".2"/>
      <path d="${shape}" fill="${colour}" ${OLE}/>
      <g clip-path="url(#${id})"><path d="M14,74 C30,92 70,92 86,74 L86,100 L14,100Z" fill="${d}" opacity=".45"/>
      <circle cx="34" cy="40" r="8" fill="${spots}"/><circle cx="64" cy="30" r="6" fill="${spots}"/><circle cx="70" cy="62" r="10" fill="${spots}"/><circle cx="38" cy="74" r="7" fill="${spots}"/><circle cx="52" cy="52" r="4" fill="${spots}"/></g>
      <ellipse cx="36" cy="28" rx="7" ry="11" fill="#fff" opacity=".45" transform="rotate(-24 36 28)"/>
      ${o.cracks ? `<g class="cracks" fill="none" stroke="#1e1a24" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M18,54 L30,48 L36,58 L46,46 L54,58 L64,46 L72,56 L84,50"/><path d="M46,46 L44,36 M64,46 L68,38"/></g>` : ''}
      ${o.shiny ? `<g transform="translate(84 14) scale(.9)"><path d="M0,-10 C1,-3 3,-1 10,0 C3,1 1,3 0,10 C-1,3 -3,1 -10,0 C-3,-1 -1,-3 0,-10Z" fill="${SHINY.marker}" stroke="#7a5a00" stroke-width="1"/></g>` : ''}
    </svg>`;
  };
  ART.incubator = function incubator(colour = '#4fc0e8', size = 60, eggSvg = '') {
    const d = ART.shade(colour, -0.35);
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 100" width="${size * .8}" height="${size}">
      <ellipse cx="40" cy="96" rx="30" ry="4" fill="#000" opacity=".2"/>
      <rect x="10" y="76" width="60" height="18" rx="6" fill="${d}" ${OLE}/>
      <rect x="16" y="14" width="48" height="66" rx="22" fill="#e8f6ff" fill-opacity=".55" ${OLE}/>
      ${eggSvg ? `<g transform="translate(20 30) scale(.4)">${eggSvg.replace(/<\/?svg[^>]*>/g, '')}</g>` : ''}
      <path d="M24,22 C22,40 22,60 24,72" stroke="#fff" stroke-width="3" fill="none" opacity=".7" stroke-linecap="round"/>
      <rect x="12" y="6" width="56" height="12" rx="6" fill="${colour}" ${OLE}/>
      <circle cx="40" cy="85" r="3" fill="#7fffb0"/></svg>`;
  };
  const baseItem = ART.item;
  ART.item = function item(it, size = 40) {
    if (it && it.svg) return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 40" width="${size}" height="${size}">${it.svg}</svg>`;   // an item with its own drawing (the treats in js/buddy-data.js)
    if (it && it.icon === 'incubator') return ART.incubator(it.colour, size);
    if (it && it.icon === 'egg') return ART.egg(it.colour, it.spots || ART.shade(it.colour, -0.3), size * .9);
    return baseItem(it, size);
  };
})();
