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
async function search(q){
  const ask = kind=>KP.tmdb("/search/"+kind, {query:q, include_adult:"false"})
    .then(d=>(d.results||[]).map(x=>({ kind, id:x.id, title:x.name||x.title, original:x.original_name||x.original_title,
      year:String(x.first_air_date||x.release_date||"").slice(0,4), overview:x.overview, poster:x.poster_path,
      asian:["ko","zh","cn","ja","th"].includes(x.original_language) })));
  const [tv, film] = await Promise.all([ask("tv"), ask("movie")]);
  const want = KP.norm(q);
  const rank = x=>(x.asian?4:0) + (want && (KP.norm(x.title)===want || KP.norm(x.original)===want)?2:0) + (x.kind==="tv"?1:0);
  return tv.concat(film).map((x,i)=>[x,i]).sort((a,b)=>rank(b[0])-rank(a[0]) || a[1]-b[1]).map(a=>a[0]).slice(0,12);
}
const pic = p=>POSTER.test(p||"") ? `<img src="${E(KP.img(p))}" alt="" loading="lazy">` : `<span class="noimg"></span>`;
function row(x){
  const h = here(x);
  const note = !h ? "" : h.status==="N" ? " · on the site" : " · "+STATUS[h.status].name;
  return `<button type="button" class="dr" data-dr="${E(x.kind)}/${E(x.id)}">${pic(x.poster)}
    <span><b>${E(x.title)}</b><span class="m">${E(x.year||"—")}${x.kind==="movie"?" · film":""}${E(note)}</span>
    <span class="o">${E(x.overview||"No summary yet.")}</span></span></button>`;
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
    if (text.length<2){ list.innerHTML = ""; hand.hidden = true; return; }
    list.innerHTML = `<p class="fine">Looking…</p>`;
    t = setTimeout(async ()=>{
      let html;
      try { const r = await search(text); html = r.length ? r.map(row).join("") : `<p class="fine">Nothing found under that name.</p>`; if (mine===n) remember(r); }
      catch(e){ html = `<p class="fine">${E(e.message)}</p>`; }
      if (mine!==n) return;
      list.innerHTML = html; hand.hidden = false;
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
    <div class="row dv-add">${[["L","+ Watchlist"],["S","▶ Watching"],["W","✓ Watched"]].map(([k,l],i)=>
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
  toast(s.title+" · "+STATUS[s.status].name);
}
document.addEventListener("click", e=>{
  const b = e.target.closest && e.target.closest("[data-dr]"); if (!b) return;
  const x = seen.get(b.dataset.dr); if (x) openDrama(x);
});

/* ── under the library ────────────────────────────────────────── */
function renderMore(){
  const el = document.getElementById("moreDramas"); if (!el) return;
  const q = view==="library" ? state.q.trim() : "";
  let list = [], title = "", note = "";
  if (view==="library" && q.length>1){
    if (foundFor===q) list = found.filter(x=>!here(x));
    title = "More dramas"; note = "Not in this diary yet. Tap one to see it and add it to yours.";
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
