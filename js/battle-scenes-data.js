/* =====================================================================
   Uni-mons — BATTLE AND CATCH SCENES (settings)
   What stands behind the Unis in a battle and in the catch screen when AR
   is off. One entry per land. The painted scenery is a set of pictures in
   scenes/ (made by tools/blender/make_backdrops.py, or your own painting);
   the sky, moon, clouds, mist, particles, birds and light are drawn live
   from the numbers here. Full guide: docs/BATTLE-SCENES.md

   Each land:
     pictures : file names in scenes/ without the ending. `battle` and
                `catch` are needed; `leader` and `boss` are optional special
                versions for land leaders and group bosses.
     sky      : top / middle / horizon colours, clouds, stars, aurora, and
                a sun or moon. `at` = [side, up] on a phone screen: side -1
                (left edge) to 1 (right edge), up 0 (horizon) to 1 (top).
     mist     : drifting mist over the ground. amount 0 = none.
     glow     : how strong the lamps are (1 = as painted) and how much they
                flicker (0 = steady).
     wind     : how much grass, leaves and cloth sway (0 = still).
     light    : the light on the Unis, so they belong in the scene.
                key = main light, rim = edge light from behind.
     shadow   : colour and strength of the Unis' shadows.
     particles: what floats in the air. kind: dot, spark, petal, leaf,
                ember, square, star, bubble, snow.
     birds    : little far-off flyers. kind: bird, bat, wyvern.
     leader / boss : anything here replaces the land's own setting in that
                kind of battle (only what differs needs to be listed).
   ===================================================================== */
export const SCENE_SETTINGS = {
  on: true,                 // false = the old plain backdrop
  folder: 'scenes/',
  fadeIn: 0.45,             // seconds the painted scene takes to appear once downloaded
  cameraDrift: 0.12,        // slow camera drift that gives the scene depth (0 = still)
  keepLands: 3,             // how many lands' pictures stay in memory
  preloadMetres: 120,       // on the map: fetch the pictures of the nearest wild Uni's land this early
  quality: 'auto',          // 'auto' (measures the phone), 'full' or 'light'
  autoLight: { belowFps: 27, forSeconds: 2.5 },   // auto: switch to light when it runs slower than this for this long
  light: { particles: 0.4, pixelRatio: 1.25 },    // light version: fewer particles, slightly softer picture, no wind, mist or real shadows
};

/* THE BATTLE'S UNIS. The game measures every Uni's own shape and the info boxes on the screen, and then
   places and sizes both Unis to fit. There is no list of Unis to keep up: new ones just work.
   `meTurn` / `foeTurn` = which way they face (degrees; 0 = towards you, 180 = away).

   foeFit = the opponent. It stands on the picture's far circle at its own size, clear of both info boxes.
     size         how big opponents are drawn (1 = as big as your own Uni would be at that distance). It is the same
                  for every Uni, so a small one stays small next to a big one
                  (models with a `scale` of 1.3 or more, like Mythicals, are big enough and skip this)
     smallest     on a small phone everything is smaller: no opponent is drawn smaller than about this many pixels
     tallest      a very big one is drawn smaller if it would fill more than this share of the free height ...
     widest       ... or this share of the screen's width
     gap, top     pixels left free under its feet (above your info box) and over its head
     behindBox    how much of its width may go behind its own info box (a wing tip)
     back         how far back it may step when the boxes leave little room (units)
   meFit = your own Uni. It is only ever made smaller, never bigger.
     overlap      how much of the opponent's width it may cover
     left         how far past the left edge it may reach (share of the screen's width)
     feet         0 = stands where the picture's circle is, 1 = right above the text bar
     behindBox    how much of its height may go behind the opponent's info box
     minScale     the smallest it may be drawn
   moveUp = the whole view may move up so the info boxes cover nothing important (false = never).

   The two camera positions. The pictures are painted from exactly these spots, so if you change
   pos, look or fov here, change VIEWS in tools/blender/backdrops/kit.py too and paint again.
   `show` is how much of the picture's height a phone shows (degrees); smaller = closer. */
