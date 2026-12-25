/* =====================================================================
   Uni-mons — THE DRAWN PLAYER ICONS                    (guide: docs/OUTFITS.md, "Drawn player icons")
   The little cartoon portraits: name chip, menu, friends, chat, trades, leaderboards, saved looks. Every hairstyle,
   hat and face has its own small drawing here, in one place and in one style. See them all in players.html.

   HOW A DRAWING IS WRITTEN: a list of lines, drawn in order, each  "<color><kind>:<shape>"
     color   (one letter, or a real one such as #ff8a2a)  h hair   t second hair color   b shaved hair   s skin   m r d  the piece's main, trim and detail color   k ink   w white   p pink
     kind    (nothing)  a filled shape with an ink outline          "h:M14 30c0-12 8-19 18-19s18 7 18 19z"
             .          a filled shape without an outline           "r.:M20 10h8v4h-8z"
             %          the same, see-through                        "m%:M10 20h44v40h-44z"
             o          round dots with an outline: x,y,radius       "ho:16,11,7 48,11,7"
             O          round dots melted together (curls, clouds)   "hO:14,26,9 20,16,9"
             -3         a line 3 wide                                 "k-1.5:M32 11v6"
             =5         a rope 5 wide with an outline (locs, braids)  "h=5:M14 24v24"
   The picture is 64 x 64. The head goes from 14 to 50 across and from 13 to 47 down, the eyes are at 25.5,32 and 38.5,32,
   the shoulders start at 46. Shapes are SVG paths (https://developer.mozilla.org/docs/Web/SVG/Tutorial/Paths), and any
   drawing program that saves SVG can make them.
   A piece without a drawing still works: hair and hats get a simple shape in their own colors.
   ===================================================================== */

/* ---------- shapes used more than once ---------- */
const CAP = 'M14 30c0-12 8-19 18-19s18 7 18 19c-6-4-11-6-18-6s-12 2-18 6z', SHAVED = 'M14.500 28c0-10 7.500-15.500 17.500-15.500S49.500 18 49.500 28c-5-4.500-10-6.500-17.500-6.500S19.500 23.500 14.500 28z';
const SWEPT = 'M14 29c0-12 8-18.500 18-18.500S50 17 50 29c-3-5-6-8.500-9-9.500-6-2-12-2-18 0-3 1-6 4.500-9 9.500z', FRINGE = 'M13 32c-1-14 8-21 19-21s20 7 19 21c-2-1-3-3-4-6-3 2-7 1-9-1-3 2-7 2-10 0-3 2-7 2-10 1-1 3-3 5-5 6z', PARTED = 'M13 34c-1-15 7-23 19-23s20 8 19 23c-3-2-4-7-8-12-4-1-8-3-11-6-3 3-7 5-11 6-4 5-5 10-8 12z';
const LONG = 'M12 28c-2 12-2 22 0 30h40c2-8 2-18 0-30z', DOME = 'M13 25c0-12 8-18 19-18s19 6 19 18z', BRIM = 'M8 24.500c0-2.500 11-3.500 24-3.500s24 1 24 3.500-11 3.500-24 3.500-24-1-24-3.500z', BAND = 'M12 22.500c0-2 1-3 3-3h34c2 0 3 1 3 3v1.500c0 2-1 3-3 3H15c-2 0-3-1-3-3z';
const HOOD = 'M8 42c-1-23 9-36 24-36s25 13 24 36c-3 0-5-2-7-4 1-13-6-20-17-20s-18 7-17 20c-2 2-4 4-7 4z', STAR = (x, y, r) => `M${x} ${y - r}l${r * .3} ${r * .65} ${r * .7} ${r * .1}-${r * .5} ${r * .5} ${r * .12} ${r * .72}-${r * .62}-${r * .35}-${r * .62} ${r * .35} ${r * .12}-${r * .72}-${r * .5}-${r * .5} ${r * .7}-${r * .1}z`;
const HEART = (x, y, r) => `M${x} ${y + r}c-${r * 1.6}-${r} -${r * 1.3}-${r * 2.1} -${r * .5}-${r * 2.1}q${r * .4} 0 ${r * .5} ${r * .5} ${r * .1}-${r * .5} ${r * .5}-${r * .5}c${r * .8} 0 ${r * 1.1} ${r * 1.1} -${r * .5} ${r * 2.1}z`;

/* ---------- HAIR ----------  back: behind the head · front: on the head · up: how many units a crown or ears sit higher on it
   tip: "top" when the second hair color belongs at the top (spikes), otherwise it colors the ends below */
