/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — everyone's own diary
   Anyone can make an account (email + password). Signed in, the whole site
   becomes *their* journal: same dramas, their own statuses, scores, episodes,
   picks and write-ups, saved to Supabase where only they can read them.
   Didi's diary stays on GitHub; her take shows on every drama page, and
   one tap flips back to browsing her diary.
   Admins sign in the same way and edit Didi's journal itself, on any device.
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

const PF = ["status","scores","myRate","progress","watched","review","pick","touched","due","why"];
let user = null, profile = null;
let CATALOG = null;               /* Didi's data.json */
let mode = "didi";                /* "mine" = your own diary, "other" = reading someone else's */
let other = null;                 /* {id, name} of the diary being read */
let synced = new Map();           /* show_id → what the database has */
/* can this browser change Didi's journal right now? */
const isOwner = ()=>!!(gh && gh.token);
let role = null;                  /* "owner" / "admin" when this account may edit Didi's journal */

/* ── admins ───────────────────────────────────────────────────────
   An admin signs in with an email, so there is no GitHub token in the browser.
   Saves go to a small Supabase function (supabase/functions/journal) that checks
   the admins table and holds the token itself. gh.token is only a marker here, and
   it is switched off whenever a personal diary is on screen, so nothing from a
   personal diary can ever be written into Didi's. */
