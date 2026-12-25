# Uni icons and shiny colours

Every form of every Uni has a **2D icon**, and a second one in its **shiny colours**: 770 forms, 1,540 pictures,
in `icons/unis/<id>.webp` and `icons/unis/<id>-s.webp` (192 x 192, see-through background).
The game uses them everywhere a Uni is listed: team, Unibox, Unidex, evolution lines, eggs, trades, friends and battle menus.

They are drawn from the 3D models by a tool, so they always match: flat colours, one shadow, ink lines and a white sticker edge.

## Use an icon you drew yourself

1. Save it as a square picture with a see-through background (192 x 192 or bigger, `.webp` or `.png`), for example `icons/unis/custom/howlpup.png`.
2. Point the Uni to it in `js/data.js`:

```js
{ id: "howlpup", name: "Howlpup", ..., icon: "icons/unis/custom/howlpup.png", shinyIcon: "icons/unis/custom/howlpup-shiny.png" }
```

For an evolution, put `icon` in the 6th field of its row in `EVOLUTIONS.lines`:
`["howlpup", ..., "16 32 48", { 3: { icon: "icons/unis/custom/alpha.png" } }]`.
Your own icon always wins, and the tool never writes in `custom/`.

## Redo icons after changing a Uni

```sh
npm install --prefix tools/unis                                       # once (also needs Python with numpy, scipy and pillow; Linux: xvfb)
xvfb-run -a node tools/unis/look.mjs --icons --lines=howlpup          # one Uni: all five forms, normal and shiny
xvfb-run -a node tools/unis/look.mjs --icons --ids=nyxmoor            # just one form
xvfb-run -a node tools/unis/look.mjs --icons --land=gloom             # a whole land (all of them take about 5 minutes)
```

It also updates `js/uni-pics.js`, the list the game reads. A form without an icon gets a simple drawing instead.

## Change the drawing style of all icons

`LOOK` at the top of `tools/unis/icon2d.py`: shadow size and tint, light direction, line thickness, outline colour and width,
the sticker edge (`sticker: 0` turns it off), and `gap`: see-through gaps, such as between a wing and a tail, smaller than this are filled white. Then redo all icons.

## When an icon does not load

On a weak signal an icon can fail. The game then shows the drawn Uni in its place at once, asks for the icon again after 2, 6, 20 and 60 seconds, and puts it in when it arrives. This works for every icon by itself, your own ones too. The waits are `PIC_RETRY` in `js/art.js`. See how it looks: `mythicals.html?view=box&nopics=1`.

## Shiny colours

| you want | change |
| --- | --- |
| a shiny's main colours | `shiny: { body_c, belly, accent, extra }` on the Uni in `js/data.js` (or the 10th field of a `MORE_UNIS` row) |
| clothes, hair, horns and other fixed colours | `SHINY_PAINT` in `js/data.js`: the `#hex` from `js/uni-shapes.js` on the left, its shiny colour on the right |
| automatic shinies of grey, white and black Unis | `SHINY.greyTint` (0 to 1) |
| one classic form's shiny | `EVOLUTIONS.classic.forms.<id>.shiny` |

The 3D model follows by itself. Only the icon has to be redone.