export const HAIR = {
  hair_short:    { front: ['h:' + CAP, 'h:M27 12.500c0-4 1-6 0-8 4 1 5 3 5 5 1-2 3-3 5-3-2 2-2 4-2 6z'], up: 1 },
  hair_crew:     { front: ['b:' + SHAVED, 'h:M18 22c0-7 5-11 14-11s14 4 14 11c-4-3-8-4-14-4s-10 1-14 4z'] },
  hair_buzz:     { front: ['b:' + SHAVED] },
  hair_bald:     { front: ['w%:M21 18c3-2.500 6-3.500 9-3.500l-1 3c-3 0-5 1-7 2.500z'] },
  hair_sidepart: { front: ['h:M14 31c-2-13 6-21 18-21s20 8 18 21c-2-4-4-7-7-9-9 3-17 1-21-4-3 4-5 8-8 13z'] },
  hair_quiff:    { front: ['b:' + SHAVED, 'h:M17 23c-5-10 3-19 17-18 11 0 17 6 14 13-2 4-6 5-10 5-8-1-15-2-21 0z', 'k-1.3:M24 12c4-2 8-2 12 0M28 17c4-1.500 8-1 11 1'], up: 3 },
  hair_slick:    { front: ['h:' + SWEPT, 'k-1.3:M25 12.500c-1.500 2-2 3.500-2 6M32 11.500v6M39 12.500c1.500 2 2 3.500 2 6'] },
  hair_curtains: { front: ['h:' + PARTED] },
  hair_moptop:   { front: ['h:M12 36c-3-17 7-26.500 20-26.500S55 19 52 36c-3 0-4-3-5-8-4 1-8 1-15 1s-11 0-15-1c-1 5-2 8-5 8z'], up: 1 },
  hair_pixie:    { front: ['h:M13 35c-2-15 6-24.500 18-24.500S52 18 51 32c-3-2-4-5-6-8-7 1-16 0-23-6 1 5-2 8-4 10 0 3-2 6-5 7z'] },
  hair_undercut: { front: ['b:' + SHAVED, 'h:M18 23c-4-9 3-15 15-15 11 0 17 6 16 14-6 3-10-2-14-2-6 0-11-1-17 3z'], up: 2 },
  hair_fauxhawk: { front: ['b:' + SHAVED, 'h:M22 22c-3-7-1-13 3-16l1 4 4-7 2 5 4-5 1 6 4-2c3 5 3 10 1 15-6-3-14-3-20 0z'], up: 4, tip: 'top' },
  hair_mohawk:   { front: ['b:' + SHAVED, 'h:M25 22l-2-7-4-7 6 1.500L26 2l4.500 4L32 1.500 33.500 6 38 2l1 7.500L45 8l-4 7-2 7c-5-2-9-2-14 0z'], up: 5, tip: 'top' },
  hair_spiky:    { front: ['h:M14 29l-3-12 7 4 2-12 6 7 6-11 4 11 7-7 2 12 7-4-3 12q-18-8-35 0z'], up: 3, tip: 'top' },
  hair_flame:    { front: ['h:M14 32c-6-8-2-14 2-17 0 3 1 4 2 5 0-8 5-9 6-16 4 3 5 6 5 8 2-3 2-6 1-10 7 3 9 9 8 14 2-1 3-3 3-5 6 5 9 13 5 21-3-6-8-8.500-14-8.500S19 26 14 32z'], up: 5, tip: 'top' },
  hair_curly:    { front: ['ho:16,24,7 48,24,7 22,16,7 42,16,7 32,13,7', 'ho:27,20,6 37,20,6'], up: 2 },
  hair_afro:     { back: ['hO:14,29,8 12,20,8 19,12,8 28,8.500,7 36,8.500,7 45,12,8 52,20,8 50,29,8 32,18,14'], front: ['hO:18,24,4.500 23,20,5 29,18.500,5 35,18.500,5 41,20,5 46,24,4.500'], up: 5 },
  hair_bigafro:  { back: ['hO:11,34,8 7.500,25,7.500 9,15,8 17,8,7.500 27,6.500,6 37,6.500,6 47,8,7.500 55,15,8 56.500,25,7.500 53,34,8 32,18,19'], front: ['hO:17,25,4.500 22,20.500,5 29,18.500,5 35,18.500,5 42,20.500,5 47,25,4.500'], up: 7 },
  hair_puffs:    { back: ['hO:9,13,6 15,7.500,6 14,15,6 55,13,6 49,7.500,6 50,15,6'], front: ['h:' + SWEPT, 'd-3:M16 20l5-5M48 20l-5-5'] },
  hair_hightop:  { front: ['b:' + SHAVED, 'h:M16 23L15 6c5-3.500 29-3.500 34 0l-1 17c-9-4-23-4-32 0z'], up: 7, tip: 'top' },
  hair_curlfade: { front: ['b:' + SHAVED, 'hO:19,17,5 25,12.500,5 32,11,5 39,12.500,5 45,17,5 26,18,4 32,17,4 38,18,4'], up: 3 },
  hair_waves:    { front: ['h:' + SHAVED, 'w-1.1:M20 20c3-4 7-5.500 12-5.500s9 1.500 12 5.500M23 21.500c3-2.500 5-3.500 9-3.500s6 1 9 3.500'] },
  hair_twists:   { front: ['h=4.4:M19 22l-7-3M21 17l-6-7M27 14l-2-9M33 13V4M39 14l5-8M44 18l8-5M46 23l7-1', 'h:' + SHAVED], up: 4, tip: 'top' },
  hair_shortlocs:{ front: ['b:' + SHAVED, 'h=4.4:M22 14l-10 5M43 14l9 6M25 12l-7 11M40 12l7 11M29 11l-3 12M36 11l2 12M32 11v10'], up: 1 },
  hair_locs:     { back: ['h=5.500:M12 24v26M17 24v31M47 24v31M52 24v26', 'd-2.400:M44 47h6'], front: ['h:' + SWEPT, 'h=5:M16 23c-3 4-3 9-3 15M48 23c3 4 3 9 3 15', 'k-1.2:M26 12l-3 7M32 11v7M38 12l3 7'], up: 1 },
  hair_locbun:   { back: ['h=5.500:M12 25v24M17 25v29M47 25v29M52 25v24', 'hO:29,7,5 35,7,5 32,5,4'], front: ['h:' + SWEPT, 'd-3:M27 11.500h10', 'k-1.2:M25 13l-3 6M32 13v5M39 13l3 6'], up: 5 },
  hair_cornrows: { back: ['h=3.400:M14 26v15M50 26v15M18 28v18M46 28v18', 'do:14,42,2 50,42,2 18,47,2 46,47,2'], front: ['b:' + SHAVED, 'h=2.600:M17 26c0-6 2-9 5-12M22.500 23.500c0-5 1-8 3.500-10.500M29 22c0-4 0-7 1-9.500M35 22c0-4 0-7-1-9.500M41.500 23.500c0-5-1-8-3.500-10.500M47 26c0-6-2-9-5-12'] },
  hair_boxbraids:{ back: ['h=3.600:M10 26v26M14 24v32M18 26v32M46 26v32M50 24v32M54 26v26', 'mo:10,53,2.300 50,57,2.300', 'ro:14,57,2.300 54,53,2.300', 'do:18,59,2.300 46,59,2.300'], front: ['h:' + PARTED, 'k-1.1:M27 13l-5 8M37 13l5 8M22 16l-5 9M42 16l5 9'], up: 1 },
  hair_bantu:    { front: ['b:' + SHAVED, 'ho:16,17,4 25,11,4.200 39,11,4.200 48,17,4 32,16,4', 'k-1.100:M25 13a2 2 0 112-2M39 13a2 2 0 112-2M32 18a2 2 0 112-2'], up: 3 },
  hair_coily:    { back: ['h=5:M13 24c-7 4 3 8-2 12s4 8 0 12 2 5 1 7M51 24c7 4-3 8 2 12s-4 8 0 12-2 5-1 7M18 28c-4 5 2 9-1 13s2 8 1 13M46 28c4 5-2 9 1 13s-2 8-1 13'], front: ['h:' + PARTED], up: 1 },
  hair_bob:      { back: ['h:M11 28C10 16 19 9.500 32 9.500S54 16 53 28v15c-2 4-9 4-12 2H23c-3 2-10 2-12-2z'], front: ['h:' + FRINGE], up: 1 },
  hair_wavybob:  { back: ['h:M12 27C10 15 19 9.500 32 9.500S54 15 52 27c4 5-1 7 2 12 2 5-3 9-8 8H18c-5 1-10-3-8-8 3-5-2-7 2-12z'], front: ['h:' + PARTED], up: 1 },
  hair_shag:     { back: ['h:M12 26l-4 10 4-1-4 10 5-1-1 8 7-4h26l7 4-1-8 5 1-4-10 4 1-4-10z'], front: ['h:M12 35c-2-16 7-25 20-25s22 9 20 25l-5-8-3 4-3-6-4 5-4-6-4 6-3-5-4 6-3-4z'], up: 1 },
  hair_long:     { back: ['h:' + LONG], front: ['h:M13 33c-2-15 7-22.500 19-22.500S53 18 51 33c-2-4-4-8-8-11-6 2-14 0-19-4-2 6-7 9-11 15z'], up: 1 },
  hair_hime:     { back: ['h:M11 27l-1 36h44l-1-36z'], front: ['h:M13 27c0-11 8-16.500 19-16.500S51 16 51 27v2H13z', 'h:M12.500 27h6v17h-6zM45.500 27h6v17h-6z'], up: 1 },
  hair_wavy:     { back: ['h:M12 26c-5 6 1 9-2 14s1 8-2 13 2 7 5 8h38c3-1 8-3 5-8s1-8-2-13 3-8-2-14z'], front: ['h:' + PARTED], up: 1 },
  hair_halfup:   { back: ['h:' + LONG, 'h:M32 11c-6-3-9-8-5-10 3-1 5 1 5 4 0-3 2-5 5-4 4 2 1 7-5 10z'], front: ['h:' + SWEPT, 'd-3:M28 11h8'], up: 4 },
  hair_ponytail: { back: ['h:M46 17c9-4 16 2 15 13-1 8-4 13-8 16 1-10-1-18-9-23z'], front: ['h:' + SWEPT, 'd-3.400:M46 14l4 6'] },
  hair_highpony: { back: ['h:M35 11C38 1 52-1 57 9c4 9 2 20-3 27 0-11-5-19-19-22z'], front: ['h:' + SWEPT, 'd-3.400:M35 8.500l6 4'], up: 2 },
  hair_pigtails: { back: ['h:M17 18C8 14 1 20 2 30c1 8 4 12 7 14-1-9 1-16 8-21zM47 18c9-4 16 2 15 12-1 8-4 12-7 14 1-9-1-16-8-21z'], front: ['h:' + FRINGE, 'd-3.200:M13 18l3 6M51 18l-3 6'], up: 1 },
  hair_sidebraid:{ front: ['h:M14 31c-2-13 6-21 18-21s20 8 18 21c-2-4-4-7-7-9-9 3-17 1-21-4-3 4-5 8-8 13z', 'ho:49.500,34,4 49.500,40,4.200 48.500,46,4 47.500,52,3.500', 'd-3:M44.500 55.500h5'] },
  hair_plait:    { back: ['ho:50,33,4 53,39,4.200 54,46,4.200 53,53,3.800', 'd-3:M50 57.500h5'], front: ['h:' + SWEPT, 'k-1.2:M26 12.500l-2 6M38 12.500l2 6'] },
  hair_bun:      { back: ['ho:32,8,6'], front: ['h:' + CAP, 'd-3:M27.500 12.500h9'], up: 5 },
  hair_lowbun:   { back: ['ho:52,37,6.500'], front: ['h:' + SWEPT, 'k-1.200:M52 40a3 3 0 113-3'] },
  hair_spacebuns:{ back: ['ho:15,11,7 49,11,7'], front: ['h:' + CAP, 'k-1.200:M15 14a3 3 0 113-3M49 14a3 3 0 113-3', 'd-3:M17 19l5-4M47 19l-5-4'], up: 1 },
  hair_crown:    { front: ['h:' + SWEPT, 'ho:15,22,3.800 19.500,16.500,3.800 25.500,13,3.800 32,12,3.800 38.500,13,3.800 44.500,16.500,3.800 49,22,3.800', 'mo:19.500,15.500,2 32,11,2 44.500,15.500,2'], up: 1 },
  hair_ringlets: { back: ['ho:9,29,5 8.500,36,5 9.500,43,4.700 10.500,49.500,4 55,29,5 55.500,36,5 54.500,43,4.700 53.500,49.500,4'], front: ['h:' + FRINGE, 'd:M15 20l-6-3-1 6zM15 20l-1 6-5-3zM49 20l6-3 1 6zM49 20l1 6 5-3z'], up: 1 },
  hair_braids:   { front: ['h:' + PARTED, 'ho:13,36,4 13,42,4.200 13.500,48,4 14,54,3.500 51,36,4 51,42,4.200 50.500,48,4 50,54,3.500', 'd-3:M11 58h6M47 58h6'] },
  hair_cloud:    { back: ['hO:10,31,7 9,21,7 17,12,8 27,8,7 38,6,6 47,12,8 55,21,7 54,31,7 32,18,16'], front: ['hO:18,23,5 25,19,5.500 33,18,5.500 41,19.500,5.500 46,24,4.500'], up: 5 },
  hair_nightwing:{ front: ['h:M14 32C12 27 8 23 3 21c4-1 7-1 9 0C9 16 6 12 2 10c8 0 14 2 17 5 4-3 8-4.500 13-4.500S41 12 45 15c3-3 9-5 17-5-4 2-7 6-10 11 2-1 5-1 9 0-5 2-9 6-11 11-5-5-8-8-12-9l-6 9-6-9c-4 1-7 4-12 9z'], tip: 'top' },
  hair_raider:   { back: ['ho:51,33,3.800 53,39,4 53.500,45.500,4 52.500,52,3.500', 'd-2.800:M50 42.500h7M49.500 55.500h6'], front: ['b:' + SHAVED, 'h:M23 21c-2-10 2-16 9-16s11 6 9 16c-6-3-12-3-18 0z', 'k-1.2:M28 8c-1 3-1 6 0 9M36 8c1 3 1 6 0 9'], up: 4 },
  hair_swirl:    { front: ['h:M13 31C10 19 17 9 30 8.500c9-.7 15 2 19 7 3-1 5-4 4-7-1-2.500-4-3-5.500-1-1-4 3-7 7-6 6 1.500 8 9 4 14-2 3-5 5-8 5.500 1 3 1 6 .5 9-5-5-11-7.500-17-7.500-8 0-15 3-21 8.500z', 'k-1.300:M20 20c5-5 13-6.500 22-3M27 13c4-1.500 9-1.200 13 .5', 'd.:' + STAR(23, 24.500, 3), 'd.:' + STAR(36, 13, 2.300)], up: 2 },
  hair_pixel:    { front: ['h:M12 33V19h4v-6h5V8h22v5h5v6h4v14h-5v-7h-4v-3h-7v3h-8v-3h-7v3h-4v7z', 'k-1:M21 13h6v5M37 8v5h6M16 19h6'], up: 3, tip: 'top' },
  hair_comet:    { back: ['h:M34 11c13-4 25 0 28 13-5-4-9-4-13-3 5 3 8 7 9 13-8-7-15-10-24-9z'], front: ['h:M14 30c-1-12 7-20 19-20 7 0 13 3 17 9-9-1-17 1-22 5-5-1-10 2-14 6z', 'd.:' + STAR(56, 17, 4.500)], up: 1 },
};
const PLAIN_HAIR = { front: ['h:' + CAP] };

