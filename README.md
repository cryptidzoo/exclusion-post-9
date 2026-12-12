# Checkpoint (co-op horror game)

A first-person co-op horror game that runs entirely in the browser (three.js). You guard a border
checkpoint in a dark forest: check papers and symptoms at the window, quarantine or turn people
away, and hold the base against mutants at night.

## Play

Open the site (GitHub Pages) in a desktop browser. Pick a name, then:

- **Play solo**: single player, saved in your browser.
- **Host co-op checkpoint**: starts a game and shows a 4-digit **checkpoint code**.
- **Join**: type a friend's code and press Join.
- **Copy invite link**: copies this page's link with `#join-CODE` on the end. Anyone who opens it
  drops straight into that checkpoint.
- **Open checkpoints**: hosted games are also listed on the menu so people can click Join.

Controls are listed on the menu (WASD, Shift, C, E, mouse).

## How multiplayer works

There is no game server. Browsers find each other through public Nostr relays (signaling only) and
then connect directly, peer to peer, over WebRTC using [Trystero](https://github.com/dmotz/trystero)
(vendored in `js/vendor/`, MIT licence). Everyone with the same code joins the same room; the
player with the lowest id simulates the world and the others follow the host's snapshots. If the
host leaves, another player takes over.

- `js/room-shim.js` provides the small "room" API the game expects (peers + presence) on top of
  Trystero. Room names are namespaced by an app id so other apps never collide with this one.
- STUN: Google and Cloudflare public STUN servers. No TURN relay is configured, so players behind
  very strict NATs or firewalls (some corporate, school, or mobile networks) may fail to connect.
  To add your own TURN server, set `window.ROOM_SHIM_TURN = [{ urls: 'turn:host:3478', username: 'u',
  credential: 'p' }]` in a script tag before `js/room-shim.js`.
- It's a full mesh (every player connects to every other player), so it is meant for small groups
  (about 2–6 players). Codes are 4 digits and are not secret: the open-checkpoints list shows them.
- The first connection usually takes about 5–15 seconds while peers find each other.

## Hosting

It's a static site: push to GitHub and turn on Pages (Settings, then Pages, then deploy from the
`main` branch, root folder). Local test: `python3 -m http.server` and open http://localhost:8000.
