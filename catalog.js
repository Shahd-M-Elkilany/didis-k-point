/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — any drama, for everyone
   + Add a show opens a search over every drama TMDB knows. A result opens
   with its general details, and one tap puts it in your own diary.
   Dramas that readers have added also show up under the library.
   None of this is ever written into Didi's journal unless she adds it.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";
const E = s=>esc(String(s==null?"":s));
const POSTER = /^\/[\w.-]+$/;
let shared = [], found = [], foundFor = "", timer = null, turn = 0;

/* already on the page you're looking at? */
function here(x){
  return DATA.shows.find(s=>s.tmdbId ? s.tmdbId===x.id && (isFilm(s) ? "movie" : "tv")===x.kind
    : KP.norm(s.title)===KP.norm(x.title) && (!s.year || !x.year || Math.abs(s.year - x.year)<=1));
}
/* the site's own dramas that match, best first */
function onSite(q){
  const hits = DATA.shows.map(s=>[s, titleMatch(s.title, q)]).filter(a=>a[1]);
  const best = hits.some(a=>a[1]>2) ? hits.filter(a=>a[1]>2) : hits;
  return best.sort((a,b)=>b[1]-a[1] || (b[0].year||0)-(a[0].year||0)).map(a=>a[0]).slice(0,6);
}
const NEAR = {ko:3, zh:2, cn:2, th:1, ja:1};      /* this is a K-drama site first */
async function search(q){
  const ask = async (kind, text, page)=>((await KP.tmdb("/search/"+kind, {query:text, include_adult:"false", page:String(page||1)})).results||[])
    .map(x=>({ kind, id:x.id, title:x.name||x.title, original:x.original_name||x.original_title,
      year:String(x.first_air_date||x.release_date||"").slice(0,4), overview:x.overview, poster:x.poster_path,
      lang:x.original_language, pop:x.popularity||0 }));
  /* a few letters match hundreds of titles, so look deeper before choosing */
  const extra = q.length<=4 ? [ask("tv", q, 2), ask("tv", q, 3)].map(p=>p.catch(()=>[])) : [];
  let all = (await Promise.all([ask("tv", q), ask("movie", q), ...extra])).flat();
  const words = q.split(/\s+/);
  if (!all.length && words.length>1) all = await ask("tv", words.slice(0,-1).join(" "));
  const rank = x=>Math.max(titleMatch(x.title, q), titleMatch(x.original, q))*0.8 + (NEAR[x.lang]||0)
    + Math.log10(x.pop+1)*1.5 + (x.kind==="tv"?0.5:0);
  const once = new Map(all.map(x=>[x.kind+"/"+x.id, x]));
  return [...once.values()].map(x=>[x, rank(x)]).sort((a,b)=>b[1]-a[1]).map(a=>a[0]).slice(0,15);
}
const pic = p=>POSTER.test(p||"") ? `<img src="${E(KP.img(p))}" alt="" loading="lazy">` : `<span class="noimg"></span>`;
function row(x){
  const h = here(x);
  const note = !h ? "" : h.status==="N" ? " · on the site" : " · "+STATUS[h.status].name;
  return `<button type="button" class="dr" data-dr="${E(x.kind)}/${E(x.id)}">${pic(x.poster)}
    <span><b>${E(x.title)}</b><span class="m">${E(x.year||"—")}${x.kind==="movie"?" · film":""}${E(note)}</span>
    <span class="o">${E(x.overview||"No summary yet.")}</span></span></button>`;
}
function siteRow(s){
  const p = mediaSrc(s.poster);
  return `<button type="button" class="dr" data-here="${E(s.id)}">${p ? `<img src="${E(p)}" alt="" loading="lazy">` : `<span class="noimg"></span>`}
    <span><b>${E(s.title)}</b><span class="m">${E(s.year||"—")}${isFilm(s)?" · film":""} · ${s.status==="N"?"on the site":E(STATUS[s.status].name)}</span>
    <span class="o">${E(s.summary||"No summary yet.")}</span></span></button>`;
}
function box(id){
  let el = document.getElementById(id);
  if (!el){
    el = document.createElement("div"); el.className = "sheet"; el.id = id;
    el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true");
    document.body.appendChild(el);
    el.addEventListener("click", e=>{ if (e.target===el || e.target.closest("[data-cx]")) shut(id); });
  }
  return el;
}
function shut(id){ const el = document.getElementById(id); if (el){ el.classList.remove("on"); el.innerHTML = ""; } }
const head = t=>`<div class="sec-h"><h2>${E(t)}</h2><div class="rule"></div>
  <button class="x big" type="button" data-cx aria-label="Close">×</button></div>`;