const SITE_REPO = { owner:"Shahd-M-Elkilany", repo:"didis-k-point", branch:"main" };
function power(on){
  if (on && role && !isOwner()) gh = Object.assign({token:"account", account:true}, SITE_REPO);
  else if (!on && gh.account) gh = { owner:"", repo:"", branch:"main", token:"" };
  document.body.classList.toggle("acct-admin", !!gh.account);
}
window.kpAccountFetch = async function(path, opts){
  const { data } = await sb.auth.getSession();      /* renews itself when it has run out */
  if (!data || !data.session){ const e = new Error("You're signed out — sign in again to save"); e.status = 401; throw e; }
  const r = await fetch(SB_URL+"/functions/v1/journal/"+path, Object.assign({}, opts, {
    headers: Object.assign({}, opts.headers, { Authorization:"Bearer "+data.session.access_token, apikey:SB_KEY }) }));
  if (r.status===503){
    const j = await r.json().catch(()=>({}));
    const e = new Error(j.message || "The site can't reach GitHub right now"); e.status = 503; e.siteKey = j.code==="site_key";
    throw e;
  }
  return r;
};
async function loadRole(){
  role = null;
  for (let i=0; i<2; i++){
    const { data, error } = await sb.from("admins").select("role").eq("user_id", user.id);
    if (!error){ role = (data && data[0] && data[0].role) || null; return; }
    if (/^(PGRST205|42P01|42501)$/.test(error.code||"")) return;      /* admins not set up yet */
    await sleep(800);
  }
}
let paused = false;               /* an admin has paused this account: reading only */
async function loadPaused(){
  const { data } = await sb.rpc("paused_ids");
  paused = Array.isArray(data) && data.includes(user.id);
}
/* pick up edits this device hadn't managed to save last time */
function restoreDraft(){
  if (Object.keys(pending).some(p=>!pending[p].done)) dirty = true;
  try {
    const d = JSON.parse(localStorage.getItem(DRAFT_KEY)||"null"), b = JSON.parse(localStorage.getItem(DRAFT_KEY+".base")||"null");
    if (dirty && !d) return;
    if (!d || !b || !Array.isArray(d.shows) || !d.shows.length || !Array.isArray(b.shows)) return;
    const now = JSON.stringify(DATA), merged = mergeData(b, d, JSON.parse(now));
    if (JSON.stringify(merged)===now) return;
    DATA = merged; dirty = true;
    toast("Unsaved changes from last time were restored");
  } catch(e){}
}
async function becomeAdmin(){
  power(true);
  if (!isOwner()) return;
  document.body.classList.add("user-didi");
  restoreDraft();
  hook("owner");
  renderAcct();
}
/* before another diary goes on screen: finish saving Didi's, and remember its newest version */
async function leaveDidi(){
  if (mode!=="didi") return true;
  if (isOwner()){
    for (let i=0; i<60 && saving; i++) await sleep(250);
    if (dirty) await saveAll(true);
    if (dirty || saving){ toast("Still saving Didi's journal — try again in a moment"); return false; }
    CATALOG = DATA;
  } else {
    CATALOG = dirty ? JSON.parse(BASE) : DATA;       /* unsaved admin edits stay in the draft, not on screen */
    dirty = false;
  }
  power(false);
  return true;
}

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
  /* the database has no status of its own for "Excited for": it is a watchlist row with a note in `show` */
  const ex = r.status==="L" && r.show && r.show.excited;
  if (ex && typeof ex==="object"){
    o.status = "E";
    if (/^\d{4}(-(0[1-9]|1[0-2]))?$/.test(ex.due||"")) o.due = ex.due;
    if (typeof ex.why==="string" && ex.why.trim()) o.why = ex.why.trim().slice(0,280);
  }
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
  const cast = names(s.cast, 15), roles = names(s.roles, 15);
  if (cast.length){ o.cast = cast; if (roles.some(Boolean)) o.roles = roles; }
  if (s.castFull===true) o.castFull = true;
  const crew = (Array.isArray(s.crew) ? s.crew : []).slice(0,5).filter(c=>c && c.name)
    .map(c=>({name:String(c.name).slice(0,120), job:String(c.job||"").slice(0,60)}));
  if (crew.length) o.crew = crew;
  const faces = {};
  Object.entries(s.faces||{}).slice(0,20).forEach(([n,p])=>{ if (/^\/[\w.-]+$/.test(p)) faces[n.slice(0,120)] = p; });
  if (Object.keys(faces).length) o.faces = faces;
  const vids = (Array.isArray(s.videos) ? s.videos : []).slice(0,3).filter(v=>v && ytId(v.url))
    .map(v=>({url:"https://www.youtube.com/watch?v="+ytId(v.url), title:String(v.title||"Trailer").slice(0,200)}));
  if (vids.length) o.videos = vids;
  return o;
}
function toRow(s){
  const sc = Array.isArray(s.scores) ? [0,1,2,3,4].map(i=>typeof s.scores[i]==="number" ? s.scores[i] : null) : null;
  let show = s.custom ? customShow(s) : null;
  if (s.status==="E") show = Object.assign(show||{}, {excited:{due:s.due||"", why:(s.why||"").slice(0,280)}});
  return {
    user_id:user.id, show_id:s.id, status:s.status==="E" ? "L" : s.status,
    scores: sc && sc.some(x=>x!=null) ? sc : null,
    my_rate: typeof s.myRate==="number" ? s.myRate : null,
    progress: s.progress || null,
    watched: s.watched ? String(s.watched) : null,
    review: (s.review||"").trim() || null,
    pick: !!s.pick,
    show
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
  rows.filter(r=>!known.has(r.show_id) && r.show && r.show.title).forEach(r=>{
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
  if (!user || (isOwner() && !gh.account)) return;
  const { data, error } = await sb.from("diary").select("*").eq("user_id", user.id);
  if (error){ toast("Couldn't load your diary: "+error.message); return; }
  if (!(await leaveDidi())) return;
  DATA = buildMine(data||[]);
  mode = "mine"; other = null; setUrlDiary(null);
  document.body.classList.add("user"); document.body.classList.remove("user-didi","user-other");
  setEdit(!paused);
  hook("switched");
  repaint();
}
/* someone else's diary: everyone can read it, nobody but them can change it */
async function showOther(id, name){
  if (user && id===user.id) return role==="owner" ? showDidi() : enterMine();
  if (mode==="mine") await flush();
  const { data, error } = await sb.from("diary").select("*").eq("user_id", id);
  if (error){ toast("Couldn't open that diary: "+error.message); return; }
  if (!name){
    const p = await sb.from("profiles").select("display_name").eq("id", id).maybeSingle();
    name = (p.data && p.data.display_name) || "Someone";
  }
  if (!(await leaveDidi())) return;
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
  const was = mode;
  if (was!=="didi" && CATALOG) DATA = CATALOG;
  mode = "didi"; other = null; setUrlDiary(null);
  document.body.classList.remove("user","user-other");
  document.body.classList.toggle("user-didi", !!user);
  power(true);
  setEdit(isOwner());
  if (was!=="didi") hook("switched");
  repaint();
  if (was!=="didi" && gh.account) hook("owner");      /* fetches the newest journal */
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
  if (mode==="other") return;                        /* someone else's diary is never ours to save */
  if (mode!=="mine") return _markDirty();
  if (paused) return toast("Your account is paused, so changes aren't saved");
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
  if (mode!=="mine" || !user || paused) return;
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
      if (e.code==="42501"){                          /* refused by the database: paused while the page was open? */
        await loadPaused().catch(()=>{});
        if (paused){ say(""); setTimeout(enterMine, 0); return; }
      }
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
    if (band && mode==="mine" && paused) band.insertAdjacentHTML("afterbegin",
      `<div class="reading-note">Your account is paused. Your diary is safe, but you can't change it right now.</div>`);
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
  const del = mode==="mine" && $("#delBtn");
  if (del){ del.textContent = window.kp_removeLabel(s); del.style.display = del.textContent ? "" : "none"; }
  /* Didi's take */
  const d = s.didi, body = $("#artBody"), first = body && body.firstElementChild;
  if (d && body && (d.review || avgOf(d.scores)!=null || d.myRate!=null)){
    const sc = avgOf(d.scores) ?? d.myRate;
    const rv = (d.review||"").trim();
    first.insertAdjacentHTML("afterend", `<section class="sec didi-take">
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
  if (isOwner() || role==="owner"){ if (mode!=="didi") await showDidi(); return isOwner(); }
  if (!user){ toast("Start your own diary first (it's free), then add any drama"); openAuth("in"); return false; }
  if (paused){ toast("Your account is paused, so you can't add dramas right now"); return false; }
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
  const name = user ? esc((profile && profile.display_name) || user.email.split("@")[0]) : "";
  const me = user ? `<button type="button" class="acct-me" data-acct="menu" title="${esc(user.email)}">${name} ▾</button>
    <button type="button" class="acct-add" data-acct="out">Sign out</button>` : "";
  /* Didi herself: the site's journal is her diary, so there is nothing to switch between */
  if (role==="owner" || (isOwner() && !gh.account)){
    box.innerHTML = people + (mode!=="didi"?`<button type="button" class="acct-add" data-acct="didi">Back to mine</button>`:"") +
      (me || `<button type="button" class="acct-add" data-acct="in">Sign in</button>`);
    return;
  }
  if (!user){
    box.innerHTML = people + (mode==="other"?`<button type="button" class="acct-add" data-acct="didi">Didi's diary</button>`:"") +
      `<button type="button" class="acct-add" data-acct="in">Sign in</button>
      <button type="button" class="studiobtn acct-btn" data-acct="up">Start your own diary</button>`;
    return;
  }
  box.innerHTML = people + `<div class="acct-switch" role="group" aria-label="Whose diary">
      <button type="button" data-acct="mine" aria-pressed="${mode==="mine"}">My diary</button>
      <button type="button" data-acct="didi" aria-pressed="${mode==="didi"}">Didi's</button></div>
    ${me}`;
}
document.addEventListener("click", async e=>{
  const b = e.target.closest && e.target.closest("[data-acct]"); if (!b) return;
  const a = b.dataset.acct;
  if (a==="in") openAuth("in");
  if (a==="up") openAuth("up");
  if (a==="out") signOut();
  if (a==="mine") enterMine();
  if (a==="didi") showDidi();
  if (a==="add") addOwn();
  if (a==="people") openPeople();
  if (a==="read") { const el = $("#peopleSheet"); if (el) el.classList.remove("on"); showOther(b.dataset.id, b.dataset.name); }
  if (a==="menu") openMe();
});

async function signOut(){
  if (mode==="mine") await flush();
  if (gh.account && !(await leaveDidi())) return;
  const keyHere = isOwner();                         /* a browser with its own GitHub key edits without an account */
  await sb.auth.signOut({scope:"local"});            /* only here — your other devices stay signed in */
  if (keyHere) toast("Signed out. This browser still has your GitHub key, so it can still edit");
}

/* ── your account: name, sign out, and (for the owner) who else is an admin ── */
function openMe(){
  let el = $("#meSheet");
  if (!el){
    el = document.createElement("div");
    el.className = "sheet"; el.id = "meSheet"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true");
    document.body.appendChild(el);
    el.addEventListener("click", e=>{ if (e.target===el) el.classList.remove("on"); });
  }
  const tokenHere = isOwner() && !gh.account;
  el.innerHTML = `<div class="sheet-card auth-card">
    <div class="sec-h"><h2>Your account</h2><div class="rule"></div>
      <button class="x big" type="button" data-mx aria-label="Close">×</button></div>
    <p class="fine">Signed in as <b>${esc(user.email)}</b>.${
      role==="owner" ? " This is the owner's account: it can edit the whole journal and choose the admins."
      : role ? " You're an admin: open Didi's diary and you can edit it. Your own diary stays yours." : ""}</p>
    <label class="field"><span class="label">Display name</span><input id="meName" maxlength="40" autocomplete="nickname" value="${esc((profile && profile.display_name)||"")}"></label>
    <div class="row" style="margin-top:14px">
      <button class="btn solid" type="button" id="meSave">Save name</button>
      <button class="btn ghost" type="button" id="meOut">Sign out on this device</button></div>
    ${role==="owner" ? `<div class="sec-h" style="margin-top:26px"><h2>Admins</h2><div class="rule"></div></div>
      <p class="fine">Admins can edit everything in your journal, including your write-ups and scores. Only you can add or remove them.</p>
      <div class="people-list" id="adList"><p class="fine">Loading…</p></div>
      <label class="field"><span class="label">Add someone by email</span><input id="adEmail" type="email" autocomplete="off" placeholder="The email they signed up here with"></label>
      <div class="row" style="margin-top:14px"><button class="btn solid" type="button" id="adAdd">Make admin</button></div>
      <p class="fine" id="adSay"></p>` : ""}
    ${role ? `<div class="sec-h" style="margin-top:26px"><h2>Accounts</h2><div class="rule"></div></div>
      <p class="fine">Pausing stops someone changing their diary, liking or commenting, and hides their diary, until you unpause them. Deleting removes their sign-in, diary, likes and comments for good.${role==="owner"?"":" Only the owner can do this to an admin."}</p>
      <div class="people-list" id="acList"><p class="fine">Loading…</p></div>` : ""}
    ${!role && !tokenHere ? `<p class="fine auth-links">Have Didi's passcode? <button type="button" class="linkish" id="meUnlock">Unlock this device</button></p>` : ""}</div>`;
  const shut = ()=>el.classList.remove("on");
  el.querySelector("[data-mx]").onclick = shut;
  $("#meSave").onclick = async ()=>{
    const n = $("#meName").value.trim().slice(0,40); if (!n) return;
    const { error } = await sb.from("profiles").update({display_name:n}).eq("id", user.id);
    if (error) return toast("Couldn't save your name — try again");
    profile = Object.assign(profile||{}, {display_name:n}); renderAcct(); toast("Name saved");
  };
  $("#meOut").onclick = ()=>{ shut(); signOut(); };
  if ($("#meUnlock")) $("#meUnlock").onclick = ()=>{ shut(); window.kpVault("unlock"); };
  if (role==="owner"){
    $("#adAdd").onclick = async ()=>{
      const email = $("#adEmail").value.trim(), say = m=>{ $("#adSay").textContent = m; };
      if (!email) return say("Type their email first.");
      say("Adding…");
      const { error } = await sb.rpc("add_admin", {person_email:email});
      if (error) return say(error.message);
      $("#adEmail").value = ""; say("Done. They're an admin the next time they open the site."); listAdmins();
    };
    listAdmins();
  }
  if (role) listAccounts();
  el.classList.add("on");
}
async function listAdmins(){
  const { data, error } = await sb.rpc("list_admins");
  const box = $("#adList"); if (!box) return;
  if (error){ box.innerHTML = `<p class="fine">Couldn't load the list: ${esc(error.message)}</p>`; return; }
  box.innerHTML = (data||[]).map(a=>`<div class="person-row admin-row"><div><b>${esc(a.display_name||"Someone")}</b><br><span>${esc(a.email)}</span></div>
    ${a.role==="owner" ? "<span>Owner</span>" : `<button type="button" class="btn ghost" data-unadmin="${esc(a.user_id)}">Remove</button>`}</div>`).join("");
  box.querySelectorAll("[data-unadmin]").forEach(b=>b.onclick = async ()=>{
    b.disabled = true;
    const { error } = await sb.rpc("remove_admin", {person:b.dataset.unadmin});
    if (error){ b.disabled = false; return toast(error.message); }
    listAdmins(); listAccounts();
  });
}
async function listAccounts(){
  const { data, error } = await sb.rpc("list_accounts");
  const box = $("#acList"); if (!box) return;
  if (error || (data && data[0] && !("can_manage" in data[0]))){
    box.innerHTML = `<p class="fine">${!error || error.code==="PGRST202" ? "Not set up yet: run supabase/manage-accounts.sql in Supabase." : "Couldn't load the accounts: "+esc(error.message)}</p>`;
    return;
  }
  const list = (data||[]).filter(a=>a.can_manage);
  const facts = a=>[a.email, a.dramas+" drama"+(+a.dramas===1?"":"s"),
    "joined "+new Date(a.joined).toLocaleDateString("en-GB",{day:"numeric",month:"short",year:"numeric"}), a.role ? "admin" : "", a.paused ? "paused" : ""].filter(Boolean).join(" · ");
  box.innerHTML = list.length ? list.map(a=>`<div class="person-row admin-row"><div><b>${esc(a.display_name||"Someone")}</b><br><span>${esc(facts(a))}</span></div>
    <div class="acts"><button type="button" class="btn ghost" data-pauseacct="${esc(a.user_id)}">${a.paused?"Unpause":"Pause"}</button>
      <button type="button" class="btn ghost" data-delacct="${esc(a.user_id)}">Delete…</button></div></div>`).join("") : `<p class="fine">No other accounts.</p>`;
  box.querySelectorAll("[data-pauseacct]").forEach(b=>b.onclick = async ()=>{
    const a = list.find(x=>x.user_id===b.dataset.pauseacct);
    b.disabled = true;
    const { error } = await sb.rpc("pause_account", {person:a.user_id, pause:!a.paused});
    if (error){ b.disabled = false; return toast(error.message); }
    toast((a.display_name||"Account")+(a.paused ? " is active again" : " is paused")); listAccounts();
  });
  box.querySelectorAll("[data-delacct]").forEach(b=>b.onclick = async ()=>{
    const a = list.find(x=>x.user_id===b.dataset.delacct);
    if (!confirm(`Delete ${a.display_name||"this person"}'s account?\n${facts(a)}\n\nTheir diary, likes and comments go too. This can't be undone.`)) return;
    b.disabled = true;
    const { error } = await sb.rpc("delete_account", {person:a.user_id});
    if (error){ b.disabled = false; return toast(error.message); }
    toast("Account deleted"); listAccounts(); if (role==="owner") listAdmins();
  });
}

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
      what's next, score them and write your own take. Anyone can read it, but only you
      can change it.</p>`:""}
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
        const { data, error } = await sb.auth.signInWithPassword({ email:email.trim(), password:pw });
        if (error) throw error;
        if (!user && data.user) signedIn(data.user);      /* signed in before the page had finished starting */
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
  const [pr, dr, st, off] = await Promise.all([
    sb.from("profiles").select("id,display_name,created_at").order("created_at"),
    sb.from("diary").select("user_id,status"),
    sb.rpc("article_staff"),
    sb.rpc("paused_ids")
  ]);
  /* the owner's diary is Didi's, already at the top, so their account doesn't get a second, empty row */
  const owners = new Set((st.data||[]).filter(x=>x.role==="owner").map(x=>x.user_id));
  if (role==="owner") owners.add(user.id);
  const resting = new Set(off.data||[]);              /* paused: only they can see their own diary */
  const count = {}, watched = {};
  (dr.data||[]).forEach(r=>{ count[r.user_id] = (count[r.user_id]||0)+1; if (r.status==="W") watched[r.user_id] = (watched[r.user_id]||0)+1; });
  const people = (pr.data||[]).filter(p=>!owners.has(p.id) && (!resting.has(p.id) || (user && p.id===user.id))).sort((a,b)=>(count[b.id]||0)-(count[a.id]||0));
  el.querySelector(".sheet-card").innerHTML = `<div class="sec-h"><h2>Everyone's diaries</h2><div class="rule"></div>
    <button class="x big" type="button" data-px aria-label="Close">×</button></div>
    <p class="fine">Anyone can read these. Only the owner of a diary can change it.</p>
    <div class="people-list">
      <button type="button" class="person-row" data-acct="didi" data-px><b>Didi${role==="owner"?" (you)":""}</b><span>${CATALOG?CATALOG.shows.length:""} dramas · the original</span></button>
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
  await Promise.all([loadProfile(), loadRole(), loadPaused()].map(p=>p.catch(()=>{})));
  renderAcct();
  if (fresh && role && !isOwner() && mode==="didi"){
    await becomeAdmin();
    toast("Welcome back"+(profile && profile.display_name ? ", "+profile.display_name : "")+" — you can edit the journal here");
  } else if (fresh && !isOwner()){
    await enterMine();
    if (paused) toast("Your account is paused. You can still read everything");
    else toast("Welcome"+(profile && profile.display_name ? ", "+profile.display_name : "")+" — this is your diary now");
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
    if (ev==="SIGNED_OUT"){ user = null; profile = null; role = null; paused = false; power(false); showDidi(); toast("Signed out"); }
  });
};

})();
