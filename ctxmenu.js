/* ═══ quick actions menu ═══════════════════════════════════════
   Covers stay clean. Clicking a cover opens the drama.
   Laptop: right-click a cover.  Phone: press and hold a cover.
   The menu holds the status dots, stars, +1 ep, Finished,
   and (on Didi's diary) pick, shortlist and poster.            */
(function(){
const $m = ()=>document.getElementById("kpCtx");
const ownerMode = ()=> !window.kpMode || window.kpMode()==="didi";
let suppressClick = 0, openY = 0, openT = 0;

function menuFor(s){
  const quick = window.kp_quickMenu ? window.kp_quickMenu(s) : "";
  const extra = ownerMode() ? `<div class="ctx-row ctx-tools">
      <button type="button" class="qb" data-cx="pick">${s.pick?"★ Unpick":"☆ Didi's pick"}</button>
      <button type="button" class="qb" data-cx="list">+ Shortlist</button>
      <button type="button" class="qb" data-cx="poster">${s.poster?"Replace poster":"Set poster"}</button>
      ${s.poster?`<button type="button" class="qb" data-cx="noposter">✕ Poster</button>`:""}
    </div>` : "";
  return `<div class="ctx-head"><span class="ctx-title">${esc(s.title)}</span>
      <button type="button" class="ctx-x" data-cx="close" aria-label="Close">✕</button></div>
    ${quick}${extra}
    <button type="button" class="ctx-open" data-cx="open">Open the drama page →</button>`;
}

function openMenu(id, x, y, sheet){
  const s = get(id); if (!s || !editMode) return false;
  let el = $m();
  if (!el){ el = document.createElement("div"); el.id = "kpCtx"; el.setAttribute("role","menu"); document.body.appendChild(el); }
  el.dataset.id = id; openY = scrollY; openT = Date.now();
  el.innerHTML = menuFor(s);
  el.className = "kp-ctx on" + (sheet ? " sheet" : "");
  if (!sheet){
    el.style.left = "0px"; el.style.top = "0px";
    const r = el.getBoundingClientRect();
    el.style.left = Math.max(8, Math.min(x, innerWidth - r.width - 8)) + "px";
    el.style.top  = Math.max(8, Math.min(y, innerHeight - r.height - 8)) + "px";
  } else { el.style.left = ""; el.style.top = ""; }
  document.querySelectorAll(".card.ctx-on").forEach(c=>c.classList.remove("ctx-on"));
  const card = document.querySelector(`.card[data-id="${CSS.escape(id)}"]`);
  if (card) card.classList.add("ctx-on");
  return true;
}
function closeMenu(){
  const el = $m(); if (el) el.className = "kp-ctx";
  document.querySelectorAll(".card.ctx-on").forEach(c=>c.classList.remove("ctx-on"));
}
window.kpCloseCtx = closeMenu;

/* laptop: right-click a cover */
document.addEventListener("contextmenu", e=>{
  const card = e.target.closest && e.target.closest(".card[data-id]");
  if (!card || !editMode) return;
  if (matchMedia("(hover:none)").matches) { e.preventDefault(); return; } /* phones: the long-press below handles it */
  e.preventDefault();
  openMenu(card.dataset.id, e.clientX, e.clientY, false);
});

/* phone: press and hold a cover */
let hold = null, sx = 0, sy = 0;
document.addEventListener("touchstart", e=>{
  const card = e.target.closest && e.target.closest(".card[data-id]");
  if (!card || !editMode || e.touches.length>1) return;
  sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  clearTimeout(hold);
  hold = setTimeout(()=>{
    hold = null;
    if (openMenu(card.dataset.id, 0, 0, true)){
      suppressClick = Date.now();
      if (navigator.vibrate) navigator.vibrate(12);
    }
  }, 480);
}, {passive:true});
document.addEventListener("touchmove", e=>{
  if (!hold) return;
  const t = e.touches[0];
  if (Math.abs(t.clientX-sx)>10 || Math.abs(t.clientY-sy)>10){ clearTimeout(hold); hold = null; }
}, {passive:true});
document.addEventListener("touchend", ()=>{ clearTimeout(hold); hold = null; }, {passive:true});
document.addEventListener("touchcancel", ()=>{ clearTimeout(hold); hold = null; }, {passive:true});

/* the tap that ends a long-press must not open the drama */
document.addEventListener("click", e=>{
  if (suppressClick && Date.now()-suppressClick < 700 && !(e.target.closest && e.target.closest("#kpCtx"))){
    e.preventDefault(); e.stopImmediatePropagation(); suppressClick = 0; return;
  }
  const el = $m();
  if (!el || !el.classList.contains("on")) return;
  if (!el.contains(e.target)){ closeMenu(); return; }
  const b = e.target.closest("button"); if (!b) return;
  const s = get(el.dataset.id); if (!s) return;
  const cx = b.dataset.cx;
  if (cx==="close"){ closeMenu(); return; }
  if (cx==="open"){ closeMenu(); go("show/"+s.id); return; }
  if (cx==="pick"){
    if (s.pick) delete s.pick; else s.pick = true;
    markDirty(); renderChrome(); renderView();
    toast(s.pick ? s.title+" is a pick" : s.title+" is no longer a pick"); closeMenu(); return; }
  if (cx==="list"){ addToShortlist(s.title); closeMenu(); return; }
  if (cx==="noposter"){ removePoster(s); closeMenu(); return; }
  if (cx==="poster"){
    closeMenu();
    pickFiles("image/*", false, f=>{
      if (tooBig(f[0])) return;
      forgetImage(s.poster);
      s.poster = queueImage(s.id, f[0]); markDirty(); renderView();
      toast("Poster set for "+s.title);
    });
    return; }
  /* status dots, stars, +1 ep, Finished are handled by boost.js — just tidy up after */
  if (b.closest(".qa")) setTimeout(closeMenu, 60);
}, true);

document.addEventListener("keydown", e=>{ if (e.key==="Escape") closeMenu(); });
addEventListener("scroll", ()=>{ const el = $m();
  if (el && el.classList.contains("on") && !el.classList.contains("sheet") ){
    if (Date.now()-openT < 500){ openY = scrollY; return; }
    if (Math.abs(scrollY-openY)>60) closeMenu(); } }, {passive:true});
addEventListener("hashchange", closeMenu);

/* a one-time hint so the new gesture isn't a secret */
try {
  if (!localStorage.getItem("kp_ctxHint")){
    const tell = ()=>{
      if (!editMode) return;
      localStorage.setItem("kp_ctxHint","1");
      toast(matchMedia("(hover:none)").matches
        ? "Press and hold a poster for quick actions"
        : "Right-click a poster for quick actions");
    };
    addEventListener("load", ()=>setTimeout(tell, 4000), {once:true});
  }
} catch(_){}
})();
