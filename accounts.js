/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — everyone's own diary
   Anyone can make an account (email + password). Signed in, the whole site
   becomes *their* journal: same dramas, their own statuses, scores, episodes,
   picks and write-ups, saved to Supabase where only they can read them.
   Didi's diary stays on GitHub; her take shows on every drama page, and
   one tap flips back to browsing her diary.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const SB_URL = "https://pbamqurelijpasquvmte.supabase.co";                                            /* https://xxxx.supabase.co */
const SB_KEY = "sb_publishable_ki1iJZtkXr4-UXW60RXtTg_XLb2TRpQ";  /* publishable — safe in the page */
if (!SB_URL || !window.supabase) return;

const sb = window.supabase.createClient(SB_URL, SB_KEY, {
  auth:{ flowType:"pkce", persistSession:true, autoRefreshToken:true, detectSessionInUrl:true }
});
window.kpSupabase = sb;
window.kpMode = ()=>mode;
/* whose diary is on screen, for the recap */
window.kpWho = ()=>({ mode, user:!!user, catalog:CATALOG,
  id: mode==="mine" ? user && user.id : mode==="other" ? other.id : null,
  name: mode==="other" ? other.name : "Didi" });
/* drama lookups for everyone: a small function on Supabase that keeps the TMDB key hidden */
window.kpLookup = SB_URL+"/functions/v1/tmdb";

const PF = ["status","scores","myRate","progress","watched","review","pick","touched"];
let user = null, profile = null;
let CATALOG = null;               /* Didi's data.json */
let mode = "didi";                /* "mine" = your own diary, "other" = reading someone else's */
let other = null;                 /* {id, name} of the diary being read */
let synced = new Map();           /* show_id → what the database has */
const isOwner = ()=>!!(gh && gh.token);

STATUS.N = { name:"Not in my diary", cls:"n", color:"transparent", on:"transparent",
             hint:"Not in your diary yet" };

/* ── turning database rows into the site's shows and back ─────── */
function rowToFields(r){
  const o = { status:r.status };
  if (Array.isArray(r.scores) && r.scores.some(x=>x!=null)) o.scores = r.scores.map(x=>x==null?null:+x);
  if (r.my_rate!=null) o.myRate = +r.my_rate;
  if (r.progress) o.progress = r.progress;
  if (r.watched) o.watched = r.watched;
  if (r.review) o.review = r.review;
  if (r.pick) o.pick = true;
  if (r.updated_at) o.touched = String(r.updated_at).slice(0,10);
  return o;
}
/* a drama someone added themselves. Used when saving AND when reading, because
   anyone can open anyone's diary: only plain, expected values get through. */
