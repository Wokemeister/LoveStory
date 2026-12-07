// Real accounts, profiles, likes, matches, chat and posts on Supabase.
(async () => {
const C = window.LOVESTORY || {};
if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY || !window.supabase) return;
const sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
let U = null;
const nid = u => parseInt(u.slice(0, 8), 16);
const q = async p => { const { data, error } = await p; if (error) { alert(error.message); return []; } return data || []; };

async function sync() {
  const [pr, lk, ms, ps] = await Promise.all([
    q(sb.from("profiles").select("*").neq("id", U.id)),
    q(sb.from("likes").select("*")),
    q(sb.from("messages").select("*").order("created_at")),
    q(sb.from("posts").select("*").order("created_at", { ascending: false }).limit(50))]);
  P.length = 0;
  pr.forEach(r => P.push({ id: nid(r.id), uid: r.id, n: r.name, a: r.age, c: r.city, g: r.gender, l: r.looking_for, b: r.bio || "", i: r.interests || [], e: r.emoji || "💗", h: r.hue || 340 }));
  const mine = lk.filter(l => l.from_id == U.id).map(l => l.to_id), theirs = lk.filter(l => l.to_id == U.id).map(l => l.from_id);
  S.liked = mine.map(nid); S.matches = mine.filter(u => theirs.includes(u)).map(nid);
  S.chats = {};
  ms.forEach(m => { const o = m.from_id == U.id ? m.to_id : m.from_id; (S.chats[nid(o)] = S.chats[nid(o)] || []).push({ f: m.from_id == U.id ? 0 : 1, t: m.body }); });
  S.posts = ps.map(r => ({ id: r.id + 1000, by: r.author_name, e: "💗", t: r.body, l: 0, ld: 0 }));
}
async function load() {
  if (!U) { S.me = null; return draw(); }
  const [p] = await q(sb.from("profiles").select("*").eq("id", U.id));
  S.me = p ? { n: p.name, a: p.age, c: p.city, g: p.gender, w: p.interested_in, l: p.looking_for, b: p.bio, i: p.interests, e: p.emoji || "💗", h: p.hue || 340 } : null;
  if (S.me) await sync();
  draw();
}
async function boot() { const { data } = await sb.auth.getSession(); U = data.session ? data.session.user : null; await load(); listen(); }

const authV = () => `<div class="card"><h2>${S.up ? "Create your account" : "Log in"} 💗</h2><p class="mu">Lovestory is only for people who are 18+ and looking for love.</p>
<label>Email</label><input id="em" type="email" autocomplete="email"><label>Password (min 8 characters)</label><input id="pw" type="password" autocomplete="${S.up ? "new-password" : "current-password"}">
<button class="pri" onclick="auth()">${S.up ? "Sign up" : "Log in"}</button>
<p class="mu">${S.up ? "Already have an account?" : "New here?"} <a onclick="S.up=!S.up;draw()" style="color:var(--ac);cursor:pointer;font-weight:700">${S.up ? "Log in" : "Create an account"}</a></p></div>`;

window.auth = async () => {
  const e = document.getElementById("em").value.trim(), p = document.getElementById("pw").value;
  const r = S.up ? await sb.auth.signUp({ email: e, password: p }) : await sb.auth.signInWithPassword({ email: e, password: p });
  if (r.error) return alert(r.error.message);
  if (S.up && !r.data.session) return alert("Check your email to confirm your account, then log in.");
  await boot();
};
window.out = async () => { if (rx) { sb.removeChannel(rx); rx = null; } end(); await sb.auth.signOut(); U = null; S.me = null; P.length = 0; draw(); };
window.draw = function () {
  nav(); const m = document.getElementById("m");
  m.innerHTML = !U ? authV() : !S.me ? join() : chat ? chatV() : T == "discover" ? disc() : T == "feed" ? feed() : T == "matches" ? mat() : prof();
  scrollTo(0, 0);
};
const _nav = window.nav;
window.nav = function () { _nav(); if (U) document.getElementById("tm").innerHTML += ` <button class="gh" onclick="out()">Log out</button>`; };
window.go = async function () {
  const v = k => document.getElementById(k).value.trim();
  if (!v("n")) return alert("Please enter your name.");
  if (+v("a") < 18) return alert("You must be 18 or older.");
  if (!document.getElementById("ok").checked) return alert("Please confirm the checkbox.");
  const row = { id: U.id, name: v("n"), age: +v("a"), city: v("c"), gender: v("g"), interested_in: v("w"), looking_for: v("l"), bio: v("b"), interests: sel.length ? sel : ["Coffee"], emoji: "💗", hue: (S.me && S.me.h) || Math.floor(Math.random() * 360) };
  await q(sb.from("profiles").upsert(row)); await load(); T = "feed"; draw();
};
window.like = async function (id) {
  const p = P.find(x => x.id == id);
  await q(sb.from("likes").insert({ from_id: U.id, to_id: p.uid }));
  await sync();
  if (S.matches.includes(id)) {
    const t = document.getElementById("toast"); t.style.display = "grid";
    t.innerHTML = `<div class="card"><div style="font-size:48px">💞</div><h2>It’s a match!</h2><p>You and ${esc(p.n)} liked each other.</p><button class="pri" onclick="document.getElementById('toast').style.display='none';chat=${id};draw()">Say hello</button><br><br><button class="gh" onclick="document.getElementById('toast').style.display='none';draw()">Keep browsing</button></div>`;
  }
  draw();
};
window.send = async function () {
  const i = document.getElementById("ms"), t = i.value.trim(); if (!t) return;
  const p = P.find(x => x.id == chat); i.value = "";
  await q(sb.from("messages").insert({ from_id: U.id, to_id: p.uid, body: t })); await sync(); draw();
};
window.post = async function () {
  const t = document.getElementById("pt").value.trim(); if (!t) return;
  await q(sb.from("posts").insert({ author_id: U.id, author_name: S.me.n, body: t })); await sync(); draw();
};
window.delAcc = async function () {
  if (!confirm("Delete your profile, likes, messages and posts? This cannot be undone.")) return;
  await q(sb.from("profiles").delete().eq("id", U.id)); await load();
};
setInterval(async () => {
  if (!U || !S.me || document.hidden) return;
  const k = JSON.stringify([S.matches, S.chats]); await sync();
  if (k != JSON.stringify([S.matches, S.chats]) && (chat || T == "matches")) draw();
}, 6000);
// ---- Video calls: WebRTC peer-to-peer, signalling over Supabase Realtime broadcast ----
const ICE = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }, ...(C.ICE_SERVERS || [])];
const outCh = {}; let rx = null, pc = null, stream = null, peer = null, pend = [], offer = null;
const sendTo = (uid, msg) => { (outCh[uid] = outCh[uid] || new Promise(r => { const ch = sb.channel("calls:" + uid); ch.subscribe(s => { if (s == "SUBSCRIBED") r(ch); }); })).then(ch => ch.send({ type: "broadcast", event: "signal", payload: { ...msg, from: U.id } })); };
const el = document.createElement("div"); el.id = "call";
el.style.cssText = "display:none;position:fixed;inset:0;z-index:20;background:#12070c;color:#fff;flex-direction:column;align-items:center;justify-content:center;gap:14px;padding:16px";
el.innerHTML = `<div id="cmsg" style="font-size:18px;font-weight:700;text-align:center"></div><div style="position:relative;width:100%;max-width:720px"><video id="rv" autoplay playsinline style="width:100%;border-radius:16px;background:#2a1620;aspect-ratio:4/3;object-fit:cover"></video><video id="lv" autoplay playsinline muted style="position:absolute;right:10px;bottom:10px;width:28%;border-radius:12px;border:2px solid #fff;background:#000;transform:scaleX(-1)"></video></div><div id="cbt" style="display:flex;gap:14px"></div>`;
document.body.appendChild(el);
const show = (msg, btns) => { el.style.display = "flex"; document.getElementById("cmsg").textContent = msg; document.getElementById("cbt").innerHTML = btns; };
const B = (f, ic, st) => `<button class="round" style="${st || ""}" onclick="${f}()">${ic}</button>`;
const RED = "background:#e53935;color:#fff;border:0", GREEN = "background:#2fbf71;color:#fff;border:0";
const inCall = B("toggleMic", "🎤") + B("toggleCam", "📷") + B("hangup", "📞", RED);
function mkPC() {
  pc = new RTCPeerConnection({ iceServers: ICE });
  pc.onicecandidate = e => e.candidate && sendTo(peer.uid, { type: "ice", c: e.candidate });
  pc.ontrack = e => { document.getElementById("rv").srcObject = e.streams[0]; };
  pc.onconnectionstatechange = () => {
    if (!pc) return;
    if (pc.connectionState == "connected") document.getElementById("cmsg").textContent = "Connected with " + peer.n + " 💗";
    if (pc.connectionState == "failed") end("Connection failed. Ask your admin to add a TURN server (see README).");
  };
}
async function media() {
  stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
  document.getElementById("lv").srcObject = stream;
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
}
function end(msg) {
  if (pc) { pc.close(); pc = null; }
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  pend = []; offer = null; peer = null;
  document.getElementById("rv").srcObject = null; document.getElementById("lv").srcObject = null;
  if (msg && el.style.display == "flex") { show(msg, ""); setTimeout(() => { if (!pc) el.style.display = "none"; }, 2500); } else el.style.display = "none";
}
window.startCall = async () => {
  const p = P.find(x => x.id == chat); if (!p || pc) return;
  peer = p; show("Calling " + p.n + "… 💗", B("hangup", "📞", RED));
  try { mkPC(); await media(); const o = await pc.createOffer(); await pc.setLocalDescription(o); sendTo(p.uid, { type: "offer", sdp: o, name: S.me.n }); }
  catch (e) { end("Could not start the call: " + (e.name == "NotAllowedError" ? "camera or microphone is blocked" : e.message)); }
};
window.acceptCall = async () => {
  try {
    mkPC(); await media(); await pc.setRemoteDescription(offer);
    for (const c of pend) await pc.addIceCandidate(c); pend = [];
    const a = await pc.createAnswer(); await pc.setLocalDescription(a);
    sendTo(peer.uid, { type: "answer", sdp: a }); show("Connecting…", inCall);
  } catch (e) { if (peer) sendTo(peer.uid, { type: "bye" }); end("Could not join: " + e.message); }
};
window.hangup = () => { if (peer) sendTo(peer.uid, { type: "bye" }); end(); };
window.toggleMic = () => stream && stream.getAudioTracks().forEach(t => t.enabled = !t.enabled);
window.toggleCam = () => stream && stream.getVideoTracks().forEach(t => t.enabled = !t.enabled);
async function onSignal(m) {
  const p = P.find(x => x.uid == m.from);
  if (!p || !S.matches.includes(p.id)) return; // only matched people can ring you
  if (m.type == "offer") {
    if (pc || offer) { sendTo(m.from, { type: "bye" }); return; }
    peer = p; offer = m.sdp;
    show(p.n + " is calling you 💗", B("acceptCall", "📹", GREEN) + B("hangup", "📞", RED));
  } else if (m.type == "answer" && pc && peer && peer.uid == m.from) {
    await pc.setRemoteDescription(m.sdp); for (const c of pend) await pc.addIceCandidate(c); pend = [];
    show("Connecting…", inCall);
  } else if (m.type == "ice" && peer && peer.uid == m.from) {
    if (pc && pc.remoteDescription) pc.addIceCandidate(m.c).catch(() => {}); else pend.push(m.c);
  } else if (m.type == "bye" && peer && peer.uid == m.from) end("Call ended");
}
function listen() { if (rx || !U) return; rx = sb.channel("calls:" + U.id).on("broadcast", { event: "signal" }, ({ payload }) => onSignal(payload)).subscribe(); }

await boot();
})();
