/* Static-host stand-in for window.claude.use('room').
   The game was built inside a host that provided a shared "room" (peers + presence).
   On a normal web page (e.g. GitHub Pages) this file provides the same API using
   serverless WebRTC: browsers find each other through public Nostr relays (Trystero)
   and then talk directly, peer to peer. No server or account is needed.
   Loaded after js/vendor/trystero-nostr.min.js and before js/net.js. */
(function () {
  'use strict';
  if (window.claude && typeof window.claude.use === 'function') return; // real host present: do nothing
  if (!window.Trystero || typeof window.Trystero.joinRoom !== 'function') { console.warn('[room-shim] Trystero missing; co-op offline'); return; }

  // Unique app id: rooms are namespaced by it, so other Trystero apps never collide with ours.
  const APP_ID = 'jmeyer-checkpoint-coop-v1-6f2d9b';
  const ICE = [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302', 'stun:stun2.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' }
  ];
  // Optional TURN relay for players behind strict NATs. No reliable free public TURN exists without
  // an account, so this is empty by default; add your own, e.g.
  // { urls: 'turn:example.com:3478', username: 'user', credential: 'pass' }
  const TURN = window.ROOM_SHIM_TURN || [];

  async function openRoom(roomId) {
    const tr = window.Trystero.joinRoom({ appId: APP_ID, identity: 'none', rtcConfig: { iceServers: ICE }, turnConfig: TURN }, roomId);
    const self = await tr.getSelf();
    const me = self.peerId;
    const pres = new Map();     // peerId -> latest presence (null until received)
    const subs = new Set();     // onPeers listeners
    let mine = null, left = false;
    const act = tr.makeAction('pr');

    const peerObj = (id) => (id === me ? { peer: me, sameTab: true, kind: 'viewer', presence: mine } : { peer: id, sameTab: false, kind: 'viewer', presence: pres.get(id) || null });
    const list = () => [peerObj(me)].concat([...pres.keys()].map(peerObj));
    const emit = (joined, gone) => {
      if (left) return;
      const ch = { peers: list(), joined: joined || [], left: gone || [] };
      subs.forEach((s) => { try { s.cb(ch); } catch (e) { console.error(e); } });
    };

    // one send in flight at a time; newer presence replaces anything still waiting
    let sending = false, pending = null, waiters = [];
    function pump() {
      if (sending || pending === null || left) return;
      const data = pending, ws = waiters; pending = null; waiters = []; sending = true;
      act.send(data).catch((e) => console.warn('[room-shim] send failed', e && e.message)).finally(() => { sending = false; ws.forEach((r) => r()); pump(); });
    }

    act.onMessage((data, ctx) => {
      const id = ctx.peerId, isNew = !pres.has(id);
      pres.set(id, data && typeof data === 'object' ? data : null);
      emit(isNew ? [peerObj(id)] : [], []);
    });
    tr.onPeerJoin(({ peerId }) => {
      const isNew = !pres.has(peerId);
      if (isNew) pres.set(peerId, null);
      if (mine !== null) act.send(mine, { target: peerId }).catch(() => {});
      if (isNew) emit([peerObj(peerId)], []);
    });
    tr.onPeerLeave(({ peerId }) => {
      if (!pres.has(peerId)) return;
      const p = peerObj(peerId); pres.delete(peerId); emit([], [p]);
    });
    tr.onError((e) => console.warn('[room-shim]', roomId, e.code, e.message));

    const api = {
      onPeers(cb, errCb) {
        const s = { cb, errCb }; subs.add(s);
        setTimeout(() => { if (subs.has(s) && !left) { try { cb({ peers: list(), joined: list().filter((p) => !p.sameTab), left: [] }); } catch (e) { console.error(e); } } }, 0);
        return () => subs.delete(s);
      },
      presence(obj) {
        mine = obj == null ? null : JSON.parse(JSON.stringify(obj));
        emit([], []);
        if (mine === null || left) return Promise.resolve();
        return new Promise((res) => { pending = mine; waiters.push(res); pump(); });
      },
      peers: list,
      onConnection(cb) { setTimeout(() => { try { cb(true); } catch (e) { /* ignore */ } }, 0); return () => {}; },
      async join(name) { return openRoom(String(name)); },
      async leave() { if (left) return; left = true; subs.clear(); pres.clear(); await tr.leave(); }
    };
    return api;
  }

  let lobby = null;
  window.claude = window.claude || {};
  window.claude.use = function (what) {
    if (what !== 'room') return Promise.reject(new Error('unsupported: ' + what));
    if (!lobby) lobby = openRoom('lobby');
    return lobby;
  };
  window.claude.__roomShim = true;
})();
