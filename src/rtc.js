// 視訊與語音：每兩位玩家之間直接連線（WebRTC），畫面不經過任何伺服器。
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };

import { Gate, Meter } from './gate.js';

const KINDS = ['audio', 'video'];

/**
 * 每一對玩家由 id 較小的一方當「主辦」，只有主辦會發出邀請，所以兩邊不會同時開口而互相卡住。
 * 連線一開始就備好聲音和畫面兩條線，之後開關鏡頭或麥克風只是換上或拿下內容，不必重新協商。
 * 訊號都帶著輪次（e），而且每次都送完整內容；掉了、重複或亂序都沒關係。
 */
export class Calls {
  constructor({ me, signal, onStream, onLost = () => {}, audio = () => null }) {
    Object.assign(this, { me, onStream, onLost, audio });
    this.peers = new Map();
    this.local = new MediaStream();
    this.want = new Set();
    this.epoch = 0;
    this.born = Date.now(); // 重新整理後會變大，對方就知道舊連線作廢
    this.known = new Map();
    this.quiet = new Map();
    this.signal = (to, d) => signal(to, JSON.parse(JSON.stringify({ ...d, i: this.born }))); // 瀏覽器的特殊物件要先變成普通資料才送得出去
    this.timer = setInterval(() => { for (const id of this.want) this.#check(id); }, 2000);
  }

  get mic() { return this.local.getAudioTracks()[0] ?? null; }
  get cam() { return this.local.getVideoTracks()[0] ?? null; }

  /** 更新目前在線的真人名單，離開的人就掛斷。 */
  roster(ids) {
    const old = this.want;
    this.want = new Set(ids.filter((id) => id !== this.me));
    for (const id of [...this.peers.keys()]) if (!this.want.has(id)) this.#drop(id);
    for (const id of this.want) {
      if (old.has(id)) continue;
      this.quiet.set(id, 0);
      this.#check(id);
    }
  }

  #owns(id) { return this.me < id; }

  /** 還沒接上就繼續試；接不通太久就重來。 */
  #check(id) {
    const p = this.peers.get(id);
    const st = p?.pc.connectionState;
    if (st === 'connected' || st === 'disconnected') return;
    if (p && st !== 'failed' && Date.now() - p.born < 20000) { this.#tell(id, p); return; }
    this.#drop(id);
    const mine = this.local.getTracks().length > 0;
    if (mine && this.#owns(id)) { this.#begin(id); return; }
    const n = this.quiet.get(id) ?? 0; // 自己沒開鏡頭時，打幾次招呼就好
    if (!mine && n >= 5) return;
    this.quiet.set(id, n + 1);
    this.#hello(id);
  }

  /** 「我這邊沒有和你的連線」；w 表示我有畫面或聲音要給你。 */
  #hello(id) { this.signal(id, { hi: 1, w: this.local.getTracks().length > 0 }); }

  #begin(id) {
    this.#drop(id);
    this.epoch = Math.max(Date.now(), this.epoch + 1);
    const p = this.#peer(id, this.epoch);
    p.lines = KINDS.map((k) => p.pc.addTransceiver(k, { direction: 'sendrecv' }));
    this.#run(p, async () => { await this.#attach(p); await p.pc.setLocalDescription(); this.#tell(id, p); });
  }

  #tell(id, p) {
    const sdp = p.pc.localDescription;
    if (sdp) this.signal(id, { e: p.e, sdp, ice: p.ice });
  }

  /** 同一條連線的動作一個一個來。 */
  #run(p, job) {
    p.jobs = p.jobs.then(() => p.pc.signalingState !== 'closed' && job()).catch((e) => { if (p.pc.signalingState !== 'closed') console.warn('視訊協商失敗', e); });
  }

  /** 0–1：這位朋友現在說話多大聲 */
  level(id) {
    const now = performance.now(); let top = 0;
    for (const { timestamp: t, audioLevel } of this.peers.get(id)?.lines?.[0].receiver.getSynchronizationSources?.() ?? []) { const at = t > 1e11 ? t - performance.timeOrigin : t; if (now - at < 400) top = Math.max(top, audioLevel ?? 0); }
    return top;
  }

