# Odd Pair

A co-op adventure for exactly two people, each on their own phone. You are Dot and Stripe, two mismatched socks who got lost in the wash and have to find the way back to the drawer. Neither of you can do it alone.

It runs in the browser, so there is nothing to install. One player starts a room and sends the link. The other opens it.

## The chapters

Every chapter gives you new gadgets, and each player gets a different half of the answer.

| | Chapter | Dot | Stripe | You will |
|---|---|---|---|---|
| 1 | Spin Cycle | | | Boost each other, open each other's doors, balance scales, outclimb the suds |
| 2 | The Sewing Box | Throws pins | Yarn hook | Build steps, swing, yank your partner across pits, jam a sewing machine |
| 3 | Fridge Door | Magnet | Opposite magnet | Launch, hang from ceilings, ferry each other over ice, ride a two-magnet lift |
| 4 | Lights Out | Lantern | Sees hidden cracks | Cross planks that need light or darkness, share secrets only one of you can see |
| 5 | Paper Plane | Shoots, then steers | Steers, then shoots | Fly together and swap jobs halfway |
| 6 | One Ball of Wool | Big or tiny | Tiny or big | Trade sizes to press, float, smash and catapult |
| 7 | The Vacuum | Pins | Yarn hook | Fight the thing that eats socks |

Between chapters there are three short games against each other: Button Rush, Hot Iron and Tug of Yarn. You can also pick any chapter from the list.

## Put it online

**Render (recommended).** [Deploy to Render](https://render.com/deploy?repo=https://github.com/Hpassi1891/OnlineGames), sign in, and confirm. `render.yaml` holds the settings. The game is then at the `onrender.com` address Render shows. Render runs `server.js`, which serves the game and passes messages between the phones, so it also works on mobile networks that refuse direct connections. A free server goes to sleep after about 15 minutes without players, and the next visit takes about a minute to wake it.

`region` in `render.yaml` is set to Singapore. Change it before you deploy if the players live elsewhere: a closer server means less delay.

**GitHub Pages (no server).** In the repository, open Settings, then Pages. Under "Build and deployment" choose "Deploy from a branch", pick `main` and `/ (root)`, and save. The game is then at https://hpassi1891.github.io/OnlineGames/. Here the two phones talk directly to each other, and the free public [PeerJS](https://peerjs.com) service introduces them. Some mobile networks block that; if you keep seeing "Still connecting", use Render.

## Run it on your computer

```
npm install
npm start
```

Open http://localhost:8080. On a computer you can also choose "Play together on one keyboard".

| | Move | Jump | Gadget |
|---|---|---|---|
| Online | Arrows or WASD | Space | X, F or Shift |
| Dot, one keyboard | WASD | Space | F |
| Stripe, one keyboard | Arrows | Enter | Right Shift |

## How it works

- `js/sim/` is the whole game as one function: state plus two inputs gives the next state. It never touches the screen, the clock or `Math.random`, and avoids `Math.sin`, which differs between browsers.
- `js/net/session.js` keeps the phones together with rollback. Both run the full game, guess the partner's next input, and rewind and replay when the guess was wrong. Your own sock therefore reacts at once even on a slow connection. The phones compare fingerprints of the game, and the host's version is sent again if they ever differ.
- `js/net/link.js` connects the phones, directly or through the relay.
- `js/view/` draws, plays sound and reads thumbs.
- `js/sim/levels/` has one file per chapter. Sizes are in tiles, so a new room is a few lines.

## Tests

`npm test` plays every chapter from start to finish with scripted players, mashes buttons in every level, and runs two copies of the game over a pretend network with delay and lost messages. It also checks the server.

`node test/e2e.mjs relay ui` does the same with two real phone-sized browsers. It needs Playwright. The other parts are `reload` and any chapter number, and `peer` instead of `relay` tests direct connections.

## Credits

Fonts: Bagel Fat One and Grandstander (SIL Open Font License). Direct connections: PeerJS (MIT). Art, music and sounds are drawn and played by the code.