/* ── + Add a show ─────────────────────────────────────────────── */
window.kpFind = function(){
  const el = box("findSheet");
  el.innerHTML = `<div class="sheet-card">${head("Add a show")}
    <label class="field"><span class="label">What's it called?</span>
      <input id="findQ" type="search" autocomplete="off" placeholder="Start typing a drama or film"></label>
    <div class="find-list" id="findList" aria-live="polite"></div>
    <p class="fine" id="findHand" hidden>Can't see it? <button type="button" class="linkish">Add just the name</button></p></div>`;
  el.classList.add("on");
  const q = el.querySelector("#findQ"), list = el.querySelector("#findList"), hand = el.querySelector("#findHand");
  let t = null, n = 0;
  q.addEventListener("input", ()=>{
    clearTimeout(t); const text = q.value.trim(), mine = ++n;
    const mineToo = text ? onSite(text) : [], top = mineToo.map(siteRow).join("");
    if (text.length<2){ list.innerHTML = top; hand.hidden = true; return; }
    list.innerHTML = top + `<p class="fine">Looking…</p>`;
    t = setTimeout(async ()=>{
      let html;
      try {
        const r = (await search(text)).filter(x=>!mineToo.includes(here(x)));
        html = r.length ? r.map(row).join("") : top ? "" : `<p class="fine">Nothing found under that name.</p>`;
        if (mine===n) remember(r);
      }
      catch(e){ html = `<p class="fine">${E(e.message)}</p>`; }
      if (mine!==n) return;
      list.innerHTML = top + html; hand.hidden = false;
    }, 350);
  });
  hand.querySelector("button").onclick = ()=>{ const name = q.value.trim(); shut("findSheet"); window.kpAddByHand(name); };
  setTimeout(()=>q.focus(), 30);
};

/* ── one drama's general page ─────────────────────────────────── */
const seen = new Map();
function remember(list){ list.forEach(x=>seen.set(x.kind+"/"+x.id, x)); }
async function openDrama(x){
  const h = here(x);
  if (h){ shut("findSheet"); go("show/"+h.id); return; }
  const el = box("dramaSheet"), mine = ++turn;
  el.innerHTML = `<div class="sheet-card">${head(x.title)}<p class="fine">Opening…</p></div>`;
  el.classList.add("on");
  let d;
  try { d = await KP.details({kind:x.kind, id:x.id}); }
  catch(e){ if (mine===turn && el.classList.contains("on")) el.querySelector(".fine").textContent = e.message; return; }
  if (mine!==turn || !el.classList.contains("on")) return;
  const vid = d.trailer && ytId(d.trailer);
  const facts = [String(d.firstAir||"").slice(0,4), x.kind==="movie"?"Film":"", d.country?countryName(d.country):"",
    d.networks.slice(0,2).join(", "), d.episodes?d.episodes+" episodes":"", d.genres].filter(Boolean);
  el.innerHTML = `<div class="sheet-card">${head(x.title)}
    <div class="dv">${d.poster ? `<img src="${E(d.poster)}" alt="">` : `<span class="noimg"></span>`}
      <div class="facts">${facts.map(f=>`<div>${E(f)}</div>`).join("")}</div></div>
    <div class="row dv-add">${[["L","+ Watchlist"],["E","♡ Excited for"],["S","▶︎ Watching"],["W","✓ Watched"]].map(([k,l],i)=>
      `<button class="btn ${i?"ghost":"solid"}" type="button" data-put="${k}">${l}</button>`).join("")}</div>
    <p>${E(d.summary||"No summary yet.")}</p>
    ${d.cast.length?`<p class="fine"><b>Cast:</b> ${E(d.cast.map(c=>c.name).join(", "))}</p>`:""}
    ${vid?`<div class="dv-video"><iframe src="https://www.youtube-nocookie.com/embed/${E(vid)}" title="Trailer" allowfullscreen loading="lazy"></iframe></div>`:""}
    <p class="label" style="margin-top:14px">Details from TMDB</p></div>`;
  el.querySelectorAll("[data-put]").forEach(b=>b.onclick = async ()=>{
    el.querySelectorAll("[data-put]").forEach(o=>o.disabled = true);
    try { await put(x, d, b.dataset.put); }
    finally { el.querySelectorAll("[data-put]").forEach(o=>o.disabled = false); }
  });
}
async function put(x, d, status){
  if (!(await window.kpReady())) return;               /* the drama stays open behind the sign-in sheet */
  let s = here(x);
  if (!s){
    s = window.kpNewShow(x.title); if (!s) return;
    s.touched = new Date().toISOString().slice(0,10);
    s.status = status; dateStatus(s, "N");
    DATA.shows.unshift(s);
    await KP.apply(s, d);
  } else if (s.status==="N"){ s.status = status; dateStatus(s, "N"); markDirty(); }
  shut("dramaSheet"); shut("findSheet");
  renderChrome(); go("show/"+s.id);
  if (s.status==="E") hook("excite", s);
  else toast(s.title+" · "+STATUS[s.status].name);
}
document.addEventListener("click", e=>{
  const h = e.target.closest && e.target.closest("[data-here]");
  if (h){ shut("findSheet"); go("show/"+h.dataset.here); return; }
  const b = e.target.closest && e.target.closest("[data-dr]"); if (!b) return;
  const x = seen.get(b.dataset.dr); if (x) openDrama(x);
});

