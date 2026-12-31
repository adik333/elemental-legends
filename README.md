# Elemental Legends

A bright, cinematic elemental action RPG in the spirit of eastern martial-arts films and animation, played in third or first person, in English or Russian. It runs in a desktop browser. Three.js and WebGL2, plain ES modules, no build step.

Three more, separate games for phones live in this repository: [«Ха!»](ha/README.md), a logic puzzle about contagious laughter, [«Плюх»](pluh/README.md), a number puzzle with jelly drops, and [«Миг»](mig/README.md).

## Run it

Serve this folder with any static web server and open it in a current desktop browser:

```bash
python3 -m http.server 8000
```

Then open `http://localhost:8000`. It needs a keyboard and mouse, or a gamepad.

## Run it with online rooms

`server.js` serves the game and carries the rooms, so friends play by link without an account:

```bash
npm ci
npm start
```

It listens on `PORT` (8000 by default). `render.yaml` is a blueprint for Render. "Copy the link for friends" in a room gives an address with `?room=CODE` that opens that room. Rooms live in memory, so run one instance only.

## Controls

| Action | Key |
| --- | --- |
| Move, look | WASD, mouse |
| Choose fire, earth, water, air, lightning | 1 2 3 4 5, or wheel |
| Main attack (hold to charge) | Left mouse |
| Second attack or guard | Right mouse |
| Abilities | Q, E, R |
| High arts (lightning, metal, blood, grip, healing and more) | X, Z |
| Comet, moon or storm, in free flight | N |
| Jump, again in the air | Space |
| Run, dash | Shift, C |
| Take flight (level 16) | F |
| Convergence (level 17) | T |
| Drink a flask | H |
| Third or first person | V |
| Photo mode | P |
| Market, quick purchase, go home (battle 5 x 5) | B, G, N |
| Skills and journal | Tab |
| Hide the interface, record a video | F8, F9 |

All keys can be changed in Settings. The language switch is on the title screen and in Settings. The camera, motion blur, cinematic camera moments and the graphics quality (Low, Medium, High, Ultra) are there too.

The title menu also has Free flight: any realm, endless flight on jets of fire, no enemies. It opens in third person. "Unlock everything" on the Missions page opens all missions and abilities.

## Missions and challenges

The story is told as a series: three books, eighteen episodes, with companions, scenes between fights, a "previously" before each episode and an ending after it. The last eight episodes are about dragons. A dragon draws a breath before its fire: step aside, or strike its open mouth with the element it fears and it falls out of the sky.

Fifty-two challenges, each with three stars: dragon hunts, races and battles in the air, rocket flight, one element alone, errands on the long roads, defence, and duels with named masters. In the saddle: look to steer, W to speed up, S to hover, Shift to race, left mouse for dragon fire, right mouse for fireballs, Q to roar, E for a burning dive, C to roll aside.

Thirty wild places lie beyond the roads of the realms: shrines, sleeping giants, rings of wind. Each one raises health and energy for good.

At level 20, or when every fire skill is learned, the fire turns blue.

## Trailer and video

"Trailer" on the title screen plays a short film live, drawn by the engine itself. F9 starts and stops a recording (1080p or 1440p, with sound), F8 hides the interface during play. Settings choose whether the video is a clean film picture or the screen with its interface.

## The sky

Now and then the sky turns. Under the Great Comet fire grows enormous, under the full moon water does, and a thunderstorm lifts lightning and wind.

## Battle 5 x 5

"Battle 5 x 5" on the title screen opens rooms for up to ten people. Everyone picks one of five mages. Bots fill the empty seats, or you can play with bots alone.

At 5 x 5 the battle is always the war of the Rift: one large map with a realm of Light and a realm of Dark, in first or third person.