  async toggle(kind) {
    if (this.busy) return; // 還在問權限時又點一次
    this.busy = true;
    try { await this.#toggle(kind); } finally { this.busy = false; }
  }

  async #toggle(kind) {
    const old = kind === 'audio' ? this.mic : this.cam;
    if (old) {
      old.stop();
      this.local.removeTrack(old);
      this.#refresh();
      return;
    }
    const got = await navigator.mediaDevices.getUserMedia(kind === 'audio'
      ? { audio: { echoCancellation: 'all', noiseSuppression: true, autoGainControl: true } }
      : { video: { width: { ideal: 320 }, height: { ideal: 320 }, frameRate: { ideal: 15, max: 20 }, facingMode: 'user' } });
    const track = got.getTracks()[0];
    this.local.addTrack(track);
    track.onended = () => { this.local.removeTrack(track); this.#refresh(); this.onLost(); }; // 來電、拔掉耳機、系統收回權限
    if (kind === 'audio') this.#guard(track);
    this.#refresh();
    for (const id of this.want) if (!this.peers.has(id)) this.#check(id);
  }

  /** 看著大家的音量，把喇叭漏回麥克風的聲音擋下來。 */
  #guard(track) {
    let meter;
    try { const ctx = this.audio(); if (ctx) meter = new Meter(ctx, track); } catch { /* 量不到就不擋，至少聲音會通 */ }
    if (!meter) return;
    const gate = new Gate();
    const timer = setInterval(() => {
      if (track.readyState !== 'live' || track !== this.mic) { clearInterval(timer); meter.stop(); return; }
      const mine = meter.read();
      this.myLevel = mine ?? 0;
      const ok = mine === null || gate.step(performance.now(), mine, this.#loudest());
      if (track.enabled !== ok) track.enabled = ok;
    }, 40);
  }
  #loudest() {
    let top = 0;
    const now = performance.now();
    for (const { lines } of this.peers.values()) {
      for (const { timestamp: t, audioLevel } of lines?.[0].receiver.getSynchronizationSources?.() ?? []) {
        const at = t > 1e11 ? t - performance.timeOrigin : t; // 各家瀏覽器的起點不同
        if (now - at < 500) top = Math.max(top, audioLevel ?? 0);
      }
    }
    return top;
  }

  #refresh() { for (const p of this.peers.values()) this.#run(p, () => this.#attach(p)); }

  /** 把目前的鏡頭和麥克風放上線，並告訴對方哪些是開著的。 */
  async #attach(p) {
    if (!p.lines) return;
    const now = [this.mic, this.cam];
    await Promise.all(p.lines.map((l, i) => l.sender.track === now[i] ? null : l.sender.replaceTrack(now[i])));
    this.#state(p);
  }
  #state(p) { if (p.chan.readyState === 'open') p.chan.send(JSON.stringify([!!this.mic, !!this.cam])); }

  #limit(p) {
    const s = p.lines[1].sender;
    const q = s.getParameters();
    if (!q.encodings?.length) return;
    q.encodings[0].maxBitrate = this.want.size > 5 ? 90000 : 180000; // 人多時省頻寬
    s.setParameters(q).catch(() => {});
  }

  #peer(id, e) {
    const pc = new RTCPeerConnection(ICE);
    const p = { pc, e, born: Date.now(), ice: [], lines: null, jobs: Promise.resolve(), stream: new MediaStream() };
    p.chan = pc.createDataChannel('on', { negotiated: true, id: 0 });
    this.peers.set(id, p);
    p.chan.onopen = () => { this.#state(p); this.#limit(p); };
    p.chan.onmessage = ({ data }) => {
      const on = JSON.parse(data);
      p.lines.forEach(({ receiver: { track } }, i) => {
        if (on[i]) p.stream.addTrack(track); else p.stream.removeTrack(track);
        track.onunmute = track.onmute = track.onended = () => this.onStream(id, p.stream);
      });
      this.onStream(id, p.stream);
    };
    pc.onicecandidate = ({ candidate }) => {
      if (!candidate) return;
      p.ice.push(candidate);
      clearTimeout(p.iceTimer);
      p.iceTimer = setTimeout(() => this.#tell(id, p), 150);
    };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') this.#check(id); };
    return p;
  }

  signalIn(from, d) {
    if (!this.want.has(from) || !d) return;
    const last = this.known.get(from);
    if (d.i < last) return; // 對方重新整理前的訊號
    this.known.set(from, d.i);
    if (last && d.i > last) this.#drop(from);
    let p = this.peers.get(from);
    if (d.hi) {
      if (p && Date.now() - p.born < 3500) return; // 邀請可能還在路上
      this.#drop(from);
      if (!this.#owns(from)) { if (this.local.getTracks().length) this.#hello(from); } else if (d.w || this.local.getTracks().length) this.#begin(from);
      return;
    }
    if (!d.sdp) return;
    if (this.#owns(from)) { if (d.e !== p?.e) return; } else {
      if (d.e < p?.e) return;
      if (d.e !== p?.e) { this.#drop(from); p = this.#peer(from, d.e); }
    }
    this.#run(p, async () => {
      const { pc } = p;
      if (!pc.remoteDescription) {
        await pc.setRemoteDescription(d.sdp);
        if (d.sdp.type === 'offer') {
          p.lines = pc.getTransceivers();
          p.lines.forEach((l) => { l.direction = 'sendrecv'; });
          await this.#attach(p);
          await pc.setLocalDescription();
          this.#tell(from, p);
        }
      }
      for (const c of d.ice ?? []) await pc.addIceCandidate(c).catch(() => {});
    });
  }

  #drop(id) {
    const p = this.peers.get(id);
    if (!p) return;
    clearTimeout(p.iceTimer);
    p.pc.close();
    this.peers.delete(id);
    this.onStream(id, null);
  }

  close() {
    clearInterval(this.timer);
    this.local.getTracks().forEach((t) => t.stop());
    [...this.peers.keys()].forEach((id) => this.#drop(id));
  }
}
