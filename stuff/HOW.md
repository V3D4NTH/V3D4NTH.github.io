# putting something in a room

each room has a `things` folder: `library/things`, `projector/things`, `vinyl/things`, `arcade/things`

1. drop a text file in there, like `the-stranger.txt`. letters, numbers and dashes only
2. add its name (without .txt) to `list.txt` in the same folder. top of the list = first on the shelf
3. push

inside the file:

    the title
    who made it, when

    why i like it

    another bit, if there's more

and any of these at the end, each on its own line:

- `kind: show` what it is, so the room knows where to put it. see below
- `blog: bus-money` links to that page in i write
- `photo: cover.jpg` a picture, dropped in the same folder
- `hear: https://...` a link to the song

kinds. if you leave it out it's the first one:

- library: `book`, `comic`
- projector: `film`, `show`
- vinyl: `album`
- arcade: `console`, `pc`

no why yet? leave it out, and it says so till you write it.

`*slanted*` and `[links](https://example.com)` work too. to link someone straight to a thing: `stuff/library/?the-stranger`