- Soldiers of both sides march along three roads every 30 seconds. The last blow on one gives the most gold; everyone near gains experience.
- Levels go up to 15. Every mage starts with three arts and wakes the rest at levels 2, 4, 6, 8 and 12.
- The market (B, or G for the suggested thing) sells 23 things. Small ones combine into strong ones.
- Sixteen towers guard the roads. Break both towers of one road and the enemy dragon can be wounded. The side that slays the dragon wins.
- After fourteen minutes the Eclipse comes: towers crumble faster and both dragons can be wounded. Four minutes later it starts to devour the dragons, sooner the one whose side has lost more towers, so a war never drags on.
- Beasts in the woods, runes at the river and a Colossus at the ford give gold and passing strength.
- N takes you home to the healing spring, H drinks a flask, Tab shows the score.

Smaller rooms, from 1 x 1 to 4 x 4, are short duels in seven arenas.

Online rooms use `server.js` on the game's own site (`src/net/site.js`), or the `room` capability when the game is opened as an artifact on claude.ai. There, only signed-in people invited to the artifact can join. Without either, the arena still works with bots.

- The server only passes messages on. Each player's browser moves its own mage and decides what hurts it; one player (the host) also runs the bots, the clock and the score. If the host leaves or hides the tab, another player takes over.
- Everything heard from others is checked and clamped before use, but a player who edits their own copy of the game can still cheat.

## Layout

- `src/main.js`: game state, loop, damage, saving, quality
- `src/core`: rendering pipeline, translations (`i18n.js`), input, procedural audio, helpers
- `src/net`: rooms (`link.js`), the match everyone agrees on (`party.js`), fighters moved from afar (`fighter.js`), the arena itself (`arena.js`)
- `src/net/rift.js`: the war of the Rift. Soldiers, towers and dragons are in `things.js`, their drawing in `legion.js` and `src/enemies/dragon.js`, levels and things of the market in `build.js`, the bots in `riftbot.js`, the map in `src/world/rift.js`, the screen in `src/ui/rift.js`
- `src/world`: terrain, water, lava, sky, building kit, eastern architecture (`east.js`), realm dressing (`dress.js`), meadows, birds and kites (`life.js`), photographed surfaces (`textures.js`), leaves and grass (`foliage.js`), distant copies of trees and rocks (`lod.js`), street props (`street.js`), the levels
- `src/fx`: particles, effects, the flight jets (`jet.js`)
- `src/player`: hands, the third-person hero, abilities, spells, movement
- `src/enemies`: clothes and bodies (`person.js`), faces, skin and hair (`human.js`), rigs, enemy AI, the six bosses
- `src/game`: missions, progression, cutscenes, allies, townsfolk (`crowd.js`)
- `src/ui`: HUD and menus
- `assets/realms`, `assets/mages`: pictures for the menus, taken in the game
- `assets/mat`, `assets/people`: surface photographs, skin and hair. `tools/people.py` builds the people data
- `tests/harness.js`: runs the game headless. `tests/bot.js` plays a mission by itself:

```bash
MISSION=1 LG=ru node tests/harness.js tests/bot.js
```

`tests/net.js` plays a room with several players at once (`N=3 Z=5 node tests/net.js`). `tests/keys.js` plays the first minute of the war with a real mouse and keyboard (`node tests/keys.js`).

`LG=ru` runs in Russian and reports any text that has no translation.

## Credits

- three.js, MIT licence
- Humanoid base rig: Xbot, from Mixamo
- Fighting, dancing, tumbling and falling (`assets/moves.js`): "The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217."
- Beast base: Khronos glTF sample "Fox". Mesh by PixelMannen (CC0), rig and animation by @tomkranis (CC BY 4.0)
- Hand models: WebXR generic hands, MIT licence
- Fonts: Philosopher and Alegreya Sans, SIL Open Font Licence
- Faces, hands, skin and hair: MakeHuman base mesh and targets, plus community hair by culturalibre, rehmanpolanski and toigo, CC0
- Surface photographs in `assets/mat`: Poly Haven, ambientCG and cgbookcase, CC0

All other models, effects, music and sounds are generated by the game's own code.
