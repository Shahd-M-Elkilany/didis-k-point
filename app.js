/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point
   Data lives in data.json. Edits are held in memory, kept in this
   browser as a draft, and committed to GitHub when you hit Save.
   Pictures wait in IndexedDB until that commit.

   The colour tokens written into inline styles below (--pink, --blue
   and friends) are defined in style.css. Re-pointing them there
   re-skins every cover without touching this file.
   ═══════════════════════════════════════════════════════════════ */

const CRITERIA = [["plot","Plot"],["sequence","Sequence"],["characters","Characters"],
                  ["chemistry","Chemistry"],["impact","Impact on me"]];
const STATUS = {
  W:{name:"Watched",  cls:"w", color:"var(--pink)",   on:"var(--on-pink)",
     hint:"Finished it"},
  S:{name:"Watching", cls:"s", color:"var(--yellow)", on:"var(--on-yellow)",
     hint:"Not finished yet, but I'll go back and finish it one day"},
  L:{name:"Watchlist",cls:"l", color:"var(--blue)",   on:"var(--on-blue)",
     hint:"Want to watch"},
  /* due ("2027-01" or "2027") and why belong to this one: see excited.js */
  E:{name:"Excited for",cls:"e", color:"var(--cyan)",  on:"#fff",
     hint:"Can't wait for it"},
  U:{name:"Unsure",   cls:"u", color:"var(--violet)", on:"var(--on-violet)",
     hint:"Not sure about this one yet"},
  /* status code stays "D" so data.json doesn't need rewriting */
  D:{name:"Dropped",  cls:"d", color:"var(--ash)",    on:"var(--on-ash)",
     hint:"Stopped watching and not going back to it"}
};
const ORDER = ["W","S","L","E","U","D"];
const COUNTRIES = [["KR","Korean"],["CN","Chinese"],["JP","Japanese"],["OT","Other"]];
const KINDS = [["series","Series"],["film","Film"]];
const MONTHS = ["January","February","March","April","May","June",
                "July","August","September","October","November","December"];
const LAYOUTS = [["standard","Standard"],["poster","Poster-led"],
                 ["essay","Photo essay"],["quick","Quick take"]];
const VIEWS = [["library","Library"],["diary","Diary"],["ranking","Ranking"],
               ["numbers","Numbers"],["people","People"],
               ["articles","Articles"],
               ["suggest","Suggestions"],["play","Play"],["next","Next up"]];
const BANDS = [["45","4.5 and up"],["4","4 to 4.5"],["35","3.5 to 4"],
               ["3","3 to 3.5"],["lt3","Under 3"],["none","Not scored"]];
const INK_PAIRS = [
  ["var(--pink)","var(--on-pink)","var(--yellow)"],
  ["var(--blue)","var(--on-blue)","var(--pink)"],
  ["var(--violet)","var(--on-violet)","var(--cyan)"],
  ["var(--cyan)","var(--on-yellow)","var(--violet)"],
  ["var(--yellow)","var(--on-yellow)","var(--blue)"],
  ["var(--orange)","var(--on-yellow)","var(--violet)"],
  ["var(--grass)","var(--on-yellow)","var(--pink)"],
  ["var(--ink)","var(--paper)","var(--pink)"]
];
const DRAFT_KEY = "kpoint.draft";
const GH_KEY    = "kpoint.gh";
const TRASH_KEY = "kpoint.trash";

let DATA = { name:"Didi's K-point", shows:[], scratch:[] };
let pending = Object.create(null);
let trash = [];
const broken = new Set();
let BASE = "{}";   /* data.json as GitHub last had it — saves merge against this */
let dirty = false, editRev = 0, editMode = false, openId = null, view = "library";
let rankSort = {key:"avg", dir:-1};
let gh = { owner:"", repo:"", branch:"main", token:"" };
const state = { q:"", status:"all", genre:"all", net:"all", year:"all",
                watched:"all", country:"all", band:"all", kind:"all",
                todo:false, picks:false, sort:"year" };

