# Sound: music, Uni cries and sound effects

Added Dec 24. Uni-mons has no sound files: `js/audio.js` makes every note in code with the phone's Web Audio
system, so nothing is taken from a park, film or game. Everything you can change is in `SOUND` at the
end of `js/data.js`.

## What plays when

| Moment | Sound |
|---|---|
| Walking in a land | that land's theme (`SOUND.music.hub`, `gloom`, `dragon`, `arcane`, `pixel`) |
| Outside the lands (real-world map) | `SOUND.music.roam` |
| Wild battle, bonus catch | `battle`, made from the land's theme (same notes and lead instrument, faster, with drums) |
| Land leader | `leader` |
| Group boss | `raid` |
| A Uni appears in battle, a new Uni is caught or hatched | its cry |
| Hits, misses, critical hits, super effective, not very effective | `hit`, `miss`, `crit`, `hitSuper`, `hitWeak` |
| A status lands (burn, sleep and so on) | `status` |
| Fainting, winning, losing | `faint`, `win`, `lose` |
| Throwing a coin, the Uni pulled in, each wobble, caught, broke free | `throw`, `suck`, `wobble`, `caught`, `breakFree` |
| Level up, chest, healing (carousel or spring), egg hatch, evolution | `levelUp`, `chest`, `heal`, `hatch`, `evolve` |

- Phones only allow sound after the player taps, so sound starts with the first tap on the screen.
- Sound pauses when the game is in the background.
- Players turn sound off and set music and effect volumes in **Menu > Settings > Sound**. Their choice is
  kept on that phone (`localStorage` key `epic-sound-v1`), not in the save.

## Change the music

Each theme is a small step sequencer. The fields are explained above `SOUND.music` in `js/data.js`:

- `root` and `scale` set the key and mood. A minor `scale` sounds darker, `[0, 2, 4, 7, 9]` is a
  gentle five-note scale.
- `bpm` is the speed, `steps: 12` makes it a waltz (3 beats a bar).
- `chords` is one chord per bar, as a step of the scale.
- `lead`, `pad`, `bass` pick instruments: `bell`, `celesta`, `pluck`, `chip`, `chipbass`, `organ`,
  `horn`, `flute`, `pad`, `strings`, `bass`, `sub`. `null` leaves that part out.
- `drums` patterns have one letter per step: `x` plays. Drums are `kick`, `snare`, `hat`, `tom`, `shaker`.
- `seed` decides the melody. Change it to any word for a new tune with the same instruments.
- `volume` makes a whole theme louder or quieter (1 is normal).

`battle`, `leader` and `raid` say `from: "land"`: they keep the land's notes and instruments and replace
only the fields they list. Give one a `root` and `scale` to stop it following the land.

**A theme for a new place:** add an entry to `SOUND.music` with the land's id. The game plays
`SOUND.music[landId]` while the player is in that land.

## Change the cries

Each evolution line has one voice made from its id, so a Uni and its evolutions sound related, and later
forms are deeper (`stageDrop`). The first type of a Uni changes the voice (`SOUND.cries.types`):
`wave` is the tone, `formant` the brightness, `wobble` the vibrato and `breath` adds air.
`lowHz` and `highHz` set the pitch range for all Unis.

## Change or add a sound effect

Each effect in `SOUND.sfx` is a list of parts played together, for example a quick rising beep:

```js
coin: [{ wave: "square", from: 800, to: 1600, dur: 0.12, vol: 0.3 }],
```

- `wave` is `sine`, `triangle`, `square`, `sawtooth` or `noise`; `from` and `to` are pitches in Hz.
- Or use an instrument note: `{ instr: "bell", note: 84, dur: 0.4 }` (MIDI note, 60 is middle C).
- `at` starts a part later (seconds), so a list of notes with growing `at` makes a little tune.
- `filter: ["lowpass", 1200]` makes it duller, `["highpass", 3000]` thinner, `["bandpass", 1500, 2]` narrow.

To play a new effect in the game, call `AU.sfx('coin')` in `js/game.js` where it should happen.

## Hearing a theme without the game

`renderInto(offlineContext, job)` in `js/audio.js` plays any theme, effect or cry into an offline audio
context, which is how the test makes WAV files. Ask Claude to render the themes again after a change.