const HTTPS = /^https:\/\/[^\s'"<>()\\`]+$/, DAY = /^\d{4}(-\d\d){0,2}$/;
function customShow(s){
  const o = {};
  const text = (k, max)=>{ if (typeof s[k]==="string" && s[k].trim()) o[k] = s[k].trim().slice(0, max); };
  const num = (k, max)=>{ const n = Number(s[k]); if (s[k]!=null && s[k]!=="" && n>0 && n<=max) o[k] = n; };
  const names = (list, max)=>Array.isArray(list) ? list.slice(0, max).map(x=>String(x==null?"":x).slice(0,120)) : [];
  text("title",200); text("network",200); text("genres",200); text("summary",4000);
  num("year",2100); num("episodes",9999); num("seasons",200); num("tmdbId",999999999); num("imdb",10);
  if (/^\w{2,12}$/.test(s.country||"")) o.country = s.country;
  if (/^\w{2,12}$/.test(s.kind||"")) o.kind = s.kind;
  if (HTTPS.test(s.poster||"")) o.poster = s.poster;
  if (DAY.test(s.firstAir||"")) o.firstAir = s.firstAir;
  if (DAY.test(s.lastAir||"")) o.lastAir = s.lastAir;
  const cast = names(s.cast, 6), roles = names(s.roles, 6);
  if (cast.length){ o.cast = cast; if (roles.some(Boolean)) o.roles = roles; }
  const crew = (Array.isArray(s.crew) ? s.crew : []).slice(0,5).filter(c=>c && c.name)
    .map(c=>({name:String(c.name).slice(0,120), job:String(c.job||"").slice(0,60)}));
  if (crew.length) o.crew = crew;
  const faces = {};
  Object.entries(s.faces||{}).slice(0,12).forEach(([n,p])=>{ if (/^\/[\w.-]+$/.test(p)) faces[n.slice(0,120)] = p; });
  if (Object.keys(faces).length) o.faces = faces;
  const vids = (Array.isArray(s.videos) ? s.videos : []).slice(0,3).filter(v=>v && ytId(v.url))
    .map(v=>({url:"https://www.youtube.com/watch?v="+ytId(v.url), title:String(v.title||"Trailer").slice(0,200)}));
  if (vids.length) o.videos = vids;
  return o;
}
function toRow(s){
  const sc = Array.isArray(s.scores) ? [0,1,2,3,4].map(i=>typeof s.scores[i]==="number" ? s.scores[i] : null) : null;
  return {
    user_id:user.id, show_id:s.id, status:s.status,
    scores: sc && sc.some(x=>x!=null) ? sc : null,
    my_rate: typeof s.myRate==="number" ? s.myRate : null,
    progress: s.progress || null,
    watched: s.watched ? String(s.watched) : null,
    review: (s.review||"").trim() || null,
    pick: !!s.pick,
    show: s.custom ? customShow(s) : null
  };
}
const keyOf = s=>JSON.stringify(toRow(s));

function buildMine(rows, readOnly){
  const byId = new Map(rows.map(r=>[r.show_id, r]));
  const shows = CATALOG.shows.map(c=>{
    const s = Object.assign({}, c);
    s.didi = { status:c.status, scores:c.scores, myRate:c.myRate, review:c.review, pick:c.pick, watched:c.watched };
    PF.concat(["comment"]).forEach(k=>delete s[k]);
    const r = byId.get(c.id);
    if (r) Object.assign(s, rowToFields(r)); else s.status = "N";
    return s;
  });
  const known = new Set(CATALOG.shows.map(c=>c.id));
  const people = Object.assign({}, CATALOG.people);
  rows.filter(r=>!known.has(r.show_id) && r.show).forEach(r=>{
    const own = customShow(r.show);
    Object.entries(own.faces||{}).forEach(([n,p])=>{ if (!people[n] || !people[n].p) people[n] = Object.assign({}, people[n], {p}); });
    shows.unshift(Object.assign({id:r.show_id, custom:true, title:"Untitled"}, own, rowToFields(r)));
  });
  if (!readOnly){
    synced = new Map();
    shows.forEach(s=>{ if (s.status!=="N") synced.set(s.id, keyOf(s)); });
  }
  return Object.assign({}, CATALOG, {shows, people, scratch:[]});
}

/* ── switching between Didi's diary and yours ─────────────────── */
async function enterMine(){
  if (!user || isOwner()) return;
  const { data, error } = await sb.from("diary").select("*").eq("user_id", user.id);
  if (error){ toast("Couldn't load your diary: "+error.message); return; }
  if (!CATALOG) CATALOG = DATA;
  DATA = buildMine(data||[]);
  mode = "mine"; other = null; setUrlDiary(null);
  document.body.classList.add("user"); document.body.classList.remove("user-didi","user-other");
  setEdit(true);
  if (window.kp_merged) window.kp_merged();
  repaint();
}
/* someone else's diary: everyone can read it, nobody but them can change it */
async function showOther(id, name){
  if (user && id===user.id) return enterMine();
  if (mode==="mine") await flush();
  const { data, error } = await sb.from("diary").select("*").eq("user_id", id);
  if (error){ toast("Couldn't open that diary: "+error.message); return; }
  if (!name){
    const p = await sb.from("profiles").select("display_name").eq("id", id).maybeSingle();
    name = (p.data && p.data.display_name) || "Someone";
  }
  if (!CATALOG) CATALOG = DATA;
  DATA = buildMine(data||[], true);
  mode = "other"; other = {id, name};
  document.body.classList.remove("user","user-didi"); document.body.classList.add("user-other");
  setEdit(false);
  setUrlDiary(id);
  repaint();
  toast("Reading "+name+"'s diary");
}
function setUrlDiary(id){
  const u = new URL(location.href);
  if (id) u.searchParams.set("diary", id); else u.searchParams.delete("diary");
  history.replaceState(null, "", u.pathname + u.search + u.hash);
}
async function showDidi(){
  if (mode==="mine") await flush();
  if (CATALOG) DATA = CATALOG;
  mode = "didi"; other = null; setUrlDiary(null);
  document.body.classList.remove("user","user-other");
  document.body.classList.toggle("user-didi", !!user);
  setEdit(isOwner());
  repaint();
}
function repaint(){
  renderChrome();
  if (openId){ if (get(openId)) renderReader(); else closeShow(); }
  else renderView();
  renderAcct();
}

/* ── saving: only what changed, a moment after you stop ───────── */
const _markDirty = markDirty;
markDirty = function(){
  if (mode!=="mine") return _markDirty();
  editRev++;
  hook("dirty", JSON.stringify(DATA));
};
let syncTimer = null, syncing = null;
const _dirty = window.kp_dirty;
window.kp_dirty = function(snap){
  if (_dirty) _dirty(snap);
  if (mode!=="mine") return;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(flush, 1400);
  say("Saving…");
};
async function flush(){
  clearTimeout(syncTimer);
  if (mode!=="mine" || !user) return;
  if (syncing) { await syncing; }
  syncing = (async ()=>{
    const ups = [], dels = [], ids = new Set();
    DATA.shows.forEach(s=>{
      ids.add(s.id);
      const inDiary = s.status && s.status!=="N";
      const k = inDiary ? keyOf(s) : null, prev = synced.get(s.id) ?? null;
      if (k===prev) return;
      if (inDiary) ups.push(s); else if (prev!==null) dels.push(s.id);
    });
    synced.forEach((v,id)=>{ if (!ids.has(id)) dels.push(id); });
    if (!ups.length && !dels.length){ say(""); return; }
    try {
      if (ups.length){
        const { error } = await sb.from("diary").upsert(ups.map(s=>Object.assign(toRow(s), {updated_at:new Date().toISOString()})));
        if (error) throw error;
        ups.forEach(s=>synced.set(s.id, keyOf(s)));
      }
      if (dels.length){
        const { error } = await sb.from("diary").delete().eq("user_id", user.id).in("show_id", dels);
        if (error) throw error;
        dels.forEach(id=>synced.delete(id));
      }
      say("Saved to your diary ✓", 5000);
    } catch(e){
      say("Couldn't save — trying again soon");
      syncTimer = setTimeout(flush, 15000);
    }
  })();
  await syncing; syncing = null;
}
document.addEventListener("visibilitychange", ()=>{ if (document.visibilityState==="hidden") flush(); });

function say(msg, hideAfter){
  const bar = $("#saveBar"); if (!bar || mode!=="mine") return;
  $("#saveCount").textContent = msg;
  $("#saveBtn").hidden = true; $("#discardBtn").hidden = true;
  $("#undoBtn").hidden = !msg;
  bar.dataset.st = /✓/.test(msg) ? "saved" : /Couldn't/.test(msg) ? "failed" : "saving";
  bar.classList.toggle("on", !!msg);
  clearTimeout(say.t);
  if (hideAfter) say.t = setTimeout(()=>bar.classList.remove("on"), hideAfter);
}
const _usb = updateSaveBar;
updateSaveBar = function(){ if (mode!=="mine") return _usb(); };

/* ── pieces of the page that change for a signed-in reader ────── */
const _renderChrome = renderChrome;
renderChrome = function(){
  _renderChrome();
  if (mode==="mine" || mode==="other"){
    const who = mode==="mine" ? "my" : esc(other.name)+"'s";
    const pl = $("#statBand .band-link[data-stat=picks]");
    if (pl){ pl.textContent = pl.textContent.replace("picks","of "+who+" picks"); pl.title = "Show "+who+" picks"; }
    const pc = $("#pickChip"); if (pc) pc.textContent = "★ "+(mode==="mine"?"My":esc(other.name)+"'s")+" picks";
    const band = $("#statBand");
    if (band && mode==="other") band.insertAdjacentHTML("afterbegin",
      `<div class="reading-note">You're reading <b>${esc(other.name)}</b>'s diary · <button type="button" class="linkish" data-acct="${user?"mine":"didi"}">back to ${user?"mine":"Didi's"}</button></div>`);
  } else {
    const pc = $("#pickChip"); if (pc) pc.textContent = "★ Didi's Picks";
  }
};

const _renderReader = renderReader;
renderReader = function(){
  _renderReader.apply(this, arguments);
  if ((mode!=="mine" && mode!=="other") || !openId) return;
  const s = get(openId); if (!s) return;
  /* only your own bits are editable; the drama's details are Didi's */
  if (mode==="mine") $$('#reader [data-edit]').forEach(el=>{ if (el.dataset.edit!=="review") el.setAttribute("contenteditable","false"); });
  const st = mode==="mine" && $("#f-status");
  if (st && !st.querySelector('option[value="N"]'))
    st.insertAdjacentHTML("beforeend", `<option value="N"${s.status==="N"?" selected":""}>Not in my diary — take it out</option>`);
  /* Didi's take */
  const d = s.didi, body = $("#artBody");
  if (d && body && (d.review || avgOf(d.scores)!=null || d.myRate!=null)){
    const sc = avgOf(d.scores) ?? d.myRate;
    const rv = (d.review||"").trim();
    body.insertAdjacentHTML("afterbegin", `<section class="sec didi-take">
      <div class="sec-h"><h2>${d.pick?"★ ":""}Didi's take</h2><div class="rule"></div>
        ${sc!=null?`<span class="label">${sc} / 5</span>`:""}</div>
      ${rv ? `<div class="prose">${rv.split(/\n{2,}/).map(p=>"<p>"+esc(p).replace(/\n/g,"<br>")+"</p>").join("")}</div>`
           : `<p class="fine">${esc(STATUS[d.status]?STATUS[d.status].name:"")} — no write-up yet.</p>`}
    </section>`);
  }
};

/* the "+ Add a show" button on the home page, for everyone */
window.kpAddShow = async function(){
  if (window.kpFind) window.kpFind(); else window.kpAddByHand();
};
/* just the name, for a drama the search can't find */
window.kpAddByHand = async function(name){
  if (!(await window.kpReady())) return;
  if (isOwner()) window.kpOwnerAdd(name); else addOwn(name);
};
/* go to the diary this person can add to; false if they need to sign in first */
window.kpReady = async function(){
  if (isOwner()){ if (mode!=="didi") await showDidi(); return true; }
  if (!user){ toast("Start your own diary first (it's free), then add any drama"); openAuth("in"); return false; }
  if (mode!=="mine") await enterMine();
  return mode==="mine";
};

/* a blank watchlist entry for whoever is adding it, or null if they can't add here */
window.kpNewShow = function(title){
  const own = mode==="mine";
  if (!own && !(isOwner() && mode==="didi")){
    if (!user && !isOwner()){ toast("Start your own diary first (it's free), then add any drama"); openAuth("in"); }
    else toast("Switch to your own diary first, then add it there");
    return null;
  }
  const base = (own?"u-":"")+slugify(title);
  let id = base, n = 1;
  while (get(id)) { n++; id = base+"-"+n; }
  return Object.assign({ id, title, status:"L" }, own ? {custom:true} : {});
};

/* adding a drama that isn't on Didi's list */
async function addOwn(name){
  const t = name || prompt("What's the drama called?"); if (!t || !t.trim()) return;
  const yr = parseInt(prompt("What year did it come out? (leave empty if you're not sure)")||"",10);
  const show = window.kpNewShow(t.trim()); if (!show) return;
  if (yr>1900) show.year = yr;
  show.touched = new Date().toISOString().slice(0,10);
  DATA.shows.unshift(show);
  markDirty(); renderChrome(); go("show/"+show.id);
  toast(show.title+" added — looking up its details…");
  /* the drama is already saved; the poster, story and cast are a bonus */
  try {
    const r = await window.KP.fetchOne(show, true);
    if (r.status==="filled" && openId===show.id) renderReader();
  } catch(e){ toast("Added. "+e.message); }
}

/* ── the account button + sign-in sheet ───────────────────────── */
function renderAcct(){
  let box = $("#acctBox");
  if (!box){
    box = document.createElement("div"); box.id = "acctBox"; box.className = "acct";
    const corner = $(".mast-corner"); if (!corner) return;
    corner.insertBefore(box, corner.firstChild);
  }
  const people = `<button type="button" class="acct-add" data-acct="people" aria-pressed="${mode==="other"}">${mode==="other"?esc(other.name)+"'s diary":"Everyone's diaries"}</button>`;
  if (isOwner()){ box.innerHTML = people + (mode==="other"?`<button type="button" class="acct-add" data-acct="didi">Back to mine</button>`:""); return; }
  if (!user){
    box.innerHTML = people + (mode==="other"?`<button type="button" class="acct-add" data-acct="didi">Didi's diary</button>`:"") +
      `<button type="button" class="studiobtn acct-btn" data-acct="in">Start your own diary</button>`;
    return;
  }
  const name = esc((profile && profile.display_name) || user.email.split("@")[0]);
  box.innerHTML = people + `<div class="acct-switch" role="group" aria-label="Whose diary">
      <button type="button" data-acct="mine" aria-pressed="${mode==="mine"}">My diary</button>
      <button type="button" data-acct="didi" aria-pressed="${mode==="didi"}">Didi's</button></div>
    <button type="button" class="acct-me" data-acct="menu" title="${esc(user.email)}">${name} ▾</button>`;
}
document.addEventListener("click", async e=>{
  const b = e.target.closest && e.target.closest("[data-acct]"); if (!b) return;
  const a = b.dataset.acct;
  if (a==="in") openAuth("in");
  if (a==="mine") enterMine();
  if (a==="didi") showDidi();
  if (a==="add") addOwn();
  if (a==="people") openPeople();
  if (a==="read") { const el = $("#peopleSheet"); if (el) el.classList.remove("on"); showOther(b.dataset.id, b.dataset.name); }
  if (a==="menu"){
    const what = prompt(`Signed in as ${user.email}\n\nType a new display name to change it, or type  logout  to sign out.`,
      (profile && profile.display_name) || "");
    if (what==null) return;
    if (what.trim().toLowerCase()==="logout"){ await flush(); await sb.auth.signOut(); return; }
    if (what.trim()){
      const { error } = await sb.from("profiles").update({display_name:what.trim().slice(0,40)}).eq("id", user.id);
      if (!error){ profile = Object.assign(profile||{}, {display_name:what.trim().slice(0,40)}); renderAcct(); toast("Name saved"); }
    }
  }
});

function openAuth(tab){
  let el = $("#authSheet");
  if (!el){
    el = document.createElement("div");
    el.className = "sheet"; el.id = "authSheet"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true");
    document.body.appendChild(el);
    el.addEventListener("click", e=>{ if (e.target===el) el.classList.remove("on"); });
  }
  const T = { in:"Sign in", up:"Make your diary", reset:"Forgot your password", newpw:"Choose a new password" }[tab];
  el.innerHTML = `<div class="sheet-card auth-card">
    <div class="sec-h"><h2>${T}</h2><div class="rule"></div>
      <button class="x big" type="button" data-ax aria-label="Close">×</button></div>
    ${tab==="up"?`<p class="fine">Your own K-drama diary inside K·point: log what you've watched, what you're on,
      what's next, score them and write your own take. Only you can see it.</p>`:""}
    ${tab==="up"?`<label class="field"><span class="label">Your name</span><input id="auName" autocomplete="nickname" maxlength="40"></label>`:""}
    ${tab!=="newpw"?`<label class="field"><span class="label">Email</span><input id="auEmail" type="email" autocomplete="email"></label>`:""}
    ${tab!=="reset"?`<label class="field"><span class="label">${tab==="newpw"?"New password":"Password"}</span>
      <input id="auPw" type="password" autocomplete="${tab==="in"?"current-password":"new-password"}" minlength="8"></label>`:""}
    <div class="row" style="margin-top:16px"><button class="btn solid" type="button" id="auGo">${
      {in:"Sign in", up:"Create my diary", reset:"Email me a link", newpw:"Save password"}[tab]}</button></div>
    <p class="fine" id="auSay"></p>
    <p class="fine auth-links">${
      tab==="in" ? `New here? <button type="button" class="linkish" data-at="up">Make your own diary</button> ·
                    <button type="button" class="linkish" data-at="reset">Forgot password?</button>`
      : tab==="up" ? `Already have one? <button type="button" class="linkish" data-at="in">Sign in</button>`
      : tab==="reset" ? `<button type="button" class="linkish" data-at="in">Back to sign in</button>` : ""}</p></div>`;
  const sayA = m=>{ $("#auSay").textContent = m; };
  el.querySelector("[data-ax]").onclick = ()=>el.classList.remove("on");
  el.querySelectorAll("[data-at]").forEach(x=>x.onclick = ()=>openAuth(x.dataset.at));
  const back = location.origin + location.pathname;
  const go = async ()=>{
    const email = ($("#auEmail")||{}).value, pw = ($("#auPw")||{}).value;
    try {
      if (tab==="in"){
        sayA("Signing in…");
        const { error } = await sb.auth.signInWithPassword({ email:email.trim(), password:pw });
        if (error) throw error;
        el.classList.remove("on");
      }
      if (tab==="up"){
        if ((pw||"").length < 8) return sayA("Pick a password with at least 8 characters.");
        sayA("Creating your diary…");
        const { data, error } = await sb.auth.signUp({ email:email.trim(), password:pw,
          options:{ data:{ name:($("#auName").value||"").trim() }, emailRedirectTo: back } });
        if (error) throw error;
        if (data.session) el.classList.remove("on");
        else sayA("Almost there — check your email and tap the link to confirm. Then come back and sign in.");
      }
      if (tab==="reset"){
        const { error } = await sb.auth.resetPasswordForEmail(email.trim(), { redirectTo: back });
        if (error) throw error;
        sayA("Sent — check your email for the link.");
      }
      if (tab==="newpw"){
        if ((pw||"").length < 8) return sayA("At least 8 characters, please.");
        const { error } = await sb.auth.updateUser({ password:pw });
        if (error) throw error;
        el.classList.remove("on"); toast("Password changed");
      }
    } catch(err){
      sayA(/Invalid login/i.test(err.message) ? "That email and password don't match."
         : /not confirmed/i.test(err.message) ? "Confirm your email first — the link is in your inbox."
         : /already registered/i.test(err.message) ? "There's already a diary with that email — sign in instead."
         : err.message);
    }
  };
  $("#auGo").onclick = go;
  el.querySelectorAll("input").forEach(i=>i.addEventListener("keydown", e=>{ if (e.key==="Enter") go(); }));
  el.classList.add("on");
  setTimeout(()=>{ const f = el.querySelector("input"); if (f) f.focus(); }, 30);
}
window.kpAuth = openAuth;

async function openPeople(){
  let el = $("#peopleSheet");
  if (!el){
    el = document.createElement("div");
    el.className = "sheet"; el.id = "peopleSheet"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true");
    document.body.appendChild(el);
    el.addEventListener("click", e=>{ if (e.target===el || (e.target.closest && e.target.closest("[data-px]"))) el.classList.remove("on"); });
  }
  el.innerHTML = `<div class="sheet-card"><div class="sec-h"><h2>Everyone's diaries</h2><div class="rule"></div>
    <button class="x big" type="button" data-px aria-label="Close">×</button></div><p class="fine">Loading…</p></div>`;
  el.classList.add("on");
  const [pr, dr] = await Promise.all([
    sb.from("profiles").select("id,display_name,created_at").order("created_at"),
    sb.from("diary").select("user_id,status")
  ]);
  const count = {}, watched = {};
  (dr.data||[]).forEach(r=>{ count[r.user_id] = (count[r.user_id]||0)+1; if (r.status==="W") watched[r.user_id] = (watched[r.user_id]||0)+1; });
  const people = (pr.data||[]).sort((a,b)=>(count[b.id]||0)-(count[a.id]||0));
  el.querySelector(".sheet-card").innerHTML = `<div class="sec-h"><h2>Everyone's diaries</h2><div class="rule"></div>
    <button class="x big" type="button" data-px aria-label="Close">×</button></div>
    <p class="fine">Anyone can read these. Only the owner of a diary can change it.</p>
    <div class="people-list">
      <button type="button" class="person-row" data-acct="didi" data-px><b>Didi</b><span>${CATALOG?CATALOG.shows.length:""} dramas · the original</span></button>
      ${people.map(p=>`<button type="button" class="person-row" data-acct="read" data-id="${esc(p.id)}" data-name="${esc(p.display_name||"Someone")}">
        <b>${esc(p.display_name||"Someone")}${user&&p.id===user.id?" (you)":""}</b>
        <span>${count[p.id] ? `${count[p.id]} drama${count[p.id]===1?"":"s"} · ${watched[p.id]||0} watched` : "just joined"}</span></button>`).join("")}
    </div>
    ${people.length?"":`<p class="fine">Nobody else has joined yet.</p>`}`;
}

/* ── start-up ─────────────────────────────────────────────────── */
async function loadProfile(){
  const { data } = await sb.from("profiles").select("*").eq("id", user.id).maybeSingle();
  profile = data || null;
}
async function signedIn(u){
  const fresh = !user;
  user = u;
  await loadProfile().catch(()=>{});
  renderAcct();
  if (fresh && !isOwner()){
    await enterMine();
    toast("Welcome"+(profile && profile.display_name ? ", "+profile.display_name : "")+" — this is your diary now");
  }
}
const _booted = window.kp_booted;
window.kp_booted = async function(){
  if (_booted) _booted();
  CATALOG = DATA;
  renderAcct();
  /* the address bar after an email link: ?code=… — swap it for a session, then tidy the URL */
  const q = new URLSearchParams(location.search);
  if (q.get("error_description")) toast(q.get("error_description"));
  const { data } = await sb.auth.getSession();
  if (q.has("code") || q.has("error_description"))
    history.replaceState(null, "", location.pathname + location.hash);
  if (data && data.session) await signedIn(data.session.user);
  const want = new URLSearchParams(location.search).get("diary");
  if (want && (!user || want!==user.id)) await showOther(want);
  sb.auth.onAuthStateChange((ev, session)=>{
    if (ev==="PASSWORD_RECOVERY"){ openAuth("newpw"); return; }
    if (ev==="SIGNED_IN" && session && (!user || user.id!==session.user.id)){ user = null; signedIn(session.user); }
    if (ev==="SIGNED_OUT"){ user = null; profile = null; showDidi(); toast("Signed out"); }
  });
};

})();
