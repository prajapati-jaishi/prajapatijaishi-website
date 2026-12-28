// Voice chat between friends in one room. Sound goes straight from browser to browser (WebRTC); the game server only passes on the set-up messages.
import { vol } from './sound.mjs';
const ICE = { iceServers: [{ urls: ['stun:stun.l.google.com:19302', 'stun:stun.cloudflare.com:3478'] }] };
export class Voice {
  constructor({ send, failed }) { this.send = send; this.failed = failed; this.peers = new Map(); this.stream = null; this.muted = false; }
  get on() { return !!this.stream; }
  async start() { this.stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); this.muted = false; }
  stop() { for (const pid of [...this.peers.keys()]) this.drop(pid); this.stream?.getTracks().forEach(t => t.stop()); this.stream = null; }
  mute(v) { this.muted = v; this.stream?.getAudioTracks().forEach(t => { t.enabled = !v; }); }
  setVolume() { for (const p of this.peers.values()) p.audio.volume = vol.voice; }
  // Called whenever the people on voice change. The higher id makes the call, so two never call each other at once.
  sync(me, others) {
    if (!this.on) return; for (const pid of [...this.peers.keys()]) if (!others.includes(pid)) this.drop(pid);
    for (const pid of others) if (!this.peers.has(pid) && me > pid) this.call(pid);
  }
  peer(pid) {
    let p = this.peers.get(pid); if (p) return p;
    const pc = new RTCPeerConnection(ICE), audio = new Audio(); audio.autoplay = true; audio.volume = vol.voice; p = { pc, audio, wait: [] }; this.peers.set(pid, p);
    this.stream.getTracks().forEach(t => pc.addTrack(t, this.stream));
    pc.ontrack = e => { audio.srcObject = e.streams[0]; audio.play().catch(() => {}); };
    pc.onicecandidate = e => { if (e.candidate) this.send(pid, { ice: e.candidate }); };
    pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') { this.drop(pid); this.failed(pid); } };
    return p;
  }
  async call(pid) { const { pc } = this.peer(pid); await pc.setLocalDescription(await pc.createOffer()); this.send(pid, { sdp: pc.localDescription }); }
  async take(pid, d) {
    if (!this.on || !d) return; if (d.sdp?.type === 'offer' && this.peers.has(pid)) this.drop(pid);
    const p = this.peer(pid), { pc } = p;
    try {
      if (d.sdp) { await pc.setRemoteDescription(d.sdp); for (const c of p.wait.splice(0)) await pc.addIceCandidate(c); if (d.sdp.type === 'offer') { await pc.setLocalDescription(await pc.createAnswer()); this.send(pid, { sdp: pc.localDescription }); } }
      else if (d.ice) { if (pc.remoteDescription) await pc.addIceCandidate(d.ice); else p.wait.push(d.ice); }
    } catch (e) { console.warn('voice', e); }
  }
  drop(pid) { const p = this.peers.get(pid); if (p) { p.pc.close(); p.audio.srcObject = null; this.peers.delete(pid); } }
}
