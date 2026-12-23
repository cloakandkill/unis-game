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
     api.giveEgg(tier, landId)  adds an egg ('2km' | '5km' | '10km')
     api.unlockAllOutfits()  owns every outfit piece (OUTFITS in data.js)
   ===================================================================== */
export const DEV_TOOLS = [
  { label: 'Give 50 Ancient Coins', run: (api) => { api.addItem('coin_ancient', 50); api.toast('Added 50 Ancient Coins'); } },
  { label: 'Spawn a random legendary here', run: (api) => { const l = UNIS.filter((u) => u.rarity === 'legendary'); api.spawn(l[Math.floor(Math.random() * l.length)].id, { level: 30 }); } },
  { label: 'Force next spawn shiny', run: (api) => { const near = api.forceShiny(); api.toast(near ? 'A shiny Uni appeared near you' : 'The next wild Uni will be shiny'); } },
  { label: 'Clear wild Unis and chests', run: (api) => { api.G.wild.length = 0; api.G.chests.length = 0; api.toast('Cleared'); } },
  { label: 'Eggs: walk 1 km', run: (api) => { api.walkKm(1); api.toast('Walked 1 km'); } },
  { label: 'Eggs: give a random egg', run: (api) => api.giveEgg() },
  { label: 'Outfits: unlock all', run: (api) => api.unlockAllOutfits() },
];
