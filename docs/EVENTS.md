# Limited-time events

A few times a day one land holds an **event** for 30–90 minutes: more of some
Unis, a special chest, better odds and one or two event tasks with rewards.
Every player sees the same event at the same moment, with no server.

| Land | Events |
| --- | --- |
| Dark Universe | **Full Moon Howl** (wolf-kin and night fliers, Moonlit Coffins) · **Lantern Vigil** (Fire Unis, +25% XP, a Lantern Lure in every chest) |
| Isle of Berk | **Dragon Races** (Wind and Fire fliers, Race Trophy Chests, "walk 1 km" race task) · **Serpent Tide** (Water Unis, catching 15% easier) |
| Wizarding World | **Spell Surge** (Arcane Unis, scrolls 3x as common, Overflowing Grimoires) · **Night Owl Post** (owls and winged Unis, more chests) |
| Super Nintendo World | **Coin Rush** (double coins in chests, more chests, Golden Loot Cubes) · **Boss Rush** (rare/epic Unis twice as common, +50% XP) |
| Celestial Park | **Star Shower** (shiny odds 1 in 1024 instead of 1 in 4096, stardust in every urn, Fallen Star Urns) · **Parade of Myths** (Divine Unis, catching 25% easier) |

Boosts apply **inside the event's land** (set `scope: "park"` on an event to
make it apply everywhere). Everything is data at the end of **`js/data.js`**
(`EVENT_SETTINGS`, `EVENT_FIXED`, `EVENTS`); the code is **`js/events.js`**.

## Where players see it

- **Map chip** (top right, under the land name): the live event with a
  countdown, or "Next: … 3:40 PM" in plain colours when nothing is on. Tap it
  for the details: what's boosted, how long is left, where, the event tasks
  with progress bars, and what's coming up.
