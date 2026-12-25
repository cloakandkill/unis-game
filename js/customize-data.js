/* =====================================================================
   Uni-mons — THE CUSTOMIZE SCREEN: SETTINGS                 (guide: docs/OUTFITS.md, "The Customize screen")
   Everything a designer may want to change about the screen where players dress up: the tabs, what each
   one shows, how the camera frames it, how many looks can be saved. The pieces themselves are in js/data.js
   (OUTFITS, CHALLENGES) and js/holidays-data.js. See a change at once in customize.html.
   ===================================================================== */
export const CUSTOMIZE = {
  title: 'Customize',

  /* The tabs along the middle, and the smaller buttons under each. To move something, move its line.
       id      any short name         label   what players read         icon   a name from ICONS below
       parts   the smaller buttons:  slot = a slot of OUTFITS.slots in js/data.js,  colours = a color list for one part of
               the look,  view = where the camera looks (a name from VIEWS)                                                    */
  tabs: [
    { id: 'face', label: 'Face', icon: 'face', parts: [
      { id: 'skin', label: 'Skin', colours: 'skin', view: 'face' },
      { id: 'eyes', label: 'Eyes', slot: 'eyeShape', colours: 'eyes', view: 'face' },
      { id: 'brows', label: 'Brows', slot: 'brows', view: 'face' },
      { id: 'mouth', label: 'Mouth', slot: 'mouth', view: 'face' },
      { id: 'marks', label: 'Marks', slot: 'marks', view: 'face' },
      { id: 'beard', label: 'Beard', slot: 'beard', view: 'face' },
    ] },
    { id: 'hair', label: 'Hair', icon: 'hair', parts: [
      { id: 'hair', label: 'Style', slot: 'hair', view: 'head' },
      { id: 'haircolour', label: 'Color', colours: 'hairColour', view: 'head' },
      { id: 'hairtip', label: 'Tips', colours: 'hairTip', view: 'head' },
    ] },
    { id: 'hats', label: 'Hats', icon: 'hat', parts: [{ id: 'hat', label: 'Hats', slot: 'hat', view: 'head' }] },
    { id: 'clothes', label: 'Clothes', icon: 'top', parts: [
      { id: 'top', label: 'Tops', slot: 'top', view: 'body' },
      { id: 'bottoms', label: 'Bottoms', slot: 'bottoms', view: 'legs' },
      { id: 'shoes', label: 'Shoes', slot: 'shoes', view: 'legs' },
    ] },
    { id: 'extras', label: 'Extras', icon: 'extras', parts: [
      { id: 'face', label: 'Glasses and masks', slot: 'face', view: 'face' },
      { id: 'back', label: 'Back', slot: 'back', view: 'back' },
      { id: 'neck', label: 'Neck', slot: 'neck', view: 'body' },
    ] },
    { id: 'looks', label: 'Looks', icon: 'looks', parts: [
      { id: 'saved', label: 'My looks', page: 'saved', view: 'all' },
      { id: 'sets', label: 'Outfit sets', page: 'sets', view: 'all' },
      { id: 'challenges', label: 'Challenges', page: 'challenges', view: 'all' },
    ] },
  ],

  /* how the camera frames the explorer. y: the height it looks at, show: how much height fits in the picture, turn: which way
     the explorer faces (0 = at you, 3.14 = away). A tall hat makes it step back by itself. */
  views: {
    all: { y: 1.4, show: 3.45, turn: -.35 }, face: { y: 1.97, show: 2, turn: -.22 }, head: { y: 1.99, show: 2.65, turn: -.5 },
    body: { y: 1.4, show: 2.7, turn: -.35 }, legs: { y: .72, show: 1.8, turn: -.55 }, back: { y: 1.5, show: 3.1, turn: 2.6 },
  },

  aside: .06,              // how far the explorer stands to the right of the middle (0 = in the middle), to leave room for the title and buttons

  /* the filter buttons above the hairstyles: group = the `group` of a hairstyle in js/data.js */
  groups: { hair: [['', 'All'], ['short', 'Short'], ['curls', 'Curls and locs'], ['long', 'Loose'], ['up', 'Tied up'], ['wild', 'Special']] },

  /* how much larger the pictures in the wardrobe are drawn: one number for a slot, or a number per group of hairstyles or per piece */
  zoom: { hair: { short: 1.32, curls: 1.12, up: 1.12, long: 1.08, wild: 1, hair_afro: 1, hair_bigafro: .94, hair_hightop: 1 } },

  savedLooks: 12,          // how many looks a player can save
  undoSteps: 30,
  react: true,             // the explorer turns or cheers when you put on something new
  random: { bare: .4, newHair: true, newColour: true },   // the dice: chance that a hat, glasses ... stays off; whether it also changes the hairstyle and its color. Skin and face are never changed
  light: { sky: '#ffffff', ground: '#8890a0', soft: 1.75, sun: 1.55, from: [3, 6, 5], rim: .5 },

  /* color names, read out by screen readers and shown when a color is picked (any color not listed is just "Color") */
  words: {
    locked: 'Still to earn', owned: 'Yours', none: 'None', mix: 'Mix your own', trying: 'Trying on', takeOff: 'Take off',
    emptyLooks: 'Save the outfits you like here and switch between them with one tap.',
  },

  /* small drawings for the tabs, in a 24 x 24 box */
  icons: {
    face: '<circle cx="12" cy="12" r="9"/><path d="M9 10.500v1M15 10.500v1M8.500 15c2 2 5 2 7 0"/>',
    hair: '<path d="M4 14c0-6 3-10 8-10s8 4 8 10c-2-1-3-3-3.500-5C13 11 8 11 6.500 9.500 6 12 5.500 13 4 14z"/><path d="M6.500 14c.5 4 2.500 6 5.500 6s5-2 5.500-6"/>',
    hat: '<path d="M5 15c0-6 3-10 7-10s7 4 7 10"/><path d="M2.500 15.500c4 2.500 15 2.500 19 0"/>',
    top: '<path d="M8 4L3 7l2 5 2-1v9h10v-9l2 1 2-5-5-3c-1 2-7 2-8 0z"/>',
    extras: '<circle cx="7" cy="13" r="3.500"/><circle cx="17" cy="13" r="3.500"/><path d="M10.500 12.500c1-.8 2-.8 3 0M3.500 12L5 6M20.500 12L19 6"/>',
    looks: '<path d="M12 20S4 15 4 9.500C4 6.500 6 5 8 5c2 0 3.300 1.200 4 2.500C12.700 6.200 14 5 16 5c2 0 4 1.500 4 4.500C20 15 12 20 12 20z"/>',
    dice: '<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M8.500 8.500v.01M15.500 8.500v.01M12 12v.01M8.500 15.500v.01M15.500 15.500v.01" stroke-width="2.600"/>',
    undo: '<path d="M8 5L4 9l4 4"/><path d="M4 9h10a5.500 5.500 0 010 11h-3"/>',
    turn: '<path d="M4 12c0-3 3.500-5 8-5s8 2 8 5-3.500 5-8 5"/><path d="M14 14l-3 3 3 3"/>',
    save: '<path d="M12 20S4 15 4 9.500C4 6.500 6 5 8 5c2 0 3.300 1.200 4 2.500C12.700 6.200 14 5 16 5c2 0 4 1.500 4 4.500"/><path d="M17.500 14v6M14.500 17h6"/>',
    lock: '<rect x="5" y="11" width="14" height="9" rx="2.500"/><path d="M8 11V8a4 4 0 018 0v3"/>',
    chest: '<path d="M4 11c0-4 2-6 4-6h8c2 0 4 2 4 6v8H4z"/><path d="M4 12h6M14 12h6M10 10h4v5h-4z"/>',
    goal: '<path d="M7 4h10v5a5 5 0 01-10 0z"/><path d="M7 5H4c0 4 1.500 5 3.500 5M17 5h3c0 4-1.500 5-3.500 5M12 14v4M8 20h8"/>',
    boss: '<path d="M5 19L17 5l2 2L7 21zM7 5l5 6M19 19l-4-4"/>',
    event: '<path d="M12 3v18M4 7.500l16 9M20 7.500l-16 9"/>',
    flag: '<path d="M6 21V4M6 5h12l-3 4 3 4H6"/>',
    mix: '<path d="M12 5v14M5 12h14"/>',
    none: '<circle cx="12" cy="12" r="8"/><path d="M6.500 17.500l11-11"/>',
  },
};
