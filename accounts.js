// Real accounts, profiles, likes, matches, chat and posts on Supabase.
(async () => {
const C = window.LOVESTORY || {};
if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY || !window.supabase) return;
if (typeof GH === "undefined" || typeof fbar === "undefined") {
  document.getElementById("m").innerHTML = `<div class="card"><h2>Page files are out of sync</h2><p>index.html is older than accounts.js. In GitHub, upload index.html again from the latest zip (Add file, Upload files, Commit changes), wait a minute, then reload with Ctrl+Shift+R.</p></div>`;
  return;
}
const sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
let U = null, AM = null; const imgCache = {};
const nid = u => parseInt(u.slice(0, 8), 16);
const q = async p => { const { data, error } = await p; if (error) { note(error.message); return []; } return data || []; };

async function sync() {
  const [pr, lk, ms, ps, so] = await Promise.all([
    q(sb.from("profiles").select("*").neq("id", U.id)),
    q(sb.from("likes").select("*")),
    q(sb.from("messages").select("*").order("created_at")),
    q(sb.from("posts").select("*").order("created_at", { ascending: false }).limit(50)),
    sb.from("socials").select("*").then(r => r.error ? [] : r.data)]);
  P.length = 0;
  pr.forEach(r => P.push({ id: nid(r.id), uid: r.id, n: esc(r.name), a: r.age, c: esc(r.city || ""), g: esc(r.gender || ""), l: esc(r.looking_for || ""), b: esc(r.bio || ""), i: (r.interests || []).map(esc), e: r.emoji || "💗", h: r.hue || 340, p: r.photo_url, job: esc(r.job || ""), edu: esc(r.education || ""), ht: r.height || "", ch: esc(r.children || ""), gl: r.photos || [] }));
  const sm = {}; so.forEach(r => sm[r.user_id] = r);
  P.forEach(x => { const r = sm[x.uid]; x.so = r ? r.links : {}; });
  if (S.me && sm[U.id]) { S.me.so = sm[U.id].links || {}; S.me.sv = sm[U.id].public ? "all" : "matches"; }
  const have = id => P.some(x => x.id == id);
  const mine = lk.filter(l => l.from_id == U.id).map(l => l.to_id), theirs = lk.filter(l => l.to_id == U.id).map(l => l.from_id);
  S.liked = mine.map(nid); S.matches = mine.filter(u => theirs.includes(u)).map(nid).filter(have);
  const need = ms.filter(m => m.image_path && !imgCache[m.image_path]).map(m => m.image_path);
  if (need.length) { const r = await sb.storage.from("chat").createSignedUrls(need, 3600); (r.data || []).forEach(x => { if (x.signedUrl) imgCache[x.path] = x.signedUrl; }); }
  S.chats = {}; S.un = {};
  ms.forEach(m => {
    const mineMsg = m.from_id == U.id, k = nid(mineMsg ? m.to_id : m.from_id); if (!have(k)) return;
    (S.chats[k] = S.chats[k] || []).push({ f: mineMsg ? 0 : 1, t: m.body, img: m.image_path ? imgCache[m.image_path] : null });
    if (!mineMsg && !m.read_at) S.un[k] = (S.un[k] || 0) + 1;
  });
  S.posts = ps.filter(r => r.author_id == U.id || pr.some(x => x.id == r.author_id)).map(r => ({ id: r.id + 1000, by: r.author_name, e: "💗", t: r.body, l: 0, ld: 0 }));
  recount();
}
async function load() {
  if (!U) { S.me = null; return draw(); }
  const [p] = await q(sb.from("profiles").select("*").eq("id", U.id));
  S.me = p ? { n: p.name, a: p.age, c: p.city, g: p.gender, w: p.interested_in, l: p.looking_for, b: p.bio, i: p.interests, e: p.emoji || "💗", h: p.hue || 340, p: p.photo_url, job: p.job, edu: p.education, ht: p.height, ch: p.children, gl: p.photos || [] } : null;
  { const ad = await sb.from("admins").select("user_id").eq("user_id", U.id); S.adm = !ad.error && ad.data.length > 0; }
  if (S.me) await sync();
  draw();
}
async function boot() {
  try {
    const { data, error } = await sb.auth.getSession();
    if (error) throw error;
    U = data.session ? data.session.user : null;
  } catch (e) { U = null; try { await sb.auth.signOut(); } catch (e2) {} }
  await load(); listen();
}

const authV = () => `
<div class="hero"><span class="logo2">${ic("heart", 16)} lovestory</span><h1>Dating for people who mean it.</h1><p>No endless swiping. Real profiles, real conversations and video dates, only for people looking for love.</p>
<button class="hbtn" onclick="S.up=true;draw();document.getElementById('em').focus()">Create free account</button><button class="hbtn o" onclick="S.up=false;draw();document.getElementById('em').focus()">Log in</button>
<div style="font-size:12px;opacity:.8;margin-top:18px">18+ only · Free to join · Private chat and video calls</div></div>
<div class="feat"><div class="card"><div class="ico">${ic("user", 22)}</div><b>Build your profile</b><p class="mu" style="margin-bottom:0">Photos, interests and what you are looking for.</p></div><div class="card"><div class="ico">${ic("heart", 22)}</div><b>Find your match</b><p class="mu" style="margin-bottom:0">Like people you click with. Mutual likes become matches.</p></div><div class="card"><div class="ico">${ic("video", 22)}</div><b>Chat and video date</b><p class="mu" style="margin-bottom:0">Talk privately, then meet face to face.</p></div></div>
<div class="card"><b>${ic("shield", 16)} Safe by design</b><p class="mu" style="margin-bottom:0">Everyone is 18+. Only people you have matched with can message or call you. Report or block anyone in one tap.</p></div>
<div class="card"><h2>${S.up ? "Create your account" : "Log in"}</h2>
<label>Email</label><input id="em" type="email" autocomplete="email"><label>Password (min 8 characters)</label><input id="pw" type="password" onkeydown="if(event.key=='Enter')auth()" autocomplete="${S.up ? "new-password" : "current-password"}">
<div id="amsg" class="amsg ${AM ? AM.k : ""}" style="display:${AM ? "block" : "none"}">${AM ? esc(AM.t) : ""}</div>
<button class="pri" onclick="auth()">${S.up ? "Sign up" : "Log in"}</button>
<p class="mu">${S.up ? "Already have an account?" : "New here?"} <a onclick="S.up=!S.up;draw()" style="color:var(--ac);cursor:pointer;font-weight:700">${S.up ? "Log in" : "Create an account"}</a></p></div>`;

const friendlyAuth = m => {
  m = String(m || "");
  if (/invalid login/i.test(m)) return "Wrong email or password. Please try again.";
  if (/not confirmed/i.test(m)) return "Please confirm your email first. Check your inbox and spam folder for our message.";
  if (/already registered|already been registered/i.test(m)) return "An account with this email already exists. Try logging in instead.";
  if (/rate limit|too many|security purposes/i.test(m)) return "Too many attempts. Please wait a few minutes and try again.";
  if (/password/i.test(m) && /(least|short|weak)/i.test(m)) return "Your password is too short or too weak. Use at least 8 characters.";
  if (/fetch|network|failed to/i.test(m)) return "Can’t reach the server. Check your internet connection and try again.";
  if (/valid email|invalid email|email address/i.test(m)) return "Please enter a valid email address.";
  return m || "Something went wrong. Please try again.";
};
window.auth = async () => {
  const btn = document.querySelector("button.pri[onclick='auth()']");
  const e = document.getElementById("em").value.trim(), p = document.getElementById("pw").value;
  const msg = (t, k) => { AM = { t, k }; const b = document.getElementById("amsg"); if (b) { b.className = "amsg " + k; b.textContent = t; b.style.display = "block"; } };
  if (!/^\S+@\S+\.\S+$/.test(e)) return msg("Please enter a valid email address.", "err");
  if (p.length < 8) return msg("Your password must be at least 8 characters.", "err");
  if (btn) { btn.disabled = true; btn.textContent = "Please wait…"; }
  try {
    if (S.up) {
      const r = await sb.auth.signUp({ email: e, password: p });
      if (r.error) throw r.error;
      if (r.data.user && r.data.user.identities && r.data.user.identities.length === 0) throw new Error("already registered");
      if (!r.data.session) {
        S.up = false; AM = { t: "Account created! We sent a confirmation link to " + e + ". Click it, then log in here.", k: "ok" };
        draw(); const el2 = document.getElementById("em"); if (el2) el2.value = e; return;
      }
    } else {
      const r = await sb.auth.signInWithPassword({ email: e, password: p });
      if (r.error) throw r.error;
    }
    AM = null; await boot();
  } catch (err) { msg(friendlyAuth(err.message), "err"); }
  finally { const b2 = document.querySelector("button.pri[onclick='auth()']"); if (b2) { b2.disabled = false; b2.textContent = S.up ? "Sign up" : "Log in"; } }
};
window.out = async () => { if (rx) { sb.removeChannel(rx); rx = null; } if (mc) { sb.removeChannel(mc); mc = null; } end(); await sb.auth.signOut(); U = null; S.me = null; P.length = 0; draw(); };
window.draw = function () {
  nav(); const m = document.getElementById("m");
  m.innerHTML = !U ? authV() : !S.me ? join() : chat ? chatV() : T == "admin" && S.adm ? adminV() : T == "discover" ? disc() : T == "feed" ? feed() : T == "matches" ? mat() : prof();
  scrollTo(0, 0);
  if (U && chat && S.un && S.un[chat]) markRead();
};
const _nav = window.nav;
window.nav = function () { _nav(); if (U) document.getElementById("tm").innerHTML += ` <button class="gh" onclick="out()">Log out</button>`; };
window.go = async function () {
  const btn = document.querySelector("button.pri[onclick='go()']");
  try {
    const v = k => { const e = document.getElementById(k); return e ? e.value.trim() : ""; };
    if (!v("n")) return note("Please enter your name.");
    if (+v("a") < 18) return note("You must be 18 or older.");
    const ok = document.getElementById("ok"); if (!ok || !ok.checked) return note("Please tick the box confirming you are 18 or older.");
    if (btn) { btn.disabled = true; btn.textContent = "Saving…"; }
    let url = null;
    if (PH) {
      const blob = await shrink(PH), path = U.id + "/avatar.jpg";
      const up = await sb.storage.from("avatars").upload(path, blob, { upsert: true, contentType: "image/jpeg" });
      if (up.error) throw new Error("Photo upload failed: " + up.error.message);
      url = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl + "?v=" + Date.now();
    }
    let gl = (S.me && S.me.gl) || [];
    if (GH.length) {
      gl = [];
      for (let k = 0; k < GH.length; k++) {
        const b = await shrink(GH[k]), pth = U.id + "/g" + (k + 1) + ".jpg";
        const u2 = await sb.storage.from("avatars").upload(pth, b, { upsert: true, contentType: "image/jpeg" });
        if (u2.error) throw new Error("Photo upload failed: " + u2.error.message);
        gl.push(sb.storage.from("avatars").getPublicUrl(pth).data.publicUrl + "?v=" + Date.now());
      }
    }
    const row = { id: U.id, name: v("n"), age: +v("a"), city: v("c"), gender: v("g"), interested_in: v("w"), looking_for: v("l"), bio: v("b"), interests: sel.length ? sel : ["Coffee"], emoji: "💗", hue: (S.me && S.me.h) || Math.floor(Math.random() * 360), photo_url: url || (S.me && S.me.p) || null, job: v("job"), education: v("edu"), height: +v("ht") || null, children: v("ch"), photos: gl };
    let res = await sb.from("profiles").upsert(row);
    if (res.error && /column|schema cache/i.test(res.error.message)) {
      const base = { ...row }; ["job", "education", "height", "children", "photos", "photo_url"].forEach(k => delete base[k]);
      res = await sb.from("profiles").upsert(base);
      if (!res.error) note("Saved, but some profile fields were skipped because the database is missing columns. Run the latest SQL update in Supabase to enable them.");
    }
    if (res.error) throw res.error;
    const links = {}; Object.keys(SOC).forEach(k => { let h = v("so_" + k).replace(/^@/, ""); if (k == "whatsapp") h = h.replace(/\D/g, ""); if (okH(k, h)) links[k] = h; });
    const sr = await sb.from("socials").upsert({ user_id: U.id, links, public: v("sv") == "all" });
    if (sr.error) note("Profile saved, but social links were not saved. Run the social media SQL in Supabase. (" + sr.error.message + ")");
    PH = null; GH = []; await load(); T = "feed"; draw();
  } catch (e) { note("Could not save your profile: " + (e.message || e)); }
  finally { if (btn) { btn.disabled = false; btn.textContent = "Join Lovestory"; } }
};
window.like = async function (id) {
  const p = P.find(x => x.id == id);
  await q(sb.from("likes").insert({ from_id: U.id, to_id: p.uid }));
  await sync();
  if (S.matches.includes(id)) {
    const t = document.getElementById("toast"); t.style.display = "grid";
    t.innerHTML = `<div class="card"><div style="font-size:48px">💞</div><h2>It’s a match!</h2><p>You and ${p.n} liked each other.</p><button class="pri" onclick="document.getElementById('toast').style.display='none';chat=${id};draw()">Say hello</button><br><br><button class="gh" onclick="document.getElementById('toast').style.display='none';draw()">Keep browsing</button></div>`;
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
  if (k != JSON.stringify([S.matches, S.chats]) ) softDraw();
}, 6000);
// ---- Photos, report/block, unread, instant chat ----
const shrink = (f, max = 640) => new Promise((res, rej) => {
  const i = new Image();
  i.onload = () => { const k = Math.min(1, max / Math.max(i.width, i.height)), c = document.createElement("canvas"); c.width = i.width * k; c.height = i.height * k; c.getContext("2d").drawImage(i, 0, 0, c.width, c.height); c.toBlob(b => b ? res(b) : rej(new Error("Image failed")), "image/jpeg", 0.82); };
  i.onerror = () => rej(new Error("That file is not an image"));
  i.src = URL.createObjectURL(f);
});
function recount() { S.unr = Object.values(S.un || {}).reduce((x, y) => x + y, 0); document.title = (S.unr ? "(" + S.unr + ") " : "") + "Lovestory"; }
function softDraw() {
  recount();
  if (chat) { const i = document.getElementById("ms"), v = i ? i.value : ""; draw(); const j = document.getElementById("ms"); if (j) { j.value = v; j.focus(); } scrollTo(0, document.body.scrollHeight); }
  else if (T == "matches") draw(); else nav();
}
async function markRead() {
  const p = P.find(x => x.id == chat); if (!p) return;
  S.un[chat] = 0; recount(); nav();
  await sb.from("messages").update({ read_at: new Date().toISOString() }).eq("to_id", U.id).eq("from_id", p.uid).is("read_at", null);
}
window.reportUser = async id => {
  const p = P.find(x => x.id == id); if (!p) return;
  const r = prompt("Why are you reporting " + p.n + "? (fake profile, harassment, inappropriate photo, spam, other)");
  if (!r || !r.trim()) return;
  const { error } = await sb.from("reports").insert({ reporter_id: U.id, reported_id: p.uid, reason: r.trim().slice(0, 300) });
  if (error) return note(error.message);
  note("Thank you. We will review your report.");
  if (confirm("Also block " + p.n + "?")) blockUser(id, true);
};
window.blockUser = async (id, skip) => {
  const p = P.find(x => x.id == id); if (!p) return;
  if (!skip && !confirm("Block " + p.n + "? You will no longer see each other.")) return;
  const { error } = await sb.from("blocks").insert({ blocker_id: U.id, blocked_id: p.uid });
  if (error) return note(error.message);
  if (peer && peer.uid == p.uid) hangup();
  chat = null; await sync(); draw();
};

window.sendImg = async f => {
  if (!f || !chat) return;
  const p = P.find(x => x.id == chat); if (!p) return;
  try {
    note("Sending photo…", 1);
    const blob = await shrink(f, 1280), path = U.id + "/" + p.uid + "/" + Date.now() + ".jpg";
    const up = await sb.storage.from("chat").upload(path, blob, { contentType: "image/jpeg" });
    if (up.error) throw up.error;
    const ins = await sb.from("messages").insert({ from_id: U.id, to_id: p.uid, body: "📷 Photo", image_path: path });
    if (ins.error) throw ins.error;
    await sync(); softDraw();
  } catch (e) { note("Could not send photo: " + (e.message || e)); }
};

// ---- Admin ----
function adminV() { loadAdmin(); return `<div class="card" id="adm">Loading admin…</div>`; }
async function loadAdmin() {
  const [rp, pr] = await Promise.all([
    q(sb.from("reports").select("*").order("created_at", { ascending: false }).limit(50)),
    q(sb.from("profiles").select("*").order("created_at", { ascending: false }).limit(200))]);
  const el = document.getElementById("adm"); if (!el) return;
  const by = {}; pr.forEach(r => by[r.id] = r);
  const nm = id => by[id] ? esc(by[id].name) + ", " + by[id].age : "(deleted)";
  const f = (window.AQ || "").toLowerCase();
  const users = pr.filter(r => !f || (r.name + " " + (r.city || "")).toLowerCase().includes(f));
  el.innerHTML = `<h2>🛡️ Admin</h2><p class="mu">${pr.length} profiles · ${rp.length} open reports</p>
<h3>🚩 Reports</h3>${rp.length ? rp.map(r => `<div class="card" style="margin:8px 0"><b>${nm(r.reported_id)}</b> reported by ${nm(r.reporter_id)}<div class="mu">${new Date(r.created_at).toLocaleString()}</div><p>${esc(r.reason || "")}</p>${r.reported_id ? `<button class="gh" onclick="admBan('${r.reported_id}')">Delete profile and ban</button> ` : ""}<button class="gh" onclick="admDismiss(${r.id})">Dismiss</button></div>`).join("") : `<p class="mu">No reports 🎉</p>`}
<h3>👥 Members</h3><input placeholder="Search name or city" value="${esc(window.AQ || "")}" onchange="AQ=this.value;loadAdmin()">
${users.slice(0, 50).map(r => `<div class="row" style="padding:6px 0;border-bottom:1px solid var(--bd)"><div style="flex:1"><b>${esc(r.name)}, ${r.age}</b> <span class="mu">${esc(r.city || "")} · ${new Date(r.created_at).toLocaleDateString()}</span></div><button class="gh" onclick="admBan('${r.id}')">Remove</button></div>`).join("")}`;
}
window.loadAdmin = loadAdmin;
window.admBan = async uid => {
  if (!confirm("Delete this profile and ban the account from creating a new one?")) return;
  await q(sb.from("bans").upsert({ user_id: uid })); await q(sb.from("profiles").delete().eq("id", uid)); loadAdmin();
};
window.admDismiss = async id => { await q(sb.from("reports").delete().eq("id", id)); loadAdmin(); };

// ---- Video calls: WebRTC peer-to-peer, signalling over Supabase Realtime broadcast ----
const STUN = [{ urls: "stun:stun.l.google.com:19302" }, { urls: "stun:stun1.l.google.com:19302" }];
const OPEN_RELAY = ["turn:openrelay.metered.ca:80", "turn:openrelay.metered.ca:443", "turns:openrelay.metered.ca:443?transport=tcp"].map(u => ({ urls: u, username: "openrelayproject", credential: "openrelayproject" }));
let turnCache = null;
async function iceServers() {
  if (turnCache) return turnCache;
  let t = [];
  if (C.TURN_URL) { try { const r = await fetch(C.TURN_URL); if (r.ok) t = await r.json(); } catch (e) {} }
  if (!t.length) t = OPEN_RELAY;
  return (turnCache = [...STUN, ...t, ...(C.ICE_SERVERS || [])]);
}
const un = s => { const t = document.createElement("textarea"); t.innerHTML = s; return t.value; };
const NETFAIL = "Could not connect. The network may block direct calls: a TURN server is needed (see README).";
const outCh = {}; let mc = null, rx = null, pc = null, stream = null, peer = null, pend = [], early = {}, offer = null, timer = null;
const sendTo = (uid, msg) => {
  if (!outCh[uid]) outCh[uid] = new Promise((res, rej) => {
    const ch = sb.channel("calls:" + uid);
    ch.subscribe(s => { if (s == "SUBSCRIBED") res(ch); else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(s)) { delete outCh[uid]; rej(new Error("Realtime connection failed (" + s + "). Check Realtime settings in Supabase.")); } });
  });
  return outCh[uid].then(ch => ch.send({ type: "broadcast", event: "signal", payload: { ...msg, from: U.id } }));
};
const sendQ = (u, m) => sendTo(u, m).catch(() => {});
const friendly = e => e.name == "NotAllowedError" ? "camera or microphone is blocked. Allow it in the browser address bar." : e.name == "NotFoundError" ? "no camera or microphone found." : e.message;
const el = document.createElement("div"); el.id = "call";
el.innerHTML = `<video id="rv" autoplay playsinline onclick="this.play()"></video><video id="lv" autoplay playsinline muted></video><div class="cinfo"><div id="cmsg"></div></div><div id="cbt"></div>`;
document.body.appendChild(el);
const show = (msg, btns) => { el.style.display = "flex"; document.getElementById("cmsg").textContent = msg; document.getElementById("cbt").innerHTML = btns; };
const B = (f, name, cls) => `<button class="cb ${cls || ""}" onclick="${f}()">${ic(name, 26)}</button>`;
const RED = "red", GREEN = "green";
const inCall = `<button class="cb" onclick="toggleMic(this)">${ic("mic", 24)}</button><button class="cb" onclick="toggleCam(this)">${ic("video", 24)}</button>` + B("hangup", "phone", RED);
function arm() { clearTimeout(timer); const mine = pc; timer = setTimeout(() => { if (pc === mine && mine.connectionState != "connected") end(NETFAIL); }, 30000); }
async function mkPC() {
  pc = new RTCPeerConnection({ iceServers: await iceServers() });
  const mine = pc;
  pc.onicecandidate = e => { if (e.candidate && peer) sendQ(peer.uid, { type: "ice", c: e.candidate.toJSON() }); };
  pc.ontrack = e => { const v = document.getElementById("rv"); v.srcObject = e.streams[0]; v.play().catch(() => {}); };
  pc.onconnectionstatechange = () => {
    if (pc !== mine) return;
    const s = pc.connectionState;
    if (s == "connected") { clearTimeout(timer); document.getElementById("cmsg").textContent = "Connected with " + un(peer.n) + " 💗"; }
    else if (s == "failed") end(NETFAIL);
    else if (s == "disconnected") document.getElementById("cmsg").textContent = "Connection unstable…";
  };
}
async function media() {
  if (!navigator.mediaDevices) throw new Error("Camera needs a secure (https) page.");
  try { stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); }
  catch (e) { if (e.name == "NotAllowedError" || e.name == "SecurityError") throw e; stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
  document.getElementById("lv").srcObject = stream;
  stream.getTracks().forEach(t => pc.addTrack(t, stream));
  if (!stream.getVideoTracks().length) pc.addTransceiver("video", { direction: "recvonly" });
}
function end(msg) {
  clearTimeout(timer);
  if (pc) { pc.onconnectionstatechange = null; pc.close(); pc = null; }
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  pend = []; early = {}; offer = null; peer = null;
  document.getElementById("rv").srcObject = null; document.getElementById("lv").srcObject = null;
  if (msg && el.style.display == "flex") { show(msg, ""); setTimeout(() => { if (!pc && !offer) el.style.display = "none"; }, 3500); } else el.style.display = "none";
}
window.startCall = async () => {
  const p = P.find(x => x.id == chat); if (!p || pc) return;
  peer = p; show("Calling " + un(p.n) + "… 💗", B("hangup", "phone", RED));
  try {
    await mkPC(); await media();
    const o = await pc.createOffer(); await pc.setLocalDescription(o);
    await sendTo(p.uid, { type: "offer", sdp: { type: o.type, sdp: o.sdp }, name: S.me.n });
    clearTimeout(timer);
    timer = setTimeout(() => { if (pc && pc.connectionState != "connected" && pc.signalingState == "have-local-offer") { sendQ(p.uid, { type: "bye" }); end("No answer"); } }, 45000);
  } catch (e) { end("Could not start the call: " + friendly(e)); }
};
window.acceptCall = async () => {
  const from = peer && peer.uid; clearTimeout(timer);
  try {
    show("Connecting…", inCall); await mkPC(); await media();
    await pc.setRemoteDescription(offer);
    for (const c of pend) await pc.addIceCandidate(c).catch(() => {}); pend = [];
    const a = await pc.createAnswer(); await pc.setLocalDescription(a);
    await sendTo(from, { type: "answer", sdp: { type: a.type, sdp: a.sdp } });
    arm();
  } catch (e) { if (from) sendQ(from, { type: "bye" }); end("Could not join: " + friendly(e)); }
};
window.hangup = () => { if (peer) sendQ(peer.uid, { type: "bye" }); end(); };
window.testCam = async () => {
  if (pc || offer) return;
  try {
    if (!navigator.mediaDevices) throw new Error("Camera needs a secure (https) page.");
    stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
    const v = document.getElementById("rv"); v.srcObject = stream; v.muted = true; v.style.transform = "scaleX(-1)"; v.play().catch(() => {});
    show("Camera test: this is what others will see", B("endTest", "phone", RED));
  } catch (e) { end(); note("Camera test failed: " + friendly(e)); }
};
window.endTest = () => { const v = document.getElementById("rv"); v.muted = false; v.style.transform = ""; end(); };
window.toggleMic = b => { if (!stream) return; const on = stream.getAudioTracks().some(t => t.enabled); stream.getAudioTracks().forEach(t => t.enabled = !on); b.classList.toggle("off", on); };
window.toggleCam = b => { if (!stream) return; const on = stream.getVideoTracks().some(t => t.enabled); stream.getVideoTracks().forEach(t => t.enabled = !on); b.classList.toggle("off", on); };
async function onSignal(m) {
  let p = P.find(x => x.uid == m.from);
  if (!p || !S.matches.includes(p.id)) { await sync(); p = P.find(x => x.uid == m.from); if (!p || !S.matches.includes(p.id)) return; } // only matched people can ring you
  if (m.type == "offer") {
    if (pc || offer) { sendQ(m.from, { type: "bye" }); return; }
    peer = p; offer = m.sdp; pend = early[m.from] || []; early = {};
    show(un(p.n) + " is calling you 💗", B("acceptCall", "video", GREEN) + B("hangup", "phone", RED));
    clearTimeout(timer); timer = setTimeout(() => { if (!pc && offer) end("Missed call"); }, 45000);
  } else if (m.type == "answer" && pc && peer && peer.uid == m.from) {
    await pc.setRemoteDescription(m.sdp); for (const c of pend) await pc.addIceCandidate(c).catch(() => {}); pend = [];
    show("Connecting…", inCall); arm();
  } else if (m.type == "ice") {
    if (peer && peer.uid == m.from && pc && pc.remoteDescription) pc.addIceCandidate(m.c).catch(() => {});
    else if (peer && peer.uid == m.from) pend.push(m.c);
    else (early[m.from] = early[m.from] || []).push(m.c);
  } else if (m.type == "bye" && peer && peer.uid == m.from) end("Call ended");
}
function listen() {
  if (!U) return;
  if (!rx) rx = sb.channel("calls:" + U.id).on("broadcast", { event: "signal" }, ({ payload }) => onSignal(payload)).subscribe();
  if (!mc) mc = sb.channel("msgs:" + U.id).on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async () => { await sync(); softDraw(); }).subscribe();
}

if (/error_description=/.test(location.hash)) {
  const d = decodeURIComponent(((location.hash.match(/error_description=([^&]+)/) || [])[1] || "").replace(/\+/g, " "));
  AM = { t: /expired|invalid/i.test(d) ? "That confirmation link has expired or was already used. Please log in, or sign up again to get a new link." : d, k: "err" };
  history.replaceState(null, "", location.pathname + location.search);
}
await boot();
})();
