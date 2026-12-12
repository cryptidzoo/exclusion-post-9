/* Co-op over the artifact room: everyone shares state through presence.
   The guard with the lowest peer label is the host and simulates the world;
   the others send numbered actions in their presence and render the host's snapshot. */
(function (EP) {
  'use strict';
  const VER = 7;
  const N = { room: null, game: null, code: null, me: null, ok: false, status: 'connecting', lobbyGames: [], peersCache: [] };
  let myPresence = {}, dirty = false, lastSend = 0, unsubPeers = null, unsubLobby = null;

  async function init() {
    if (!(window.claude && typeof window.claude.use === 'function')) { N.status = 'offline'; EP.bus.emit('netstatus'); return; }
    try { N.room = await window.claude.use('room'); } catch (e) { N.room = null; }
    if (!N.room) { N.status = 'offline'; EP.bus.emit('netstatus'); return; }
    N.ok = true; N.status = 'online';
    unsubLobby = N.room.onPeers((ch) => {
      const me = ch.peers.find((p) => p.sameTab); if (me) N.me = me.peer;
      N.lobbyGames = ch.peers.filter((p) => !p.sameTab && p.presence && p.presence.lobby && typeof p.presence.lobby.code === 'string').map((p) => ({ code: String(p.presence.lobby.code).slice(0, 8), n: String(p.presence.lobby.n || 'Guard').slice(0, 16), players: +p.presence.lobby.players || 1, day: +p.presence.lobby.day || 1 }));
      EP.bus.emit('lobby');
    }, () => { N.status = 'offline'; EP.bus.emit('netstatus'); });
    N.room.onConnection((c) => { N.connected = c; EP.bus.emit('netstatus'); }, () => {});
    EP.bus.emit('netstatus');
  }

  function advertise(info) {
    if (!N.room) return;
    N.room.presence({ lobby: info ? { code: info.code, n: info.n, players: info.players, day: info.day } : null }).catch(() => {});
  }

  async function join(code) {
    if (!N.room) throw new Error('offline');
    await leave();
    const name = 'ep9-' + String(code).toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 12);
    N.game = await N.room.join(name);
    N.code = code;
    myPresence = {};
    unsubPeers = N.game.onPeers((ch) => {
      const me = ch.peers.find((p) => p.sameTab); if (me) N.me = me.peer;
      N.peersCache = ch.peers;
      ch.joined.forEach((p) => { if (!p.sameTab) EP.bus.emit('peerJoined', p); });
      ch.left.forEach((p) => EP.bus.emit('peerLeft', p));
    }, (e) => { EP.fx.toast('Lost the radio link to the other guards (' + e.code + ').', 'bad'); N.game = null; EP.bus.emit('netlost'); });
    return N.game;
  }
  async function leave() {
    if (unsubPeers) { try { unsubPeers(); } catch (e) { /* gone */ } unsubPeers = null; }
    if (N.game) { try { await N.game.leave(); } catch (e) { /* gone */ } }
    N.game = null; N.code = null; N.peersCache = []; myPresence = {};
  }

  function set(patch) { Object.assign(myPresence, patch); dirty = true; }
  function flush(now) {
    if (!N.game || !dirty) return;
    if (now !== Infinity && now - lastSend < 95) return;
    if (now === Infinity) now = performance.now();
    lastSend = now; dirty = false;
    N.game.presence(myPresence).catch((e) => { if (e && e.code === 'invalid_argument') console.warn('presence too large', JSON.stringify(myPresence).length); });
  }
  // guards currently in this checkpoint (with a valid presence)
  function players() {
    if (!N.game) return [];
    const list = N.game.peers();
    return list.filter((p) => p.kind === 'viewer' && p.presence && p.presence.v === VER);
  }
  function hostPeer() {
    let ps = players().map((p) => ({ peer: p.peer, vis: p.sameTab ? (myPresence.vis !== 0) : p.presence.vis !== 0 }));
    // I am always a candidate even before my presence propagates
    if (N.me && myPresence.v === VER && !ps.some((p) => p.peer === N.me)) ps.push({ peer: N.me, vis: myPresence.vis !== 0 });
    if (!ps.length) return N.me;
    const visible = ps.filter((p) => p.vis);
    if (visible.length) ps = visible;
    let best = null; for (const p of ps) if (best === null || p.peer < best) best = p.peer;
    return best;
  }
  function isHost() { return !N.game || hostPeer() === N.me; }

  Object.assign(N, { VER, init, advertise, join, leave, set, flush, players, hostPeer, isHost });
  EP.net = N;
})(window.EP);
