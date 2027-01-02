# how this site is made

[vedanth.lol](https://vedanth.lol) is a website you can run around in. Lil me lives on a page of notebook paper, and the links are doors he walks through.

The inspiration is **Fancy Pants Adventures**, the flash game: a scribbled guy in loose pants, on paper, with so much momentum that just running around is fun. I wanted my corner of the internet to feel like that.

The look is mine, hand-drawn in MS Paint, then tweaked in code. Band, club and wrestling logos, and the stills and covers in the rooms, belong to their owners.

## the short version

- plain HTML, CSS and JavaScript modules, drawn on one `<canvas>`
- no framework, no game engine, no libraries, no build step. About 1,700 lines of code
- the physics, the animation and the mouse-mode route finder are all written from scratch
- the writing and the rooms are plain text files. There's no database and no login
- hosted on GitHub Pages. Merging to `main` is the deploy

## why no framework or engine

Partly bloat, mostly because it didn't need one.

- **Size.** All the site's code is about 124 KB, or 41 KB compressed, and that's without minifying it. Phaser, the popular web game engine, is about 1.5 MB minified, or 410 KB compressed (v4.3.0). That's ten times as much before adding anything of your own.
- **Movement.** Engine physics is mostly boxes, circles and forces. The good bits here aren't that. A warped wall is an angle and a speed along an arc, the salmon ladder is a timed sequence, the rock swing is a pendulum, the swanton is an arc worked out to land on the table. Those need custom code with or without an engine, and with one you also end up working around its physics.
- **Mouse mode.** The route finder runs the real physics ahead of time, up to 30,000 tries per search. So a step has to be cheap, his whole state has to be easy to copy, and the same inputs must always give the same result. Here the state is one flat object (`{ ...s }` copies it) and `step()` touches nothing else. No renderer, no clock, no hidden engine state.
- **React and friends** keep a page of elements in step with changing data. This is one canvas that gets redrawn every frame, plus some text, so there's very little for them to do.
- **Upkeep.** No dependencies means nothing to install, update or patch, and no build that can break. The files in the repo are the files the browser runs, so it should still work years from now.

The cost: collisions, camera, input and animation all had to be written by hand. With lots of enemies, big levels, a level editor or a team, an engine would be the better pick.

## what's in each file

| file | what it does |
|---|---|
| `main.js` | the loop, keyboard, mouse, touch, camera, doors, moving between pages |
| `physics.js` | every way he can move. No drawing in here |
| `rock.js` | the rock climb, its swing and the leap at the end |
| `nav.js` | mouse mode: works out how to get where you clicked |
| `character.js` | lil me: skeleton, poses, clothes |
| `wardrobe.js` | the list of clothes |
| `world.js` | the paper, the level, the doors |
| `fx.js` | dust, confetti, splinters |
| `level.js` | the homepage as data. `socials/` and `stuff/` have their own |
| `rooms.js` | library, projector room, vinyl room, arcade |
| `words.js` | turns text files into html |
| `blog/` | i write |
| `art/` | the drawings |

`lilme.html` shows him close up in his main poses and outfits, which helps when changing the art.

Each page's `<body data-level="...">` says which level to load, so every page shares the same code. A level is one object: ground points, platforms, walls, doors, things to climb. Moving a platform means changing a number.

## the physics engine

Everything happens in one function, `step(s, input, L)`. It takes his state, which buttons are down and the level, and moves him on by 1/120 of a second.

**Fixed steps.** The screen might refresh 60 or 144 times a second, but the physics always runs at 120. Each frame runs as many steps as it needs, then draws him partway between the last two so it stays smooth. He jumps the same height on every computer.

**No randomness.** The same inputs from the same spot always give the same result. Mouse mode depends on this.

The numbers that make the feel are together at the top of `physics.js`, in `T`. Distances are in pixels, and he's 100 tall.

| | value | |
|---|---|---|
| run | 540/s | gets there quickly, at 1500/s² |
| sprint | 880/s | keep holding and it builds slowly, at 340/s² |
| gravity | 2200/s² | |
| jump | 880/s | about 175 high standing still, and higher the faster he's going |
| let go early | 2.2× gravity | so a tap is a small hop |
| coyote time | 0.09s | he can still jump just after running off an edge |
| jump buffer | 0.12s | press jump just before landing and it still counts |

**What he can hit**

- **ground**: a line of points. Slopes speed him up or slow him down, more so when he's sliding
- **platforms**: one-way, he jumps up through them. In the rooms, down drops him to the next shelf
- **solids**: walls, blocked on every side. Most can be slid down and jumped off
- **warped walls**: arcs of a circle. On one, his position is an angle and a speed along the curve instead of x and y

## the movements

| move | how it works |
|---|---|
| run, skid, slide | turning at speed skids. Down at speed slides |
| wall slide, wall jump | push into a wall to fall slower, jump to kick off it |
| ledge grab | if his hands pass close enough to an edge while he's pushing at it, he catches it and climbs over |
| warped wall | needs a run-up. Make it and he grabs the lip, run out of speed and he flops and slides down |
| overhang | curls past vertical and throws him off the end. How fast he hit it decides which of three spots he lands on |
| backflip | jump from the steep part of a warped wall |
| salmon ladder | he throws himself up first and the bar follows, one rung per jump. From the top rung he swings and flies off (a lache) |
| rock climb | set moves, hold to hold, then his feet come off and he swings like a pendulum. Left, right, left builds enough to leap for the lip. Jump too soon and he comes up short, at the wrong moment and he falls |
| swanton bomb | climb the ladder, take a second, jump. Through the table |
| bat pole, rope | the pole goes down to stuff i like, the rope comes back up |

Momentum carries between most of these, same as in Fancy Pants.

## two ways to get around

**Play mode** is the default: arrows or WASD, space to jump, E for doors and things. Phones get buttons. Tab switches modes, and the site remembers which one you like.

**Mouse mode**: click somewhere and he finds his own way there.

There's no map of routes behind it. It's an A* search that plays the game in its head. From where he is, it tries six inputs (left, right or neither, with and without jump), runs the real physics on each for about a twelfth of a second or more, and carries on from whichever looks most promising. Spots that are nearly the same count as one, so it doesn't go round in circles. The answer is a list of button presses, which then get played back.

Because it uses the same `step()` as play mode, he can't cheat. If he gets there, you can too. If he can't find a way, he says so.

## how lil me is drawn

He isn't a sprite sheet. He's a skeleton posed by code, wearing drawings.

- **Poses** are a few numbers: hip height, lean, where each foot is, shoulder and elbow angles, head tilt. Moves like the pull-up are a handful of key poses, blended
- **Running** is worked out from his speed, so his feet match the ground. Faster means longer strides and more time in the air
- **Knees and elbows** are solved from where his feet and hands need to be (two-bone inverse kinematics). That's how his hand lands right on a door knob or a rung
- **Springs** handle the loose stuff: the harem pants swing behind him, he squashes when he lands, his body sways on a bar
- **Clothes** are entries in `wardrobe.js`. Hit a slab with his head and he changes. His outfit is saved in the browser

## the artwork

The look is mine, hand-drawn in MS Paint, then tweaked in code. Band, club and wrestling logos, and the stills and covers in the rooms, belong to their owners.

**Pictures**, in `art/`: his head, the turtle on his pants, the shirt prints and the face he makes at the buzzer. The 404 page has its own photo and gifs.

**Drawn in code**, line by line, while you play:

- the paper, floor, walls, platforms, warped walls and rock
- the doors, ladders, salmon ladder, pole, rope, table and buzzer
- lil me's body: arms, legs, shoes, shirts, pants, pockets
- all four rooms: bookcase, comic rack, reels, tapes, screen, turntable, records, telly, old pc
- dust, confetti and splinters

To change one, draw a new one and save over the file, or add a png and change its name in `character.js`. Shirt prints go in `wardrobe.js`.

Drawing the world in code means the lines can move:

- **Wobble**: every straight line is cut into short pieces and each joint is nudged a little
- **Boil**: every line is made three times with different wobbles, and the page flips between them five times a second. It's the old hand-drawn cartoon look
- **Paper**: blue rules every 32 pixels and a red margin
- long drawings are cut into strips, and only the ones on screen get drawn

## the cms

There isn't one, really. It's folders of text files. The browser fetches them and turns them into pages.

### i write

Posts live in `blog/pages/`. To add one:

1. drop in a text file, like `bus-money.txt`
2. put its name in `list.txt`, under the tab it belongs to
3. push

```
the title
1/8/26 6:58 am

first paragraph

second paragraph
```

Dates go in the margin, like in a notebook. `*slanted*`, links and photos work too. Full notes: `blog/pages/HOW.md`

### the rooms

Each room has a `things/` folder that works the same way, with one file per book, film, song or game:

```
the stranger
albert camus, 1942

why i like it
```

Optional lines at the end: `kind:` says what it is (book or comic, film or show, console or pc) so the room knows where to put it, `blog:` links to a page in i write, `photo:` adds a picture, `hear:` links to the song. The room makes the book, reel, record or game case and finds it a spot. Every thing has its own link too, like `stuff/library/?the-stranger`. Full notes: `stuff/HOW.md`

Text is escaped before it goes on the page, so a stray `<` in a post can't break anything.

## getting between pages

Every door is a real page with a real address. Going in, the site notes which door you used (in `sessionStorage`), and when you come back he walks out of that same door. Doors to other websites open a new tab, and he waits inside until you fetch him.

## the small print

- the links at the top are ordinary links, so you can get around without playing
- if your device asks for reduced motion, the lines stop boiling and the doors skip their animation
- what it remembers (mode, clothes, last door) stays in your browser

## running it yourself

It needs a web server because browsers won't load modules straight from a file. From the folder:

```
python -m http.server 8000
```

Then open `http://localhost:8000`. Type `lilme` in the browser console to poke at him.
