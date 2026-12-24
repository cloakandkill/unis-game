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
- The round button takes the picture. Then **Share** opens the phone's share sheet (messages, socials)
  and **Save to phone** puts it in Downloads.
- No camera, or camera not allowed: the Unis pose in front of a backdrop in the colours of your land.
- Taking a photo counts for the daily quest "Take an AR photo of your Unis" (`S.stats.photos`).

## How it works

It uses the normal camera picture (the same way as catching with AR on), with the 3D Unis drawn over it
by the game's one 3D renderer. The Unis stand on an invisible floor in front of the camera; they don't
stick to real surfaces, which keeps it working on every phone. The picture is the camera frame plus the
3D layer plus a small line in the corner ("EPIC · names").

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

## Adding things

- **A new pose:** add the animation's name to `POSES` in `js/photo.js`. Unis built from files have
  `Idle`, `Walk`, `Attack` and `Hit` (see docs on the Uni models).
- **Stickers or frames:** draw them onto the picture in `shoot()` in `js/photo.js`, after the 3D layer
  (the watermark line is the example).
- The shutter sound is `SOUND.sfx.shutter`.
