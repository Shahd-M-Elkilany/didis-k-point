/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — Excited for
   The dramas you can't wait for, by month, each with a line on why.
   Status "E". The month is the one you picked (`due`), or else the release
   date. Marking a drama Watching, or anything else, takes it off the list.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";
const pad = n=>String(n).padStart(2,"0");
const now = ()=>{ const d = new Date(); return { y:d.getFullYear(), m:d.getMonth()+1, day:d.getDate() }; };

/* where a drama sits: "2027-01", "2027" (no month yet), "" (no idea yet) or "out" */
function place(due, s){
  const t = now(), d = due || String(s.firstAir||"").slice(0,7) || (s.year ? String(s.year) : "");
  if (!d) return "";
  return d < (d.length===7 ? t.y+"-"+pad(t.m) : String(t.y)) ? "out" : d;
}
const nameOf = p=>p==="out" ? "Already out" : !p ? "No date yet" : p.length===4 ? p+", no month yet" : watchLabel(p);
const rank = p=>p==="out" ? "0" : !p ? "9999-99" : p.length===4 ? p+"-99" : p;

/* the exact day, while it's still ahead */
function startsOn(s){
  const f = String(s.firstAir||""), t = now();
  if (s.due && s.due!==f.slice(0,7)) return "";              /* you know better than the release date */
  if (f.length!==10 || f < t.y+"-"+pad(t.m)+"-"+pad(t.day)) return "";
  const [,m,d] = f.split("-");
  return "Starts "+(+d)+" "+MONTHS[+m-1];
}

/* ── the page ─────────────────────────────────────────────────── */
window.renderExcited = function(){
  const list = DATA.shows.filter(s=>s.status==="E"), by = new Map();
  list.forEach(s=>{ const p = place(s.due, s); if (!by.has(p)) by.set(p, []); by.get(p).push(s); });
  const groups = [...by].sort((a,b)=>rank(a[0]).localeCompare(rank(b[0])));
  const when = s=>s.firstAir || "9999";
  $("#page").innerHTML = `
    <div class="pagehead">
      <h2 class="pagetitle">Excited for</h2>
      <p class="fine">${list.length ? `${list.length} drama${list.length>1?"s":""} to look forward to, month by month.` : "The dramas to look forward to, month by month."}</p>
      <button class="btn solid ex-add" type="button" data-exadd>+ Add a drama</button>
    </div>
    ${groups.map(([p, shows])=>`<section class="sec">
      <div class="sec-h"><h2>${esc(nameOf(p))}</h2><div class="rule"></div>
        <span class="label">${shows.length} drama${shows.length>1?"s":""}</span></div>
      <div class="grid flat">${shows.sort((a,b)=>when(a).localeCompare(when(b)) || a.title.localeCompare(b.title)).map(cardHTML).join("")}</div>
    </section>`).join("") || `<p class="empty">Nothing here yet.${editMode ? " Add a drama above, or open the menu on any poster and choose Excited for." : ""}</p>`}`;
};
const _cardExtra = window.kp_cardExtra;
window.kp_cardExtra = function(s){
  const was = _cardExtra ? _cardExtra(s) : "";
  if (s.status!=="E" || view!=="excited") return was;
  const day = startsOn(s);
  return was + (day ? `<span class="c-sub">${day}</span>` : "") + (s.why ? `<span class="c-why">${esc(s.why)}</span>` : "");
};
document.addEventListener("click", e=>{
  if (e.target.closest && e.target.closest("[data-exadd]") && window.kpAddShow) window.kpAddShow();
});

/* ── the month and the reason ─────────────────────────────────── */
window.kp_excite = function(s){
  const t = now(), auto = place("", s);
  const opts = [["", auto==="out" ? "It's already out" : auto.length===7 ? "When it comes out, "+watchLabel(auto) : nameOf(auto)]];
  for (let i=0;i<13;i++){
    const m = (t.m-1+i)%12+1, y = t.y+Math.floor((t.m-1+i)/12), v = y+"-"+pad(m);
    if (v!==auto) opts.push([v, watchLabel(v)]);
  }
  [t.y, t.y+1, t.y+2].filter(y=>(y!==t.y || t.m<12) && String(y)!==auto).forEach(y=>opts.push([String(y), nameOf(String(y))]));
  if (s.due && !opts.some(o=>o[0]===s.due)) opts.push([s.due, watchLabel(s.due)]);
  const el = window.kpSheet("exciteSheet", `
    <div class="sec-h"><h2>Excited for</h2><div class="rule"></div>
      <button class="x big" data-x type="button" aria-label="Close">×</button></div>
    <h3 class="fin-title">${esc(s.title)}</h3>
    <div class="fin-grid">
      <label class="field"><span class="label">Which month?</span>
        <select id="exWhen">${opts.map(([v,l])=>`<option value="${v}"${(s.due||"")===v?" selected":""}>${esc(l)}</option>`).join("")}</select></label>
      <label class="field"><span class="label">Why are you excited? (optional)</span>
        <input id="exWhy" maxlength="280" value="${esc(s.why||"")}" placeholder="The cast, the writer, that teaser…"></label>
    </div>
    <div class="row" style="margin-top:20px">
      <button class="btn solid" id="exSave" type="button">Save</button>
      <button class="btn ghost" data-x type="button">Skip for now</button>
    </div>`);
  el.querySelectorAll("[data-x]").forEach(b=>b.onclick = ()=>window.kpCloseSheet(el));
  const id = s.id, save = ()=>{
    window.kpCloseSheet(el);
    const x = get(id); if (!x || x.status!=="E") return;     /* saving elsewhere may have swapped the object */
    x.due = el.querySelector("#exWhen").value || undefined;
    x.why = el.querySelector("#exWhy").value.trim() || undefined;
    x.touched = new Date().toISOString().slice(0,10);
    markDirty(); renderChrome();
    if (openId) renderReader(); else renderView();
    toast(x.title+" · "+nameOf(place(x.due, x)));
  };
  el.querySelector("#exSave").onclick = save;
  el.querySelector("#exWhy").onkeydown = e=>{ if (e.key==="Enter"){ e.preventDefault(); save(); } };
};

/* ── on the drama's own page ──────────────────────────────────── */
const _renderReader = renderReader;
renderReader = function(){
  _renderReader.apply(this, arguments);
  const s = openId && get(openId), body = $("#artBody"); if (!s || !body) return;
  if (s.status==="E"){
    const hero = body.querySelector(".show-top, .posterwrap, .r-hero");
    if (hero) hero.insertAdjacentHTML("afterend", `<section class="sec ex-note">
      <div class="sec-h"><h2>Excited for</h2><div class="rule"></div>
        <span class="label">${esc(startsOn(s) || nameOf(place(s.due, s)))}</span></div>
      ${s.why ? `<p class="ex-why">${esc(s.why)}</p>` : ""}
      ${editMode ? `<span class="qa ex-qa" data-qid="${esc(s.id)}"><button type="button" class="btn ghost" data-qwhy>✎ Month and why</button></span>` : ""}
    </section>`);
  } else if (editMode && /^[LUN]$/.test(s.status)){
    const acts = body.querySelector(".hero-acts");
    if (acts) acts.insertAdjacentHTML("beforeend", `<span class="qa hero-qa" data-qid="${esc(s.id)}">
      <button type="button" class="hero-btn" data-qs="E">♡ Excited for this</button></span>`);
  }
};
})();
