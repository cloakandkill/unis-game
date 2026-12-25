# AR photo mode

Added Dec 24. Players stand their Unis (and their own explorer, in their outfit) in the camera view, pose
them and take a picture to share or save. Code: `js/photo.js`. Settings: `PHOTO` at the end of
`js/data.js`. Styles: the "AR photo mode" block in `index.html`.

## For players

- Open it from **Menu > Today > AR photo**, or **📷 Photo** on any Uni's page (that Uni starts in the shot).
- The chips at the bottom put team Unis, and **Me**, in or out of the picture (up to 4).
- Tap a Uni to pick it (a yellow ring shows under it). Drag to move it on the floor, pinch to resize,
  twist two fingers to turn it. The buttons on the right do the same: Turn, Bigger, Smaller, Pose
  (standing, walking, attacking, flinching) and Remove.
- ⟲ switches between the back and front camera (a selfie with your Unis).
- On Android phones with AR+, they stand on your real floor (see below). On other phones, tilt the phone to look around and use the **Floor** slider so their feet touch the ground.
- The round button takes the picture. Then **Share** opens the phone's share sheet (messages, socials)
  and **Save to phone** puts it in Downloads.
- No camera, or camera not allowed: the Unis pose in front of a backdrop in the colours of your land.
- Taking a photo counts for the daily quest "Take an AR photo of your Unis" (`S.stats.photos`).

## How it works: finding the floor

The game uses the best way the phone has (`st.mode` in js/photo.js):

| Mode | Phones | What it does | What it can't do |
|---|---|---|---|
| **AR+** | Android with Chrome and Google Play Services for AR (ARCore) | The phone finds the real floor. The Unis stand on it at real size (metres), with their soft shadow, and stay in place as you walk around them. Dragging moves them along the real floor. | Only flat floors: they stand on the first floor found, not on tables or stairs. |
| **Tilt** | iPhone, and phones without AR+, back camera | The tilt sensors keep the floor level as you tilt and turn the phone, so the Unis stay put when you look around. The **Floor** slider sets how far below the phone the floor is (drag it until their feet sit on the ground). | It can't see the real floor, and walking doesn't move the view (only turning and tilting do). iPhone asks once to use motion sensors. |
| **Fixed** | Front camera, no sensors, or no camera | A fixed camera and an invisible floor, as before (no camera: a backdrop in your land's colours). | Moving the phone doesn't move the view. |

**In AR+:**
- It opens straight in AR+ on phones that can do it (`PHOTO.ar.autoStart`). The **AR+** button at the top switches it off and on.
- While it looks, the top line says "Point your phone at the floor and move it slowly" and a small ring shows where it sees the floor. Once it has seen the floor steadily for a moment (`settleTime`), the Unis appear on it.
- No floor found after `giveUpAfter` seconds: they stand where the floor probably is (`guessHeight` below the phone), and it says so. **⌖ Find floor** looks again; they keep their spots and move to the new floor height.
- **The photo:** where the phone shares the AR camera picture (`camera-access`), the photo is taken in AR+ from exactly what you see. Where it doesn't, the game leaves AR+, opens the normal camera and draws the Unis from the spot where the phone was ("Hold still..."), then carries on with the normal camera; tap AR+ to go back. If photos taken in AR+ come out upside down on some phone, set `cameraImageUpright: true`.
- The ⟲ camera switch works outside AR+ (switch AR+ off first for a selfie).

The picture is the camera frame plus the 3D layer plus a small line in the corner ("Uni-mons · names").

## Settings (`PHOTO` in js/data.js)

| Setting | What it does |
|---|---|
| `on` | `false` hides AR photo everywhere |
| `maxInShot` | most Unis (and explorer) in one picture |
| `explorer` | offer "Me" |
| `uniScale`, `explorerScale` | starting sizes |
| `minScale`, `maxScale` | how small and big players can make them |
| `distance`, `farthest` | where they start, and how far they can be dragged |
| `cameraHeight`, `fov` | the 3D camera: lower `cameraHeight` looks more from the ground |
| `watermark`, `watermarkText` | the corner line on saved pictures |
| `quality` | JPEG quality |
| `shareText` | the text that goes with a shared picture, where the app takes text |
| `ar.on`, `ar.autoStart` | use AR+ at all, and open straight in it |
| `ar.settleTime`, `ar.giveUpAfter`, `ar.guessHeight` | how long the floor must be seen; when to stop looking; where the floor is guessed then |
| `ar.distance`, `ar.spread`, `ar.farthest` | where they appear, how far apart, how far they can be dragged (metres) |
| `ar.scale` | size in AR+ compared with the normal camera |
| `ar.cameraAccess`, `ar.cameraImageUpright`, `ar.settleMs` | ask for the AR camera picture; flip it if upside down; the wait before the normal-camera shot |
| `tilt.on`, `tilt.slider`, `tilt.minHeight`, `tilt.maxHeight` | tilt sensors on the normal camera, and the Floor slider and its range |

## Adding things

- **A new pose:** add the animation's name to `POSES` in `js/photo.js`. Unis built from files have
  `Idle`, `Walk`, `Attack` and `Hit` (see docs on the Uni models).
- **Stickers or frames:** draw them onto the picture in `shoot()` in `js/photo.js`, after the 3D layer
  (the watermark line is the example).
- The shutter sound is `SOUND.sfx.shutter`.
