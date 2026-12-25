/* =====================================================================
   Uni-mons — HOW RARE TIERS LOOK IN MENUS
   The Mythical card (foil frame, glow, ring of light, stars) and the soft
   Legendary tint, for the Unidex, the Unibox and a Uni's own page.
   Settings: TIER_LOOK in data.js. Guide: docs/MYTHICALS.md, "How they look
   in menus". Preview every state in light and dark: open mythicals.html.

   cls(sp, o)        class names for a tile or card
   vars(sp, o)       its colours, for style="..."
   pic(sp, html, o)  the picture, with the ring of light behind it
   stage(sp, html, o) a card around the big picture on a Uni's page
   o: { shiny, unknown }. Tiers without a row in TIER_LOOK change nothing.
   Only transforms and opacity move, so phones can draw it cheaply; nothing
   moves when the phone asks for less motion.
   ===================================================================== */
const T = () => (typeof TIER_LOOK !== 'undefined' ? TIER_LOOK : {});
export const look = (sp) => T()[sp?.rarity] || null;
export const isFoil = (sp) => look(sp)?.style === 'foil';
const of = (sp, o) => { const L = look(sp); return L && o?.shiny ? { ...L, ...L.shiny } : L; };
export const mark = (sp, o) => of(sp, o)?.mark || '';