/* ---------- HATS ----------  whether the hair shows under a hat, around it or inside it comes from `hair` on the part in js/data.js */
const ball = 'M13 25c0-12 8-18 19-18s19 6 19 18z';
export const HATS = {
  hat_explorer:   ['m:M13 25c0-11 8-17 19-17s19 6 19 17z', 'r:M30 24h26q-2 5-26 4z', 'do:32,17,3'],
  hat_beanie:     ['do:32,6,4', 'm:M13 26c0-12 8-19 19-19s19 7 19 19z', 'r:' + BAND],
  hat_wizard:     ['m:M18 24L32 2l7 4-3 4 10 14z', 'r:M19.500 20.500c8 2 17 2 25 0l1.500 4H18z', 'm:' + BRIM],
  hat_tophat:     ['m:M20 22L19 3c6-1.500 20-1.500 26 0l-1 19z', 'r:M19.700 15.500c7 1.500 18 1.500 24.600 0L44 21H20z', 'm:' + BRIM],
  hat_viking:     ['d:M12 20C5 15 4 8 7 2c3 7 6 9 10 11zM52 20c7-5 8-12 5-18-3 7-6 9-10 11z', 'm:' + ball, 'r:' + BAND],
  hat_yulehelm:   ['d:M12 20C5 15 4 8 7 2c3 7 6 9 10 11zM52 20c7-5 8-12 5-18-3 7-6 9-10 11z', 'm:' + ball, 'r:' + BAND, 'po:29,19,2 34,19,2 31.500,15.500,2'],
  hat_crown:      ['m:M17 18l1-12 6 5 8-8 8 8 6-5 1 12c-9 2-21 2-30 0z', 'do:32,14,1.800 24,15,1.500 40,15,1.500'],
  hat_crest:      ['d:M20 9C20 2 25-1 32-1s12 3 12 10l-4 1H24z', 'k-1.2:M27 1l1 8M32 0v9M37 1l-1 8', 'm:M13 34c-3-16 4-27 19-27s22 11 19 27l-6 5c1-7 1-12-2-16H21c-3 4-3 9-2 16z', 'r:' + BAND, 'd.:M32 18l3 4-3 4-3-4z'],
  hat_laurel:     ['m-4.500:M13 25c4-6 10-8 19-8s15 2 19 8', 'k-1.200:M18 24l-2-5M25 20.500l-1-5M39 20.500l1-5M46 24l2-5', 'ro:32,17,2'],
  hat_halo:       ['m-3.400:M19 6c0-2.500 6-3.500 13-3.500S45 3.500 45 6s-6 3.500-13 3.500S19 8.500 19 6z'],
  hat_propeller:  ['m:M13 26c0-12 8-19 19-19s19 7 19 19z', 'r:M26 26c-1-9 1-16 6-19 5 3 7 10 6 19z', 'k-2.500:M32 8V4', 'd:M20 3.500c4-2.500 9-2 12 0 3-2 8-2.500 12 0-4 2-9 2-12 0-3 2-8 2-12 0z'],
  hat_furhood:    ['mo:14,11,5 50,11,5', 'm:' + HOOD, 'r-5:M15 39c-2-14 6-21 17-21s19 7 17 21'],
  hat_dragonhood: ['d:M14 13C9 9 8 5 9 1c5 1 9 4 12 8zM50 13c5-4 6-8 5-12-5 1-9 4-12 8z', 'm:' + HOOD, 'r:M29 7l3-5 3 5zM29 13l3-4 3 4z', 'k.:M25 10h2v2h-2zM37 10h2v2h-2z', 'r-3:M15 39c-2-14 6-21 17-21s19 7 17 21'],
  hat_krampus:    ['d:M14 14C5 14 2 7 5 3c5-3 9 1 7 4-2-1-3 0-3 1 1 2 6 1 10 0zM50 14c9 0 12-7 9-11-5-3-9 1-7 4 2-1 3 0 3 1-1 2-6 1-10 0z', 'm:' + HOOD, 'r-5:M15 39c-2-14 6-21 17-21s19 7 17 21'],
  hat_pumpkin:    ['r:M30 7l-1-6 6 1-1 5z', 'm+:M32 5C14 5 5 18 5 31s9 25 27 25 27-12 27-25S50 5 32 5zM32 17c11 0 17.500 6 17.500 14.500S43 47 32 47s-17.500-7-17.500-15.500S21 17 32 17z', 'k-1.100:M20 8c-6 4-9 9-10 15M44 8c6 4 9 9 10 15M12 48c-2-3-4-7-4-11M52 48c2-3 4-7 4-11'],
  hat_headphones: ['m-4:M12 31C11 15 20 9 32 9s21 6 20 22', 'm:M8 26h8v13H8zM48 26h8v13h-8z', 'r.:M9.500 28h2.500v9H9.500zM52 28h2.500v9H52z'],
  hat_batears:    ['m-3:M14 26c1-10 8-14 18-14s17 4 18 14', 'm:M16 18L12 2l13 9zM48 18l4-16-13 9z', 'r.:M17.500 14L15 6l6.500 4.500zM46.500 14L49 6l-6.500 4.500z'],
  hat_wolfears:   ['m:M14 18L11 2l14 9zM50 18l3-16-14 9z', 'r.:M16 14L14 6l7 5zM48 14l2-8-7 5z'],
  hat_rabbit:     ['m:M23 14C13 13 11 6 13 0c7 1 12 6 13 13zM41 14c10-1 12-8 10-14-7 1-12 6-13 13z', 'd.:M21 11c-4-2-6-5-6-9 4 1 7 5 8 9zM43 11c4-2 6-5 6-9-4 1-7 5-8 9z', 'r-3:M14 25c1-9 8-13 18-13s17 4 18 13'],
  hat_heartband:  ['d-1.600:M20 14l-2-3 3-1-3-2M44 14l2-3-3-1 3-2', 'm:' + HEART(17, 5.500, 3.600), 'm:' + HEART(47, 5.500, 3.600), 'r-3.400:M14 25c1-9 8-13 18-13s17 4 18 13'],
  hat_startiara:  ['m-3:M14 22q18-7 36 0', 'd:' + STAR(32, 11, 8)],
  hat_widebrim:   ['m:M20 22c0-12 3-17 12-17s12 5 12 17z', 'r:M20 17c8 2 16 2 24 0v5c-8 2-16 2-24 0z', 'm:M2 25c5-6 16-5 30-5s25-1 30 5c-9 4-18 3.500-30 3.500S11 29 2 25z', 'd-1.600:M30 17.500h4v3h-4z'],
  hat_straw:      ['m:M20 21c0-10 4-15 12-15s12 5 12 15z', 'r:M20 17c8 2 16 2 24 0v4.500c-8 2-16 2-24 0z', 'm:M3 24.500c6-5 16-4.500 29-4.500s23-.5 29 4.500c-9 4-18 3.500-29 3.500S12 28.500 3 24.500z', 'do:42,19,2.300'],
  hat_buckle:     ['m:M20 22l1.500-18c5-1.500 16-1.500 21 0L44 22z', 'k.:M20 15.500c8 1.500 16 1.500 24 0v5.500c-8 1.500-16 1.500-24 0z', 'r-2:M29 15.500h6v5h-6z', 'm:' + BRIM, 'dO:41,8,2 44,8,2 42.500,10.500,2'],
  hat_veil:       ['m%:M11 20C5 34 5 46 7 60h50c2-14 2-26-4-40z', 'mo:14,22,3 19,18,3 25,15.500,3 32,14.500,3 39,15.500,3 45,18,3 50,22,3', 'd.:M13 21h2v2h-2zM24 14.500h2v2h-2zM31 13.500h2v2h-2zM38 14.500h2v2h-2zM49 21h2v2h-2z'],
  hat_flowercrown:['d-4:M13 24c4-6 10-8 19-8s15 2 19 8', 'mo:15,22,3.300 24,17.500,3.300 32,16,3.600 40,17.500,3.300 49,22,3.300', 'r.:M14 21h2v2h-2zM23 16.500h2v2h-2zM31 15h2v2h-2zM39 16.500h2v2h-2zM48 21h2v2h-2z'],
  hat_candlecrown:['m:M20 13V6h4v7zM30 11V4h4v7zM40 13V6h4v7z', 'd:M22 5c-2-1.500 0-3 0-4.500 1 1.500 2 3 0 4.500zM32 3.500c-2-1 0-2 0-3.500 1 1.500 2 2.500 0 3.500zM42 5c-2-1.500 0-3 0-4.500 1 1.500 2 3 0 4.500z', 'm:M16 13c10-3 22-3 32 0v6c-10-2-22-2-32 0z', 'k.:M24 14h2v2h-2zM38 14h2v2h-2zM31 13h2v2h-2z'],
  hat_cauldron:   ['do:26,3.500,2.500 37,2.500,2 32,5,2.500', 'm:M13 24C8 16 11 9 16 8h32c5 1 8 8 3 16z', 'm:M13 6h38v4H13z', 'r-2.200:M11.500 17h41'],
  hat_dragonet:   ['r:M22 8l2-5 3 4 3-5 3 4z', 'm:M16 14c0-6 6-8 15-8s16 3 16 8-6 5-16 5-15 0-15-5z', 'm:M36 9c1-6 14-7 16 0 1 5-4 7-9 7s-7-3-7-7z', 'k-1.500:M41 9.500c1 1 2 1 3 0', 'r:M42 4l1-3 3 3z'],
  hat_joystick:   ['k-3.500:M32 11V5', 'ro:32,4,3.800', 'm:M13 24c0-9 8-14 19-14s19 5 19 14z', 'd:' + BAND],
  hat_armillary:  ['m-2.600:M17 17c5-3 25-3 30 0', 'm-2.200:M20 9c0-4 5-6 12-6s12 2 12 6-5 6-12 6-12-2-12-6zM32 1c4 0 6 3.500 6 8s-2 8-6 8-6-3.500-6-8 2-8 6-8z', 'do:32,9,2.600'],
  hat_swampcrown: ['r-2:M24 11V4M39 11V3M44 13V6', 'r=2:M24 5V3M39 4V2M44 7V5', 'm:M12 27c-2-12 7-18.500 20-18.500S54 15 52 27c-1 3-3 3-4 0-1 4-4 4-5 0-2 3-5 3-6 0-2 4-7 4-9 0-1 3-4 3-6 0-1 4-4 4-5 0-1 3-4 3-5 0z', 'po:29,10.500,2'],
  hat_treehat:    ['m:M32 3l7 7h-4l8 7h-4l7 7H18l7-7h-4l8-7h-4z', 'm:' + BRIM, 'd.:' + STAR(32, 3.500, 4), 'ro:27,14,1.500 36,12,1.500 25,21,1.500 38,20,1.500 32,18,1.500'],
  hat_santa:      ['m:M14 22C14 9 24 3 36 6c10 3 16 9 17 17-4-3-7-6-11-7l-1 6z', 'ro:53,25,4.300', 'r:' + BAND],
  hat_auroracrown:['d%:M20 12C20 3 26 1 32 1s12 2 12 11h-4c0-5-3-7-8-7s-8 2-8 7z', 'r-3:M18 15c-6-3-8-7-7-13M13 9L8 7M46 15c6-3 8-7 7-13M51 9l5-2', 'm:M16 13c10-3 22-3 32 0v5c-10-2-22-2-32 0z'],
  hat_party:      ['m:M20 20L32 3l12 17c-8 2-16 2-24 0z', 'r.:M27.500 11l2.500-3.500 8 6 2.500 3.500zM23 17l2-3 9 6h-5z', 'do:32,3,3'],
  hat_lion:       ['mo:14,11,4.500 50,11,4.500', 'm:' + ball, 'wo:24,15,4 40,15,4', 'k.:M23 14h3v3h-3zM39 14h3v3h-3z', 'do:32,19,3', 'd:M30 7l2-6 2 6z', 'ro:14,25,2.800 20,26,2.800 26,26.500,2.800 32,27,2.800 38,26.500,2.800 44,26,2.800 50,25,2.800'],
  hat_eggshell:   ['m:M13 24C13 11 21 4 32 4s19 7 19 20l-5 4-4-4-5 4-5-4-5 4-5-4-4 4z', 'r-2.600:M15 16l5-3 4 3 4-3 4 3 4-3 4 3 4-3 5 3', 'd-2:M22 9c6-2 14-2 20 0'],
  hat_mushroom:   ['m:M5 24C6 10 17 4 32 4s26 6 27 20c-14 5-40 5-54 0z', 'ro:20,14,3 32,9.500,3.300 44,14,3 28,19,2.200 39,20,2 12,21,2 52,21,2'],
  hat_liberty:    ['m:M16 14L6 6l13 4zM22 11l-4-10 8 8zM30 9l2-9 2 9zM42 11l4-10-8 8zM48 14l10-8-13 4z', 'm:M14 22c2-6 9-10 18-10s16 4 18 10c-10-3-26-3-36 0z', 'do:24,17,1.300 32,16,1.300 40,17,1.300'],
};
const PLAIN_HAT = { cap: ['m:' + ball, 'r:' + BAND], hood: ['m:' + HOOD, 'r-4:M15 39c-2-14 6-21 17-21s19 7 17 21'], keep: ['m-4:M13 24c4-6 10-8 19-8s15 2 19 8'] };

