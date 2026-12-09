// Real accounts, profiles, likes, matches, chat and posts on Supabase.
(async () => {
const C = window.LOVESTORY || {};
if (!C.SUPABASE_URL || !C.SUPABASE_ANON_KEY || !window.supabase) return;
if (typeof GH === "undefined" || typeof fbar === "undefined") {
  document.getElementById("m").innerHTML = `<div class="card"><h2>Page files are out of sync</h2><p>index.html is older than accounts.js. In GitHub, upload index.html again from the latest zip (Add file, Upload files, Commit changes), wait a minute, then reload with Ctrl+Shift+R.</p></div>`;
  return;
}
const sb = supabase.createClient(C.SUPABASE_URL, C.SUPABASE_ANON_KEY);
let U = null, AM = null; const imgCache = {}, imgT = {};
const nid = u => parseInt(u.slice(0, 8), 16);
const q = async p => { const { data, error } = await p; if (error) { note(error.message); return []; } return data || []; };

async function allProfiles() {
  const out = [];
  for (let from = 0; from < 5000; from += 1000) {
    const r = await sb.from("profiles").select("*").neq("id", U.id).order("created_at", { ascending: false }).range(from, from + 999);
    if (r.error) { note("Could not load members: " + r.error.message); break; }
    out.push(...r.data); if (r.data.length < 1000) break;
  }
  return out;
}
async function sync() {
  const [pr, lk, ms, ps, so, sr, sh] = await Promise.all([
    allProfiles(),
    q(sb.from("likes").select("*")),
    q(sb.from("messages").select("*").order("created_at")),
    q(sb.from("posts").select("*").order("created_at", { ascending: false }).limit(50)),
    sb.from("socials").select("*").then(r => r.error ? [] : r.data),
    sb.from("stories").select("*").order("created_at", { ascending: false }).limit(50).then(r => r.error ? [] : r.data),
    sb.from("story_hearts").select("*").then(r => r.error ? [] : r.data)]);
  P.length = 0;
  pr.forEach(r => P.push({ id: nid(r.id), uid: r.id, n: esc(r.name), a: r.age, c: esc(r.city || ""), g: esc(r.gender || ""), l: esc(r.looking_for || ""), b: esc(r.bio || ""), i: (r.interests || []).map(esc), e: r.emoji || "💗", h: r.hue || 340, p: r.photo_url, lat: r.lat, lon: r.lon, job: esc(r.job || ""), edu: esc(r.education || ""), ht: r.height || "", ch: esc(r.children || ""), gl: r.photos || [] }));
  const sm = {}; so.forEach(r => sm[r.user_id] = r);
  P.forEach(x => { const r = sm[x.uid]; x.so = r ? r.links : {}; });
  if (S.me && sm[U.id]) { S.me.so = sm[U.id].links || {}; S.me.sv = sm[U.id].public ? "all" : "matches"; }
  const have = id => P.some(x => x.id == id);
  const mine = lk.filter(l => l.from_id == U.id).map(l => l.to_id), theirs = lk.filter(l => l.to_id == U.id).map(l => l.from_id);
  S.liked = mine.map(nid); S.lm = theirs.map(nid).filter(have).filter(id => !S.liked.includes(id)); S.matches = mine.filter(u => theirs.includes(u)).map(nid).filter(have);
  const need = ms.filter(m => m.image_path && !m.disappear && (!imgCache[m.image_path] || Date.now() - (imgT[m.image_path] || 0) > 3000000)).map(m => m.image_path);
  if (need.length) { const r = await sb.storage.from("chat").createSignedUrls(need, 3600); (r.data || []).forEach(x => { if (x.signedUrl) { imgCache[x.path] = x.signedUrl; imgT[x.path] = Date.now(); } }); }
  S.chats = {}; S.un = {};
  ms.forEach(m => {
    const mineMsg = m.from_id == U.id, k = nid(mineMsg ? m.to_id : m.from_id); if (!have(k)) return;
    (S.chats[k] = S.chats[k] || []).push({ f: mineMsg ? 0 : 1, t: m.body, img: m.image_path ? imgCache[m.image_path] : null, rd: !!m.read_at, rdAt: m.read_at ? Date.parse(m.read_at) : 0, ts: Date.parse(m.created_at), id: m.id, path: m.image_path, mt: m.media_type, dis: !!m.disappear, op: m.opened_at ? Date.parse(m.opened_at) : 0 });
    if (!mineMsg && !m.read_at) S.un[k] = (S.un[k] || 0) + 1;
  });
  S.posts = ps.filter(r => r.author_id == U.id || pr.some(x => x.id == r.author_id)).map(r => ({ id: r.id + 1000, by: r.author_name, e: "💗", t: r.body, l: 0, ld: 0 }));
  const nameOf = uid => uid == U.id ? esc(S.me.n) : (P.find(x => x.uid == uid) || {}).n;
  S.st = sr.filter(r => nameOf(r.author_id)).map(r => ({ id: r.id, by: nameOf(r.author_id) + (r.partner_id && nameOf(r.partner_id) ? " &amp; " + nameOf(r.partner_id) : ""), title: r.title, body: r.body, since: r.together_since ? r.together_since.slice(0, 7) : "", photo: r.photo_url || "", hearts: sh.filter(h => h.story_id == r.id).length, hearted: sh.some(h => h.story_id == r.id && h.user_id == U.id), mine: r.author_id == U.id }));
  recount();
}
async function load() {
  if (!U) { S.me = null; return draw(); }
  const [p] = await q(sb.from("profiles").select("*").eq("id", U.id));
  S.me = p ? { n: p.name, a: p.age, c: p.city, g: p.gender, w: p.interested_in, l: p.looking_for, b: p.bio, i: p.interests, e: p.emoji || "💗", h: p.hue || 340, p: p.photo_url, lat: p.lat, lon: p.lon, job: p.job, edu: p.education, ht: p.height, ch: p.children, gl: p.photos || [] } : null;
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
  listen();
  try { await load(); } catch (e) { console.error(e); note("Could not load your data: " + (e.message || e)); }
}

const authV = () => `
<div class="hero"><span class="logo2">${ic("heart", 16)} lovestory</span><h1>Dating for people who mean it.</h1><p>No endless swiping. Real profiles, real conversations and video dates, only for people looking for love.</p>
<button class="hbtn" onclick="S.up=true;draw();document.getElementById('em').focus()">Create free account</button><button class="hbtn o" onclick="S.up=false;draw();document.getElementById('em').focus()">Log in</button>
<div style="font-size:12px;opacity:.8;margin-top:18px">Everyone is welcome · 18+ only · Free to join · Private chat and video calls</div></div>
<div class="feat"><div class="card"><div class="ico">${ic("user", 22)}</div><b>Build your profile</b><p class="mu" style="margin-bottom:0">Photos, interests and what you are looking for.</p></div><div class="card"><div class="ico">${ic("heart", 22)}</div><b>Find your match</b><p class="mu" style="margin-bottom:0">Like people you click with. Mutual likes become matches.</p></div><div class="card"><div class="ico">${ic("video", 22)}</div><b>Chat and video date</b><p class="mu" style="margin-bottom:0">Talk privately, then meet face to face.</p></div></div>
<div class="card"><b>${ic("shield", 16)} Safe by design</b><p class="mu" style="margin-bottom:0">Everyone is 18+. Only people you have matched with can message or call you. Report or block anyone in one tap.</p></div>
<div class="card"><h2>${S.up ? "Create your account" : "Log in"}</h2>
<label>Email</label><input id="em" type="email" autocomplete="email"><label>Password (min 8 characters)</label><input id="pw" type="password" onkeydown="if(event.key=='Enter')auth()" autocomplete="${S.up ? "new-password" : "current-password"}">
${S.up ? `<label style="display:flex;gap:8px;align-items:flex-start;font-weight:400;margin:2px 0 6px"><input id="tos" type="checkbox" style="width:auto;margin:4px 0 0"><span>I am 18 or older and accept the <a href="?page=terms" target="_blank" rel="noopener" style="color:var(--ac)">Terms</a> and <a href="?page=privacy" target="_blank" rel="noopener" style="color:var(--ac)">Privacy Policy</a>.</span></label>` : ""}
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
  if (S.up && !(document.getElementById("tos") || {}).checked) return msg("Please accept the Terms and Privacy Policy to create an account.", "err");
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
window.out = async () => { if (rx) { sb.removeChannel(rx); rx = null; } if (mc) { sb.removeChannel(mc); mc = null; } S.nt = []; S.ntSeen = 0; end(); await sb.auth.signOut(); U = null; S.me = null; P.length = 0; draw(); };
window.draw = function () {
  nav(); const m = document.getElementById("m");
  m.innerHTML = PG ? legal(PG) : !U ? authV() : !S.me ? join() : chat ? chatV() : T == "likes" ? likesV() : T == "stories" ? storiesV() : T == "admin" && S.adm ? adminV() : T == "discover" ? disc() : T == "feed" ? feed() : T == "matches" ? mat() : prof();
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
    const loc = LOC === undefined ? { lat: S.me && S.me.lat != null ? S.me.lat : null, lon: S.me && S.me.lon != null ? S.me.lon : null } : LOC === null ? { lat: null, lon: null } : LOC;
    const row = { id: U.id, name: v("n"), age: +v("a"), city: v("c"), gender: v("g"), interested_in: v("w"), looking_for: v("l"), bio: v("b"), interests: sel.length ? sel : ["Coffee"], emoji: "💗", hue: (S.me && S.me.h) || Math.floor(Math.random() * 360), photo_url: url || (S.me && S.me.p) || null, job: v("job"), education: v("edu"), height: +v("ht") || null, children: v("ch"), photos: gl, lat: loc.lat, lon: loc.lon, ...(S.me ? {} : { consent_at: new Date().toISOString() }) };
    let res = await sb.from("profiles").upsert(row);
    if (res.error && /column|schema cache/i.test(res.error.message)) {
      const base = { ...row }; ["job", "education", "height", "children", "photos", "photo_url", "lat", "lon", "consent_at"].forEach(k => delete base[k]);
      res = await sb.from("profiles").upsert(base);
      if (!res.error) note("Saved, but some profile fields were skipped because the database is missing columns. Run the latest SQL update in Supabase to enable them.");
    }
    if (res.error) throw res.error;
    const links = {}; Object.keys(SOC).forEach(k => { let h = v("so_" + k).replace(/^@/, ""); if (k == "whatsapp") h = h.replace(/\D/g, ""); if (okH(k, h)) links[k] = h; });
    const sr = await sb.from("socials").upsert({ user_id: U.id, links, public: v("sv") == "all" });
    if (sr.error) note("Profile saved, but social links were not saved. Run the social media SQL in Supabase. (" + sr.error.message + ")");
    PH = null; GH = []; LOC = undefined; await load(); T = "feed"; draw();
  } catch (e) { note("Could not save your profile: " + (e.message || e)); }
  finally { if (btn) { btn.disabled = false; btn.textContent = "Join Lovestory"; } }
};
window.like = async function (id) {
  document.getElementById("toast").style.display = "none";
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
window.delAcc = async () => {
  if (!confirm("Delete your account and ALL your data (profile, photos, messages, likes)? This cannot be undone.")) return;
  try {
    for (const b of ["avatars", "chat"]) {
      const top = await sb.storage.from(b).list(U.id, { limit: 1000 }), paths = [];
      for (const f of top.data || []) {
        if (f.id) paths.push(U.id + "/" + f.name);
        else { const sub = await sb.storage.from(b).list(U.id + "/" + f.name, { limit: 1000 }); (sub.data || []).forEach(x => x.id && paths.push(U.id + "/" + f.name + "/" + x.name)); }
      }
      if (paths.length) await sb.storage.from(b).remove(paths);
    }
    const r = await sb.rpc("delete_my_account");
    if (r.error) throw r.error;
    await sb.auth.signOut(); U = null; S.me = null; P.length = 0;
    AM = { t: "Your account and data have been deleted.", k: "ok" }; draw();
  } catch (e) { note("Could not delete your account: " + (e.message || e) + " (run the latest SQL update in Supabase)"); }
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

function notify(t, b) { if (document.hidden && "Notification" in window && Notification.permission === "granted") { try { const n = new Notification(t, { body: String(b || "").slice(0, 120) }); n.onclick = () => { window.focus(); n.close(); }; } catch (e) {} } }
let actx = null;
function ding() { try { actx = actx || new (window.AudioContext || window.webkitAudioContext)(); const o = actx.createOscillator(), g = actx.createGain(); o.connect(g); g.connect(actx.destination); o.frequency.value = 880; g.gain.setValueAtTime(0.0001, actx.currentTime); g.gain.exponentialRampToValueAtTime(0.12, actx.currentTime + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, actx.currentTime + 0.35); o.start(); o.stop(actx.currentTime + 0.4); } catch (e) {} }
window.askNotif = async () => { if (!("Notification" in window)) return note("This browser does not support notifications."); const r = await Notification.requestPermission(); note(r === "granted" ? "Notifications are on. You will get alerts when Lovestory is open in another tab." : "Notifications are off. You can turn them on in your browser settings.", r === "granted"); };
window.exportData = async () => {
  try {
    const rs = await Promise.all(["profiles", "socials", "likes", "messages", "posts", "blocks"].map(t => sb.from(t).select("*")));
    const [pr, so, lk, ms, ps, bl] = rs, mine = (r, k) => (r.data || []).filter(x => x[k] == U.id);
    const data = { exported_at: new Date().toISOString(), email: U.email, profile: mine(pr, "id")[0] || null, social_links: mine(so, "user_id")[0] || null, likes_sent: mine(lk, "from_id"), likes_received: mine(lk, "to_id"), messages: ms.data || [], posts: mine(ps, "author_id"), blocks: mine(bl, "blocker_id") };
    const link = document.createElement("a"); link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: "application/json" })); link.download = "lovestory-my-data.json"; link.click();
  } catch (e) { note("Could not export your data: " + (e.message || e)); }
};

let lastTyp = 0, typT = null;
window.typing = () => { const p = P.find(x => x.id == chat); if (!p || Date.now() - lastTyp < 2000) return; lastTyp = Date.now(); sendQ(p.uid, { type: "typing" }); };
function showTyping(p) { const t = document.getElementById("typ"); if (!t) return; t.textContent = un(p.n) + " is typing…"; clearTimeout(typT); typT = setTimeout(() => { const t2 = document.getElementById("typ"); if (t2) t2.textContent = ""; }, 3500); }
function logCall(uid, at) {
  const s = at ? Math.max(1, Math.round((Date.now() - at) / 1000)) : 0, dur = Math.floor(s / 60) + ":" + String(s % 60).padStart(2, "0");
  sb.from("messages").insert({ from_id: U.id, to_id: uid, body: at ? "📹 Video call · " + dur : "📞 Missed video call" }).then(() => {});
}
window.saveLoc = async l => {
  const r = await sb.from("profiles").update({ lat: l.lat, lon: l.lon }).eq("id", U.id);
  if (r.error) return note("Could not save your location: " + r.error.message);
  S.me.lat = l.lat; S.me.lon = l.lon; await sync(); draw(); note("Location shared (about 5 km accuracy).", 1);
};
window.postStory = async () => {
  const g = id => (document.getElementById(id) || {}).value || "";
  const t = g("st_t").trim(), b = g("st_b").trim(), d = g("st_d"), pt = g("st_p");
  if (t.length < 3) return note("Please add a title (at least 3 characters).");
  if (b.length < 20) return note("Please tell a bit more of your story (at least 20 characters).");
  try {
    let photo = null;
    if (SP) { const blob = await shrink(SP, 1280), path = U.id + "/story-" + Date.now() + ".jpg"; const up = await sb.storage.from("avatars").upload(path, blob, { contentType: "image/jpeg" }); if (up.error) throw up.error; photo = sb.storage.from("avatars").getPublicUrl(path).data.publicUrl; }
    const r = await sb.from("stories").insert({ author_id: U.id, partner_id: pt || null, title: t, body: b, together_since: d ? d + "-01" : null, photo_url: photo });
    if (r.error) throw r.error;
    SC = false; SP = null; await sync(); draw(); note("Your story is published. Thank you for sharing! 💞", 1);
  } catch (e) { note("Could not publish your story: " + (e.message || e) + " (run the latest SQL update in Supabase)"); }
};
window.heartStory = async id => {
  const x = (S.st || []).find(z => z.id == id); if (!x) return;
  const r = x.hearted ? await sb.from("story_hearts").delete().eq("story_id", id).eq("user_id", U.id) : await sb.from("story_hearts").insert({ story_id: id, user_id: U.id });
  if (r.error) return note(r.error.message); await sync(); draw();
};
window.delStory = async id => { if (!confirm("Delete this story?")) return; const r = await sb.from("stories").delete().eq("id", id); if (r.error) return note(r.error.message); await sync(); draw(); };
window.reportStory = async id => {
  const why = prompt("Why are you reporting this story?"); if (!why || !why.trim()) return;
  const row = (await sb.from("stories").select("author_id").eq("id", id)).data;
  const r = await sb.from("reports").insert({ reporter_id: U.id, reported_id: row && row[0] ? row[0].author_id : null, reason: ("Story #" + id + ": " + why.trim()).slice(0, 300) });
  note(r.error ? r.error.message : "Thank you. We will review your report.", !r.error);
};

// ---- Dual camera "Now" photo (BeReal style): back camera first, then front camera ----
let NOW = { stream: null, blob: null, url: null };
const nel = document.createElement("div"); nel.id = "now";
nel.innerHTML = `<div id="nmsg"></div><video id="nv" autoplay playsinline muted></video><img id="npv" alt=""><input id="ncap" maxlength="120" placeholder="What are you doing right now?" style="display:none"><div id="nbt"></div>`;
document.body.appendChild(nel);
const nset = (msg, btns) => { document.getElementById("nmsg").textContent = msg; document.getElementById("nbt").innerHTML = btns; };
const nstop = () => { if (NOW.stream) { NOW.stream.getTracks().forEach(t => t.stop()); NOW.stream = null; } };
async function nopen(facing) {
  nstop();
  const st = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 1280 } }, audio: false });
  NOW.stream = st; const v = document.getElementById("nv"); v.srcObject = st; v.style.transform = facing == "user" ? "scaleX(-1)" : ""; v.style.display = "block"; await v.play().catch(() => {});
  return st.getVideoTracks()[0].getSettings().facingMode || "";
}
function nframe() { const v = document.getElementById("nv"), c = document.createElement("canvas"); c.width = v.videoWidth || 720; c.height = v.videoHeight || 960; c.getContext("2d").drawImage(v, 0, 0, c.width, c.height); return c; }
function rr(g, x, y, w, h, r) { g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath(); }
function nowCompose(back, front) {
  const k = Math.min(1, 1280 / Math.max(back.width, back.height)), W = Math.round(back.width * k), H = Math.round(back.height * k);
  const c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d");
  g.drawImage(back, 0, 0, W, H);
  const m = Math.round(W * 0.04);
  if (front) {
    const w = Math.round(W * 0.32), h = Math.round(w * front.height / front.width), r = Math.round(w * 0.12);
    g.save(); rr(g, m, m, w, h, r); g.clip(); g.drawImage(front, m, m, w, h); g.restore();
    g.lineWidth = Math.max(4, W * 0.008); g.strokeStyle = "#fff"; rr(g, m, m, w, h, r); g.stroke();
  }
  const t = new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }), fs = Math.round(W * 0.04);
  g.font = "600 " + fs + "px sans-serif"; const tw = g.measureText(t).width, bh = Math.round(fs * 1.7), bw = Math.round(tw + fs * 1.2);
  g.fillStyle = "rgba(0,0,0,.45)"; rr(g, m, H - m - bh, bw, bh, bh / 2); g.fill();
  g.fillStyle = "#fff"; g.textBaseline = "middle"; g.fillText(t, m + fs * 0.6, H - m - bh / 2);
  return new Promise(res => c.toBlob(b => res(b), "image/jpeg", 0.85));
}
function nowPreview() {
  if (NOW.url) URL.revokeObjectURL(NOW.url);
  NOW.url = URL.createObjectURL(NOW.blob);
  document.getElementById("nv").style.display = "none";
  const im = document.getElementById("npv"); im.src = NOW.url; im.style.display = "block";
  document.getElementById("ncap").style.display = "block";
  nset("Looking good! Add a few words and send.", `<button class="gh" onclick="startNow()">Retake</button><button class="pri" onclick="nowSend()">Send now</button>`);
}
window.nowClose = () => { nstop(); nel.style.display = "none"; if (NOW.url) { URL.revokeObjectURL(NOW.url); NOW.url = null; } };
window.startNow = async () => {
  const p = P.find(x => x.id == chat); if (!p) return;
  if (pc || offer) return note("Finish your call first.");
  if (!navigator.mediaDevices) return note("The camera needs a secure (https) page.");
  nstop(); NOW = { stream: null, blob: null, url: null };
  nel.style.display = "flex"; document.getElementById("npv").style.display = "none";
  const cap = document.getElementById("ncap"); cap.style.display = "none"; cap.value = "";
  try { await nopen("environment"); nset("Show what you are doing right now. Tap the shutter!", `<button class="cb" onclick="nowClose()">${ic("x", 24)}</button><button class="shut" onclick="nowShoot()"></button>`); }
  catch (e) { nowClose(); note("Camera problem: " + friendly(e)); }
};
window.nowShoot = async () => {
  try {
    const first = nframe(), kind = NOW.stream.getVideoTracks()[0].getSettings().facingMode || "";
    let front = null;
    if (kind == "environment") {
      nset("Now smile! 🤳", "");
      try { await nopen("user"); await new Promise(r => setTimeout(r, 900)); front = nframe(); } catch (e) { front = null; }
    }
    nstop();
    NOW.blob = await nowCompose(first, front);
    nowPreview();
  } catch (e) { nowClose(); note("Could not take the photo: " + friendly(e)); }
};
window.nowSend = async () => {
  const p = P.find(x => x.id == chat); if (!p || !NOW.blob) return;
  const cap = (document.getElementById("ncap").value || "").trim().slice(0, 120);
  try {
    nset("Sending…", "");
    const path = U.id + "/" + p.uid + "/" + Date.now() + ".jpg";
    const up = await sb.storage.from("chat").upload(path, NOW.blob, { contentType: "image/jpeg" });
    if (up.error) throw up.error;
    const ins = await sb.from("messages").insert({ from_id: U.id, to_id: p.uid, body: "📸 " + (cap || "Now"), image_path: path });
    if (ins.error) throw ins.error;
    nowClose(); await sync(); softDraw();
  } catch (e) { note("Could not send: " + (e.message || e)); nowPreview(); }
};

// ---- Caption (Snapchat-style): photo or video that disappears after viewing, or is saved in the chat ----
let CAP = { stream: null, facing: "environment", mode: "photo", rec: null, chunks: [], blob: null, kind: null, url: null, tick: null, t0: 0, mime: "" };
const $c = id => document.getElementById(id);
const cel = document.createElement("div"); cel.id = "cap";
cel.innerHTML = `<video id="cv" autoplay playsinline muted></video><img id="cpi" alt=""><video id="cpv" playsinline loop muted onclick="this.muted=!this.muted"></video>
<div class="captop"><button class="cb" onclick="capClose()">${ic("x", 22)}</button><div id="ctime"></div><button class="cb" id="cflip" onclick="capFlip()">${ic("flip", 22)}</button></div>
<div id="capmsg"></div>
<div class="capbot" id="clive"><div class="seg capseg"><button id="mp" class="on" onclick="capMode('photo')">Photo</button><button id="mv" onclick="capMode('video')">Video</button></div><button class="shut" id="cshut" onclick="capShutter()"></button></div>
<div class="capbot" id="cprev" style="display:none"><input id="ccap" maxlength="120" placeholder="Add a caption…"><div class="row" style="gap:8px;flex-wrap:wrap;justify-content:center"><button class="gh" onclick="capRetake()">Retake</button><button class="pri" onclick="capSend(true)">${ic("flame", 16)} Send · disappears</button><button class="pri alt" onclick="capSend(false)">Send · keep</button></div><div style="opacity:.8;text-align:center;font-size:12px">Disappearing Captions are deleted once opened. Screenshots can’t be blocked, so only send to people you trust.</div></div>`;
document.body.appendChild(cel);
function cstop() { if (CAP.stream) { CAP.stream.getTracks().forEach(t => t.stop()); CAP.stream = null; } if (CAP.tick) { clearInterval(CAP.tick); CAP.tick = null; } }
async function copen() {
  cstop();
  const base = { facingMode: { ideal: CAP.facing }, width: { ideal: 1280 }, height: { ideal: 1280 } };
  try { CAP.stream = await navigator.mediaDevices.getUserMedia({ video: base, audio: CAP.mode == "video" }); }
  catch (e) { if (e.name == "NotAllowedError" || e.name == "SecurityError" || CAP.mode != "video") throw e; CAP.stream = await navigator.mediaDevices.getUserMedia({ video: base, audio: false }); }
  const v = $c("cv"); v.srcObject = CAP.stream; v.style.transform = CAP.facing == "user" ? "scaleX(-1)" : ""; try { await v.play(); } catch (e) {}
}
function capUI(st) {
  $c("clive").style.display = st == "live" ? "flex" : "none"; $c("cprev").style.display = st == "prev" ? "flex" : "none";
  $c("cv").style.display = st == "live" ? "block" : "none";
  $c("cpi").style.display = st == "prev" && CAP.kind == "photo" ? "block" : "none"; $c("cpv").style.display = st == "prev" && CAP.kind == "video" ? "block" : "none";
  $c("cflip").style.display = st == "live" ? "grid" : "none"; $c("ctime").textContent = "";
}
window.startCaption = async () => {
  const p = P.find(x => x.id == chat); if (!p) return;
  if (pc || offer) return note("Finish your call first.");
  if (!navigator.mediaDevices) return note("The camera needs a secure (https) page.");
  CAP = { ...CAP, stream: null, facing: "environment", mode: "photo", rec: null, chunks: [], blob: null, kind: null, url: null, tick: null };
  cel.style.display = "flex"; capUI("live"); $c("mp").className = "on"; $c("mv").className = ""; $c("cshut").classList.remove("rec");
  $c("capmsg").textContent = "Tap the button for a photo, or switch to Video";
  try { await copen(); } catch (e) { capClose(); note("Camera problem: " + friendly(e)); }
};
window.capFlip = async () => { if (CAP.rec) return; CAP.facing = CAP.facing == "user" ? "environment" : "user"; try { await copen(); } catch (e) { note("Camera problem: " + friendly(e)); } };
window.capMode = async m => {
  if (CAP.rec || CAP.mode == m) return; CAP.mode = m; $c("mp").className = m == "photo" ? "on" : ""; $c("mv").className = m == "video" ? "on" : "";
  $c("capmsg").textContent = m == "photo" ? "Tap the button for a photo" : "Tap to start recording, tap again to stop (max 15 s)";
  try { await copen(); } catch (e) { note("Camera problem: " + friendly(e)); }
};
function capStopRec() { if (CAP.tick) { clearInterval(CAP.tick); CAP.tick = null; } $c("cshut").classList.remove("rec"); try { if (CAP.rec && CAP.rec.state != "inactive") CAP.rec.stop(); } catch (e) {} }
window.capShutter = async () => {
  if (!CAP.stream) return;
  if (CAP.mode == "photo") {
    const v = $c("cv"), w0 = v.videoWidth || 720, h0 = v.videoHeight || 960, c = document.createElement("canvas"), k = Math.min(1, 1280 / Math.max(w0, h0));
    c.width = Math.round(w0 * k); c.height = Math.round(h0 * k); c.getContext("2d").drawImage(v, 0, 0, c.width, c.height);
    CAP.blob = await new Promise(r => c.toBlob(r, "image/jpeg", 0.85)); CAP.kind = "photo"; CAP.mime = "image/jpeg"; return capPrev();
  }
  if (CAP.rec) return capStopRec();
  if (!window.MediaRecorder) return note("Video recording is not supported in this browser. Use Photo instead.");
  const types = ["video/mp4;codecs=avc1.42E01E,mp4a.40.2", "video/mp4", "video/webm;codecs=vp9,opus", "video/webm;codecs=vp8,opus", "video/webm"];
  const mt = types.find(t => MediaRecorder.isTypeSupported && MediaRecorder.isTypeSupported(t)) || "";
  try { CAP.rec = new MediaRecorder(CAP.stream, mt ? { mimeType: mt, videoBitsPerSecond: 1200000 } : { videoBitsPerSecond: 1200000 }); } catch (e) { CAP.rec = null; return note("Could not start recording: " + e.message); }
  CAP.chunks = []; CAP.mime = (CAP.rec.mimeType || mt || "video/mp4").split(";")[0];
  CAP.rec.ondataavailable = e => { if (e.data && e.data.size) CAP.chunks.push(e.data); };
  CAP.rec.onstop = () => { CAP.blob = new Blob(CAP.chunks, { type: CAP.mime }); CAP.kind = "video"; CAP.rec = null; capPrev(); };
  CAP.rec.start(250); CAP.t0 = Date.now(); $c("cshut").classList.add("rec");
  CAP.tick = setInterval(() => { const s = (Date.now() - CAP.t0) / 1000; $c("ctime").textContent = "● " + Math.floor(s) + " / 15 s"; if (s >= 15) capStopRec(); }, 200);
};
function capPrev() {
  cstop(); if (CAP.url) URL.revokeObjectURL(CAP.url);
  CAP.url = URL.createObjectURL(CAP.blob);
  if (CAP.kind == "photo") $c("cpi").src = CAP.url; else { const v = $c("cpv"); v.src = CAP.url; v.muted = true; try { v.play(); } catch (e) {} }
  $c("ccap").value = ""; capUI("prev"); $c("capmsg").textContent = CAP.kind == "video" ? "Tap the video to hear the sound" : "Looking good!";
}
window.capRetake = async () => { CAP.blob = null; capUI("live"); try { await copen(); } catch (e) { capClose(); note("Camera problem: " + friendly(e)); } };
window.capClose = () => {
  if (CAP.rec) { CAP.rec.onstop = null; try { CAP.rec.stop(); } catch (e) {} CAP.rec = null; }
  cstop(); cel.style.display = "none"; if (CAP.url) { URL.revokeObjectURL(CAP.url); CAP.url = null; }
  const v = $c("cpv"); v.removeAttribute("src"); $c("cprev").style.pointerEvents = "";
};
window.capSend = async dis => {
  const p = P.find(x => x.id == chat); if (!p || !CAP.blob) return;
  if (CAP.blob.size > 20 * 1024 * 1024) return note("That clip is too large. Try a shorter video.");
  const cap = ($c("ccap").value || "").trim().slice(0, 120), ext = CAP.kind == "photo" ? "jpg" : CAP.mime.includes("webm") ? "webm" : "mp4";
  try {
    $c("capmsg").textContent = "Sending…"; $c("cprev").style.pointerEvents = "none";
    const path = U.id + "/" + p.uid + "/" + Date.now() + "." + ext;
    const up = await sb.storage.from("chat").upload(path, CAP.blob, { contentType: CAP.mime });
    if (up.error) throw up.error;
    const ins = await sb.from("messages").insert({ from_id: U.id, to_id: p.uid, body: (CAP.kind == "photo" ? "📸 " : "🎥 ") + (cap || "Caption"), image_path: path, media_type: CAP.kind, disappear: !!dis });
    if (ins.error) { await sb.storage.from("chat").remove([path]); throw ins.error; }
    capClose(); await sync(); softDraw();
  } catch (e) { $c("cprev").style.pointerEvents = ""; $c("capmsg").textContent = "Looking good!"; note("Could not send: " + (e.message || e) + " (run the latest SQL update in Supabase)"); }
};
const sel = document.createElement("div"); sel.id = "snapv";
sel.innerHTML = `<img id="svi" alt=""><video id="svv" playsinline></video><div id="svc"></div><div id="svt"></div><button class="cb svx" onclick="svClose()">${ic("x", 22)}</button>`;
document.body.appendChild(sel);
let SV = null, svTimer = null;
const findMsg = id => (S.chats[chat] || []).find(m => m.id == id);
window.openSnap = async id => {
  const x = findMsg(id); if (!x || !x.f) return;
  if (x.op) { sb.storage.from("chat").remove([x.path]).then(() => {}); return note("This Caption was already opened."); }
  try {
    const sg = await sb.storage.from("chat").createSignedUrl(x.path, 120);
    if (sg.error || !sg.data) throw new Error("This Caption is no longer available.");
    const r = await sb.from("messages").update({ opened_at: new Date().toISOString() }).eq("id", id).eq("to_id", U.id).is("opened_at", null).select("id");
    if (r.error) throw r.error;
    if (!r.data || !r.data.length) return note("This Caption was already opened.");
    SV = { path: x.path };
    const cap = x.t && !/^(📸|🎥) Caption$/.test(x.t) ? x.t.replace(/^(📸|🎥) /, "") : "";
    $c("svc").textContent = cap; $c("svc").style.display = cap ? "block" : "none";
    sel.style.display = "flex";
    const v = $c("svv"), im = $c("svi");
    if (x.mt == "video") { im.style.display = "none"; v.style.display = "block"; v.controls = false; v.src = sg.data.signedUrl; v.onended = svClose; try { await v.play(); } catch (e) { v.controls = true; } $c("svt").textContent = "Plays once"; }
    else { v.style.display = "none"; im.style.display = "block"; im.src = sg.data.signedUrl; let t = 10; $c("svt").textContent = t + " s"; svTimer = setInterval(() => { t--; $c("svt").textContent = t + " s"; if (t <= 0) svClose(); }, 1000); }
  } catch (e) { note(e.message || String(e)); }
};
window.svClose = async () => {
  if (!SV) { sel.style.display = "none"; return; }
  const s = SV; SV = null; clearInterval(svTimer);
  const v = $c("svv"); try { v.pause(); } catch (e) {} v.removeAttribute("src"); $c("svi").removeAttribute("src"); sel.style.display = "none";
  try { await sb.storage.from("chat").remove([s.path]); } catch (e) {}
  await sync(); softDraw();
};
window.unsend = async id => {
  const x = findMsg(id); if (!x || x.f) return;
  if (!confirm(x.dis && !x.op ? "Unsend this Caption?" : "Delete this from the chat?")) return;
  try { if (x.path) await sb.storage.from("chat").remove([x.path]); const r = await sb.from("messages").delete().eq("id", id); if (r.error) throw r.error; await sync(); softDraw(); }
  catch (e) { note("Could not delete: " + (e.message || e)); }
};
window.saveMedia = async u => {
  try { const r = await fetch(u), b = await r.blob(), ext = b.type.includes("webm") ? "webm" : b.type.includes("mp4") ? "mp4" : "jpg"; const l = document.createElement("a"); l.href = URL.createObjectURL(b); l.download = "lovestory-caption." + ext; l.click(); }
  catch (e) { note("Could not save: " + (e.message || e)); }
};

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
const VER = 24;
const NETFAIL = "Could not connect. Usually the two devices are on different networks and no relay (TURN) server is available. See the details below.";
let cand = { host: 0, srflx: 0, relay: 0 }, iceErr = [];
const outCh = {}; let mc = null, rx = null, pc = null, stream = null, peer = null, pend = [], early = {}, offer = null, timer = null, connAt = 0, caller = false, ringT = null, acked = false, dbWarned = false;
const seen = new Set();
const bcast = (uid, full) => {
  if (!outCh[uid]) outCh[uid] = new Promise((res, rej) => {
    const ch = sb.channel("calls:" + uid);
    ch.subscribe(s => { if (s == "SUBSCRIBED") res(ch); else if (["CHANNEL_ERROR", "TIMED_OUT", "CLOSED"].includes(s)) { delete outCh[uid]; rej(new Error("Realtime " + s)); } });
  });
  return outCh[uid].then(ch => ch.send({ type: "broadcast", event: "signal", payload: full }));
};
async function sendTo(uid, msg) {
  const full = { ...msg, from: U.id, mid: Math.random().toString(36).slice(2) + Date.now().toString(36) };
  const fast = bcast(uid, full).then(() => true, () => false);
  if (!["offer", "answer", "ice", "bye", "ack"].includes(msg.type)) { await fast; return true; }
  const r = await sb.from("call_signals").insert({ from_id: U.id, to_id: uid, kind: msg.type, payload: full });
  if (r.error) { console.warn("call_signals", r.error.message); if (!dbWarned) { dbWarned = true; note("Heads up: the call database is not fully set up (" + r.error.message + "). Run the latest SQL update so calls ring reliably."); } }
  if (r.error && !(await fast)) throw new Error("Could not reach the other person: " + r.error.message + " (run the latest SQL update in Supabase)");
  return true;
}
const sendQ = (u, m) => sendTo(u, m).catch(() => {});
function ingest(m) { if (!m || !m.mid || seen.has(m.mid)) return; seen.add(m.mid); if (seen.size > 600) seen.clear(); onSignal(m).catch(e => console.error("signal", e)); }
let polling = false;
async function pollSignals() {
  if (!U || polling) return; polling = true;
  try {
    const r = await sb.from("call_signals").select("*").eq("to_id", U.id).gte("created_at", new Date(Date.now() - 90000).toISOString()).order("id", { ascending: true });
    if (r.data && r.data.length) { r.data.forEach(x => ingest(x.payload)); await sb.from("call_signals").delete().in("id", r.data.map(x => x.id)); }
  } catch (e) {} finally { polling = false; }
}
(function pollLoop() { pollSignals().finally(() => setTimeout(pollLoop, pc || offer ? 1000 : 3500)); })();
document.addEventListener("visibilitychange", () => { if (!document.hidden) pollSignals(); });
function ringStart() { ringStop(); ding(); ringT = setInterval(() => { if (offer && !pc) ding(); else ringStop(); }, 1800); }
function ringStop() { if (ringT) { clearInterval(ringT); ringT = null; } }
const friendly = e => e.name == "NotAllowedError" ? "camera or microphone is blocked. Allow it in the browser address bar." : e.name == "NotFoundError" ? "no camera or microphone found." : e.message;
const el = document.createElement("div"); el.id = "call";
el.innerHTML = `<video id="rv" autoplay playsinline onclick="this.play()"></video><video id="lv" autoplay playsinline muted></video><div class="cinfo"><div id="cmsg"></div><div id="cdet"></div></div><div id="cbt"></div>`;
document.body.appendChild(el);
const show = (msg, btns) => { el.style.display = "flex"; el.classList.remove("fail"); document.getElementById("cmsg").textContent = msg; document.getElementById("cdet").textContent = ""; document.getElementById("cbt").innerHTML = btns; };
const B = (f, name, cls) => `<button class="cb ${cls || ""}" onclick="${f}()">${ic(name, 26)}</button>`;
const RED = "red", GREEN = "green";
const inCall = `<button class="cb" onclick="toggleMic(this)">${ic("mic", 24)}</button><button class="cb" onclick="toggleCam(this)">${ic("video", 24)}</button>` + B("hangup", "phone", RED);
function arm() { clearTimeout(timer); const mine = pc; timer = setTimeout(() => { if (pc === mine && mine.connectionState != "connected") failCall(NETFAIL); }, 30000); }
async function mkPC() {
  pc = new RTCPeerConnection({ iceServers: await iceServers() });
  const mine = pc;
  cand = { host: 0, srflx: 0, relay: 0 }; iceErr = [];
  pc.onicecandidate = e => { if (e.candidate) { const ty = (/ typ (\w+)/.exec(e.candidate.candidate) || [])[1] || "other"; cand[ty] = (cand[ty] || 0) + 1; if (peer) sendQ(peer.uid, { type: "ice", c: e.candidate.toJSON() }); } };
  pc.onicecandidateerror = e => { if (iceErr.length < 4) iceErr.push((e.errorCode || "") + " " + String(e.url || "").slice(0, 40)); };
  pc.ontrack = e => { const v = document.getElementById("rv"); v.srcObject = e.streams[0]; v.play().catch(() => {}); };
  pc.onconnectionstatechange = () => {
    if (pc !== mine) return;
    const s = pc.connectionState;
    if (s == "connected") { connAt = connAt || Date.now(); clearTimeout(timer); document.getElementById("cmsg").textContent = "Connected with " + un(peer.n) + " 💗"; }
    else if (s == "failed") failCall(NETFAIL);
    else if (s == "disconnected") document.getElementById("cmsg").textContent = "Connection unstable…";
  };
}
async function getMedia() {
  stream = null;
  if (!navigator.mediaDevices) throw new Error("Camera needs a secure (https) page.");
  try { stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true }); }
  catch (e) {
    if (e.name == "NotAllowedError" || e.name == "SecurityError") throw e;
    try { stream = await navigator.mediaDevices.getUserMedia({ audio: true }); }
    catch (e2) { if (e2.name == "NotAllowedError" || e2.name == "SecurityError") throw e2; stream = null; }
  }
  document.getElementById("lv").srcObject = stream;
}
function attachMedia() {
  if (stream) stream.getTracks().forEach(t => pc.addTrack(t, stream));
  if (!stream || !stream.getAudioTracks().length) pc.addTransceiver("audio", { direction: "recvonly" });
  if (!stream || !stream.getVideoTracks().length) pc.addTransceiver("video", { direction: "recvonly" });
}
function end(msg, quiet) {
  clearTimeout(timer); ringStop(); recount();
  if (!quiet && peer && caller && pc && (connAt || msg === undefined || msg === "No answer" || msg === "Call ended")) logCall(peer.uid, connAt);
  if (pc) { pc.onconnectionstatechange = null; pc.close(); pc = null; }
  if (stream) { stream.getTracks().forEach(t => t.stop()); stream = null; }
  pend = []; early = {}; offer = null; peer = null; connAt = 0; caller = false; acked = false;
  document.getElementById("rv").srcObject = null; document.getElementById("lv").srcObject = null;
  if (msg && el.style.display == "flex") { show(msg, ""); setTimeout(() => { if (!pc && !offer) el.style.display = "none"; }, 3500); } else el.style.display = "none";
}
function diag() {
  const st = pc ? "ice=" + pc.iceConnectionState + ", conn=" + pc.connectionState + ", signaling=" + pc.signalingState : "no connection";
  return "v" + VER + " · " + (caller ? "caller" : "callee") + " · " + st + " · candidates: host " + (cand.host || 0) + ", srflx " + (cand.srflx || 0) + ", relay " + (cand.relay || 0) + (iceErr.length ? " · ice errors: " + iceErr.join("; ") : "") + (C.TURN_URL ? " · TURN: your service" : " · TURN: shared public relay");
}
function failInfo(title, text, det) { show(title, B("closeCall", "x", "")); document.getElementById("cdet").textContent = text + (det ? "\n" + det : ""); el.classList.add("fail"); }
function failCall(msg) { const d = diag(); end(undefined, true); failInfo("Call problem", msg, d); }
window.closeCall = () => { el.style.display = "none"; el.classList.remove("fail"); };
window.netTest = async () => {
  if (pc || offer) return;
  show("Testing your connection…", "");
  const c = { host: 0, srflx: 0, relay: 0 }, errs = [];
  try {
    const t = new RTCPeerConnection({ iceServers: await iceServers() });
    t.createDataChannel("x");
    t.onicecandidate = e => { if (e.candidate) { const ty = (/ typ (\w+)/.exec(e.candidate.candidate) || [])[1] || "other"; c[ty] = (c[ty] || 0) + 1; } };
    t.onicecandidateerror = e => { if (errs.length < 4) errs.push((e.errorCode || "") + " " + String(e.url || "").slice(0, 40)); };
    await t.setLocalDescription(await t.createOffer());
    await new Promise(r => { const to = setTimeout(r, 7000); t.addEventListener("icegatheringstatechange", () => { if (t.iceGatheringState === "complete") { clearTimeout(to); r(); } }); });
    t.close();
  } catch (e) { return failInfo("Connection test failed", e.message || String(e)); }
  const sg = await sb.from("call_signals").select("id").limit(1), sgTxt = sg.error ? "Call signalling: ERROR (" + sg.error.message + ") run the latest SQL update" : "Call signalling: OK";
  const verdict = c.relay ? "Good: a relay (TURN) server is reachable, so calls should work between different networks." : c.srflx ? "Partly OK: direct calls work on the same network and many home networks, but no relay (TURN) was found, so calls between different networks (for example mobile data and Wi-Fi) may fail. Add a TURN server (see README)." : "No public address was found. Check your internet connection, VPN or firewall.";
  failInfo("Connection test", verdict, "v" + VER + " · " + sgTxt + " · host " + c.host + ", srflx " + c.srflx + ", relay " + c.relay + (errs.length ? " · errors: " + errs.join("; ") : ""));
};
window.startCall = async () => {
  const p = P.find(x => x.id == chat); if (!p || pc) return;
  peer = p; caller = true; show("Calling " + un(p.n) + "… 💗", B("hangup", "phone", RED));
  try {
    sb.from("call_signals").delete().eq("from_id", U.id).then(() => {});
    await getMedia(); await mkPC(); attachMedia();
    const o = await pc.createOffer(); await pc.setLocalDescription(o);
    await sendTo(p.uid, { type: "offer", sdp: { type: o.type, sdp: o.sdp }, name: S.me.n });
    clearTimeout(timer);
    setTimeout(() => { if (pc && pc.signalingState == "have-local-offer" && !acked) { const cm = document.getElementById("cmsg"); if (cm) cm.textContent = "No sign yet that " + un(p.n) + "’s screen got the call. They need Lovestory open and updated (v" + VER + " or newer). Still trying…"; } }, 8000);
    timer = setTimeout(() => { if (pc && pc.connectionState != "connected" && pc.signalingState == "have-local-offer") { sendQ(p.uid, { type: "bye" }); end("No answer"); } }, 45000);
  } catch (e) { failCall("Could not start the call: " + friendly(e)); }
};
window.acceptCall = async () => {
  const from = peer && peer.uid; clearTimeout(timer); ringStop(); recount();
  try {
    show("Connecting…", inCall); await getMedia(); await mkPC(); attachMedia();
    await pc.setRemoteDescription(offer);
    for (const c of pend) await pc.addIceCandidate(c).catch(() => {}); pend = [];
    const a = await pc.createAnswer(); await pc.setLocalDescription(a);
    await sendTo(from, { type: "answer", sdp: { type: a.type, sdp: a.sdp } });
    arm();
  } catch (e) { if (from) sendQ(from, { type: "bye" }); failCall("Could not join: " + friendly(e)); }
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
  if (m.type == "typing") { const tp = P.find(x => x.uid == m.from); if (tp && chat == tp.id && S.matches.includes(tp.id)) showTyping(tp); return; }
  let p = P.find(x => x.uid == m.from);
  if (!p || !S.matches.includes(p.id)) { await sync(); p = P.find(x => x.uid == m.from); if (!p || !S.matches.includes(p.id)) return; } // only matched people can ring you
  if (m.type == "offer") {
    if (offer && !pc && peer && peer.uid == m.from) { offer = m.sdp; pend = []; sendQ(m.from, { type: "ack" }); return; }
    if (pc || offer) { sendQ(m.from, { type: "bye" }); return; }
    peer = p; offer = m.sdp; pend = early[m.from] || []; early = {};
    show(un(p.n) + " is calling you 💗", B("acceptCall", "video", GREEN) + B("hangup", "phone", RED));
    sendQ(m.from, { type: "ack" });
    addNt("call", "📹 " + un(p.n) + " is calling you", p.uid); ding(); notify("📹 " + un(p.n) + " is calling you", "Open Lovestory to answer.");
    ringStart(); document.title = "📞 Incoming call…";
    clearTimeout(timer); timer = setTimeout(() => { if (!pc && offer) end("Missed call"); }, 45000);
  } else if (m.type == "ack" && pc && peer && peer.uid == m.from) {
    acked = true; const cm = document.getElementById("cmsg"); if (cm && pc.signalingState == "have-local-offer") cm.textContent = "Ringing on " + un(p.n) + "’s screen… 💗";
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
  if (!rx) rx = sb.channel("calls:" + U.id).on("broadcast", { event: "signal" }, ({ payload }) => ingest(payload)).subscribe(s => { if (s != "SUBSCRIBED") console.warn("calls channel", s); });
  if (!mc) mc = sb.channel("msgs:" + U.id)
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, async pl => {
      await sync(); softDraw();
      const m = pl.new;
      if (m && m.to_id == U.id) { const p = P.find(x => x.uid == m.from_id); if (p && (document.hidden || chat != p.id)) { addNt("msg", "New message from " + un(p.n), p.uid); ding(); notify("New message from " + un(p.n), m.media_type ? "Sent you a Caption" : m.image_path ? "Sent you a photo" : m.body); } }
    })
    .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, async () => { await sync(); softDraw(); })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "likes" }, async pl => {
      await sync(); softDraw();
      const l = pl.new;
      if (l && l.to_id == U.id) { const p = P.find(x => x.uid == l.from_id); if (p) { const mt = S.matches.includes(p.id); addNt(mt ? "match" : "like", mt ? "It’s a match with " + un(p.n) + "! 💞" : un(p.n) + " likes you 💗", p.uid); ding(); notify(mt ? "It’s a match! 💞" : "Someone likes you 💗", mt ? "You and " + un(p.n) + " liked each other." : "Open Lovestory to see who."); } }
    })
    .on("postgres_changes", { event: "INSERT", schema: "public", table: "call_signals" }, pl => { const r = pl.new; if (r && r.to_id == U.id) { ingest(r.payload); sb.from("call_signals").delete().eq("id", r.id).then(() => {}); } })
    .subscribe();
}

if (/error_description=/.test(location.hash)) {
  const d = decodeURIComponent(((location.hash.match(/error_description=([^&]+)/) || [])[1] || "").replace(/\+/g, " "));
  AM = { t: /expired|invalid/i.test(d) ? "That confirmation link has expired or was already used. Please log in, or sign up again to get a new link." : d, k: "err" };
  history.replaceState(null, "", location.pathname + location.search);
}
await boot();
})();
