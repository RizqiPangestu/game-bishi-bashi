# Snack Rumble!

A three-button party game for the browser, on iPhone, Android and desktop. Six snacks from an Indonesian night
market race through eighteen short, silly minigames. The last three seconds of every round
count double, and now and then an uninvited guest walks in. It's inspired by the arcade genre of frantic three-button party
games, but the name, characters, minigames, art and sound are all its own.

| Mode | What it is |
|---|---|
| Play solo | Reach each game's goal. Three hearts, and it keeps getting faster. |
| 2 or 3 on this screen | Split screen, five rounds. On an upright phone, two players sit across from each other. |
| Play online | Up to six players in a room, through `game-room-server`. |
| Practise a game | Any minigame on its own. |

Before each game, How to Play shows a demo and what each button does, and stays until every player is ready.

**Controls:** tap the three buttons. On a keyboard, one player can use `A S D`, `J K L`, the arrows `← ↓ →` or
`1 2 3`. Sharing a keyboard, player 1 has `A S D`, player 2 `J K L` and player 3 `← ↓ →`;
the middle key also says you're ready.

## Run it

Needs Node 22.18 or newer.

```sh
npm install
npm run dev      # http://localhost:5173, and on your network for testing on a phone
npm test         # plays every minigame: beatable, fair, and the same for the same seed
```

For online play, also run `go run ./cmd/server` in `game-room-server`. The page then uses port 8787 of the
computer it was opened from, so a phone on the same Wi-Fi works too.

## Deploy on Render

1. Deploy `game-room-server` with its `snackrumble` game. If its `ALLOWED_ORIGINS` is set, add this site's address.
2. In the Render dashboard choose **New → Blueprint** and pick this repository. `render.yaml` sets up a web service.
3. Set `GAME_SERVER_URL` to `wss://<your-game-room-server>.onrender.com/snackrumble`. It's read when the server
   starts, so changing it doesn't need a new build.

## Code

TypeScript, three.js for 3D and Web Audio. All models, textures and sounds are made in code, so there is nothing else to download.

| File | What it does |
|---|---|
| `src/games/` | The minigames. Each is a `Sim`: rules and drawing, but no clock or input of its own. |
| `src/stage.ts` | Runs a round: demo, countdown, input, clock and split screen. |
| `src/main.ts` | Screens and the solo, same-screen and online modes. |
| `src/net.ts` | The connection to the room server, with automatic reconnect. |
| `src/kit.ts` | The 3D stage: materials, light, shadows and the market. The market is rendered once per game and reused, and sharpness drops by itself on slow phones. |
| `src/models.ts` | Every 3D model, built from simple parts. |
| `src/art.ts` | Colours, words and the surprise guests. |
| `src/audio.ts` | Sound effects. |
| `src/songs.ts`, `src/music.ts` | Original songs, written as text, and the band that plays them. |
| `server.mjs` | Serves `dist/` and `/config.json` on Render. |

**To add a minigame:** extend `Sim`, list it in `src/games/index.ts`, give it a song in `src/songs.ts`, and add the same id and length to
`internal/games/snackrumble/data.go` in `game-room-server`. The tests pick it up by themselves.

Online, the room picks the games and seeds, keeps time and gives out points. The minigames run on each
player's device, so a modified browser could send a false score (the room caps it at 1000). That's fine among
friends, but don't use it for prizes.