/* ---------- GLASSES, MASKS ---------- */
export const WEAR = {
  face_glasses:    ['m-2.200:M20 32a5.500 5.500 0 1011 0 5.500 5.500 0 10-11 0M33 32a5.500 5.500 0 1011 0 5.500 5.500 0 10-11 0M14.500 31l5.500 0M44 31h5.500M31 31.500h2'],
  face_visor:      ['d%:M15 27h34v6c0 5-5 6-9 6-4 0-5-3-8-3s-4 3-8 3c-4 0-9-1-9-6z', 'm-2.200:M15 27h34v6c0 5-5 6-9 6-4 0-5-3-8-3s-4 3-8 3c-4 0-9-1-9-6z', 'w%:M19 30h6l-4 5z', 'ro:13.500,30,2.500 50.500,30,2.500'],
  face_shades:     ['d:M18 28h12v4c0 4-3 5-6 5s-6-2-6-5zM34 28h12v4c0 3-3 5-6 5s-6-1-6-5z', 'm-2.200:M14.500 29H50', 'w%:M20 30h4l-3 4z', 'w%:M36 30h4l-3 4z'],
  face_starshades: ['m:' + STAR(25, 32, 7.500), 'm:' + STAR(39, 32, 7.500), 'd.:' + STAR(25, 32, 4), 'd.:' + STAR(39, 32, 4), 'm-1.800:M14.500 30l5 0M44.500 30l5 0'],
  face_pixelshades:['m.:M15 28h34v3h-2v3h-3v3h-6v-3h-3v-3h-6v3h-3v3h-6v-3h-3v-3h-2z', 'd.:M22 30h3v2h-3zM38 30h3v2h-3z'],
  face_eyepatch:   ['r-2:M14.500 23L50 31', 'mo:38.500,32,5.200'],
  face_monocle:    ['d%:M33 32a5.500 5.500 0 1011 0 5.500 5.500 0 10-11 0', 'm-2.400:M33 32a5.500 5.500 0 1011 0 5.500 5.500 0 10-11 0', 'm-1.400:M44 34c3 4 2 8 1 12'],
  face_goggles:    ['r-3:M14.500 31H50', 'm:M18 32a7 7 0 1014 0 7 7 0 10-14 0M32 32a7 7 0 1014 0 7 7 0 10-14 0', 'd:M20.500 32a4.500 4.500 0 109 0 4.500 4.500 0 10-9 0M34.500 32a4.500 4.500 0 109 0 4.500 4.500 0 10-9 0'],
  face_operamask:  ['m:M16 28c5-4 12-3 16 1 4-4 11-5 16-1 0 7-4 11-9 10-3 0-5-2-7-4-2 2-4 4-7 4-5 1-9-3-9-10z', 'w.:M21.500 32a4 3 0 108 0 4 3 0 10-8 0M34.500 32a4 3 0 108 0 4 3 0 10-8 0', 'k.:M23.500 32a2.200 2.600 0 104.400 0 2.200 2.600 0 10-4.400 0M36.300 32a2.200 2.600 0 104.400 0 2.200 2.600 0 10-4.400 0', 'r-1.200:M18 27c4-2 9-2 12 1M46 27c-4-2-9-2-12 1'],
  face_stitches:   ['m-1.400:M20 25h9M22 23v4M25 23v4M28 23v4M43 38l3 6M42 41l4-2M43.500 43.500l4-2'],
  face_stickers:   ['m.:' + STAR(20, 39, 3.600), 'd.:' + STAR(44, 39, 3.600), 'm.:' + STAR(47, 35, 2.200)],
  face_wolfmuzzle: ['m:M23 39c0-4 4-5 9-5s9 1 9 5-4 7-9 7-9-3-9-7z', 'k:M29 36c0-1.500 6-1.500 6 0 0 2-2 3-3 3s-3-1-3-3z', 'k-1.400:M32 39v3M28 42.500c2 1.500 6 1.500 8 0', 'w.:M28.500 43l1 2.500 1-2.500zM33.500 43l1 2.500 1-2.500z'],
  face_gills:      ['r-1.800:M17 37l4 1M17.500 40l4 1M19 43l3.500 0M47 37l-4 1M46.500 40l-4 1M45 43l-3.500 0', 'm.:M20 25h3v2h-3zM41 25h3v2h-3z'],
};