export const SCENE_VIEWS = {
  battle: { pos: [-2.8, 2.05, 11.6], look: [0.35, 0.8, -1.2], fov: 46, aspect: 1.6, show: 36, showMax: 45, foe: [2.95, 0, -4.85], me: [-1.72, 0, 2.75], meTurn: 160, foeTurn: -14, moveUp: true,
    foeFit: { size: 1.22, smallest: 56, tallest: 1, widest: 0.6, gap: 8, top: 8, behindBox: 0.25, back: 5 },
    meFit: { overlap: 0.16, left: 0.03, feet: 0.35, behindBox: 0.05, minScale: 0.5 } },
  catch: { pos: [0, 1.5, 0], look: [0, 1, -7], fov: 57, aspect: 1.25, show: 55, showMax: 57 },
};

export const BATTLE_SCENES = {
  gloom: {
    pictures: { battle: 'gloom_battle', catch: 'gloom_catch', leader: 'gloom_battle_leader', boss: 'gloom_battle_boss' },
    sky: { top: '#0d0f30', middle: '#34307a', horizon: '#7f6cc0', clouds: 0.4, cloudColour: '#7c74c4', cloudSpeed: 0.6, stars: 0.8,
      disc: { kind: 'moon', at: [0.7, 0.72], atCatch: [0.52, 0.74], size: 0.17, colour: '#f4f0ff', glow: '#a9a0ff', glowSize: 0.7 } },
    mist: { amount: 0.5, colour: '#9a94e0' },
    glow: { strength: 1.05, flicker: 0.28 },
    wind: 0.7,
    light: { sky: '#dcdcff', ground: '#5c567c', power: 1.5, key: '#fff0dc', keyPower: 1.2, rim: '#a8b4ff', rimPower: 1.6 },
    shadow: { colour: '#0c0a22', strength: 0.5 },
    particles: { kind: 'dot', colours: ['#ffd27a', '#b6ff9a', '#ffe9b0'], count: 34, size: 0.13, speed: 0.25, rise: 0.05, glow: true },
    birds: { kind: 'bat', colour: '#15122c', count: 7, size: 0.95 },
    leader: { sky: { horizon: '#a0608f' }, glow: { strength: 1.15 }, particles: { kind: 'ember', colours: ['#ffb050', '#ff7a3a'], count: 46, rise: 0.6 } },
    boss: { sky: { top: '#14061a', middle: '#4a1238', horizon: '#b8425a', cloudColour: '#d05a70', clouds: 0.9, cloudSpeed: 1.8, stars: 0.25, disc: { colour: '#ffb0a8', glow: '#ff4a5a', size: 0.21 } }, mist: { amount: 0.75, colour: '#b04468' }, lightning: 0.5,
      light: { sky: '#ffdce4', ground: '#6a4058', rim: '#ff7a90', rimPower: 2.0 }, particles: { kind: 'ember', colours: ['#ff5a6a', '#ffb080'], count: 60, rise: 0.8, size: 0.12 } },
  },
  hub: {
    pictures: { battle: 'hub_battle', catch: 'hub_catch', leader: 'hub_battle_leader', boss: 'hub_battle_boss' },
    sky: { top: '#1d2464', middle: '#6b5aa6', horizon: '#f9bd86', clouds: 0.35, cloudColour: '#ffc9ae', cloudSpeed: 0.5, stars: 1.0,
      disc: { kind: 'moon', at: [0.28, 0.80], atCatch: [-0.42, 0.80], size: 0.09, colour: '#fff4dc', glow: '#ffc890', glowSize: 0.55 } },
    mist: { amount: 0 },
    glow: { strength: 1, flicker: 0.2 },
    wind: 0.6,
    light: { sky: '#ffe6e0', ground: '#a08890', power: 1.45, key: '#fff0dc', keyPower: 1.2, rim: '#ffd09a', rimPower: 1.6 },
    shadow: { colour: '#3a2450', strength: 0.42 },
    particles: { kind: 'star', colours: ['#fff2b8', '#ffd88a', '#ffffff'], count: 34, size: 0.24, speed: 0.12, rise: 0.12 },
    birds: { kind: 'bird', colour: '#fff4ea', count: 5, size: 0.7 },
    leader: { sky: { horizon: '#ffb070' }, particles: { count: 48 } },
    boss: { sky: { top: '#120c3a', middle: '#4a2f9a', horizon: '#c78af0', cloudColour: '#9a78e8', clouds: 0.55, cloudSpeed: 1.6, stars: 1.2, aurora: 0.55, auroraColour: '#b08aff', disc: { colour: '#e6d4ff', glow: '#a070ff', size: 0.17 } }, lightning: 0.35,
      light: { sky: '#e4dcff', ground: '#5c4a80', rim: '#c09aff', rimPower: 2 }, particles: { kind: 'star', colours: ['#d0a8ff', '#ffffff'], count: 60, rise: 0.6 } },
  },
  dragon: {
    pictures: { battle: 'dragon_battle', catch: 'dragon_catch', leader: 'dragon_battle_leader', boss: 'dragon_battle_boss' },
    sky: { top: '#3d86c6', middle: '#8ec5e4', horizon: '#fbdcae', clouds: 0.42, cloudColour: '#fff6e6', cloudSpeed: 1.1, stars: 0,
      disc: { kind: 'sun', at: [0.42, 0.36], atCatch: [-0.05, 0.5], size: 0.055, colour: '#fff8e0', glow: '#ffcf80', glowSize: 0.42 } },
    mist: { amount: 0.18, colour: '#fff0d8' },
    glow: { strength: 0.9, flicker: 0.3 },
    wind: 1.1,
    light: { sky: '#eef6ff', ground: '#9a9a78', power: 1.45, key: '#fff0d8', keyPower: 1.2, rim: '#ffe0a8', rimPower: 1.3 },
    shadow: { colour: '#1f2a14', strength: 0.45 },
    particles: { kind: 'leaf', colours: ['#f4e6a8', '#b8d470', '#ffffff'], count: 26, size: 0.11, speed: 0.9, rise: -0.12 },
    birds: { kind: 'wyvern', colour: '#5a6472', count: 4, size: 1.1 },
    leader: { sky: { top: '#3a6aa8', middle: '#d89a80', horizon: '#ffc070' }, particles: { kind: 'ember', colours: ['#ffb050', '#ff7a3a'], count: 40, rise: 0.6, speed: 0.4 } },
    boss: { sky: { top: '#141c34', middle: '#33466c', horizon: '#7d9cc0', cloudColour: '#6a7ea6', clouds: 1, cloudSpeed: 3, disc: { kind: '', glowSize: 0 } }, mist: { amount: 0.45, colour: '#8fa8c8' }, wind: 2, lightning: 1,
      light: { sky: '#dde8ff', ground: '#4c566c', rim: '#7ad0ff', rimPower: 2 }, particles: { kind: 'spark', colours: ['#8ae0ff', '#ffffff'], count: 46, rise: 0.7, size: 0.2 } },
  },
  arcane: {
    pictures: { battle: 'arcane_battle', catch: 'arcane_catch', leader: 'arcane_battle_leader', boss: 'arcane_battle_boss' },
    sky: { top: '#17123e', middle: '#54328c', horizon: '#d08ac8', clouds: 0.35, cloudColour: '#a878d0', cloudSpeed: 0.6, stars: 1.0, aurora: 0.5, auroraColour: '#6affd0',
      disc: { kind: 'moon', at: [-0.05, 0.84], atCatch: [0.36, 0.84], size: 0.10, colour: '#fff0f8', glow: '#e0a0ff', glowSize: 0.5 } },
    mist: { amount: 0.4, colour: '#c89ae8' },
    glow: { strength: 1, flicker: 0.22 },
    wind: 0.5,
    light: { sky: '#ece0ff', ground: '#6e5c86', power: 1.45, key: '#fff0dc', keyPower: 1.2, rim: '#ffa8e8', rimPower: 1.5 },
    shadow: { colour: '#1a1030', strength: 0.46 },
    particles: { kind: 'dot', colours: ['#ffb0f0', '#9affea', '#ffe6a0'], count: 40, size: 0.13, speed: 0.15, rise: 0.12, glow: true },
    birds: { kind: 'bird', colour: '#2c1f52', count: 4, size: 0.8 },
    leader: { sky: { aurora: 0.9, auroraColour: '#a08aff' }, particles: { kind: 'star', colours: ['#c8a8ff', '#ffe6a0'], count: 46, size: 0.22, rise: 0.3 } },
    boss: { sky: { top: '#08182c', middle: '#1c4a62', horizon: '#6ac8b0', cloudColour: '#4a9aa0', clouds: 0.7, cloudSpeed: 1.6, aurora: 1.0, auroraColour: '#ffd86a', disc: { colour: '#eafff4', glow: '#6affc8', size: 0.15 } }, mist: { amount: 0.6, colour: '#5ac8b0' }, lightning: 0.35,
      light: { sky: '#dcfff4', ground: '#3e5a68', rim: '#ffe08a', rimPower: 2 }, particles: { kind: 'spark', colours: ['#ffd86a', '#8affda'], count: 56, rise: 0.6, size: 0.2 } },
  },
  pixel: {
    pictures: { battle: 'pixel_battle', catch: 'pixel_catch', leader: 'pixel_battle_leader', boss: 'pixel_battle_boss' },
    sky: { top: '#2a8cf0', middle: '#6cc6fb', horizon: '#dcf6ff', clouds: 0, stars: 0, disc: { kind: 'sun', at: [-0.75, 0.75], atCatch: [-0.55, 0.86], size: 0.10, colour: '#fffbe0', glow: '#fff0a0', glowSize: 0.55 } },
    mist: { amount: 0 },
    glow: { strength: 0.8, flicker: 0.25 },
    wind: 0,
    light: { sky: '#f2faff', ground: '#a4c08a', power: 1.45, key: '#fff6e0', keyPower: 1.2, rim: '#ffffff', rimPower: 0.9 },
    shadow: { colour: '#14401e', strength: 0.42 },
    particles: { kind: 'square', colours: ['#ffffff', '#ffe27a', '#ff9ac8', '#8af0ff'], count: 26, size: 0.10, speed: 0.3, rise: 0.25 },
    birds: { kind: 'bird', colour: '#ffffff', count: 4, size: 0.7 },
    leader: { sky: { top: '#3a5ad8', middle: '#ff9a9a', horizon: '#ffe0a0' }, particles: { count: 44 } },
    boss: { sky: { top: '#1a0c4a', middle: '#6a2cb0', horizon: '#ff7ae0', stars: 1, disc: { kind: '', glowSize: 0 } }, lightning: 0.7,
      light: { sky: '#f4e0ff', ground: '#5a4a90', rim: '#ff7ae8', rimPower: 2 }, particles: { kind: 'square', colours: ['#7af0ff', '#ffffff'], count: 30, rise: 1.1, size: 0.09 } },
  },
};

/* the same scenery as plain pictures, for friend battles (js/pvp.js draws them without 3D):
   the lamps' light laid over the scene, over the sky colours. Returns CSS, or null for no scene */
export function sceneCss(land) {
  const S = SCENE_SETTINGS.on && BATTLE_SCENES[land]; if (!S) return null;
  const pic = (x) => `url("${SCENE_SETTINGS.folder}${S.pictures.battle}${x}.webp") 52% 66% / auto 160% no-repeat`;
  return { background: `${pic('_glow')}, ${pic('')}, linear-gradient(${S.sky.top}, ${S.sky.middle} 9%, ${S.sky.horizon} 23%)`, backgroundBlendMode: 'screen, normal, normal' };
}
