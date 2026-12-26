// 防回音閘門：不戴耳機時，喇叭放出來的朋友聲音會被自己的麥克風收回去，對方就聽到自己的回音。
// 瀏覽器的回音消除擋不乾淨的部分，由這裡處理：朋友在說話、而我這邊的聲音明顯比較小時，就先不送出。

const TAIL = 380; // 朋友停下來後，喇叭和房間還會響一小段
const QUIET = 0.008; // 比這還小就算沒人在說話

export class Gate {
  constructor() { this.far = []; this.near = []; this.until = 0; }

  /** mine、far 是這一刻的音量（0–1）。回傳現在能不能把我的聲音送出去。 */
  step(now, mine, far) {
    const top = (list, v, ms) => { list.push([now, v]); while (list[0][0] < now - ms) list.shift(); return Math.max(...list.map((x) => x[1])); };
    const f = top(this.far, far, TAIL);
    const m = top(this.near, mine, 100);
    if (f < QUIET) return true;
    if (m > QUIET * 2 && m > f * 0.7) this.until = now + 260; // 我真的在說話，可以插嘴
    return now < this.until;
  }
}

/** 量麥克風目前的音量；用複製的音軌量，閘門關上時才知道我又開口了。 */
export class Meter {
  constructor(ctx, track) {
    this.ctx = ctx;
    this.track = track.clone();
    this.src = ctx.createMediaStreamSource(new MediaStream([this.track]));
    this.node = ctx.createAnalyser();
    this.node.fftSize = 1024;
    this.src.connect(this.node);
    this.data = new Uint8Array(1024);
  }
  /** 量不到時回傳 null。 */
  read() {
    if (this.ctx.state !== 'running') return null;
    this.node.getByteTimeDomainData(this.data);
    let sum = 0;
    for (const v of this.data) sum += (v - 128) ** 2;
    return Math.sqrt(sum / this.data.length) / 128;
  }
  stop() { this.src.disconnect(); this.track.stop(); }
}