- **Menu → Events**: the same list of what's on and what's coming up today and
  tomorrow (in the phone's own time). Tap an upcoming one for its details.
- **When an event starts** while you play: a toast, a banner and confetti (only
  the toast if you're in a battle or a menu).
- **On the map, inside the event's land**: the fog and sky take the event's
  `tint`, light particles fall, rise or drift (`particles`), and event chests
  use the event's colours with a bigger glow and a coloured ring.
- **Opening a chest** during an event shows a small "… bonus" badge; event
  chests have their own name.

## How the schedule works (and why everyone gets the same one)

There is no server, so every phone **works the schedule out itself**:

1. Time is UTC milliseconds (`Date.now()`), so the phone's time zone never
   matters. Start times are only *shown* in the player's local time.
2. A **schedule day** starts at `windowUTC[0]` o'clock UTC and lasts 24 hours.
   All of that day's events start and end inside the window
   (`windowUTC[0]` → `windowUTC[1]`).
3. Day number `d` seeds a small random-number generator (mulberry32) with
   `FNV-1a hash(seed + "|" + d)`. With that generator the game picks how many
   events (`perDay`), which ones (weighted by `weight`, each land at most once a
   day while lands are left), how long each lasts (`minutes`, rounded to
   `stepMinutes`), and spreads the free time at random between them, keeping
   `minGapMinutes` between events.

Same seed + same `EVENTS` list + same settings = the same events on every phone.

**Why UTC windows:** a global schedule needs one clock. The park is in Orlando,
so the default window `[12, 4]` (12:00–04:00 UTC) is 8 am–midnight at the park
in summer (EDT) and 7 am–11 pm in winter (EST), which covers park hours all
year. The window runs past midnight UTC, which is fine: an event at 01:30 UTC
belongs to the schedule day that started at 12:00 UTC the day before.

Things to know:

- **Everyone must run the same version.** Changing the seed, the `EVENTS` list
  (adding, removing, reordering, changing `minutes` or `weight`) or the
  settings changes the schedule. Players who haven't reloaded since an update
  see the old schedule until they do.
- **Phone clocks.** Players with a wrong phone clock see events at the wrong
  moment. `setClockOffset(ms)` in `js/events.js` can correct it (for example
  from a server time) if that's ever needed; by default it trusts the phone.
- **Fixed events.** To run an event at a chosen time (a holiday, a meetup), add
  it to `EVENT_FIXED`:
  `{ type: "star_shower", startUTC: "2026-12-31T23:30:00Z", minutes: 90 }`.
  It runs on top of the random ones.
- **Change the seed** (`EVENT_SETTINGS.seed`, any text) to get a completely new
  schedule. Today's default is `"epic-events-1"`.

## Add an event type (data only)

Copy an entry in `EVENTS` and change it:

```js
{ id: "frost_fair", name: "Frost Fair", land: "dragon", icon: "star", colour: "#9ad8ff", tint: "#1a3a5a",
  desc: "The harbour freezes over and the whole village comes out to skate.",
  minutes: [30, 60], weight: 1, particles: { kind: "fall", colour: "#ffffff", count: 90 },
  effects: { types: { water: 2 }, species: { skyking: 2 }, catch: 1.1, chestExtra: [["fish", 1, 2]] },
  tasks: [ { id: "skate", desc: "Walk 500 m on the ice", stat: "km", goal: 0.5, reward: { fish: 3 } } ] },
```

- `id` is saved in players' progress: don't rename it later.
- `icon`: moon, flame, flag, wave, rune, feather, coin, crown, star, laurel.
- `particles.kind`: `fall` (stars, coins, feathers), `rise` (embers, bubbles)
  or `drift` (motes). Keep `count` at or under 120.

### Effects (all optional; 1 = no change)

| key | what it does |
| --- | --- |
| `spawnRate` | wild Unis appear this many times as often |
| `extraWild` | extra wild Unis allowed on the map at once |
| `types` | `{ fire: 2 }`: Unis with that type are 2x as likely (a two-type Uni uses its best boost) |
| `species` | `{ stormtalon: 3 }`: featured Unis are about 3x as likely overall |
| `rarity` | `{ epic: 2 }`: that rarity tier is 2x as likely |
| `shiny` | shiny odds x (4 = 1 in 4096 → 1 in 1024; keep it modest) |
| `catch` | catch chance x |
| `xp` | XP from battles and catches x |
| `chestRate` | chests appear this many times as often |
| `coinMult` | coins found in chests x (rounded up) |
| `chestExtra` | `[[itemId, min, max]]` added to every chest in the land |
| `lootWeights` | `{ itemId: x }` or `{ "kind:teach": x }`: loot-table weights x |
| `chest` | the event's special chest: `{ name, share, body, trim, glow, rolls, loot }`. `share` (0–1) of new chests in the land are this chest while the event runs. `loot` is a normal loot table. |

**How species and type boosts work with rarity.** Spawns pick a rarity tier
first, then a Uni of that tier. During an event each tier's weight is also
multiplied by the average boost of its Unis, so a Uni boosted x3 really turns
up about 3 times as often (not only 3 times as often *within* its tier).
Without an event nothing changes.

### Event tasks

`tasks: [{ id, desc, stat, goal, reward }]` count only while that event runs
(each new run of the event starts again at 0). Rewards are items the
player claims in the Events sheet, also after the event is over (docs/REWARDS.md). `stat`:

`caught` · `wins` · `chests` · `km` · `shinies` · `hatched` · `battles` ·
`evChests` (this event's special chests opened) · `caughtLand:<land>` ·
`chestsLand:<land>` · `caughtType:<type>` or `caughtType:<type>|<type>`

## Tuning knobs (`EVENT_SETTINGS`)

| setting | default | meaning |
| --- | --- | --- |
| `seed` | `"epic-events-1"` | changes every day's events |
| `windowUTC` | `[12, 4]` | UTC hours events can run in (end before start = past midnight) |
| `perDay` | `[3, 5]` | events a day |
| `minGapMinutes` | `20` | quiet time between events |
| `stepMinutes` | `5` | start times and lengths are multiples of this |
| `enabled` | `true` | `false` = no scheduled events (the dev button still works) |

## Developer tools

Developer tools → **Events**:

- **Start an event now** (pick the type and minutes): runs it on this phone
  only, replacing the schedule while it lasts. Nobody else sees it.
- **End event**: ends the dev event, or hides the scheduled one on this phone.
- **Show today's schedule**: today's and tomorrow's events, local time and UTC.

The **AR, camera and GPS check** page also lists the events clock (UTC), the
event now, today's events and the seed.

## Saves

`S.events` holds `joined` (events seen), `tasks` (event tasks finished),
`chests` (event chests opened) and, for the last couple of days' runs, the task
progress. Old saves get it with zeros; old runs are pruned automatically.
