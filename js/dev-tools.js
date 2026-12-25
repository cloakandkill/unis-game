/* =====================================================================
   UNIS — EXTRA DEV TOOLS
   Add your own buttons to the developer panel here. Each tool gets an
   `api` with the game's state and helpers:
     api.S        the save (items, unis, party...)
     api.G        live map state (player position, wild Unis, chests)
     api.toast(text), api.save(), api.spawn(uniId, { shiny, level })
     api.addItem(itemId, count), api.teleport(landId)
     api.forceShiny()  makes the next wild spawn shiny (and spawns it near you)
     api.walkKm(km)  counts km of walking for eggs
     api.eggHours(h)  lets h hours pass for eggs in incubators
     api.giveEgg(tier, landId)  adds an egg ('2km' | '5km' | '10km')
     api.unlockAllOutfits()  owns every outfit piece (OUTFITS in data.js)
     api.amulets     js/amulets.js (devLeft(seconds), use(id), active())
     api.line        js/line.js (devStars(n), devPark(), devVisit(land), open())
     api.takeovers   js/takeovers.js (devLocal(on), devFlag(factionId, { guards, hours }))
     api.mythic      js/mythic.js (devSpawn, clear, resetCooldown, info)
   ===================================================================== */
export const DEV_TOOLS = [
  { label: 'Give 50 Ancient Coins', run: (api) => { api.addItem('coin_ancient', 50); api.toast('Added 50 Ancient Coins'); } },
  { label: 'Spawn a random legendary here', run: (api) => { const l = UNIS.filter((u) => u.rarity === 'legendary'); api.spawn(l[Math.floor(Math.random() * l.length)].id, { level: 30 }); } },
  { label: 'Spawn a mythical here', run: (api) => { const w = api.mythic.devSpawn(api); if (!w) api.toast('No mythicals in data.js'); } },   // this land's mythical (any land's off the paths); no cooldown
  { label: 'Mythicals: reset cooldown', run: (api) => { api.mythic.resetCooldown(); api.toast('A mythical can appear again with the next spawns (still 1 in ~1,000)'); } },
  { label: 'Force next spawn shiny', run: (api) => { const near = api.forceShiny(); api.toast(near ? 'A shiny Uni appeared near you' : 'The next wild Uni will be shiny'); } },
  { label: 'Clear wild Unis and chests', run: (api) => { api.mythic?.clear(); api.G.wild.length = 0; api.G.chests.length = 0; api.toast('Cleared'); } },
  { label: 'Eggs: walk 1 km', run: (api) => { api.walkKm(1); api.toast('Walked 1 km'); } },
  { label: 'Eggs: skip 1 hour', run: (api) => { api.eggHours(1); api.toast('1 hour passed for your incubators'); } },
  { label: 'Eggs: give a random egg', run: (api) => api.giveEgg() },
  { label: 'Amulets: one of each', run: (api) => { for (const a of AMULETS.list) api.addItem(a.id, 1); api.toast('One of each amulet is in your bag'); } },
  { label: 'Amulets: 20 seconds left', run: (api) => api.toast(api.amulets.devLeft(20) ? 'Your amulet ends in 20 seconds' : 'No amulet is working right now') },
  { label: 'Line Mode: +3 stars', run: (api) => { api.line.devStars(3); api.toast(`${api.S.line.stars} stars in today's line`); } },   // prizes only come from playing a round
  { label: 'Line Mode: a new line', run: (api) => { api.line.devStars(); api.toast('Today\'s line starts again'); } },
  { label: 'Line Mode: park line on/off', run: (api) => api.toast(api.line.devPark() ? 'The longer park line is on for today' : 'Back to the short line') },
  { label: 'Line Mode: a visitor', run: (api) => { const v = api.line.devVisit(); api.toast(`A ${v.land} Uni waits in Line Mode`); } },
  { label: 'Takeovers: try them on this phone only', run: (api) => { const on = api.takeovers.devLocal(!api.takeovers.devIsLocal()); api.toast(on ? 'Landmarks work now, on this phone only. Nobody else sees them.' : 'Back to the shared landmarks'); } },
  { label: 'Takeovers: a rival flag at the nearest landmark', run: (api) => { if (!api.takeovers.devIsLocal()) return api.toast('Press "try them on this phone only" first'); const l = LAND_ORDER.filter((x) => x !== api.S.faction), p = api.takeovers.devFlag(l[Math.floor(Math.random() * l.length)]); api.toast(p ? `A rival holds ${p.name}` : 'No landmark near here'); } },
  { label: 'Outfits: unlock all', run: (api) => api.unlockAllOutfits() },
];
