/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — a page for every person
   #/people/<name>: their face, and every drama of theirs in the diary on
   screen. Back returns to wherever you came from, a drama included.
   Also completes older cast lists: lookups used to keep only the first six
   names, so supporting actors were missing from dramas they are in.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";
const E = s=>esc(String(s==null?"":s));
const linkTo = name=>"#/people/"+encodeURIComponent(name);
const parts = h=>String(h||"").replace(/^#\/?/,"").split("?")[0].split("/");
const read = x=>{ try { return decodeURIComponent(x); } catch(e){ return x; } };
const personIn = h=>{ const [a,b] = parts(h); return a==="people" && b ? read(b) : ""; };
const showIn = h=>{ const [a,b] = parts(h); return a==="show" && b ? read(b) : ""; };

/* ── finding the way back ─────────────────────────────────────────
   A drama remembers the list it was opened from, and a person the page they
   were opened from, so going drama → person → drama never loops. */
const showFrom = new Map(), personFrom = new Map();
addEventListener("hashchange", e=>{
  const old = new URL(e.oldURL).hash, now = new URL(e.newURL).hash, y = scrollY;
  const wasShow = showIn(old), was = personIn(old), show = showIn(now), person = personIn(now);
  const later = at=>setTimeout(()=>{ if (location.hash===now) scrollTo({top:at, behavior:"instant"}); }, 0);
  if (person){
    const back = wasShow && showFrom.get(wasShow);
    if (back && personIn(back.hash)===person) later(back.y);         /* closing a drama opened from here */
    else personFrom.set(person, {hash:old || "#/library", y});
  } else if (show){
    const back = was && personFrom.get(was);
    if (back && showIn(back.hash)===show) later(back.y);             /* back to the drama they were tapped in */
    else if (wasShow){                                               /* the ‹ › arrows */
      if (showFrom.has(wasShow)) showFrom.set(show, showFrom.get(wasShow)); else showFrom.delete(show);
    } else showFrom.set(show, {hash:old || "#/library", y});
  } else {
    const back = wasShow ? showFrom.get(wasShow) : was ? personFrom.get(was) : null;
    if (back && back.hash===now) later(back.y);
  }
});
const _back = window.kp_backHash;
window.kp_backHash = ()=>{
  const from = openId && showFrom.get(openId);
  return from ? from.hash : _back ? _back() : "";
};

/* ── the page ─────────────────────────────────────────────────── */
const GROUPS = [["W","Watched"],["S","Watching"],["E","Excited for"],["L","Watchlist"],["U","Undecided"],["D","Dropped"],["N","More on the site"]];
function renderPerson(name){
  const p = KP.people().find(x=>x.name===name);
  const back = `<button class="btn ghost" type="button" data-pback>← Back</button>`;
  if (!p){
    $("#page").innerHTML = `<div class="pagehead">${back}<h2 class="pagetitle" style="margin-top:16px">${E(name)}</h2>
      <p class="fine">Nobody by that name is in this diary's dramas.</p></div>`;
    return;
  }
  const roles = new Map();                          /* one drama can hold two jobs: creator and writer */
  p.shows.forEach(({s, as, job})=>{
    const r = roles.get(s) || []; const t = as || (job==="Cast" ? "" : job);
    if (t && !r.includes(t)) r.push(t);
    roles.set(s, r);
  });
  const shows = [...roles.keys()];
  const seen = shows.filter(s=>s.status==="W"), year = String(thisYear());
  const now = seen.filter(s=>String(s.watched||"").startsWith(year)).length;
  const when = s=>String(s.watched||"");
  const facts = [seen.length ? seen.length+" watched"+(!now ? "" : now===seen.length ? ", all in "+year : ", "+now+" in "+year) : "",
    p.avg!=null ? "average score "+p.avg : ""].filter(Boolean);
  $("#page").innerHTML = `
    ${back}
    <div class="ph">
      ${KP.faceFor(p.name)}
      <div><h2 class="pagetitle">${E(p.name)}</h2>
        <p class="ph-job">${E(p.jobs.map(j=>j==="Cast" ? "Actor" : j).join(" · "))}</p>
        ${facts.length?`<p class="fine">${E(facts.join(" · "))}</p>`:""}</div>
    </div>
    ${GROUPS.map(([k,label])=>{
      const list = shows.filter(s=>(STATUS[s.status] ? s.status : "L")===k)
        .sort((a,b)=>when(b).localeCompare(when(a)) || (b.year||0)-(a.year||0));
      return list.length ? `<section class="sec">
        <div class="sec-h"><h2>${label}</h2><div class="rule"></div><span class="label">${list.length}</span></div>
        <div class="grid ph-grid">${list.map(s=>`<div class="ph-one">${cardHTML(s)}
          ${roles.get(s).length?`<span class="ph-as">${p.jobs.includes("Cast") && (s.cast||[]).includes(p.name) ? "as " : ""}${E(roles.get(s).join(", "))}</span>`:""}</div>`).join("")}</div>
      </section>` : ""; }).join("")}`;
}
document.addEventListener("click", e=>{
  const t = e.target.closest && e.target.closest("[data-toperson],[data-pback]"); if (!t) return;
  if (t.dataset.toperson) return KP.openPerson(t.dataset.toperson);
  const from = personFrom.get(personIn(location.hash));
  location.hash = from ? from.hash : "#/people";
});
let shown = "";
const _renderPeople = window.renderPeople;
window.renderPeople = function(){
  const name = personIn(location.hash);
  if (name) renderPerson(name); else _renderPeople();
  if (name && name!==shown) $("#page").scrollIntoView({behavior:"instant", block:"start"});
  shown = name;
};
const _renderView = renderView;
renderView = function(){ if (view!=="people") shown = ""; return _renderView.apply(this, arguments); };
KP.openPerson = name=>{ location.hash = linkTo(name); };

/* ── completing the cast lists ────────────────────────────────────
   Runs by itself, once per drama, for whoever may edit the diary on screen. */
const mode = ()=>window.kpMode ? kpMode() : "didi";
const mayFill = ()=>editMode && KP.hasTmdb() && (mode()==="didi" ? !!(gh && gh.token) : mode()==="mine");
const short = s=>s.tmdbId && !s.castFull && (s.cast||[]).length && (mode()==="didi" || s.custom);
let run = 0;
async function fillCasts(){
  const mine = ++run;
  if (!mayFill()) return;
  const where = mode(), ok = ()=>mine===run && mode()===where && mayFill();
  const ids = DATA.shows.filter(short).map(s=>s.id);
  let waiting = 0, added = 0, misses = 0;
  const keep = ()=>{ if (waiting && window.kpQuietDirty) kpQuietDirty(); waiting = 0; };
  for (const id of ids){
    let cast;
    const s0 = get(id); if (!s0 || !short(s0)) continue;
    try { cast = await KP.castOf(s0); misses = 0; }
    catch(e){ if (++misses>=3) break; continue; }      /* lookups are down: next visit carries on */
    if (!ok()){ if (mine===run && mode()===where) keep(); return; }
    const s = get(id); if (!s || !short(s)) continue;
    added += KP.addCast(s, cast); s.castFull = true;
    if (++waiting>=60) keep();
    await new Promise(r=>setTimeout(r, 120));
  }
  if (!ok()) return;
  keep();
  if (added && !openId && view==="people") renderView();
}
["booted","owner","switched"].forEach(k=>{
  const f = window["kp_"+k];
  window["kp_"+k] = function(){ const r = f && f.apply(this, arguments); run++; setTimeout(fillCasts, 4000); return r; };
});
})();