/* ---------- EYES, BROWS, MOUTHS, MARKS, BEARDS ----------  e = the eye color, very dark. both(...) draws a shape for the left eye and its mirror image */
const both = (s) => [s, s.replace(/^(.*?:)/, '$1|')];             // "|" = mirrored
export const EYES = {
  eyes_round:   both('e.:M22.900 32a2.600 3.600 0 105.200 0 2.600 3.600 0 10-5.200 0'),
  eyes_button:  [...both('e.:M22 32a3.500 4 0 107 0 3.500 4 0 10-7 0'), 'w.:M26 29.500h1.800v1.800H26zM39 29.500h1.800v1.800H39z'],
  eyes_almond:  both('e.:M21 33c1-3.500 6-5.500 9-1-2 4-7 4.500-9 1z'),
  eyes_sleepy:  [...both('e.:M22.500 32.500h6.200c0 4.500-6.200 4.500-6.200 0z'), ...both('k-1.600:M21.500 32c2-1 6-1 8 0')],
  eyes_lashes:  [...both('e.:M22.900 32.500a2.600 3.600 0 105.200 0 2.600 3.600 0 10-5.200 0'), ...both('k-1.300:M23.500 29.500l-3-1.500M22.800 31.500l-3-.3M25 28.500l-1.500-2.500')],
  eyes_cat:     both('e.:M20.500 30c3 0 8-1 9.500 3-2 3.500-7 3-9.500-3z'),
  eyes_sparkle: [...both('e.:M22 32a3.500 4.300 0 107 0 3.500 4.300 0 10-7 0'), 'w.:' + STAR(26, 30.500, 2.200), 'w.:' + STAR(39, 30.500, 2.200)],
  eyes_keen:    [...both('e.:M22 31l6.500 1.500c.5 4.500-6 4.500-6.500-1.500z'), ...both('k-1.700:M21 29.500l8.500 2.500')],
  eyes_wide:    ['wo:25.500,32,4.400 38.500,32,4.400', 'e.:M23.900 32a1.600 1.900 0 103.200 0 1.600 1.900 0 10-3.200 0M36.900 32a1.600 1.900 0 103.200 0 1.600 1.900 0 10-3.200 0'],
  eyes_happy:   both('k-2:M22 33c1.500-3.500 5.500-3.500 7 0'),
  eyes_wink:    ['k-2:M22 33c1.500-3 5.500-3 7 0', 'e.:M35.900 32a2.600 3.600 0 105.200 0 2.600 3.600 0 10-5.200 0'],
};
export const BROWS = {                                                 // the soft ones are left out: at this size a face is cuter without them
  brows_straight: both('n-1.700:M22 26h6.500'), brows_bold: both('n-2.800:M21.500 26.500c2-1.500 5-1.500 7-.5'), brows_arched: both('n-1.700:M21.500 27c1.500-3 4-3.500 7-1.500'), brows_thin: both('n-1.100:M22 26c2-1 4-1 6.500 0'),
  brows_fierce: both('n-2.300:M21.500 24.500l7.500 2.500'), brows_worried: both('n-1.800:M21.500 27l7-2.500'), brows_slit: ['n-2:M22 26c2-1.200 4.500-1.200 6.500 0M35.500 26c1-.8 2-1 3-1M40.500 25.300c.7.200 1 .4 1.500.7'],
};
export const MOUTHS = {
  mouth_smile: ['q-1.800:M29 39q3 2.500 6 0'], mouth_grin: ['w:M27.500 38h9c0 4-9 4-9 0z'], mouth_laugh: ['q:M27 37.500h10c0 6.500-10 6.500-10 0z', 'p.:M29.500 41.500c1.500-1 3.500-1 5 0-1.500 1.300-3.500 1.300-5 0z'], mouth_smirk: ['q-1.800:M29 40q4 1 7-2'], mouth_neutral: ['q-1.800:M29.500 39.500h5'],
  mouth_cat: ['q-1.700:M27.500 38.500q2 3 4.500 0 2.500 3 4.500 0'], mouth_tongue: ['q-1.800:M28.500 38.500q3.500 2.500 7 0', 'p:M32 40h3.500v2c0 2-3.500 2-3.500 0z'], mouth_fang: ['q-1.800:M28 38.500q4 3 8 0', 'w.:M33.500 39.500l1 3 1.300-3.500z'], mouth_lips: ['p.:M28 39.500c1.500-2 3-2 4-1 1-1 2.500-1 4 1-2 3-6 3-8 0z', 'q-1:M28.500 39.500h7'], mouth_oh: ['q.:M30.300 40a1.700 2.400 0 103.400 0 1.700 2.400 0 10-3.400 0'], mouth_frown: ['q-1.800:M29 40.500q3-2.500 6 0'],
};
export const MARKS = {
  marks_blush: ['p%:M17 37a3.200 2 0 106.400 0 3.200 2 0 10-6.400 0M40.600 37a3.200 2 0 106.400 0 3.200 2 0 10-6.400 0'], marks_rosy: ['p.:M16.500 37a3.600 2.500 0 107.200 0 3.600 2.500 0 10-7.200 0M40.300 37a3.600 2.500 0 107.200 0 3.600 2.500 0 10-7.200 0'],
  marks_freckles: ['q%:M19 36h1.300v1.300H19zM22 37.500h1.300v1.300H22zM19.500 39h1.300v1.300h-1.300zM43.700 36H45v1.300h-1.300zM40.700 37.500H42v1.300h-1.300zM43.200 39h1.300v1.300h-1.300zM30 36h1v1h-1zM33 36.500h1v1h-1z'], marks_beauty: ['k.:M38 41.500a.9.9 0 101.800 0 .9.9 0 10-1.800 0'],
  marks_scar: ['q-1.300:M20 35l4 6M20.500 38.500l3-1.500'], marks_plaster: ['y:M28.500 34.500l5.500 2.500-1 2.500-5.500-2.500z'], marks_vitiligo: ['w%:M19 24c3-3 6-2 6 1s2 3 0 5-7-2-6-6zM39 38c3-2 6-1 6 1s-4 4-6 3-2-3 0-4z'], marks_warpaint: ['m-2:M17 37h6M18 40.500h5M41 37h6M41 40.500h5'], marks_whiskers: ['m-1.200:M15 36l7 1M15.500 40l6.500-1M49 36l-7 1M48.500 40l-6.500-1', 'm.:M30.500 35.500h3l-1.500 2z'],
  marks_shadow: [...both('m%:M20.500 31c1-5 8-6 9.500-1-3-1-6-1-9.500 1z')], marks_stars: ['m.:' + STAR(20, 38, 2.300), 'm.:' + STAR(24, 40, 1.700), 'm.:' + STAR(44, 38, 2.300), 'm.:' + STAR(40, 40, 1.700)],
};
export const BEARDS = {
  beard_stubble: ['h%:M15 34c1 9 8 13.500 17 13.500S48 43 49 34c-3 3-7 3.500-10 2.500-4-1.500-10-1.500-14 0-3 1-7 .5-10-2.500z'], beard_short: ['h:M14 32c0 10 8 15.500 18 15.500S50 42 50 32c-3 5-6 6-9 5-5-2-13-2-18 0-3 1-6 0-9-5z'], beard_full: ['h:M14 31c-1 13 8 20 18 20s19-7 18-20c-3 5-6 6-9 5-5-2-13-2-18 0-3 1-6 0-9-5z'],
  beard_moustache: ['h:M32 37c-4-2-8 0-9 3 4 1 7 0 9-1.500 2 1.500 5 2.500 9 1.500-1-3-5-5-9-3z'], beard_handlebar: ['h:M32 37c-4-2-7 1-9 1-2 0-3-1-2-3-4 1-3 6 1 6 4 1 8 0 10-2 2 2 6 3 10 2 4 0 5-5 1-6 1 2 0 3-2 3-2 0-5-3-9-1z'], beard_goatee: ['h:M27 44c0-2 2-2.500 5-2.500s5 .5 5 2.500-1 7-5 8c-4-1-5-6-5-8z', 'h-1.600:M27.500 38.500c-1 2-1 4 0 5.500M36.500 38.500c1 2 1 4 0 5.500'],
  beard_chops: ['h:M14 30c0 7 2 12 7 15 2-3 3-6 1-9-3 0-6-2-8-6zM50 30c0 7-2 12-7 15-2-3-3-6-1-9 3 0 6-2 8-6z'], beard_long: ['h:M14 31c-1 11 4 17 8 20 2 6 6 10 10 11 4-1 8-5 10-11 4-3 9-9 8-20-3 5-6 6-9 5-5-2-13-2-18 0-3 1-6 0-9-5z'], beard_braided: ['ho:27,53,2.800 26.500,57.500,2.500 37,53,2.800 37.500,57.500,2.500', 'h:M14 31c-1 13 8 20 18 20s19-7 18-20c-3 5-6 6-9 5-5-2-13-2-18 0-3 1-6 0-9-5z', 'd-2:M24.500 60h4M35.500 60h4'],
};
/* ---------- CLOTHES ----------  drawn on the shoulders */
const LAPELS = ['w:M27 46l5 9 5-9z', 'r:M27 45l-7 4 11 15h1V55zM37 45l7 4-11 15h-1V55z'];
export const TOPS = {
  top_tailcoat: LAPELS, top_longcoat: LAPELS, top_labcoat: LAPELS, top_yulecoat: LAPELS, top_patchcoat: ['r-2.200:M32 50v14', 'r:M14 54h6v6h-6zM42 52h6v6h-6z'], top_varsity: ['r:M10 64c0-9 3-13 8-15.500L20 64zM54 64c0-9-3-13-8-15.500L44 64z', 'r-2:M32 52v12'], top_hoodie: ['m:M18 49c3-5 25-5 28 0-3 6-25 6-28 0z', 'r-1.600:M28 53v7M36 53v7'],
  top_jacket: ['d-2:M32 51v13'], top_tee: ['r-2.400:M24 47c3 4.500 13 4.500 16 0'], top_pixeltee: ['d.:' + HEART(32, 58, 3.600)], top_ringrobe: ['r-3.600:M24 47l8 11 8-11', 'd-3:M12 62h40'], top_robe: ['r-2.200:M29 49v15M35 49v15'], top_tunic: ['r-2.200:M26 47l6 8 6-8'], top_toga: ['r-4:M18 49l22 15'], top_sweater: ['r-2.200:M12 58l5-3 5 3 5-3 5 3 5-3 5 3 5-3 5 3'], top_yulesweater: ['r-2.200:M12 58l5-3 5 3 5-3 5 3 5-3 5 3 5-3 5 3', 'r-2.400:M24 47c3 4.500 13 4.500 16 0'],
  top_puffer: ['k-1.200:M11 57c10 2 32 2 42 0M32 50v14'], top_island: ['ro:18,57,2.300 27,60,2.300 40,56,2.300 48,61,2.300'], top_gown: ['r-2:M20 50c4 6 20 6 24 0'], top_tornshirt: ['r:M26 47l3 8 3-4 3 5 3-9z'], top_mossy: ['r-2:M16 56l3 4 4-5 4 6 5-6 5 6 4-6 4 5 3-4'],
};
/* ---------- NECK ---------- */
const MEDAL = ['m-3:M22 47l10 9 10-9', 'ro:32,57,4.200', 'd.:' + STAR(32, 57, 2.600)];
export const NECKS = {
  neck_scarf: ['m:M36 50l6 13h-7l-4-12z', 'm:M17 46c8 5 22 5 30 0 2 3 1 6-1 7-8 3-20 3-28 0-2-1-3-4-1-7z', 'r-1.500:M23 49v4M30 50v4M38 50v3'], neck_bowtie: ['m:M32 50l-8-4v8zM32 50l8-4v8z', 'ro:32,50,2'], neck_amulet: ['r-2:M22 47l10 8 10-8', 'mo:32,57,4', 'd.:M30 57a2 2 0 104 0 2 2 0 10-4 0'], neck_batmedal: MEDAL, neck_facmedal: MEDAL,
  neck_highcollar: ['m:M20 51L10 38c6 0 12 4 15 9zM44 51l10-13c-6 0-12 4-15 9z', 'r.:M20 48l-6-7c4 0 7 3 9 6zM44 48l6-7c-4 0-7 3-9 6z', 'do:32,51,2.300'], neck_furcollar: ['mO:16,49,4 22,51,4 28,52,4 36,52,4 42,51,4 48,49,4'],
};
/* ---------- BACK ----------  only what sticks out beside the head and shoulders */
const BANNER = ['k-3:M52 62V6', 'm:M52 8h11v24l-5.500-5-5.500 5z', 'd.:' + STAR(57.5, 17, 3.500)];
const WING = 'M14 46C4 44 0 36 2 26c4 2 6 4 7 6 1-3 3-4 5-4 0 6 2 12 6 16z', FEATHERS = 'M16 48C6 48 1 40 3 24c3 2 5 4 6 7 1-3 2-5 4-6 2 6 4 14 7 19z';
export const BACKS = {
  back_batwings: both('m:' + WING), back_dragonwings: both('m:' + WING), back_featherwings: both('m:' + FEATHERS), back_heartwings: ['m:' + HEART(8, 39, 6.500), 'm:' + HEART(56, 39, 6.500)], back_butterflywings: [...both('m:M16 44C4 42 0 30 4 24c6-2 13 8 14 18z'), ...both('r.:M10 36c-4-2-5-6-3-8 3 0 6 4 6 8z')], back_snowwings: both('m-2.500:M17 46L3 28M10 37l-6 1M10 37V30M6 32l-4 1'),
  back_batbanner: BANNER, back_facbanner: BANNER, back_broom: ['m-3.200:M4 62L52 14', 'r:M48 20l-3-8 10-9 7 7-7 10z', 'k-1.200:M52 14l6-7M50 17l9-4'], back_pixelsword: ['m:M50 26V6h6v20z', 'r:M46 25h14v5H46zM51 30h4v8h-4z'], back_wandquiver: ['r-2.600:M50 40l4-22M55 40l3-20', 'do:54,17,2.500 58.500,19,2.500', 'm:M47 38h14l-3 20H48z'], back_crossbow: ['m-4:M6 60L52 14', 'r-3:M42 8c8-2 16 6 14 14', 'k-1.200:M42 8l14 14'],
  back_surfboard: ['m:M50 60V24c0-10 2-17 5-20 4 3 6 10 6 20v36z', 'r.:M54 8h2.500v50H54z'], back_rocket: ['m:M47 44V24c0-8 3-13 7-17 4 4 7 9 7 17v20z', 'd:M51 24a3 3 0 106 0 3 3 0 10-6 0', 'r:M49 44h10l-2 7h-6z'], back_shield: ['m:M1 45a10.500 10.500 0 1021 0 10.500 10.500 0 10-21 0', 'do:8,43,3'], back_jetpack: [...both('m:M3 60V42c0-5 11-5 11 0v18z'), ...both('r:M3 44c0-7 5.500-9 5.500-9s5.500 2 5.500 9z')], back_lantern: ['k-2:M56 50V22c0-6-7-6-7-1', 'd:M51 27h9v11h-9z', 'k:M50 25h11v2H50zM50 38h11v2H50z'], back_lanterns: [...both('m:M3 26h9v11H3z'), ...both('k-1.600:M7.500 26v-6M3 31.500h9')],
  back_orbit: ['mo:56,16,5', 'r-1.800:M47 18c5 2 14-1 17-5'], back_globe: ['mo:56,16,6', 'r.:M52 13c2-2 4-2 5-1s-1 3-2 4-4-1-3-3zM57 18c2-1 4 0 3 1s-2 2-3 2-1-2 0-3z'], back_spellbook: ['m:M48 14l7 2 8-2v13l-8 2-7-2z', 'k-1.200:M55 16v13', 'd.:' + STAR(59, 20.500, 2.200)], back_crescent: ['m:M8 8c-8 8-8 34 8 42-7-12-9-28-8-42z', 'd.:' + STAR(14, 20, 3)], back_rainbow: [['#e8402a', 27], ['#ffb02a', 24], ['#4ab85a', 21], ['#3d8ef0', 18]].map(([c, r]) => `${c}-3.400:M${32 - r} 48V34a${r} ${r} 0 01${2 * r} 0v14`), back_portal: ['m:M1 34a31 27 0 1062 0 31 27 0 10-62 0', 'r:M5 34a27 23 0 1054 0 27 23 0 10-54 0'],
  back_turkeytail: ['m:M4 48C-4 34 4 10 16 8c10-8 22-8 32 0 12 2 20 26 12 40z', 'd-2.600:M10 22l8 8M54 22l-8 8M8 38l9 2M56 38l-9 2'], back_laurelwings: ['m:M20 50C8 48 0 38 1 25c5 1 8 3 10 6-1-6-3-11-7-16 9 1 15 8 16 18zM44 50c12-2 20-12 19-25-5 1-8 3-10 6 1-6 3-11 7-16-9 1-15 8-16 18z', 'r-1.600:M5 27c5 5 9 10 13 17M59 27c-5 5-9 10-13 17M7 17c5 5 8 11 11 18M57 17c-5 5-8 11-11 18'], back_trophy: ['m-3.400:M42 26c-6 0-5 9 2 10M62 26c6 0 5 9-2 10', 'm:M42 22h20c0 10-3 17-8 18v6h-4v-6c-5-1-8-8-8-18z', 'r:M45 46h14v6H45z', 'd.:' + STAR(52, 30, 5)], back_wolftail: ['m:M44 62c10 0 18-6 17-17-.5-5-3-8-5-9 0 7-3 12-12 15z', 'd:M61 45c-.5-5-3-8-5-9 0 3-.5 5-1.500 7z'], back_eggsling: ['do:55,50,6', 'm:M46 50h17v8H46z'], back_snowglobe: ['d%:M47 44a7.500 7.500 0 1015 0 7.500 7.500 0 10-15 0', 'r-2:M47 44a7.500 7.500 0 1015 0', 'm:M47 50h15v6H47z'], back_operacloak: both('m:M20 47C12 44 6 48 4 62h12z'), back_cape: both('m:M20 47C12 46 7 50 5 62h12z'),
  back_fireworks: ['m-2:M8 33v-8M8 33l-6-4M8 33l6-4M8 33l-5 5M8 33l5 5', 'r-2:M56 33v-8M56 33l-6-4M56 33l6-4M56 33l-5 5M56 33l5 5'], back_highcape: ['m:M20 51L8 34c8 1 14 6 17 13zM44 51l12-17c-8 1-14 6-17 13z', 'r.:M20 48l-8-11c5 1 9 5 11 10zM44 48l8-11c-5 1-9 5-11 10z'],
};