/* ── under the library ────────────────────────────────────────── */
function renderMore(){
  const el = document.getElementById("moreDramas"); if (!el) return;
  const q = view==="library" ? state.q.trim() : "";
  let list = [], title = "", note = "";
  if (view==="library" && q.length>1){
    /* a drama your filters are hiding still counts as found */
    const showing = new Set(visible());
    if (foundFor===q) list = found.filter(x=>!showing.has(here(x)));
    title = "More dramas"; note = "Tap one to see it, or to add it to your own diary.";
  } else if (view==="library" && !activeFilters().length){
    list = shared.filter(x=>!here(x));
    title = "Added by readers"; note = "Dramas other people brought to the site. Tap one to see it and add it to your own list.";
  }
  el.classList.toggle("hidden", !list.length);
  el.innerHTML = list.length ? `<div class="sec-h"><h2>${title}</h2><div class="rule"></div></div>
    <p class="fine">${note}</p><div class="sugg">${list.map(row).join("")}</div>` : "";
}
function lookFurther(){
  const q = view==="library" ? state.q.trim() : "";
  clearTimeout(timer);
  if (q.length<2 || q===foundFor) return;
  timer = setTimeout(async ()=>{
    try { const r = await search(q); if (state.q.trim()!==q) return; remember(r); found = r; foundFor = q; renderMore(); }
    catch(e){}                                          /* the library's own results still stand */
  }, 700);
}
const _renderView = renderView;
renderView = function(){ _renderView.apply(this, arguments); if (window.KP){ renderMore(); lookFurther(); } };

/* ── dramas saved as only a name, from before lookups worked for everyone ──
   When their owner opens their diary, clear matches fill themselves in. For an
   unclear one, opening that drama asks which it is. */
let blank = new Set(), run = 0;
const canFillNow = ()=>window.kpMode && kpMode()==="mine" && editMode;     /* a paused account can't save */
const isBlank = s=>s && s.custom && !s.tmdbId && !s.summary && !s.poster;
async function fillBlanks(){
  const mine = ++run;
  blank = new Set();
  if (!canFillNow()) return;
  const todo = DATA.shows.filter(isBlank).slice(0,15);
  todo.forEach(s=>blank.add(s.id));
  let n = 0;
  for (const {id} of todo){
    const s = get(id);
    if (mine!==run || !canFillNow()) return;
    if (!isBlank(s) || !blank.has(id) || openId===id) continue;
    try {
      const r = await KP.fetchOne(s, false);
      if (r.status==="filled" && get(id)===s && s.tmdbId){ blank.delete(id); n++; }
    } catch(e){ break; }                                  /* lookups are down: next visit tries again */
  }
  if (!n || mine!==run || !canFillNow()) return;
  renderChrome(); if (!openId) renderView();
  toast("Filled in the details for "+n+" drama"+(n>1?"s":"")+" in your diary");
}
const _switched = window.kp_switched;
window.kp_switched = function(){ const r = _switched && _switched.apply(this, arguments); setTimeout(fillBlanks, 1500); return r; };
const _renderReader = renderReader;
renderReader = function(){
  _renderReader.apply(this, arguments);
  const s = openId && get(openId);
  if (!s || !blank.has(s.id) || !canFillNow()) return;
  blank.delete(s.id);
  if (!isBlank(s)) return;
  KP.fetchOne(s, true).then(r=>{
    if (r.status==="filled" && openId===s.id && get(s.id)===s) renderReader();
  }).catch(()=>{});                                       /* the Fetch details button is still there */
};

const _booted = window.kp_booted;
window.kp_booted = function(){
  const r = _booted && _booted.apply(this, arguments);
  if (window.kpLookup) fetch(window.kpLookup+"/shared").then(x=>x.ok ? x.json() : null).then(d=>{
    if (!d || !Array.isArray(d.shows)) return;
    shared = d.shows.filter(x=>x && x.title && /^(tv|movie)$/.test(x.kind)); remember(shared); renderMore();
  }).catch(()=>{});
  return r;
};
})();