const $  = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s==null?"":s).replace(/[&<>"']/g,
  c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

function hash(s){ let h=0; for(let i=0;i<s.length;i++) h=(h*31+s.charCodeAt(i))|0; return Math.abs(h); }
function slugify(t){
  return (t||"show").toLowerCase().normalize("NFKD").replace(/[^a-z0-9]+/g,"-")
    .replace(/^-|-$/g,"").slice(0,48) || "show";
}
function genresOf(s){ return (s.genres||"").split(",").map(x=>x.trim()).filter(Boolean); }
function netsOf(s){ return (s.network||"").split(",").map(x=>x.trim()).filter(Boolean); }
function avgOf(sc){
  if (!Array.isArray(sc)) return null;
  const v = sc.filter(n=>typeof n==="number" && !isNaN(n));
  return v.length ? Math.round(v.reduce((a,b)=>a+b,0)/v.length*10)/10 : null;
}
function myScore(s){ return avgOf(s.scores) ?? (typeof s.myRate==="number" ? s.myRate : null); }
function gapOf(s){
  const m = myScore(s);
  if (m==null || !s.imdb) return null;
  return Math.round((m*2 - s.imdb)*10)/10;
}
function countryName(c){ const f = COUNTRIES.find(x=>x[0]===c); return f ? f[1] : ""; }
function isFilm(s){ return s.kind === "film"; }
function watchLabel(w){
  if (!w) return "";
  const [y,m] = String(w).split("-");
  return m ? MONTHS[parseInt(m,10)-1]+" "+y : y;
}
function needsWriteUp(s){ return (s.status==="W") && myScore(s)!=null && !(s.review||"").trim(); }
function thisYear(){ return new Date().getFullYear(); }
/* The month a drama is logged under when you mark it watched. 1 January 2027 still
   counts as December, so it makes it into the 2026 recap (recap.js). */
function logMonth(){
  const n = new Date(), y = n.getFullYear(), m = n.getMonth()+1;
  if (y===2027 && m===1 && n.getDate()===1) return "2026-12";
  return y+"-"+String(m).padStart(2,"0");
}
/* Every status change comes through here so the date looks after itself. `watched` is the
   month it got the status it has: finished when Watched, started when Watching, dropped when Dropped. */
function dateStatus(s, was){
  if (s.status===was) return;
  if (was==="E") s.due = s.why = undefined;                   /* started or changed your mind: off the list */
  if (s.status==="D" || s.status==="S") s.watched = logMonth();
  else {
    if (was==="D" || was==="S") s.watched = undefined;        /* that date was the drop or the start, not the finish */
    if (s.status==="W" && !s.watched) s.watched = logMonth();
  }
}
const dateWord = s=>s.status==="D" ? "Dropped" : s.status==="S" ? "Started" : "Watched";
/* boost.js plugs extra pieces into cards and pages through these hooks */
function hook(name, ...args){
  const f = window["kp_"+name];
  if (typeof f !== "function") return "";
  try { return f(...args) || ""; } catch(e){ console.warn(name, e); return ""; }
}

function mediaSrc(p){
  if (!p) return null;
  if (pending[p]) return pending[p].url;
  return broken.has(p) ? null : p;
}
let failTimer = null;
function imgFail(path){
  if (!path || broken.has(path)) return;
  broken.add(path);
  clearTimeout(failTimer);
  failTimer = setTimeout(()=>{
    renderView();
    if (openId) renderReader();
    if (editMode) toast(broken.size===1
      ? "A picture is missing — it was added but never saved. Add it again."
      : broken.size+" pictures are missing — they were added but never saved.");
  }, 90);
}
function imgTag(path, cls, alt){
  const src = mediaSrc(path);
  if (!src) return "";
  return `<img${cls?` class="${cls}"`:""} src="${esc(src)}" alt="${esc(alt||"")}"
    loading="lazy" onerror="imgFail('${esc(path)}')">`;
}

/* ── picture drawer (IndexedDB) ─────────────────────────────── */
function idb(){
  return new Promise((res,rej)=>{
    const rq = indexedDB.open("kpoint", 1);
    rq.onupgradeneeded = ()=>{
      if (!rq.result.objectStoreNames.contains("pending")) rq.result.createObjectStore("pending");
    };
    rq.onsuccess = ()=>res(rq.result);
    rq.onerror   = ()=>rej(rq.error);
  });
}
async function idbPut(k,v){
  try { const d = await idb(); d.transaction("pending","readwrite").objectStore("pending").put(v,k); } catch(e){}
}
async function idbDel(k){
  try { const d = await idb(); d.transaction("pending","readwrite").objectStore("pending").delete(k); } catch(e){}
}
async function idbAll(){
  try {
    const d  = await idb();
    const st = d.transaction("pending","readonly").objectStore("pending");
    const keys = st.getAllKeys(), vals = st.getAll();
    return await new Promise(res=>{
      st.transaction.oncomplete = ()=>{
        const out = {};
        (keys.result||[]).forEach((k,i)=>{ const v=(vals.result||[])[i]; if (v) out[k]=v; });
        res(out);
      };
      st.transaction.onerror = ()=>res({});
    });
  } catch(e){ return {}; }
}

/* ── boot ───────────────────────────────────────────────────── */
(async function boot(){
  try { gh = Object.assign(gh, JSON.parse(localStorage.getItem(GH_KEY)||"{}")); } catch(e){}
  try { trash = JSON.parse(localStorage.getItem(TRASH_KEY)||"[]") || []; } catch(e){ trash = []; }

  const live = await freshData();
  if (live) DATA = live;
  BASE = JSON.stringify(DATA);

  let draft = null;
  try { draft = JSON.parse(localStorage.getItem(DRAFT_KEY)||"null"); } catch(e){}
  /* a leftover draft only comes back once this browser is unlocked — otherwise it
     would show stale edits to visitors and signed-in readers as if they were real */
  if (draft && draft.shows && draft.shows.length && gh.token){
    DATA = draft; dirty = true;
    try { const b = localStorage.getItem(DRAFT_KEY+".base"); if (b) BASE = b; else window.kpOldDraft = true; } catch(e){}
    setTimeout(()=>toast("Unsaved changes from last time were restored"), 400);
  }
  if (!DATA.shows) DATA.shows = [];
  if (!Array.isArray(DATA.scratch)) DATA.scratch = [];

  try {
    if (navigator.storage && navigator.storage.persist){
      if (!(await navigator.storage.persisted())) await navigator.storage.persist();
    }
  } catch(e){}

  const stored = await idbAll();
  Object.keys(stored).forEach(k=>{
    try { pending[k] = { blob:stored[k], url:URL.createObjectURL(stored[k]) }; } catch(e){}
  });
  if (Object.keys(stored).length){
    dirty = true;
    setTimeout(()=>toast(Object.keys(stored).length+" picture(s) still waiting to be saved"), 900);
  }

  /* the other scripts add themselves to this start-up, so on a slow connection wait for them */
  if (document.readyState==="loading")
    await new Promise(ok=>document.addEventListener("DOMContentLoaded", ok, {once:true}));

  wireChrome();
  renderTabs(); renderChrome();
  window.addEventListener("hashchange", route);
  route();
  updateSaveBar();
  hook("booted");
  setTimeout(moveTools, 60);
  setTimeout(nagIfStranded, 2600);
})();

/* The newest journal there is. GitHub Pages can lag a few minutes behind a
   save, so read straight from GitHub first and only fall back to the Pages copy. */
async function freshData(){
  const ok = d => d && Array.isArray(d.shows) && d.shows.length;
  const timed = (p, ms) => Promise.race([p, new Promise((_,no)=>setTimeout(()=>no(new Error("slow")), ms))]);
  if (gh.token && gh.owner && gh.repo){
    try { const d = await timed(fetchRemoteData(), 6000); if (ok(d)) return d; } catch(e){}
  }
  try {
    const m = location.hostname.match(/^([^.]+)\.github\.io$/), repo = location.pathname.split("/")[1];
    if (m && repo){
      const r = await timed(fetch(`https://api.github.com/repos/${m[1]}/${repo}/contents/data.json?_=${Date.now()}`,
        {headers:{Accept:"application/vnd.github.raw"}, cache:"no-store"}), 5000);
      if (r.ok){ const d = await r.json(); if (ok(d)) return d; }
    }
  } catch(e){}
  try {
    const r = await fetch("data.json?v="+Date.now(), {cache:"no-store"});
    if (r.ok){ const d = await r.json(); if (ok(d)) return d; }
  } catch(e){}
  return null;
}

/* Your work only exists in this browser until it's committed. Say so. */
function nagIfStranded(){
  if (!dirty) return;
  if (!gh.token) toast("Nothing is saved to GitHub yet — Studio → GitHub to connect");
  else toast("You have unsaved work — hit Save to GitHub");
}

/* ── routing ────────────────────────────────────────────────── */
function route(){
  const h = (location.hash||"").replace(/^#\/?/,"");
  const [path, qs] = h.split("?");
  const [page,b] = path.split("/"), a = page==="excited" ? "next" : page;   /* it was a page of its own for a moment */
  if (a==="show" && b){
    const s = get(decodeURIComponent(b));
    if (s){ openId = s.id; renderReader(); return; }
  }
  const backTo = openId ? leaveReader() : null;
  const was = view;
  view = VIEWS.some(v=>v[0]===a) ? a : "library";
  hook("fromQuery", qs||"");
  renderTabs(); renderView();
  /* the tabs follow you down the page, so a new page has to start at its own top */
  const top = $(".tabsbar").parentElement.querySelector(".masthead").offsetHeight;
  if (backTo!=null && view===was) scrollTo({top:backTo, behavior:"instant"});   /* the poster you came from */
  else if (view!==was && scrollY>top) scrollTo({top, behavior:"instant"});
}
/* where the page was before a drama was opened */
let readerFrom = 0, readerShows = null;
if ("scrollRestoration" in history) history.scrollRestoration = "manual";
function leaveReader(){
  openId = null; readerShows = null; $("#reader").classList.remove("on"); $("#reader").innerHTML = "";
  return readerFrom;
}
function go(hashPath){ location.hash = "#/"+hashPath; }

/* ── model ──────────────────────────────────────────────────── */
function get(id){ return DATA.shows.find(s=>s.id===id); }
function markDirty(){
  dirty = true; editRev++;
  const snap = JSON.stringify(DATA);
  try { localStorage.setItem(DRAFT_KEY, snap); localStorage.setItem(DRAFT_KEY+".base", BASE); } catch(e){}
  hook("dirty", snap);
  updateSaveBar();
}
function saveTrash(){ try { localStorage.setItem(TRASH_KEY, JSON.stringify(trash)); } catch(e){} }
function unsavedPics(){ return Object.keys(pending).filter(p=>!pending[p].done).length; }
function updateSaveBar(){
  const work = dirty || trash.length>0;
  $("#saveBar").classList.toggle("on", work);
  const n = unsavedPics(), d = trash.length;
  const extra = [ n ? n+" picture"+(n>1?"s":"")+" waiting" : "",
                  d ? d+" to remove" : "" ].filter(Boolean).join(" · ");
  $("#saveCount").textContent = gh.token
    ? "Unsaved" + (extra ? " · "+extra : "")
    : "Unsaved — connect GitHub to publish";
  const btn = $("#studioBtn"), line = $("#studioState");
  if (btn) btn.classList.toggle("dirty", work);
  if (line) line.textContent = work
    ? (gh.token ? "You have unsaved changes"+(extra?" — "+extra+".":".")
                : "Nothing is saved to GitHub yet. Connect below, then Save.")
    : "Everything published.";
}

/* ── studio ─────────────────────────────────────────────────── */
function moveTools(){
  const stage = $("#studioStage"), into = $("#studioTools");
  if (!stage || !into) return;
  while (stage.firstChild) into.appendChild(stage.firstChild);
  const save = document.createElement("button");
  save.className = "btn solid"; save.type = "button"; save.textContent = "Save to GitHub";
  save.onclick = ()=>{ closeSheet("studioSheet"); saveAll(); };
  into.appendChild(save);
}
function openSheet(id){ const e=$("#"+id); if(e) e.classList.add("on"); }
function closeSheet(id){ const e=$("#"+id); if(e) e.classList.remove("on"); }

/* ── tabs + chrome ──────────────────────────────────────────── */
function renderTabs(){
  $("#tabs").innerHTML = VIEWS.map(([v,n])=>
    `<button type="button" class="tab" data-view="${v}" aria-pressed="${view===v}">${n}</button>`).join("");
  /* on a phone the tabs are one row that slides: keep the current one in sight */
  const row = $("#tabs"), cur = row.querySelector('[aria-pressed="true"]');
  if (cur) row.scrollLeft = cur.offsetLeft - (row.clientWidth-cur.offsetWidth)/2;
}
function renderChrome(){
  const all = DATA.shows;
  const yrs = all.map(s=>s.year).filter(Boolean);
  $("#mastRange").textContent = yrs.length ? Math.min(...yrs)+" — "+Math.max(...yrs) : "—";
  $("#mastCount").textContent = all.length;

  const c = {}; ORDER.forEach(k=>c[k]=0);
  all.forEach(s=>{ if (c[s.status]!=null) c[s.status]++; });
  $("#statBand").innerHTML =
    ORDER.filter(k=>k!=="E").map(k=>`<button type="button" class="stat ${STATUS[k].cls}" data-stat="${k}"
        aria-pressed="false" title="${esc(STATUS[k].hint)} — show these">
        <span class="n">${c[k]}</span><span class="k">${STATUS[k].name}</span></button>`).join("") +
    `<div class="band-note">${all.filter(s=>myScore(s)!=null).length} scored · ${all.filter(s=>(s.review||"").trim()).length} written up ·
      <button type="button" class="band-link" data-stat="picks" aria-pressed="false" title="Show Didi's Picks">${all.filter(s=>s.pick).length} picks</button></div>`;
  syncStatBand();

  if (!$("#statusChips").children.length){
    $("#statusChips").innerHTML =
      `<button class="chip" data-st="all" aria-pressed="true" type="button">All</button>` +
      ORDER.map(k=>`<button class="chip ${STATUS[k].cls}" data-st="${k}" aria-pressed="false" type="button" title="${esc(STATUS[k].hint)}">${STATUS[k].name}</button>`).join("") +
      `<button class="chip todo" id="todoChip" aria-pressed="false" type="button">✎ Needs a write-up</button>` +
      `<button class="chip pickchip" id="pickChip" aria-pressed="false" type="button">★ Didi's Picks</button>`;
  }

  const g=new Set(), n=new Set(), y=new Set(), w=new Set(), co=new Set();
  all.forEach(s=>{
    genresOf(s).forEach(x=>g.add(x));
    netsOf(s).forEach(x=>n.add(x));
    if (s.year) y.add(s.year);
    if (s.watched) w.add(String(s.watched));
    if (s.country) co.add(s.country);
  });
  fill("#genreSel","All genres",[...g].sort().map(v=>[v,v]));
  fill("#netSel","All platforms",[...n].sort().map(v=>[v,v]));
  fill("#yearSel","All release years",[...y].sort((a,b)=>b-a).map(v=>[v,"Released "+v]));
  fill("#bandSel","Any score",BANDS);
  fill("#kindSel","Series and films",KINDS);
  const coOpts = COUNTRIES.filter(([k])=>co.has(k)).map(([k,l])=>[k,l]);
  coOpts.push(["untagged","Not tagged yet"]);
  fill("#countrySel","Anywhere",coOpts);

  const years = [...new Set([...w].map(x=>x.split("-")[0]))].sort().reverse();
  const opts = [];
  years.forEach(yr=>{
    opts.push([yr,"Watched in "+yr]);
    [...w].filter(x=>x.startsWith(yr) && x.includes("-")).sort().reverse()
      .forEach(x=>opts.push([x,"　· "+watchLabel(x)]));
  });
  opts.push(["none","Not logged yet"]);
  fill("#watchedSel","Watched — any time",opts);

  const scored = all.map(myScore).filter(v=>v!=null);
  $("#footStat").textContent = scored.length
    ? "Average of your scores: "+(scored.reduce((a,b)=>a+b,0)/scored.length).toFixed(2)+" / 5"
    : "";
}
function fill(sel, allLabel, pairs){
  const el = $(sel); if (!el) return;
  const prev = el.value;
  el.innerHTML = `<option value="all">${allLabel}</option>` +
    pairs.map(([v,l])=>`<option value="${esc(v)}">${esc(l)}</option>`).join("");
  if (prev && [...el.options].some(o=>o.value===prev)) el.value = prev;
}

/* ── active filters ─────────────────────────────────────────── */
function labelOf(sel, val){
  const el = $(sel); if (!el) return val;
  const o = [...el.options].find(x=>x.value===val);
  return o ? o.textContent.replace(/^　·\s*/,"") : val;
}
function activeFilters(){
  const out = [];
  if (state.status!=="all") out.push({ label:STATUS[state.status].name,
    off:()=>{ state.status="all";
      $$("#statusChips .chip[data-st]").forEach(c=>c.setAttribute("aria-pressed",String(c.dataset.st==="all"))); }});
  if (state.todo) out.push({ label:"Needs a write-up",
    off:()=>{ state.todo=false; $("#todoChip").setAttribute("aria-pressed","false"); }});
  if (state.picks) out.push({ label:"Didi's Picks",
    off:()=>{ state.picks=false; $("#pickChip").setAttribute("aria-pressed","false"); }});
  [["year","#yearSel"],["watched","#watchedSel"],["genre","#genreSel"],["net","#netSel"],
   ["country","#countrySel"],["band","#bandSel"],["kind","#kindSel"]].forEach(([k,sel])=>{
    if (state[k]!=="all") out.push({ label:labelOf(sel,state[k]),
      off:()=>{ state[k]="all"; const e=$(sel); if(e) e.value="all"; }});
  });
  if (state.q.trim()) out.push({ label:'"'+state.q.trim()+'"',
    off:()=>{ state.q=""; $("#q").value=""; }});
  return out;
}
function renderPills(){
  const act = activeFilters();
  const badge = $("#filterCount");
  const n = act.filter(a=>!a.label.startsWith('"')).length;
  badge.textContent = n; badge.hidden = n===0;
  $("#pills").innerHTML = act.map((a,i)=>
    `<button class="pill" type="button" data-pill="${i}"><b>${esc(a.label)}</b><i>×</i></button>`).join("")
    + (act.length>1 ? `<button class="pill clearall" type="button" data-clearall>Clear all</button>` : "");
  $$("#pills [data-pill]").forEach(b=>b.onclick = ()=>{ act[+b.dataset.pill].off(); renderView(); });
  const ca = $("#pills [data-clearall]");
  if (ca) ca.onclick = clearFilters;
}

/* ── searching ──────────────────────────────────────────────── */
/* capitals, accents, apostrophes and dashes never matter */
function plainText(t){
  return String(t==null?"":t).toLowerCase().normalize("NFKD").replace(/[\p{M}'’`]/gu,"")
    .replace(/[^\p{L}\p{N}]+/gu," ").trim();
}
/* names people use that aren't in the official title */
const NICKNAMES = {"guardian the lonely and great god":"goblin"};
function oneOff(a, b){                       /* same word, give or take one letter? */
  if (a===b) return true;
  if (Math.abs(a.length-b.length)>1) return false;
  let i = 0; while (i<a.length && a[i]===b[i]) i++;
  return a.slice(i+1)===b.slice(i+1) || a.slice(i)===b.slice(i+1) || a.slice(i+1)===b.slice(i)
      || (a[i]===b[i+1] && a[i+1]===b[i] && a.slice(i+2)===b.slice(i+2));
}
/* how well a title answers what was typed: 6 is the title itself, 5 starts with it,
   4 has those words (or their first letters), 3 is close, 2 is a typo away, 0 is no */
function titleMatch(title, typed){
  const q = plainText(typed), full = plainText(title); if (!q || !full) return 0;
  const names = [full, full.replace(/^(the|a|an) /,"")];
  if (NICKNAMES[full]) names.push(NICKNAMES[full]);
  if (names.includes(q)) return 6;
  if (names.some(n=>n.startsWith(q))) return 5;
  const words = names.join(" ").split(" "), asked = q.split(" ");
  if (asked.every(a=>words.some(w=>w.startsWith(a)))) return 4;
  const tight = q.replace(/ /g,"");
  if (names.some(n=>n.replace(/ /g,"").startsWith(tight))) return 4;
  if (tight.length>=3 && full.replace(/ /g,"").includes(tight)) return 3;
  if (tight.length>=3 && full.split(" ").map(w=>w[0]).join("").startsWith(tight)) return 3;
  if (tight.length>=5 && asked.every(a=>words.some(w=>w.startsWith(a) ||
      (a.length>=4 && [-1,0,1].some(d=>oneOff(a, w.slice(0, a.length+d))))))) return 2;
  return 0;
}
/* the title first, then people, genres and platforms, then anything written about it */
function searchRank(s, typed){
  const t = titleMatch(s.title, typed); if (t) return t;
  const q = plainText(typed); if (q.length<3) return 0;
  const has = (text, all)=>{ const p = " "+plainText(text); return all ? q.split(" ").every(w=>p.includes(" "+w)) : p.includes(" "+q); };
  if ([s.network, s.genres, ...(s.cast||[]), ...(s.crew||[]).map(c=>c.name)].some(x=>x && has(x, true))) return 1;
  return q.length>=4 && [s.summary, s.review, s.comment].some(x=>x && has(x)) ? 0.5 : 0;
}

/* ── filtering ──────────────────────────────────────────────── */
function inBand(s){
  const m = myScore(s);
  switch(state.band){
    case "45":  return m!=null && m>=4.5;
    case "4":   return m!=null && m>=4 && m<4.5;
    case "35":  return m!=null && m>=3.5 && m<4;
    case "3":   return m!=null && m>=3 && m<3.5;
    case "lt3": return m!=null && m<3;
    case "none":return m==null;
    default:    return true;
  }
}
function visible(base){
  const q = plainText(state.q), rank = new Map();
  let list = (base||DATA.shows).filter(s=>{
    if (state.todo && !needsWriteUp(s)) return false;
    if (state.picks && !s.pick) return false;
    if (state.status!=="all" && s.status!==state.status) return false;
    if (state.genre!=="all" && !genresOf(s).includes(state.genre)) return false;
    if (state.net!=="all" && !netsOf(s).includes(state.net)) return false;
    if (state.year!=="all" && String(s.year)!==state.year) return false;
    if (state.kind!=="all"){
      const k = s.kind || "series";
      if (k!==state.kind) return false;
    }
    if (state.country!=="all"){
      if (state.country==="untagged"){ if (s.country) return false; }
      else if (s.country!==state.country) return false;
    }
    if (!inBand(s)) return false;
    if (state.watched!=="all"){
      const w = s.watched ? String(s.watched) : "";
      if (state.watched==="none"){ if (w) return false; }
      else if (!w || !w.startsWith(state.watched)) return false;
    }
    if (q){
      const r = searchRank(s, q); if (!r) return false;
      rank.set(s, r);
    }
    return true;
  });
  const crit = i=>(a,b)=>{
    const av = Array.isArray(a.scores)?a.scores[i]:null, bv = Array.isArray(b.scores)?b.scores[i]:null;
    return (bv??-1)-(av??-1) || a.title.localeCompare(b.title);
  };
  const by = {
    year:(a,b)=>(b.year||0)-(a.year||0) || a.title.localeCompare(b.title),
    yearAsc:(a,b)=>(a.year||0)-(b.year||0) || a.title.localeCompare(b.title),
    watched:(a,b)=>String(b.watched||"").localeCompare(String(a.watched||"")) || a.title.localeCompare(b.title),
    mine:(a,b)=>(myScore(b)??-1)-(myScore(a)??-1) || a.title.localeCompare(b.title),
    imdb:(a,b)=>(b.imdb??-1)-(a.imdb??-1) || a.title.localeCompare(b.title),
    over:(a,b)=>(gapOf(b)??-99)-(gapOf(a)??-99),
    under:(a,b)=>(gapOf(a)??99)-(gapOf(b)??99),
    az:(a,b)=>a.title.localeCompare(b.title),
    c0:crit(0), c1:crit(1), c2:crit(2), c3:crit(3), c4:crit(4)
  };
  const order = by[state.sort]||by.year;
  if (!q) return list.sort(order);
  /* guesses at a typo only help when nothing really matches */
  if (list.some(s=>rank.get(s)>2)) list = list.filter(s=>rank.get(s)!==2);
  return list.sort((a,b)=>rank.get(b)-rank.get(a) || order(a,b));
}
function clearFilters(){
  Object.assign(state,{q:"",status:"all",genre:"all",net:"all",year:"all",
                       watched:"all",country:"all",band:"all",kind:"all",todo:false,picks:false});
  $("#q").value="";
  ["#genreSel","#netSel","#yearSel","#watchedSel","#countrySel","#bandSel","#kindSel"]
    .forEach(s=>{ if($(s)) $(s).value="all"; });
  $$("#statusChips .chip").forEach(x=>x.setAttribute("aria-pressed",String(x.dataset.st==="all")));
  ["#todoChip","#pickChip"].forEach(s=>{ const e=$(s); if(e) e.setAttribute("aria-pressed","false"); });
  renderView();
}

/* Clicking a status pill (or a tile on The numbers) jumps to the library
   filtered to that status. Clicking the one that's already on clears it. */
/* Didi's Picks always means every pick: clear the other filters first */
function picksOnly(){
  Object.assign(state,{q:"",status:"all",genre:"all",net:"all",year:"all",
                       watched:"all",country:"all",band:"all",kind:"all",todo:false,need:"all"});
  if ($("#q")) $("#q").value="";
  ["#genreSel","#netSel","#yearSel","#watchedSel","#countrySel","#bandSel","#kindSel"]
    .forEach(s=>{ if($(s)) $(s).value="all"; });
  $$("#statusChips .chip[data-st]").forEach(c=>c.setAttribute("aria-pressed", String(c.dataset.st==="all")));
  const t=$("#todoChip"); if (t) t.setAttribute("aria-pressed","false");
}
function showStatus(k){
  if (k==="E") return go("next");                             /* these live at the top of Next up */
  /* coming from another page: start from a clean library */
  if (view!=="library"){
    Object.assign(state,{q:"",status:"all",genre:"all",net:"all",year:"all",
                         watched:"all",country:"all",band:"all",kind:"all",todo:false,picks:false,need:"all"});
    $("#q").value="";
    ["#genreSel","#netSel","#yearSel","#watchedSel","#countrySel","#bandSel","#kindSel"]
      .forEach(s=>{ if($(s)) $(s).value="all"; });
    ["#todoChip","#pickChip"].forEach(s=>{ const e=$(s); if(e) e.setAttribute("aria-pressed","false"); });
  }
  if (k==="picks"){
    const on = !(view==="library" && state.picks);
    if (on) picksOnly();
    state.picks = on;
    const pc = $("#pickChip"); if (pc) pc.setAttribute("aria-pressed", String(on));
  } else {
    state.status = (view==="library" && state.status===k) ? "all" : k;
    $$("#statusChips .chip[data-st]").forEach(c=>
      c.setAttribute("aria-pressed", String(c.dataset.st===state.status)));
  }
  if (view!=="library"){ view = "library"; history.replaceState(null,"","#/library"); renderTabs(); }
  renderView();
  const to = $("#controls"); if (to) to.scrollIntoView({behavior:"smooth", block:"start"});
}

/* ── views ──────────────────────────────────────────────────── */
function notReady(name){
  $("#page").innerHTML = `
    <div class="pagehead"><h2 class="pagetitle">${esc(name)}</h2>
    <p class="fine">This page is built by the research desk and isn't installed yet — it arrives
    with the next version of <b>enrich.js</b>. The tab is here so the page has somewhere to land.</p></div>`;
}
function renderView(){
  const lib = (view==="library" || view==="next");
  document.body.dataset.view = view;
  $("#controls").classList.toggle("hidden", !lib);
  $("#countLine").classList.toggle("hidden", !lib);
  $("#grid").classList.toggle("hidden", view!=="library");
  $("#page").classList.toggle("hidden", view==="library");
  if (lib) renderPills(); else $("#pills").innerHTML = "";
  if (view==="library") renderGrid();
  else if (view==="next") renderNext();
  else if (view==="diary") renderDiary();
  else if (view==="ranking") renderRanking();
  else if (view==="numbers") renderNumbers();
  else if (view==="people") (window.renderPeople ? renderPeople() : notReady("The people"));
  else if (view==="suggest") (window.renderSuggest ? renderSuggest() : notReady("Suggestions"));
  else if (view==="articles") (window.renderArticles ? renderArticles() : notReady("Articles"));
  else if (view==="play") (window.renderPlay ? renderPlay() : notReady("Play"));
  syncStatBand();
}
function syncStatBand(){
  $$("#statBand [data-stat]").forEach(b=>{
    const k = b.dataset.stat;
    const on = view==="library" && (k==="picks" ? !!state.picks : state.status===k);
    b.setAttribute("aria-pressed", String(on));
  });
}

function coverHTML(s){
  const [bg,fg,accent] = INK_PAIRS[hash(s.id)%INK_PAIRS.length];
  const ms = myScore(s);
  const poster = mediaSrc(s.poster);
  return `<div class="cover${s.pick?" picked":""}${isFilm(s)?" film":""}${poster?"":" noposter"}${s.status==="D"?" dropped":""}" style="color:${poster?"var(--paper)":fg}">
    <div class="slab" style="background:${bg};background-image:linear-gradient(118deg, ${accent} 0 34%, transparent 34%)"></div>
    ${imgTag(s.poster,"","")}
    ${poster?"":`<div class="dots"></div><div class="ttl">${esc(s.title)}</div>`}
    ${s.pick?`<span class="pickmark" title="Didi's pick">★</span>`:""}
    ${isFilm(s)?`<span class="filmmark">Film</span>`:""}
    ${ms!=null?`<span class="mypick">My score</span><span class="score">${ms}</span>`:""}
    ${hook("coverExtra", s)}
  </div>`;
}
/* covers don't drag: press and hold, right-click or ⋯ all open the same menu (ctxmenu.js) */
function cardHTML(s){
  /* first line: what it is. second line: where you're at with it */
  const bits = [], mine = [];
  if (s.year) bits.push(s.year);
  if (s.country && s.country!=="KR") bits.push(`<button type="button" class="tag-f" data-f="country:${esc(s.country)}" title="Show everything ${esc(countryName(s.country))}">${countryName(s.country)}</button>`);
  netsOf(s).forEach(n=>bits.push(`<button type="button" class="tag-f" data-f="net:${esc(n)}" title="Show everything on ${esc(n)}">${esc(n)}</button>`));
  if (s.episodes) bits.push(s.episodes+" eps");
  const st = STATUS[s.status]||STATUS.L;
  if (s.status!=="N") mine.push(s.watched ? dateWord(s)+" "+esc(watchLabel(s.watched).replace(/^([A-Z][a-z]{2})[a-z]+/, "$1")) : st.name);
  if (s.progress) mine.push(esc(s.progress));
  if ((s.review||"").trim()) mine.push(`<span title="Written up" aria-label="Written up">✎</span>`);
  return `<div class="card" data-id="${esc(s.id)}" tabindex="0" role="button" draggable="false">
    ${coverHTML(s)}
    ${hook("quick", s)}
    <div class="c-meta">
      <span class="c-top"><span class="c-name">${esc(s.title)}</span>
        <button type="button" class="c-more" aria-label="Options for ${esc(s.title)}" title="Options">⋯</button></span>
      <span class="c-sub">${bits.join(" · ")||"&nbsp;"}</span>
      ${mine.length?`<span class="c-mine"><i style="background:${st.color}"></i>${mine.join(" · ")}</span>`:""}
      ${hook("cardExtra", s)}
    </div></div>`;
}
function countHTML(n, total){
  return `<span class="big">${n}</span><span class="label">${n===total ? "dramas" : "of "+total+" dramas"}</span>`;
}
function renderGrid(){
  const list = visible(), total = DATA.shows.length;
  $("#countLine").innerHTML =
    countHTML(list.length, total);

  $("#grid").innerHTML =
    (list.length ? list.map(cardHTML).join("") : `<p class="empty">Nothing matches that. Try clearing a filter.</p>`);
}

/* ── the diary ──────────────────────────────────────────────── */
function renderDiary(){
  const logged = DATA.shows.filter(s=>s.watched && !/^[DS]$/.test(s.status));
  const unlogged = DATA.shows.filter(s=>s.status==="W" && !s.watched);
  const byYear = {};
  logged.forEach(s=>{
    const [y,m] = String(s.watched).split("-");
    byYear[y] = byYear[y] || {};
    const key = m || "00";
    (byYear[y][key] = byYear[y][key] || []).push(s);
  });
  const years = Object.keys(byYear).sort().reverse();

  $("#page").innerHTML = `
    <div class="pagehead">
      <h2 class="pagetitle">The diary</h2>
      <p class="fine">What you actually finished, month by month. ${logged.length} logged${
        unlogged.length ? ` · ${unlogged.length} watched shows have no date yet` : ""}.</p>
      ${unlogged.length?`<button class="btn editonly" id="datemAll" type="button">
        Date the ${unlogged.length} undated as ${thisYear()}</button>`:""}
    </div>
    ${years.length ? years.map(y=>{
      const months = Object.keys(byYear[y]).sort().reverse();
      const total = months.reduce((n,m)=>n+byYear[y][m].length,0);
      const scored = months.flatMap(m=>byYear[y][m]).map(myScore).filter(v=>v!=null);
      return `<section class="sec">
        <div class="sec-h"><h2>${y}</h2><div class="rule"></div>
          <span class="label">${total} finished${scored.length?" · avg "+(scored.reduce((a,b)=>a+b,0)/scored.length).toFixed(2):""}</span></div>
        <div class="timeline">${months.map(m=>{
          const items = byYear[y][m];
          const sc = items.map(myScore).filter(v=>v!=null);
          return `<div class="tl-month">
            <div class="tl-label"><b>${m==="00"?"Sometime that year":MONTHS[parseInt(m,10)-1]}</b>
              <span class="mono">${items.length} title${items.length>1?"s":""}${
                sc.length?" · "+(sc.reduce((a,b)=>a+b,0)/sc.length).toFixed(1)+" avg":""}</span></div>
            <div class="tl-items">${items.map(s=>{
              const ms = myScore(s);
              return `<button class="tl-card" type="button" data-open="${esc(s.id)}">
                <span class="tl-dot" style="background:${INK_PAIRS[hash(s.id)%INK_PAIRS.length][0]}"></span>
                <span class="tl-name">${esc(s.title)}${s.pick?" ★":""}</span>
                ${ms!=null?`<span class="tl-score mono">${ms}</span>`:""}
              </button>`;
            }).join("")}</div>
          </div>`;
        }).join("")}</div>
      </section>`;
    }).join("") : `<p class="empty">Nothing dated yet. Open any show and set the month you finished it.</p>`}`;

  const da = $("#datemAll");
  if (da) da.onclick = ()=>{
    if (!confirm("Give all "+unlogged.length+" undated watched shows the year "+thisYear()+"?")) return;
    unlogged.forEach(s=>{ s.watched = String(thisYear()); });
    markDirty(); renderChrome(); renderDiary();
    toast("Dated — open any of them to set the month");
  };
}

/* ── the ranking ────────────────────────────────────────────── */
function renderRanking(){
  const cols = [["title","Title","l"],["year","Year","n"],
    ...CRITERIA.map(([k,n],i)=>["c"+i,n,"n"]),
    ["avg","Mine","n"],["imdb","IMDb","n"],["gap","Gap","n"]];
  const val = (s,k)=>{
    if (k==="title") return s.title;
    if (k==="year") return s.year||0;
    if (k==="avg") return myScore(s);
    if (k==="imdb") return s.imdb??null;
    if (k==="gap") return gapOf(s);
    return Array.isArray(s.scores) ? s.scores[+k.slice(1)] : null;
  };
  const rows = DATA.shows.filter(s=>myScore(s)!=null).sort((a,b)=>{
    const av = val(a,rankSort.key), bv = val(b,rankSort.key);
    if (rankSort.key==="title") return rankSort.dir * String(av).localeCompare(String(bv));
    return rankSort.dir * ((av??-99) - (bv??-99)) || a.title.localeCompare(b.title);
  });

  $("#page").innerHTML = `
    <div class="pagehead">
      <h2 class="pagetitle">The ranking</h2>
      <p class="fine">Every show you've scored, ${rows.length} of them. Tap a column to rank by it —
      the five marks stand on their own, so you can find the best chemistry or the sharpest plot
      without the average flattening it.</p>
    </div>
    <div class="tablewrap">
      <table class="rank">
        <thead><tr><th class="num">#</th>${cols.map(([k,n,t])=>
          `<th class="${t==="n"?"num":""}${rankSort.key===k?" sorted":""}">
            <button type="button" data-sort="${k}">${n}${rankSort.key===k?(rankSort.dir<0?" ▾":" ▴"):""}</button></th>`).join("")}</tr></thead>
        <tbody>${rows.map((s,i)=>{
          const g = gapOf(s);
          return `<tr data-open="${esc(s.id)}">
            <td class="num mono dim">${i+1}</td>
            <td class="l"><b>${esc(s.title)}</b>${s.pick?' <span class="tag">★</span>':""}${isFilm(s)?' <span class="tag">film</span>':""}</td>
            <td class="num mono dim">${s.year||"—"}</td>
            ${CRITERIA.map((c,ci)=>{
              const v = Array.isArray(s.scores)?s.scores[ci]:null;
              return `<td class="num mono">${v!=null?`<span class="pip" style="--p:${v/5*100}%">${v.toFixed(1)}</span>`:"·"}</td>`;
            }).join("")}
            <td class="num mono strong">${myScore(s).toFixed(1)}</td>
            <td class="num mono dim">${s.imdb??"—"}</td>
            <td class="num mono ${g==null?"dim":g>0?"up":"down"}">${g==null?"—":(g>0?"+":"")+g.toFixed(1)}</td>
          </tr>`;
        }).join("")}</tbody>
      </table>
    </div>`;
}

/* ── the numbers ────────────────────────────────────────────── */
function bars(items, opts){
  const o = opts||{};
  const max = Math.max(...items.map(i=>i.v), o.max||0) || 1;
  return `<div class="bars">${items.map(i=>`
    <div class="brow">
      <span class="bname">${esc(i.k)}</span>
      <span class="btrack"><i style="width:${Math.max(2,i.v/max*100)}%;background:${i.c||"var(--pink)"}"></i></span>
      <span class="bval mono">${o.fmt?o.fmt(i.v):i.v}</span>
    </div>`).join("")}</div>`;
}
function renderNumbers(){
  const all = DATA.shows;
  const watched = all.filter(s=>s.status==="W");
  const scored = all.filter(s=>myScore(s)!=null);
  const avg = scored.length ? scored.map(myScore).reduce((a,b)=>a+b,0)/scored.length : 0;
  const best = scored.slice().sort((a,b)=>myScore(b)-myScore(a))[0];
  const worst = scored.slice().sort((a,b)=>myScore(a)-myScore(b))[0];

  const byYear = {};
  scored.forEach(s=>{ if(s.year){ (byYear[s.year]=byYear[s.year]||[]).push(myScore(s)); }});
  const yearRows = Object.keys(byYear).sort().map(y=>({
    k:y, v:Math.round(byYear[y].reduce((a,b)=>a+b,0)/byYear[y].length*100)/100 }));

  const gW={}, gL={};
  all.forEach(s=>genresOf(s).forEach(g=>{
    if (s.status==="W") gW[g]=(gW[g]||0)+1;
    if (s.status==="L") gL[g]=(gL[g]||0)+1;
  }));
  const topGenres = Object.keys({...gW,...gL})
    .map(g=>({g, w:gW[g]||0, l:gL[g]||0, t:(gW[g]||0)+(gL[g]||0)}))
    .sort((a,b)=>b.t-a.t).slice(0,10);
  const gMax = Math.max(...topGenres.map(x=>x.t),1);

  const nets = {};
  watched.forEach(s=>netsOf(s).forEach(n=>nets[n]=(nets[n]||0)+1));
  const netRows = Object.entries(nets).sort((a,b)=>b[1]-a[1]).slice(0,10)
    .map(([k,v])=>({k, v, c:"var(--blue)"}));

  const full = all.filter(s=>Array.isArray(s.scores) && s.scores.filter(n=>typeof n==="number").length===5);
  const critRows = CRITERIA.map(([k,n],i)=>{
    const vals = full.map(s=>s.scores[i]).filter(v=>typeof v==="number");
    return {k:n, v: vals.length ? Math.round(vals.reduce((a,b)=>a+b,0)/vals.length*100)/100 : 0,
            c:"var(--violet)"};
  });

  const gaps = all.filter(s=>gapOf(s)!=null).sort((a,b)=>gapOf(b)-gapOf(a));
  const over = gaps.slice(0,5), under = gaps.slice(-5).reverse();
  const cc = {};
  all.forEach(s=>{ const k = s.country||"untagged"; cc[k]=(cc[k]||0)+1; });
  const dropped = all.filter(s=>s.status==="D");

  $("#page").innerHTML = `
    <div class="pagehead">
      <h2 class="pagetitle">The numbers</h2>
      <p class="fine">Your taste, counted. Everything here comes from the ${all.length} titles in the
      library — ${scored.length} of them scored.</p>
    </div>

    <div class="tiles">
      <button type="button" class="tile" data-stat="W" title="Show everything you've finished"><span class="t-n">${watched.length}</span><span class="t-k">Finished</span></button>
      <div class="tile"><span class="t-n">${avg.toFixed(2)}</span><span class="t-k">Average score</span></div>
      <div class="tile"><span class="t-n">${full.length}</span><span class="t-k">Scored all five ways</span></div>
      <button type="button" class="tile" data-stat="D" title="Show everything you dropped"><span class="t-n">${dropped.length}</span><span class="t-k">Dropped</span></button>
    </div>

    <div class="twoup">
      <div class="panel"><span class="label">Your highest</span>
        <button class="bigname" type="button" data-open="${best?esc(best.id):""}">${best?esc(best.title):"—"}</button>
        <span class="mono">${best?myScore(best).toFixed(1)+" / 5":""}</span></div>
      <div class="panel"><span class="label">Your lowest</span>
        <button class="bigname" type="button" data-open="${worst?esc(worst.id):""}">${worst?esc(worst.title):"—"}</button>
        <span class="mono">${worst?myScore(worst).toFixed(1)+" / 5":""}</span></div>
    </div>

    <section class="sec">
      <div class="sec-h"><h2>Which of the five drives your verdict</h2><div class="rule"></div></div>
      <p class="fine" style="margin-bottom:14px">Averaged across the ${full.length} shows you scored on
      all five. The one that runs highest is what you forgive a show for; the lowest is what you notice.</p>
      ${bars(critRows,{max:5,fmt:v=>v.toFixed(2)})}
    </section>

    <section class="sec">
      <div class="sec-h"><h2>Average score by release year</h2><div class="rule"></div></div>
      ${yearRows.length?bars(yearRows,{max:5,fmt:v=>v.toFixed(2)}):`<p class="noyet">Not enough scored yet.</p>`}
    </section>

    <section class="sec">
      <div class="sec-h"><h2>What you finish vs. what you collect</h2><div class="rule"></div></div>
      <p class="fine" style="margin-bottom:14px">Pink is finished, blue is still on the watchlist.</p>
      <div class="bars">${topGenres.map(x=>`
        <div class="brow">
          <span class="bname">${esc(x.g)}</span>
          <span class="btrack split">
            <i style="width:${x.w/gMax*100}%;background:var(--pink)"></i>
            <i style="width:${x.l/gMax*100}%;background:var(--blue)"></i></span>
          <span class="bval mono">${x.w}/${x.l}</span>
        </div>`).join("")}</div>
    </section>

    <section class="sec">
      <div class="sec-h"><h2>Where you actually watch</h2><div class="rule"></div></div>
      ${netRows.length?bars(netRows):`<p class="noyet">No platforms recorded.</p>`}
    </section>

    <section class="sec">
      <div class="sec-h"><h2>You vs. the crowd</h2><div class="rule"></div></div>
      <div class="twoup">
        <div><span class="label">You liked these more than everyone else</span>
          <ol class="gaplist">${over.map(s=>`<li><button type="button" data-open="${esc(s.id)}">${esc(s.title)}</button>
            <span class="mono up">+${gapOf(s).toFixed(1)}</span></li>`).join("")}</ol></div>
        <div><span class="label">And these you didn't buy</span>
          <ol class="gaplist">${under.map(s=>`<li><button type="button" data-open="${esc(s.id)}">${esc(s.title)}</button>
            <span class="mono down">${gapOf(s).toFixed(1)}</span></li>`).join("")}</ol></div>
      </div>
    </section>

    ${dropped.length?`<section class="sec">
      <div class="sec-h"><h2>The ones you walked away from</h2><div class="rule"></div></div>
      <ol class="gaplist">${dropped.map(s=>`<li><button type="button" data-open="${esc(s.id)}">${esc(s.title)}</button>
        <span class="mono dim">${esc(s.progress||"no note on where you stopped")}</span></li>`).join("")}</ol>
    </section>`:""}

    <section class="sec">
      <div class="sec-h"><h2>Where they're from</h2><div class="rule"></div></div>
      ${bars(Object.entries(cc).sort((a,b)=>b[1]-a[1]).map(([k,v])=>({
        k: k==="untagged" ? "Not tagged yet" : countryName(k), v,
        c: k==="untagged" ? "var(--ink-soft)" : "var(--grass)" })))}
    </section>`;
}

/* ── next up ────────────────────────────────────────────────── */
function renderNext(){
  const base = DATA.shows.filter(s=>s.status==="L");
  const list = visible(base);
  const scratch = DATA.scratch || [];
  $("#countLine").innerHTML =
    `<span class="big">${list.length}</span><span class="label">on the watchlist</span>
     <button class="btn solid" id="shuffle" type="button">🎲 Pick one for me</button>`;
  const sh = $("#shuffle");
  if (sh) sh.onclick = ()=>{
    if (!list.length) return toast("Nothing left to pick from");
    const pick = list[Math.floor(Math.random()*list.length)];
    toast("Tonight: "+pick.title);
    go("show/"+pick.id);
  };

  $("#page").innerHTML = `
    <div class="pagehead">
      <h2 class="pagetitle">Next up</h2>
      <p class="fine">${base.length} shows you've lined up and not started.${editMode && base.length ? `
        <span class="rm-hint">Changed your mind about one? <span class="on-touch">Press and hold</span><span class="on-mouse">Right-click</span> its poster to remove it.</span>` : ""}</p>
    </div>

    ${hook("excited")}

    <div class="shortlist" id="shortDrop">
      <div class="sec-h"><h2>Your shortlist</h2><div class="rule"></div>
        <span class="label">${scratch.length||"nothing"} jotted down</span></div>
      <p class="fine">Type a name and pick the drama, or <b>press and hold any poster</b> and choose Shortlist. Nothing here has to exist in the library.</p>
      ${scratch.length ? `<ol class="slist">${scratch.map((t,i)=>`
        <li>
          <span class="n">${i+1}</span>
          ${hook("shortRow", t, i) || `<span class="t" data-sc="${i}" contenteditable="true" spellcheck="false">${esc(t)}</span>`}
          <button class="mv" type="button" data-up="${i}" title="Move up" ${i===0?"disabled":""}>↑</button>
          <button class="mv" type="button" data-down="${i}" title="Move down" ${i===scratch.length-1?"disabled":""}>↓</button>
          ${hook("shortHit", t) ? "" : `<button class="promote" type="button" data-prom="${i}">To library</button>`}
          <button class="x" type="button" data-rmsc="${i}" aria-label="Remove">×</button>
        </li>`).join("")}</ol>`
      : `<p class="shortempty">Nothing on it yet.</p>`}
      <div class="addshort">
        <input id="scIn" placeholder="A title you keep meaning to watch" aria-label="A title you keep meaning to watch" autocomplete="off">
        <button class="btn" id="scAdd" type="button">Add</button>
      </div>
      <div class="find-list" id="scList" aria-live="polite"></div>
    </div>

    <div class="sec-h" style="margin-top:38px"><h2>Everything on the watchlist</h2><div class="rule"></div></div>
    <div class="grid flat">${list.length?list.map(cardHTML).join(""):`<p class="empty">Nothing matches.</p>`}</div>`;

  const addSc = (text)=>{
    const box = $("#scIn");
    const v = (text!=null ? text : (box ? box.value : "")).trim();
    if (!v) return;
    if (text==null && hook("shortAdd", v)) return;      /* catalog.js works out which drama it is */
    if ((DATA.scratch||[]).includes(v)) return toast(v+" is already on the shortlist");
    DATA.scratch = (DATA.scratch||[]).concat([v]);
    markDirty(); renderNext();
    const nb = $("#scIn"); if (nb && text==null) nb.focus();
  };
  const ab = $("#scAdd"); if (ab) ab.onclick = ()=>addSc();
  const ib = $("#scIn");
  if (ib) ib.addEventListener("keydown", e=>{ if (e.key==="Enter"){ e.preventDefault(); addSc(); }});

  $$("#page [data-rmsc]").forEach(b=>b.onclick = ()=>{
    DATA.scratch.splice(+b.dataset.rmsc,1); markDirty(); renderNext(); });
  $$("#page [data-up]").forEach(b=>b.onclick = ()=>{
    const i = +b.dataset.up; if (i<1) return;
    const a = DATA.scratch; [a[i-1],a[i]] = [a[i],a[i-1]]; markDirty(); renderNext(); });
  $$("#page [data-down]").forEach(b=>b.onclick = ()=>{
    const i = +b.dataset.down, a = DATA.scratch;
    if (i>=a.length-1) return;
    [a[i+1],a[i]] = [a[i],a[i+1]]; markDirty(); renderNext(); });
  $$("#page [data-sc]").forEach(el=>{
    el.addEventListener("input", ()=>{ DATA.scratch[+el.dataset.sc] = el.innerText.trim(); markDirty(); });
    el.addEventListener("keydown", e=>{ if (e.key==="Enter"){ e.preventDefault(); el.blur(); }});
  });
  $$("#page [data-prom]").forEach(b=>b.onclick = ()=>{
    const i = +b.dataset.prom, title = DATA.scratch[i];
    if (!title) return;
    let id = slugify(title), n = 1;
    while (get(id)) { n++; id = slugify(title)+"-"+n; }
    DATA.shows.unshift({ id, title, status:"L" });
    DATA.scratch.splice(i,1);
    markDirty(); renderChrome();
    toast(title+" added to the library");
    go("show/"+id);
    hook("promoted", get(id), title);
  });
}

/* ── article ────────────────────────────────────────────────── */
function renderReader(){
  const s = get(openId);
  if (!s) return;
  const r = $("#reader");
  /* a new drama starts at the top; a change on the one you're reading leaves you where you are */
  if (!r.classList.contains("on")) readerFrom = scrollY;
  const y = readerShows===s.id ? scrollY : 0;
  readerShows = s.id;
  r.classList.add("on");
  r.innerHTML = articleHTML(s);
  const settle = ()=>{ if (openId===s.id) scrollTo({top:y, behavior:"instant"}); };
  settle(); if (y) requestAnimationFrame(settle);
  wireArticle(s);
}
function closeShow(){
  const back = hook("backHash");
  if (back) location.hash = back; else go(view);
}
function ytId(u){
  const m = String(u).match(/(?:youtu\.be\/|v=|embed\/|shorts\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : null;
}
function hostOf(u){ try{ return new URL(u).hostname.replace(/^www\./,""); }catch(e){ return "the web"; } }

function articleHTML(s){
  const [bg,fg] = INK_PAIRS[hash(s.id)%INK_PAIRS.length];
  const st = STATUS[s.status]||STATUS.L;
  const ms = myScore(s), gp = gapOf(s);
  const lay = s.layout || "standard";
  const poster = mediaSrc(s.poster);

  const facts = [];
  if (s.status!=="N" && !s.watched) facts.push(st.name);
  if (s.year) facts.push(s.year);
  if (isFilm(s)) facts.push("Film");
  if (s.country) facts.push(countryName(s.country));
  if (s.network) facts.push(s.network);
  if (s.imdb) facts.push("IMDb "+s.imdb);
  if (s.watched) facts.push(dateWord(s)+" "+watchLabel(s.watched));
  if (s.progress) facts.push(s.progress);
  if (s.comment) facts.push(s.comment);

  const hero = `
    <article class="r-hero" style="background:${bg}; color:${fg}">
      <div class="dots"></div>
      ${s.pick?`<div class="pickbanner">★ Didi's Pick</div>`:""}
      <div class="r-kicker" data-edit="genres" data-empty="Add genres, comma separated">${esc(s.genres||"")}</div>
      <h1 class="r-title" data-edit="title">${esc(s.title)}</h1>
      <div class="r-facts">${facts.map(f=>`<span class="fact">${esc(f)}</span>`).join("")}</div>
    </article>`;

  const posterBroken = !!s.poster && !poster;
  /* poster and title side by side, in one panel */
  const top = `<div class="show-top${poster?"":" solo"}">${poster?imgTag(s.poster,"r-poster",s.title+" poster"):""}${hero}</div>`;
  const posterBlock = poster
    ? `<div class="row editonly" style="margin-top:12px">
         <button class="btn ghost" id="posterSwap" type="button">Replace poster</button>
         <button class="btn ghost" id="posterRm" type="button">✕ Remove poster</button></div>`
    : `${posterBroken?`<p class="noyet editonly" style="margin-top:26px">The poster for this one is missing — it was added but never saved to GitHub. Clear it below, then drop a new one in.</p>`:""}
       <div class="drop editonly" id="posterDrop" style="margin-top:26px">Add a poster — click, or drag one in</div>
       ${posterBroken?`<div class="row editonly" style="margin-top:10px">
         <button class="btn ghost" id="posterRm" type="button">✕ Clear the dead link</button></div>`:""}`;

  const details = `
    <section class="sec editonly">
      <div class="sec-h"><h2>Details</h2><div class="rule"></div></div>
      <div class="fgrid">
        <label class="field"><span class="label">Series or film</span>
          <select id="f-kind">${KINDS.map(([k,l])=>
            `<option value="${k}"${(s.kind||"series")===k?" selected":""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span class="label">Released</span>
          <input id="f-year" type="number" min="1950" max="2040" value="${s.year||""}"></label>
        <label class="field"><span class="label">From</span>
          <select id="f-country"><option value="">Not tagged</option>${COUNTRIES.map(([k,l])=>
            `<option value="${k}"${s.country===k?" selected":""}>${l}</option>`).join("")}</select></label>
        <label class="field"><span class="label">Platform</span>
          <input id="f-network" value="${esc(s.network||"")}" placeholder="tvN, Netflix"></label>
        <label class="field"><span class="label">IMDb</span>
          <input id="f-imdb" type="number" step="0.1" min="0" max="10" value="${s.imdb||""}"></label>
        <label class="field"><span class="label">Status</span>
          <select id="f-status">${ORDER.map(k=>`<option value="${k}"${s.status===k?" selected":""}>${STATUS[k].name} — ${esc(STATUS[k].hint)}</option>`).join("")}</select></label>
        <label class="field"><span class="label">${dateWord(s)} — year</span>
          <input id="f-wyear" type="number" min="1990" max="2040" placeholder="${thisYear()}"
            value="${s.watched?String(s.watched).split("-")[0]:""}"></label>
        <label class="field"><span class="label">${dateWord(s)} — month</span>
          <select id="f-wmonth"><option value="">—</option>${MONTHS.map((m,i)=>{
            const v = String(i+1).padStart(2,"0");
            const cur = s.watched ? String(s.watched).split("-")[1] : "";
            return `<option value="${v}"${cur===v?" selected":""}>${m}</option>`;
          }).join("")}</select></label>
        <label class="field"><span class="label">Where you stopped</span>
          <input id="f-progress" value="${esc(s.progress||"")}" placeholder="ep 9"></label>
        <label class="field"><span class="label">Note</span>
          <input id="f-comment" value="${esc(s.comment||"")}" placeholder="Downloaded, film not a series…"></label>
      </div>
      <div class="row" style="margin-top:16px">
        <button class="btn" id="pickToggle" type="button" aria-pressed="${!!s.pick}">
          ${s.pick?"★ A Didi's Pick":"☆ Make it a pick"}</button>
      </div>
      <div class="sec-h" style="margin-top:26px"><h2>Article layout</h2><div class="rule"></div></div>
      <div class="laypick">${LAYOUTS.map(([v,n])=>
        `<button type="button" data-lay="${v}" aria-pressed="${lay===v}">${n}</button>`).join("")}</div>
    </section>`;

  const scoreRows = CRITERIA.map(([k,n],i)=>{
    const v = Array.isArray(s.scores) ? s.scores[i] : null;
    return `<div class="srow"><span class="sn">${n}</span>
      <span class="bar" data-bar="${i}" role="slider" tabindex="0"
        aria-label="${n}" aria-valuemin="0" aria-valuemax="5" aria-valuenow="${v||0}">
        <i style="width:${v?(v/5*100):0}%"></i></span>
      <span class="sv" data-sv="${i}">${v!=null?Number(v).toFixed(1):"—"}</span></div>`;
  }).join("");

  /* sections with nothing in them are only shown to whoever can fill them */
  const empty = yes=>yes ? " is-empty" : "";
  const scores = `
    <section class="sec${empty(ms==null)}">
      <div class="sec-h"><h2>The scorecard</h2><div class="rule"></div></div>
      <div class="row editonly overallrow">
        <span class="label">One score for the lot</span>
        <input id="f-overall" type="number" step="0.1" min="0" max="5" placeholder="4.2"
          value="${ms!=null?ms:""}">
        <button class="btn" id="applyOverall" type="button">Set all five</button>
        <span class="label dim">then nudge any bar</span>
      </div>
      <div class="scores${empty(!Array.isArray(s.scores))}">${scoreRows}</div>
      <div class="verdict">
        <span class="bignum" id="bigAvg">${ms!=null?ms:"—"}<small>/5</small></span>
        <span class="label">${Array.isArray(s.scores)?"Your verdict · average of five":(ms!=null?"Your overall score":"Not scored yet")}${
          gp!=null?`<br><span class="${gp>0?"up":"down"}">${gp>0?"+":""}${gp.toFixed(1)} against IMDb's ${s.imdb}</span>`:""}</span>
        <span class="row editonly" style="margin-left:auto">
          <button class="btn ghost" id="clearScores" type="button">Clear marks</button></span>
      </div>
    </section>`;

  const review = (s.review||"").trim();
  const reviewBlock = `
    <section class="sec${empty(!review)}">
      <div class="sec-h"><h2>The write-up</h2><div class="rule"></div></div>
      <div class="prose" data-edit="review" data-empty="Say your piece. Leave a blank line between paragraphs.">${
        review ? review.split(/\n{2,}/).map(p=>"<p>"+esc(p).replace(/\n/g,"<br>")+"</p>").join("") : ""
      }</div>
    </section>`;

  const gallery = (s.gallery||[]);
  const anyStill = gallery.some(g=>mediaSrc(g.src)) || (editMode && gallery.length);
  const galBlock = `
    <section class="sec sec-gal${empty(!anyStill)}">
      <div class="sec-h"><h2>Stills</h2><div class="rule"></div></div>
      ${anyStill?`<div class="gal">${gallery.map((g,i)=>{
        const src = mediaSrc(g.src);
        if (!src && !editMode) return "";
        return `<figure>
          ${src ? imgTag(g.src,"",g.caption||s.title)
                : `<div class="missingpic">Missing —<br>remove it</div>`}
          <button class="x" type="button" data-rmimg="${i}" aria-label="Remove this picture">×</button>
          <figcaption data-edit="gallery.${i}.caption" data-empty="Caption">${esc(g.caption||"")}</figcaption>
        </figure>`;
      }).join("")}</div>`:""}
      <div class="drop editonly" id="galDrop" style="margin-top:14px">Add pictures — click, drag them in, or just paste</div>
    </section>`;

  const vids = (s.videos||[]);
  const vidBlock = `
    <section class="sec sec-vid${empty(!vids.length)}">
      <div class="sec-h"><h2>Watch</h2><div class="rule"></div></div>
      ${vids.length?`<div class="vids">${vids.map((v,i)=>{
        const id = ytId(v.url);
        const body = id
          ? `<div class="vembed"><iframe src="https://www.youtube-nocookie.com/embed/${esc(id)}" title="${esc(v.title||"Trailer")}" allow="accelerometer; clipboard-write; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe></div>`
          : `<a class="vlink" href="${esc(v.url)}" target="_blank" rel="noopener noreferrer"><span class="play">▶︎</span><span><b>${esc(v.title||"Watch the clip")}</b><span>${esc(v.url)}</span></span></a>`;
        return `<div class="vrow"><div style="flex:1;min-width:0">${body}</div>
          <button class="x editonly" type="button" data-rmvid="${i}" aria-label="Remove video">×</button></div>`;
      }).join("")}</div>`:""}
      <div class="row editonly" style="margin-top:14px">
        <input id="vidUrl" placeholder="Paste a YouTube or trailer link" class="growinput">
        <button class="btn" id="vidAdd" type="button">Add</button>
      </div>
    </section>`;

  const body = (lay==="poster")
    ? `<div class="posterwrap">${poster?imgTag(s.poster,"r-poster",""):""}${hero}</div>
       <div class="after-poster">${poster?"":posterBlock}${details}${scores}${reviewBlock}${galBlock}${vidBlock}</div>`
    : (lay==="quick")
    ? `${hero}${details}${scores}${reviewBlock}${vidBlock}${galBlock}`
    : (lay==="essay")
    ? `${top}${posterBlock}${galBlock}${reviewBlock}${scores}${vidBlock}${details}`
    : `${top}${posterBlock}${scores}${reviewBlock}${galBlock}${vidBlock}${details}`;

  return `
  <div class="r-bar"><div class="r-bar-in">
    <button class="btn" id="backBtn" type="button">← Back</button>
    <span class="label" style="margin-left:auto"></span>
  </div></div>
  <div class="r-body lay-${lay}" id="artBody">${body}
    <div class="del-row editonly"><button class="btn ghost" id="delBtn" type="button" title="You can undo this">Delete this drama…</button></div></div>`;
}

function wireArticle(s){
  const id = s.id;
  const on = (sel,ev,fn)=>{ const e=$(sel); if(e) e.addEventListener(ev,fn); };

  on("#backBtn","click",closeShow);
  on("#delBtn","click",()=>{
    hook("remove", s);
  });

  $$("#reader [data-edit]").forEach(el=>{
    el.setAttribute("contenteditable", editMode ? "true" : "false");
    el.addEventListener("input", ()=>{
      const path = el.dataset.edit;
      const val = el.innerText.replace(/ /g," ").replace(/\n{3,}/g,"\n\n").trim();
      if (path==="review") s.review = val;
      else if (path==="title") s.title = val;
      else if (path==="genres") s.genres = val;
      else if (path.startsWith("gallery.")){
        const i = parseInt(path.split(".")[1],10);
        if (s.gallery && s.gallery[i]) s.gallery[i].caption = val;
      }
      markDirty();
    });
  });

  const bind = (sel, fn)=>on(sel,"input",e=>{ fn(e.target.value); markDirty(); });
  bind("#f-network", v=>s.network=v);
  bind("#f-progress", v=>{ s.progress=v||undefined; s.touched = new Date().toISOString().slice(0,10); });
  bind("#f-comment", v=>s.comment=v||undefined);
  bind("#f-year", v=>s.year = v?parseInt(v,10):undefined);
  bind("#f-imdb", v=>s.imdb = v?parseFloat(v):undefined);
  on("#f-country","change",e=>{ s.country = e.target.value||undefined; markDirty(); renderReader(); });
  on("#f-kind","change",e=>{ s.kind = e.target.value==="film" ? "film" : undefined; markDirty(); renderReader(); });

  /* Status change also dates it, so the diary fills itself in */
  on("#f-status","change",e=>{
    const was = s.status;
    s.status = e.target.value;
    s.touched = new Date().toISOString().slice(0,10);
    const before = s.watched;
    dateStatus(s, was);
    if (s.watched && s.watched!==before) toast(dateWord(s)+" "+watchLabel(s.watched)+" — change it in Details");
    markDirty(); renderChrome(); renderReader();
    if (s.status==="W" && was!=="W") hook("finish", s);
    if (s.status==="E" && was!=="E") hook("excite", s);
  });

  /* The month alone is enough now — the year fills itself in */
  const setWatched = ()=>{
    const ye = $("#f-wyear"), me = $("#f-wmonth");
    let y = ye ? ye.value.trim() : "";
    const m = me ? me.value : "";
    if (!y && m){ y = String(thisYear()); if (ye) ye.value = y; }
    s.watched = y ? (m ? y+"-"+m : y) : undefined;
    markDirty(); renderChrome();
  };
  on("#f-wyear","input",setWatched);
  on("#f-wmonth","change",setWatched);

  on("#pickToggle","click",()=>{
    if (s.pick) delete s.pick; else s.pick = true;
    markDirty(); renderChrome(); renderReader();
    toast(s.pick ? "Added to Didi's Picks" : "Removed from Didi's Picks");
  });

  $$("[data-lay]").forEach(b=>b.addEventListener("click",()=>{
    s.layout = b.dataset.lay; markDirty(); renderReader(); }));

  /* one number, all five marks — then nudge whichever you like */
  on("#applyOverall","click",()=>{
    const v = parseFloat(($("#f-overall")||{}).value);
    if (isNaN(v) || v<0 || v>5) return toast("Give it a number between 0 and 5");
    const r = Math.round(v*10)/10;
    s.scores = [r,r,r,r,r];
    delete s.myRate;
    markDirty(); renderReader();
    toast("All five set to "+r.toFixed(1)+" — drag any bar to adjust");
  });

  $$("#reader [data-bar]").forEach(bar=>{
    const idx = +bar.dataset.bar;
    const apply = ev=>{
      if (!editMode) return;
      const rect = bar.getBoundingClientRect();
      const x = ((ev.clientX ?? 0) - rect.left) / rect.width;
      setScore(s, idx, Math.max(0, Math.min(5, Math.round(x*5*10)/10)));
    };
    bar.addEventListener("click", e=>{ if (editMode && e.pointerType==="touch") apply(e); });
    bar.addEventListener("pointerdown", e=>{
      if (!editMode || e.pointerType==="touch") return;
      bar.setPointerCapture(e.pointerId); apply(e);
      const move = ev=>apply(ev);
      bar.addEventListener("pointermove",move);
      document.addEventListener("pointerup", ()=>bar.removeEventListener("pointermove",move), {once:true});
    });
    bar.addEventListener("keydown", e=>{
      if (!editMode) return;
      const cur = (Array.isArray(s.scores)?s.scores[idx]:0)||0;
      if (e.key==="ArrowRight"||e.key==="ArrowUp"){ setScore(s,idx,Math.min(5,cur+0.1)); e.preventDefault(); }
      if (e.key==="ArrowLeft"||e.key==="ArrowDown"){ setScore(s,idx,Math.max(0,cur-0.1)); e.preventDefault(); }
    });
  });
  on("#clearScores","click",()=>{ delete s.scores; delete s.myRate; markDirty(); renderReader(); });

  on("#posterDrop","click",()=>pickFiles("image/*",false,f=>addPoster(s,f[0])));
  on("#posterSwap","click",()=>pickFiles("image/*",false,f=>addPoster(s,f[0])));
  on("#posterRm","click",()=>removePoster(s));
  on("#galDrop","click",()=>pickFiles("image/*",true,f=>addGallery(s,[...f])));
  $$("[data-rmimg]").forEach(b=>b.addEventListener("click",()=>{
    const i = +b.dataset.rmimg;
    const gone = (s.gallery||[])[i];
    if (gone) forgetImage(gone.src);
    s.gallery.splice(i,1);
    if (!s.gallery.length) delete s.gallery;
    markDirty(); renderReader();
    toast("Picture removed — hit Save to publish that");
  }));
  $$("[data-rmvid]").forEach(b=>b.addEventListener("click",()=>{
    s.videos.splice(+b.dataset.rmvid,1); markDirty(); renderReader(); }));
  on("#vidAdd","click",()=>{
    let u = ($("#vidUrl").value||"").trim(); if (!u) return;
    if (!/^https?:\/\//i.test(u)) u = "https://"+u;
    s.videos = (s.videos||[]).concat([{url:u, title:"Watch on "+hostOf(u)}]);
    markDirty(); renderReader();
  });

  const bodyEl = $("#artBody");
  if (bodyEl){
    bodyEl.addEventListener("dragover", e=>{ if(editMode){ e.preventDefault(); $("#dropveil").classList.add("on"); }});
    bodyEl.addEventListener("dragleave", ()=>$("#dropveil").classList.remove("on"));
    bodyEl.addEventListener("drop", e=>{
      $("#dropveil").classList.remove("on");
      if (!editMode) return;
      e.preventDefault();
      const files = [...(e.dataTransfer.files||[])].filter(f=>f.type.startsWith("image/"));
      if (!files.length) return;
      if (!mediaSrc(s.poster)) { addPoster(s, files[0]); if (files.length>1) addGallery(s, files.slice(1)); }
      else addGallery(s, files);
    });
  }
  if (window.decorateArticle) try { decorateArticle(s); } catch(e){}
}
function setScore(s, idx, val){
  if (!Array.isArray(s.scores)) s.scores = [null,null,null,null,null];
  s.scores[idx] = Math.round(val*10)/10;
  const bar = document.querySelector(`[data-bar="${idx}"]`);
  if (bar){ bar.querySelector("i").style.width = (s.scores[idx]/5*100)+"%";
            bar.setAttribute("aria-valuenow", s.scores[idx]); }
  const sv = document.querySelector(`[data-sv="${idx}"]`);
  if (sv) sv.textContent = s.scores[idx].toFixed(1);
  const big = $("#bigAvg"), a = avgOf(s.scores);
  if (big) big.innerHTML = (a!=null?a:"—")+"<small>/5</small>";
  markDirty();
}

/* ── media ──────────────────────────────────────────────────── */
function pickFiles(accept, multiple, cb){
  const i = document.createElement("input");
  i.type="file"; i.accept=accept; i.multiple=!!multiple; i.className="hidden";
  i.onchange = ()=>{ if (i.files && i.files.length) cb(i.files); i.remove(); };
  document.body.appendChild(i); i.click();
}
function queueImage(showId, file){
  const ext = (file.name.split(".").pop()||"jpg").toLowerCase().replace(/[^a-z0-9]/g,"") || "jpg";
  const path = "images/"+showId+"-"+Date.now()+"-"+Math.random().toString(36).slice(2,6)+"."+ext;
  pending[path] = { blob:file, url:URL.createObjectURL(file) };
  broken.delete(path);
  idbPut(path, file);
  return path;
}
function forgetImage(path){
  if (!path) return;
  const wasPending = !!pending[path];
  const wasCommitted = wasPending ? pending[path].done : true;
  if (wasPending){
    try { URL.revokeObjectURL(pending[path].url); } catch(e){}
    delete pending[path];
    if (!wasCommitted) idbDel(path);
  }
  broken.delete(path);
  if (wasCommitted && /^images\//.test(path) && !trash.includes(path)){ trash.push(path); saveTrash(); }
}
function removePoster(s){
  forgetImage(s.poster); delete s.poster; markDirty();
  if (openId) renderReader(); else renderView();
  toast("Poster removed — hit Save to publish that");
}
function tooBig(file){
  if (file.size > 20*1024*1024){ toast("That picture is over 20 MB — too big for GitHub"); return true; }
  return false;
}
function addPoster(s, file){
  if (!file || tooBig(file)) return;
  forgetImage(s.poster);
  s.poster = queueImage(s.id, file); markDirty(); renderReader();
}
function addGallery(s, files){
  const ok = files.filter(f=>f && f.type.startsWith("image/") && !tooBig(f));
  if (!ok.length) return;
  s.gallery = (s.gallery||[]).concat(ok.map(f=>({src:queueImage(s.id,f), caption:""})));
  markDirty(); renderReader();
}
document.addEventListener("paste", e=>{
  if (!editMode || !openId) return;
  const items = [...(e.clipboardData?.items||[])].filter(i=>i.type.startsWith("image/"));
  if (!items.length) return;
  e.preventDefault();
  const s = get(openId);
  const files = items.map(i=>i.getAsFile()).filter(Boolean);
  if (!mediaSrc(s.poster) && files.length) addPoster(s, files[0]);
  else addGallery(s, files);
  toast("Picture added — hit Save to publish it");
});

/* ── wiring ─────────────────────────────────────────────────── */
function setEdit(v){
  editMode = v;
  document.body.classList.toggle("editing", v);
  const t = $("#editToggle");
  if (t){ t.setAttribute("aria-pressed", String(v)); t.textContent = v ? "✓ Editing" : "✎ Edit mode"; }
}
function typingInField(){
  const a = document.activeElement;
  return a && (a.tagName==="INPUT"||a.tagName==="TEXTAREA"||a.tagName==="SELECT"||a.isContentEditable);
}
function addToShortlist(title){
  if (!title) return;
  DATA.scratch = DATA.scratch || [];
  if (DATA.scratch.includes(title)) return toast(title+" is already on the shortlist");
  DATA.scratch.push(title); markDirty();
  toast(title+" added to the shortlist");
  if (view==="next") renderNext();
}
function wireChrome(){
  $("#tabs").addEventListener("click", e=>{
    const b = e.target.closest("[data-view]"); if (b) go(b.dataset.view); });

  /* the account and Studio buttons live behind Menu on small screens */
  const menu = open=>{ $("#mastCorner").classList.toggle("open", open); $("#menuBtn").setAttribute("aria-expanded", String(open)); };
  document.addEventListener("click", e=>{
    if (e.target.closest("#menuBtn")) menu(!$("#mastCorner").classList.contains("open"));
    else if (!e.target.closest("#mastCorner") || e.target.closest("#mastCorner button")) menu(false);
  });
  document.addEventListener("keydown", e=>{ if (e.key==="Escape") menu(false); });

  $("#studioBtn").addEventListener("click", ()=>openSheet("studioSheet"));
  $("#studioClose").addEventListener("click", ()=>closeSheet("studioSheet"));
  $("#studioSheet").addEventListener("click", e=>{ if (e.target===$("#studioSheet")) closeSheet("studioSheet"); });
  $("#filterBtn").addEventListener("click", ()=>openSheet("filterSheet"));
  $("#filterClose").addEventListener("click", ()=>closeSheet("filterSheet"));
  $("#filterDone").addEventListener("click", ()=>closeSheet("filterSheet"));
  $("#filterClear").addEventListener("click", clearFilters);
  $("#filterSheet").addEventListener("click", e=>{ if (e.target===$("#filterSheet")) closeSheet("filterSheet"); });

  document.addEventListener("click", e=>{
    const o = e.target.closest("[data-open]");
    if (o && o.dataset.open) go("show/"+o.dataset.open);
    const so = e.target.closest("[data-sort]");
    if (so){
      const k = so.dataset.sort;
      rankSort = (rankSort.key===k) ? {key:k, dir:-rankSort.dir} : {key:k, dir: k==="title"?1:-1};
      renderRanking();
    }
  });

  const gridClick = e=>{
    const cyc = e.target.closest("[data-cycle]");
    if (cyc){ e.stopPropagation();
      const s = get(cyc.dataset.cycle);
      const was = s.status;
      s.status = ORDER[(ORDER.indexOf(was)+1)%ORDER.length];
      dateStatus(s, was);
      markDirty(); renderChrome(); renderView(); return; }
    const pk = e.target.closest("[data-pickit]");
    if (pk){ e.stopPropagation();
      const s = get(pk.dataset.pickit);
      if (s.pick) delete s.pick; else s.pick = true;
      markDirty(); renderChrome(); renderView();
      toast(s.pick ? s.title+" is a pick" : s.title+" is no longer a pick"); return; }
    const tl = e.target.closest("[data-tolist]");
    if (tl){ e.stopPropagation(); addToShortlist(get(tl.dataset.tolist).title); return; }
    const cp = e.target.closest("[data-clearposter]");
    if (cp){ e.stopPropagation(); removePoster(get(cp.dataset.clearposter)); return; }
    const sp = e.target.closest("[data-setposter]");
    if (sp){ e.stopPropagation();
      const s = get(sp.dataset.setposter);
      pickFiles("image/*",false,f=>{
        if (tooBig(f[0])) return;
        forgetImage(s.poster);
        s.poster = queueImage(s.id,f[0]); markDirty(); renderView();
        toast("Poster set — hit Save to publish it");
      });
      return; }
    const card = e.target.closest("[data-id]");
    if (card) go("show/"+card.dataset.id);
  };
  $("#grid").addEventListener("click", gridClick);
  $("#page").addEventListener("click", gridClick);

  const cardKey = e=>{
    if ((e.key==="Enter"||e.key===" ") && !e.target.closest("button")){
      const card = e.target.closest("[data-id]");
      if (card){ e.preventDefault(); go("show/"+card.dataset.id); }
    }
  };
  $("#grid").addEventListener("keydown", cardKey);
  $("#page").addEventListener("keydown", cardKey);

  /* dragging a cover: onto the shortlist, or a picture onto a cover */
  const dragStart = e=>{
    const card = e.target.closest("[data-id]"); if (!card) return;
    e.dataTransfer.setData("text/kpoint-id", card.dataset.id);
    e.dataTransfer.setData("text/plain", (get(card.dataset.id)||{}).title || "");
    e.dataTransfer.effectAllowed = "copy";
  };
  const dragOver = e=>{
    if (!editMode) return;
    if (!e.dataTransfer.types.includes("Files")) return;
    const card = e.target.closest("[data-id]"); if (!card) return;
    e.preventDefault(); card.classList.add("dragover");
  };
  const dragLeave = e=>{ const c = e.target.closest("[data-id]"); if (c) c.classList.remove("dragover"); };
  const dropOn = e=>{
    if (!editMode) return;
    const card = e.target.closest("[data-id]"); if (!card) return;
    const f = [...(e.dataTransfer.files||[])].find(x=>x.type.startsWith("image/"));
    card.classList.remove("dragover");
    if (!f || tooBig(f)) return;
    e.preventDefault();
    const s = get(card.dataset.id);
    forgetImage(s.poster);
    s.poster = queueImage(s.id, f); markDirty(); renderView();
    toast("Poster set for "+s.title+" — hit Save to publish it");
  };
  ["#grid","#page"].forEach(sel=>{
    const el = $(sel);
    el.addEventListener("dragstart", dragStart);
    el.addEventListener("dragover", dragOver);
    el.addEventListener("dragleave", dragLeave);
    el.addEventListener("drop", dropOn);
  });

  $("#statBand").addEventListener("click", e=>{
    const b = e.target.closest("[data-stat]"); if (b) showStatus(b.dataset.stat);
  });
  $("#page").addEventListener("click", e=>{
    const b = e.target.closest(".tile[data-stat]"); if (b) showStatus(b.dataset.stat);
  });
  $("#statusChips").addEventListener("click", e=>{
    const todo = e.target.closest("#todoChip");
    if (todo){ state.todo = !state.todo; todo.setAttribute("aria-pressed",String(state.todo)); renderView(); return; }
    const pc = e.target.closest("#pickChip");
    if (pc){ if (!state.picks) picksOnly(); state.picks = !state.picks; pc.setAttribute("aria-pressed",String(state.picks)); renderView(); return; }
    const b = e.target.closest("[data-st]"); if (!b) return;
    state.status = b.dataset.st;
    $$("#statusChips .chip[data-st]").forEach(c=>c.setAttribute("aria-pressed", String(c===b)));
    renderView();
  });
  let qt=null;
  $("#q").addEventListener("input", e=>{
    clearTimeout(qt); qt=setTimeout(()=>{ state.q=e.target.value; renderView(); },140); });
  const sel = {"#genreSel":"genre","#netSel":"net","#yearSel":"year","#watchedSel":"watched",
               "#countrySel":"country","#bandSel":"band","#kindSel":"kind","#sortSel":"sort"};
  Object.keys(sel).forEach(k=>{ const el=$(k);
    if(el) el.addEventListener("change", e=>{ state[sel[k]]=e.target.value; renderView(); }); });

  /* + Add a show — the button sits on the home page, next to search */
  window.kpOwnerAdd = name=>{
    const t = name || prompt("What's it called?"); if (!t || !t.trim()) return;
    let id = slugify(t), n = 1;
    while (get(id)) { n++; id = slugify(t)+"-"+n; }
    DATA.shows.unshift({ id, title:t.trim(), year:thisYear(), status:"S", watched:logMonth() });
    setEdit(true); markDirty(); renderChrome(); go("show/"+id);
  };
  $("#addShowBtn").addEventListener("click", ()=>{
    if (window.kpAddShow) return window.kpAddShow();
    if (gh && gh.token) return window.kpOwnerAdd();
    toast("Adding shows needs a diary — try again in a moment");
  });

  document.addEventListener("keydown", e=>{
    if (e.key==="Escape"){
      if ($("#filterSheet").classList.contains("on")) closeSheet("filterSheet");
      else if ($("#studioSheet").classList.contains("on")) closeSheet("studioSheet");
      else if ($("#ghSheet").classList.contains("on")) closeSheet("ghSheet");
      else if (openId) closeShow();
      return;
    }
    if ((e.metaKey||e.ctrlKey) && e.key==="s"){ e.preventDefault(); saveAll(); return; }
  });
  window.addEventListener("beforeunload", e=>{ if (dirty){ e.preventDefault(); e.returnValue=""; }});

  $("#ghBtn").addEventListener("click", ()=>{ closeSheet("studioSheet"); openGh(); });
  $("#ghClose").addEventListener("click", ()=>closeSheet("ghSheet"));
  $("#ghSheet").addEventListener("click", e=>{ if (e.target===$("#ghSheet")) closeSheet("ghSheet"); });
  $("#ghSave").addEventListener("click", connectGh);
  $("#ghForget").addEventListener("click", ()=>{
    gh.token=""; localStorage.removeItem(GH_KEY);
    $("#ghToken").value=""; $("#ghStatus").textContent="Token forgotten on this device.";
    updateSaveBar();
  });
  $("#saveBtn").addEventListener("click", saveAll);
  $("#discardBtn").addEventListener("click", async ()=>{
    if (!confirm("Throw away every unsaved change and reload from GitHub?")) return;
    localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(TRASH_KEY);
    for (const p of Object.keys(pending)) await idbDel(p);
    trash = []; dirty = false; location.reload();
  });
}

/* ── GitHub ─────────────────────────────────────────────────── */
function repoSlug(name){ return name.trim().replace(/[^A-Za-z0-9._-]+/g,"-").replace(/^-+|-+$/g,""); }
function onGithubPages(){ return /\.github\.io$/i.test(location.hostname) || location.hostname==="localhost"; }
function openGh(){
  $("#ghOwner").value = gh.owner || "";
  $("#ghRepo").value  = gh.repo  || "";
  $("#ghBranch").value= gh.branch|| "main";
  $("#ghToken").value = "";
  $("#ghToken").placeholder = gh.token ? "Saved — leave blank to keep it" : "github_pat_…";
  $("#ghStatus").textContent = gh.token
    ? "Connected as "+gh.owner+"/"+gh.repo+"."
    : "Not connected yet.";
  openSheet("ghSheet");
}
async function connectGh(){
  const owner = $("#ghOwner").value.trim();
  const rawRepo = $("#ghRepo").value.trim();
  const repo = repoSlug(rawRepo);
  const branch = $("#ghBranch").value.trim() || "main";
  const token = $("#ghToken").value.trim() || gh.token;
  const say = m => { $("#ghStatus").innerHTML = m; };
  if (!owner || !repo || !token){ say("Username, repository and token are all needed."); return; }
  if (repo !== rawRepo){
    $("#ghRepo").value = repo;
    say(`A repository name can't contain spaces or apostrophes, so I've changed it to
         <b>${esc(repo)}</b>. Hit Connect again.`);
    return;
  }
  say("Checking…");
  let r;
  try {
    r = await fetch(`https://api.github.com/repos/${owner}/${repo}`,
                    {headers: ghHeaders({owner,repo,branch,token})});
  } catch(err){
    say(onGithubPages()
      ? "Couldn't reach GitHub. Check your internet connection and try again."
      : `This page can't talk to GitHub — the request was blocked before it left the browser.
         Saving only works on your live <b>github.io</b> site.`);
    return;
  }
  if (!r.ok){
    say(r.status===404 ? `No repository called <b>${esc(owner)}/${esc(repo)}</b> that this token can see.`
      : r.status===401 ? "That token was rejected. It may have expired — make a new one."
      : r.status===403 ? `The token reached GitHub but isn't allowed in. It needs
           <b>Contents: Read and write</b> on this repository.`
      : "GitHub said "+r.status+".");
    return;
  }
  gh = {owner, repo, branch, token};
  localStorage.setItem(GH_KEY, JSON.stringify(gh));
  say("Connected. Everything you change now saves by itself.");
  updateSaveBar(); hook("owner");
  toast("Connected — changes save by themselves now");
}
function ghHeaders(g){
  return { Authorization:"Bearer "+((g||gh).token), Accept:"application/vnd.github+json",
           "X-GitHub-Api-Version":"2022-11-28" };
}
/* Every read and write of the site's files goes through here. A browser with its own
   GitHub token talks to GitHub directly; an admin signed in with an email has no token,
   so theirs goes through the site's own function (see accounts.js). */
function ghFetch(path, opts){
  opts = opts || {};
  if (gh.account) return window.kpAccountFetch(path, opts);
  return fetch(`https://api.github.com/repos/${gh.owner}/${gh.repo}/contents/${path}`,
    Object.assign({}, opts, {headers: Object.assign(ghHeaders(), opts.headers)}));
}
function b64text(str){
  const bytes = new TextEncoder().encode(str);
  let bin = ""; bytes.forEach(b=>bin += String.fromCharCode(b));
  return btoa(bin);
}
function b64blob(blob){
  return new Promise((res,rej)=>{
    const fr = new FileReader();
    fr.onload  = ()=>res(String(fr.result).split(",")[1]);
    fr.onerror = rej;
    fr.readAsDataURL(blob);
  });
}
/* GitHub's API can hand back a stale file fingerprint (sha) for a little while
   after a commit, which makes the next write fail with "does not match".
   So: remember the sha each successful write returns, bust caches when we
   have to ask, and on a conflict re-ask and try again a few times. */
const shaCache = Object.create(null);
const sleep = ms => new Promise(r=>setTimeout(r,ms));
async function remoteSha(path){
  try {
    const head = await ghFetch(path+`?ref=${encodeURIComponent(gh.branch)}&_=${Date.now()}`, {cache:"no-store"});
    if (head.ok) return (await head.json()).sha;
  } catch(e){}
  return undefined;
}
async function putFile(path, contentB64, message, once){
  let sha = shaCache[path] || await remoteSha(path);
  for (let attempt=0; ; attempt++){
    const r = await ghFetch(path, {
      method:"PUT", headers:{"Content-Type":"application/json"},
      body: JSON.stringify({ message, content:contentB64, branch:gh.branch, sha })
    });
    if (r.ok){
      const j = await r.json();
      if (j && j.content && j.content.sha) shaCache[path] = j.content.sha;
      return j;
    }
    const j = await r.json().catch(()=>({}));
    const conflict = r.status===409 || (r.status===422 && /sha/i.test(j.message||""));
    /* the journal is never pushed over a newer copy: saveAll merges again instead */
    if (conflict && !once && attempt < 4){
      delete shaCache[path];
      await sleep(1200*(attempt+1));
      sha = await remoteSha(path);
      continue;
    }
    const e = new Error((j.message||"GitHub refused the write")+" ("+path+")");
    e.status = r.status; e.conflict = conflict;
    throw e;
  }
}
async function deleteFile(path){
  const head = await ghFetch(`${path}?ref=${gh.branch}`, {cache:"no-store"});
  if (!head.ok) return;
  const sha = (await head.json()).sha;
  delete shaCache[path];
  await ghFetch(path, {
    method:"DELETE", headers:{"Content-Type":"application/json"},
    body: JSON.stringify({ message:"Remove "+path, sha, branch:gh.branch })
  });
}
/* Read GitHub's current data.json, so a save from the phone and one from the
   laptop don't wipe each other out. */
async function fetchRemoteData(){
  const r = await ghFetch(`data.json?ref=${encodeURIComponent(gh.branch)}&_=${Date.now()}`, {cache:"no-store"});
  if (r.status===404) return null;
  if (!r.ok){ const e = new Error("GitHub said "+r.status+" while reading data.json"); e.status = r.status; throw e; }
  const j = await r.json();
  if (j.sha) shaCache["data.json"] = j.sha;
  let text;
  if (j.content && j.encoding==="base64"){
    text = new TextDecoder().decode(Uint8Array.from(atob(j.content.replace(/\s/g,"")), c=>c.charCodeAt(0)));
  } else {
    const raw = await ghFetch(`data.json?ref=${encodeURIComponent(gh.branch)}&_=${Date.now()}`,
      {headers:{Accept:"application/vnd.github.raw"}, cache:"no-store"});
    text = await raw.text();
  }
  const data = JSON.parse(text);
  /* never merge against something that isn't a real journal */
  if (!data || !Array.isArray(data.shows) || !data.shows.length) throw new Error("GitHub's copy of data.json looked wrong — nothing was saved");
  return data;
}
/* Three-way merge, one show (or article) at a time: whatever you changed here
   wins, everything you didn't touch takes GitHub's newer copy. */
function mergeData(base, local, remote){
  const out = {};
  new Set([...Object.keys(base||{}),...Object.keys(local||{}),...Object.keys(remote||{})]).forEach(k=>{
    if (k==="shows" || k==="articles") return;
    const v = JSON.stringify(local[k])!==JSON.stringify(base[k]) ? local[k] : remote[k];
    if (v!==undefined) out[k] = v;
  });
  if (base.articles || local.articles || remote.articles)
    out.articles = mergeList(base.articles, local.articles, remote.articles);
  out.shows = mergeList(base.shows, local.shows, remote.shows);
  return out;
}
function mergeList(base, local, remote){
  const byId = a=>new Map((a||[]).map(x=>[x.id,x]));
  const B = byId(base), L = byId(local), R = byId(remote);
  const list = [];
  (remote||[]).forEach(x=>{ if (!B.has(x.id) && !L.has(x.id)) list.push(x); });
  (local||[]).forEach(x=>{
    const b = B.get(x.id), r = R.get(x.id);
    if (!b || !r) { if (!b || JSON.stringify(x)!==JSON.stringify(b)) list.push(x); return; }
    if (JSON.stringify(x)===JSON.stringify(b)){ list.push(r); return; }
    /* changed here: merge field by field, so a field you didn't touch
       keeps GitHub's newer value instead of an older one from this tab */
    const m = {};
    new Set([...Object.keys(b),...Object.keys(x),...Object.keys(r)]).forEach(f=>{
      const v = JSON.stringify(x[f])!==JSON.stringify(b[f]) ? x[f] : r[f];
      if (v!==undefined) m[f] = v;
    });
    list.push(m);
  });
  return list;
}

/* A save or an undo builds a fresh copy of everything. Pour it back into the
   objects already in use, so an open page or writing screen keeps editing the
   real show and not a leftover copy whose changes never get saved. */
function keepRefs(old, next){
  const pour = (into, from)=>{
    Object.keys(into).forEach(k=>{ if (!(k in from)) delete into[k]; });
    return Object.assign(into, from);
  };
  ["shows","articles"].forEach(k=>{
    if (!Array.isArray(next[k])) return;
    const was = new Map((old[k]||[]).map(x=>[x.id,x]));
    next[k] = next[k].map(x=>was.has(x.id) ? pour(was.get(x.id), x) : x);
  });
  return pour(old, next);
}

let saving = false;
async function saveAll(quiet){
  if (saving){ if (!quiet) toast("Already saving — hang on a second"); return; }
  if (!dirty && !trash.length){ if (!quiet) toast("Nothing to save"); return; }
  if (!gh.token){ if (!quiet) openGh(); return; }
  saving = true; hook("saving", true);
  const startRev = editRev;
  const startSnap = JSON.stringify(DATA);
  const btn = $("#saveBtn");
  btn.disabled = true; btn.textContent = "Saving…";
  try {
    const todo = Object.keys(pending).filter(p=>!pending[p].done);
    for (let i=0;i<todo.length;i++){
      btn.textContent = `Picture ${i+1}/${todo.length}…`;
      await putFile(todo[i], await b64blob(pending[todo[i]].blob), "Add "+todo[i]);
      pending[todo[i]].done = true;
      await idbDel(todo[i]);
    }
    btn.textContent = "Saving…";
    let merged = JSON.parse(startSnap);
    for (let attempt=0; attempt<6; attempt++){
      const remote = await fetchRemoteData();
      merged = remote ? mergeData(JSON.parse(BASE), JSON.parse(startSnap), remote) : JSON.parse(startSnap);
      /* safety net: a save must never quietly lose a big chunk of the journal */
      const had = JSON.parse(startSnap).shows.length;
      if (merged.shows.length < had*0.8 && had - merged.shows.length > 3)
        throw new Error("That save would have removed "+(had-merged.shows.length)+" shows at once, so it was stopped. Nothing was lost.");
      merged.updated = new Date().toISOString().slice(0,10);
      try { await putFile("data.json", b64text(JSON.stringify(merged,null,1)+"\n"), "Update the journal", true); break; }
      catch(err){ if (!err.conflict || attempt===5) throw err; delete shaCache["data.json"]; await sleep(1200*(attempt+1)+Math.random()*600); }
    }
    const mergedSnap = JSON.stringify(merged);
    /* keep anything typed while the save was running, take the rest from the merge */
    DATA = keepRefs(DATA, mergeData(JSON.parse(startSnap), JSON.parse(JSON.stringify(DATA)), merged));
    BASE = mergedSnap;
    hook("merged");

    const used = new Set();
    DATA.shows.forEach(x=>{
      if (x.poster) used.add(x.poster);
      (x.gallery||[]).forEach(g=>used.add(g.src));
    });
    (DATA.articles||[]).forEach(a=>{ if (a.cover) used.add(a.cover); });
    const bin = trash.filter(p=>!used.has(p));
    for (let i=0;i<bin.length;i++){
      btn.textContent = `Tidying ${i+1}/${bin.length}…`;
      try { await deleteFile(bin[i]); } catch(e){}
    }
    trash = trash.filter(p=>used.has(p));
    saveTrash();

    // If something was edited while the save was running, keep it marked unsaved.
    if (editRev === startRev){
      dirty = false;
      localStorage.removeItem(DRAFT_KEY); localStorage.removeItem(DRAFT_KEY+".base");
    }
    updateSaveBar();
    if (!quiet) toast(todo.length
      ? "Published "+todo.length+" picture(s) — they appear for everyone in about a minute"
      : "Published — the site updates in about a minute");
    if (!quiet || JSON.stringify(DATA)!==startSnap){
      if (openId){ if (get(openId) && !typingInField()) renderReader(); }
      else { renderChrome(); renderView(); }
    }
    hook("saved");
  } catch(err){
    hook("saveFailed", err);
    if (quiet){ return; }
    toast(String(err.message).slice(0,140));
    const hint = err.conflict
      ? "GitHub's copy changed while this was saving (another tab or device, or a save that just finished). Wait a few seconds and hit Save again."
      : (err.status===401 || err.status===403 || err.status===404)
        ? "Check the token has Contents: Read and write on this repository."
        : "Check your connection and try again.";
    alert("Save failed:\n\n" + err.message +
          "\n\nNothing was lost — your work is still in this browser. " + hint);
  } finally {
    saving = false; hook("saving", false);
    btn.disabled = false; btn.textContent = "Save now";
  }
}

/* ── toast ──────────────────────────────────────────────────── */
let toastTimer = null;
function toast(msg){
  const t = $("#toast");
  t.textContent = msg; t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(()=>t.classList.remove("on"), 2800);
}