/* =============================== putting it together =============================== */
const INK = '#1e1a24';
const light = (c) => .3 * parseInt(c.slice(1, 3), 16) + .59 * parseInt(c.slice(3, 5), 16) + .11 * parseInt(c.slice(5, 7), 16);
const mix = (a, b, k) => { const p = (c) => [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16)), x = p(a), y = p(b); return '#' + x.map((v, i) => Math.round(v + (y[i] - v) * k).toString(16).padStart(2, '0')).join(''); };
function draw(list, col, w = 2.4) {
  let s = ''; const ink = (n) => `stroke="${INK}" stroke-width="${n}" stroke-linejoin="round" stroke-linecap="round"`;
  for (const line of list || []) {
    const at = line.indexOf(':'), raw = line[0] === '#', head = raw ? '#' + line.slice(7, at) : line.slice(0, at), mirror = line[at + 1] === '|', shape = line.slice(at + 1 + mirror), c = raw ? line.slice(0, 7) : col[head[0]] || '#888', kind = head[1] || '', n = +head.slice(2) || 2; let o;
    if (kind === '.' || kind === '%') o = `<path d="${shape}" fill="${c}"${kind === '%' ? ' opacity=".5"' : ''}/>`;
    else if (kind === '-') o = `<path d="${shape}" fill="none" stroke="${c}" stroke-width="${n}" stroke-linecap="round" stroke-linejoin="round"/>`;
    else if (kind === '=') o = `<g fill="none" stroke-linecap="round" stroke-linejoin="round"><path d="${shape}" stroke="${INK}" stroke-width="${n + 2.6}"/><path d="${shape}" stroke="${c}" stroke-width="${n}"/></g>`;
    else if (kind === 'o' || kind === 'O') { const dots = shape.trim().split(/\s+/).map((d) => d.split(',')); o = `<g fill="${c}" ${ink(Math.min(w, 2.1))}>${dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}"/>`).join('')}</g>`; if (kind === 'O') o += `<g fill="${c}">${dots.map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${(r - .9).toFixed(1)}"/>`).join('')}</g>`; }
    else o = `<path d="${shape}" fill="${c}" ${ink(w)}${kind === '+' ? ' fill-rule="evenodd"' : ''}/>`;
    s += mirror ? `<g transform="matrix(-1 0 0 1 64 0)">${o}</g>` : o;
  }
  return s;
}
/* only the part of a drawing between two heights */
const slice = (svg, y0, y1) => `<svg x="-8" y="${y0}" width="80" height="${y1 - y0}" viewBox="-8 ${y0} 80 ${y1 - y0}">${svg}</svg>`;