const STAR = (s) => `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='96' height='96'><g fill='#fff'>${s.map(([x, y, r]) => `<path d='M${x} ${y - r}Q${x} ${y} ${x + r} ${y}Q${x} ${y} ${x} ${y + r}Q${x} ${y} ${x - r} ${y}Q${x} ${y} ${x} ${y - r}z'/>`).join('')}</g></svg>`)}")`;
const FEW = STAR([[14, 20, 5], [70, 12, 3], [84, 58, 5], [34, 78, 3]]), MANY = STAR([[14, 20, 7], [70, 12, 4], [84, 58, 7], [34, 78, 5], [48, 40, 3], [8, 62, 3], [60, 88, 4]]);
const CSS = `
.tlFoil{--txt:#fff;--mute:#ddd3f2;color:#fff;position:relative;isolation:isolate;overflow:hidden;border:2.5px solid transparent;
 background:radial-gradient(75% 80% at var(--gx,50%) 42%,color-mix(in srgb,var(--ta) 62%,transparent),transparent 72%) padding-box,radial-gradient(70% 80% at 100% 100%,color-mix(in srgb,var(--tb) 42%,transparent),transparent 72%) padding-box,linear-gradient(165deg,var(--c1),var(--c2)) padding-box,linear-gradient(120deg,var(--tf)) border-box;
 box-shadow:0 0 0 1.5px #1e1a24,0 0 12px 1px color-mix(in srgb,var(--ta) 70%,transparent)}
.tlFoil::before{content:"";position:absolute;z-index:-1;inset:0;background:linear-gradient(105deg,transparent 40%,rgba(255,255,255,.34) 50%,transparent 60%);transform:translateX(-110%)}
.tlFoil::after{content:"";position:absolute;z-index:-1;inset:0;background:${FEW} 0 0/96px;opacity:.75}
.tlStage::after,.ubCard.tlFoil::after{-webkit-mask-image:linear-gradient(#000 58%,transparent 74%);mask-image:linear-gradient(#000 58%,transparent 74%)}.dxHero::after{-webkit-mask-image:linear-gradient(90deg,#000 34%,rgba(0,0,0,.28) 44%);mask-image:linear-gradient(90deg,#000 34%,rgba(0,0,0,.28) 44%)}
.tlFoil.tlShiny::after{background-image:${MANY};opacity:1}
.tlFoil.tlShiny{border-width:3.5px;background:radial-gradient(60% 70% at var(--gx,50%) 42%,color-mix(in srgb,var(--ta) 45%,transparent),transparent 75%) padding-box,linear-gradient(115deg,rgba(255,60,160,.72),rgba(255,160,40,.62) 20%,rgba(40,220,150,.55) 40%,rgba(40,160,255,.68) 60%,rgba(170,80,255,.72) 80%,rgba(255,60,160,.72)) padding-box,linear-gradient(165deg,var(--c1),var(--c2)) padding-box,linear-gradient(120deg,var(--tf)) border-box;
 box-shadow:0 0 0 1.5px #1e1a24,0 0 0 3.5px #ffe27a,0 0 20px 3px color-mix(in srgb,#ffe27a 75%,transparent)}
.tlPic{position:relative;display:block}
.tlPic::before{content:"";position:absolute;z-index:-1;left:50%;top:50%;width:84%;aspect-ratio:1;margin:-42% 0 0 -42%;border-radius:50%;border:2.5px solid color-mix(in srgb,var(--tb) 80%,#fff);box-shadow:0 0 9px 1px var(--ta),inset 0 0 12px var(--ta);opacity:.85}
.tlShiny .tlPic::before{border:3px double #fff3b0;box-shadow:0 0 12px 3px #ffe27a,inset 0 0 14px var(--ta)}
.tlFoil .rar{text-shadow:none}
.tlTint{background:radial-gradient(85% 75% at 50% 45%,color-mix(in srgb,var(--ta) 40%,transparent),color-mix(in srgb,var(--tb) 14%,transparent) 75%,transparent)}
.ubCard.tlTint:not(.team){border-color:color-mix(in srgb,var(--ta) 65%,transparent)}
.tlStage{border-radius:18px;padding:14px 10px 10px;margin:2px 0 8px}.tlStage.tlTint{border:2px solid color-mix(in srgb,var(--ta) 60%,transparent)}
#modal .tlStage+.sub{margin-top:6px}#modal .tlStage.tlShiny{margin:14px 3px 12px}.tlStage .tlPic{width:max-content;margin:0 auto 6px}.tlStage .tlPic svg{display:block}
.tlStage .rar,.dxHero .rar{filter:brightness(1.25)}
#modal .box:has(>.tlStage.tlFoil),#modal .box:has(>.tlPage){border-color:transparent;background:linear-gradient(var(--panel),var(--panel)) padding-box,linear-gradient(120deg,var(--tlF0)) border-box}
.tlH{justify-content:center!important;gap:6px!important}.tlH span{background:linear-gradient(90deg,var(--tlF1));-webkit-background-clip:text;background-clip:text;color:transparent;font-weight:800}
@media (prefers-reduced-motion:no-preference){
.tlFoil:not(.tlStill)::before{animation:tlSheen 6s ease-in-out infinite}
.tlFoil:not(.tlStill)::after{animation:tlStars 3.2s ease-in-out infinite alternate}
.tlFoil.tlShiny:not(.tlStill)::before{animation-duration:3.4s}.tlFoil.tlShiny:not(.tlStill)::after{animation-duration:1.8s}
.tlFoil:not(.tlStill) .tlPic::before{animation:tlRing 3.2s ease-in-out infinite alternate}}
@keyframes tlSheen{0%,45%{transform:translateX(-110%)}75%,100%{transform:translateX(110%)}}
@keyframes tlStars{from{opacity:.35}to{opacity:1}}
@keyframes tlRing{from{transform:scale(.95);opacity:.6}to{transform:scale(1.03);opacity:1}}`;
export function ensureCss() {
  if (typeof document === 'undefined' || document.getElementById('tlCss')) return;
  const st = document.createElement('style'), f = Object.values(T()).find((L) => L.style === 'foil')?.foil || ['#fff', '#fff'];
  st.id = 'tlCss'; st.textContent = `:root{--tlF0:${f.join(',')};--tlF1:${f.map((c) => `color-mix(in srgb,${c} 72%,light-dark(#2a0a4a,#fff))`).join(',')}}` + CSS; document.head.appendChild(st);
}
export function cls(sp, o = {}) {
  const L = look(sp); if (!L || (L.style === 'tint' && o.unknown)) return ''; ensureCss();
  return L.style === 'foil' ? ` tlFoil${o.shiny ? ' tlShiny' : ''}${o.unknown ? ' tlUnknown' : ''}${L.motion === false ? ' tlStill' : ''}` : ' tlTint';
}
export function vars(sp, o = {}) {
  const L = of(sp, o); if (!L) return '';
  const [a, b] = (o.unknown && L.unknown) || L.colours || sp.aura || [RARITY[sp.rarity]?.colour || '#ff4fd8', '#ffffff'];
  return `--ta:${a};--tb:${b || a};` + (L.style === 'foil' ? `--c1:${L.card[0]};--c2:${L.card[1]};--tf:${L.foil.join(',')};` : '');
}
export const pic = (sp, html, o) => (isFoil(sp) ? `<span class="tlPic">${html}</span>` : html);
export const stage = (sp, html, o = {}) => (look(sp) ? `<div class="tlStage${cls(sp, o)}" style="${vars(sp, o)}">${html}</div>` : `<div>${html}</div>`);