/* on dark skin these eyes get a little shine, so they stay easy to see */
const GLINT = new Set(['eyes_round', 'eyes_lashes', 'eyes_wink', 'eyes_almond', 'eyes_cat']);
let made = 0;
/* look: a clean look (js/outfits.js) · colours: from lookColours() · part(slot) -> part id · hatHair: what the hair does under the hat (cap, hood, keep, hide, none) · sits: small hats that rest on the hair */
export function drawPlayer({ look, colours: c, part, hatHair, sits, faction = '#3d8ef0', size = 56 }) {
  const piece = (slot) => ({ m: c[slot + '.main'] || '#888888', r: c[slot + '.trim'] || c[slot + '.main'] || '#ffffff', d: c[slot + '.detail'] || c[slot + '.trim'] || '#ffd84a' });
  const skin = look.skin, dark = light(skin) < 105, hair = look.hairColour, base = { h: hair, t: look.hairTip || hair, b: mix(hair, skin, .45), s: skin, k: INK, w: '#ffffff', p: mix(skin, '#ff5a78', dark ? .62 : .5), q: dark ? mix(skin, '#ffb8a8', .55) : mix(skin, '#5a1626', .72), y: '#f2c890', e: mix(look.eyes, INK, dark ? .85 : .68), n: mix(hair, INK, .35) };
  const get = (book, slot, plain) => { const id = part(slot); return id ? book[id] || plain : null; }, H = get(HAIR, 'hair', PLAIN_HAIR) || {}, hat = part('hat'), hc = { ...base, ...piece('hair') };
  const lift = sits && H.up ? H.up : 0, both2 = (l) => { const s = draw(l, hc); if (!s || !look.hairTip || look.hairTip === hair) return s; const t = draw(l, { ...hc, h: look.hairTip }); return s + (H.tip === 'top' ? slice(t, -10, 12) : slice(t, 46, 70)); };
  let front = both2(H.front), back = both2(H.back);
  if (hatHair === 'cap') { front = front && slice(front, 23, 64); back = back && slice(back, 21, 70); } else if (hatHair === 'hood') { back = ''; front = front && slice(front, 18, 27); } else if (hatHair === 'hide') front = back = '';
  const hatSvg = hat ? draw(HATS[hat] || PLAIN_HAT[hatHair] || PLAIN_HAT.cap, { ...base, ...piece('hat') }) : '', veil = hat === 'hat_veil';
  const body = `<path d="M10 64c0-14 9-20 22-20s22 6 22 20z" fill="${piece('top').m}" stroke="${INK}" stroke-width="2.5"/>`;
  let s = draw(get(BACKS, 'back'), { ...base, ...piece('back') }) + back + (veil ? hatSvg.slice(0, hatSvg.indexOf('/>') + 2) : '') + body + draw(get(TOPS, 'top'), { ...base, ...piece('top') }, 1.8);
  s += draw(get(NECKS, 'neck'), { ...base, ...piece('neck') }, 2) + `<ellipse cx="32" cy="30" rx="18" ry="17" fill="${skin}" stroke="${INK}" stroke-width="2.5"/>`;
  s += draw(get(MARKS, 'marks'), { ...base, ...piece('marks') }, 1.4) + draw(get(BEARDS, 'beard'), { ...base, ...piece('beard') }, 2) + draw(get(MOUTHS, 'mouth', MOUTHS.mouth_smile), base, 1.4) + draw(get(EYES, 'eyeShape', EYES.eyes_round), base, 1.4) + (dark && !part('face') && GLINT.has(part('eyeShape') || 'eyes_round') ? draw(['w.:M25.600 30.200a1.100 1.200 0 102.200 0 1.100 1.200 0 10-2.200 0M38.600 30.200a1.100 1.200 0 102.200 0 1.100 1.200 0 10-2.200 0'], base) : '') + draw(get(BROWS, 'brows'), base);
  const face = part('face'), wear = face ? draw(WEAR[face], { ...base, ...piece('face') }, 1.7) : '';
  s += front + wear + (lift ? `<g transform="translate(0 ${-lift})">${hatSvg}</g>` : veil ? hatSvg.slice(hatSvg.indexOf('/>') + 2) : hatSvg);
  const k = lift ? 64 / (64 + lift) : 1; if (lift) s = `<g transform="translate(${32 * (1 - k)} ${64 * (1 - k)}) scale(${k.toFixed(3)})">${s}</g>`;
  return frame(s, faction, size);
}
/* the round picture: hats and big hair may poke out at the top, the shoulders end at the circle */
function frame(s, faction, size) {
  const id = 'pi' + (++made);
  return `<svg class="czAvatar" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true"><clipPath id="${id}"><path d="M-6-8h76v40h-7a31 31 0 01-62 0h-7z"/></clipPath><circle cx="32" cy="32" r="31" fill="${mix(faction, '#ffffff', .62)}"/><g clip-path="url(#${id})"><g transform="translate(2.900 5.800) scale(.91)">${s}</g></g></svg>`;
}
/* someone whose look hasn't arrived yet: a plain shape with a question mark, never an empty circle */
export function unknownPlayer(faction = '#9aa4ad', size = 56) {
  const c = mix(faction, INK, .35);
  return frame(`<path d="M10 64c0-14 9-20 22-20s22 6 22 20z" fill="${c}" stroke="${INK}" stroke-width="2.5"/><ellipse cx="32" cy="30" rx="18" ry="17" fill="${c}" stroke="${INK}" stroke-width="2.5"/><path d="M27 26c0-7 10-7 10-1 0 4-5 4-5 8M32 38v.2" fill="none" stroke="#fff" stroke-width="3.600" stroke-linecap="round" stroke-linejoin="round"/>`, faction, size);
}
