/* ═══ quick actions menu ═══════════════════════════════════════
   Covers stay clean. Clicking a cover opens the drama.
   Press and hold a cover, right-click it, or press ⋯ under it.
   Readers and people looking at someone else's diary get a shorter
   menu that adds the drama to their own diary.
   The menu holds the status dots, stars, +1 ep, Finished,
   (on Didi's diary) pick and shortlist, and Remove.    */
(function(){
const $m = ()=>document.getElementById("kpCtx");
const ownerMode = ()=> !window.kpMode || window.kpMode()==="didi";
let suppressClick = 0, openY = 0, openT = 0;
const ON = ".card[data-id], .wtile[data-id], .bcard[data-id]";
const touchy = ()=>matchMedia("(hover:none)").matches;

function menuFor(s){
  if (!editMode) return `<div class="ctx-head"><span class="ctx-title">${esc(s.title)}</span>
      <button type="button" class="ctx-x" data-cx="close" aria-label="Close">✕</button></div>
    <p class="ctx-note">Put it in my diary as</p>
    <div class="ctx-row ctx-add">${["L","E","S","W","D"].map(k=>
      `<button type="button" class="qb" data-cx="mine" data-k="${k}">${STATUS[k].name}</button>`).join("")}</div>
    <button type="button" class="ctx-open" data-cx="open">Open the drama page →</button>`;
  const quick = window.kp_quickMenu ? window.kp_quickMenu(s) : "";
  const extra = ownerMode() ? `<div class="ctx-row ctx-tools">
      <button type="button" class="qb" data-cx="pick">${s.pick?"★ Unpick":"☆ Didi's pick"}</button>
      <button type="button" class="qb" data-cx="list">+ Shortlist</button>
    </div>` : "";
  const remove = window.kp_removeLabel ? window.kp_removeLabel(s) : "";
  return `<div class="ctx-head"><span class="ctx-title">${esc(s.title)}</span>
      <button type="button" class="ctx-x" data-cx="close" aria-label="Close">✕</button></div>
    ${quick}${extra}
    ${remove ? `<button type="button" class="ctx-remove" data-cx="remove">${remove}</button>` : ""}
    <button type="button" class="ctx-open" data-cx="open">Open the drama page →</button>`;
}

function openMenu(id, x, y, sheet){
  const s = get(id); if (!s) return false;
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
  document.querySelectorAll(".ctx-on").forEach(c=>c.classList.remove("ctx-on"));
  const card = document.querySelector(`:is(.card,.wtile,.bcard)[data-id="${CSS.escape(id)}"]`);
  if (card) card.classList.add("ctx-on");
  return true;
}
function closeMenu(){
  const el = $m(); if (el) el.className = "kp-ctx";
  document.querySelectorAll(".ctx-on").forEach(c=>c.classList.remove("ctx-on"));
}
window.kpCloseCtx = closeMenu;

/* from someone else's page: go to my own diary first (or sign in), then put the drama there */
async function addToMine(id, k){
  if (!(await window.kpReady())) return;
  const s = get(id);
  if (!s) return toast("That one was added by another reader. Use + Add a show to put it in yours");
  if (s.status && s.status!=="N"){
    if (s.status!==k) openMenu(id, innerWidth/2-134, innerHeight/3, touchy());
    return toast("Already in your diary: "+STATUS[s.status].name);
  }
  window.kpSetStatus(s, k);
}

/* laptop: right-click a cover */
document.addEventListener("contextmenu", e=>{
  const card = e.target.closest && e.target.closest(ON);
  if (!card) return;
  if (touchy()) { e.preventDefault(); return; } /* phones: the long-press below handles it */
  e.preventDefault();
  openMenu(card.dataset.id, e.clientX, e.clientY, false);
});

/* press and hold a cover */
let hold = null, held = false, sx = 0, sy = 0;
const letGo = ()=>{ clearTimeout(hold); hold = null; if (held) suppressClick = Date.now(); held = false; };
/* …with a mouse */
document.addEventListener("pointerdown", e=>{
  if (e.pointerType!=="mouse" || e.button!==0 || e.target.closest("button")) return;
  const card = e.target.closest(".card[data-id], .wtile[data-id]"); if (!card) return;
  sx = e.clientX; sy = e.clientY; clearTimeout(hold);
  hold = setTimeout(()=>{ hold = null; held = openMenu(card.dataset.id, sx, sy, false); }, 450);
});
document.addEventListener("pointermove", e=>{
  if (hold && e.pointerType==="mouse" && Math.hypot(e.clientX-sx, e.clientY-sy)>8){ clearTimeout(hold); hold = null; }
}, {passive:true});
document.addEventListener("pointerup", e=>{ if (e.pointerType==="mouse") letGo(); });
document.addEventListener("touchstart", e=>{
  const card = e.target.closest && e.target.closest(ON);
  if (!card || e.touches.length>1) return;
  sx = e.touches[0].clientX; sy = e.touches[0].clientY;
  clearTimeout(hold);
  hold = setTimeout(()=>{
    hold = null;
    if (openMenu(card.dataset.id, 0, 0, true)){
      held = true;
      if (navigator.vibrate) navigator.vibrate(12);
    }
  }, 480);
}, {passive:true});
document.addEventListener("touchmove", e=>{
  if (!hold) return;
  const t = e.touches[0];
  if (Math.abs(t.clientX-sx)>10 || Math.abs(t.clientY-sy)>10){ clearTimeout(hold); hold = null; }
}, {passive:true});
document.addEventListener("touchend", letGo, {passive:true});
document.addEventListener("touchcancel", letGo, {passive:true});

/* the tap that ends a long-press must not open the drama */
document.addEventListener("click", e=>{
  if (suppressClick && Date.now()-suppressClick < 700 && !(e.target.closest && e.target.closest("#kpCtx"))){
    e.preventDefault(); e.stopImmediatePropagation(); suppressClick = 0; return;
  }
  const more = e.target.closest && e.target.closest(".c-more");
  if (more){
    e.preventDefault(); e.stopImmediatePropagation();
    const r = more.getBoundingClientRect();
    openMenu(more.closest("[data-id]").dataset.id, r.left, r.bottom+4, touchy()); return;
  }
  const el = $m();
  if (!el || !el.classList.contains("on")) return;
  if (!el.contains(e.target)){ closeMenu(); return; }
  const b = e.target.closest("button"); if (!b) return;
  const s = get(el.dataset.id); if (!s) return;
  const cx = b.dataset.cx;
  if (cx==="close"){ closeMenu(); return; }
  if (cx==="open"){ closeMenu(); go("show/"+s.id); return; }
  if (cx==="mine"){ closeMenu(); addToMine(s.id, b.dataset.k); return; }
  if (cx==="remove"){ closeMenu(); window.kp_remove(s); return; }
  if (cx==="pick"){
    if (s.pick) delete s.pick; else s.pick = true;
    markDirty(); renderChrome(); renderView();
    toast(s.pick ? s.title+" is a pick" : s.title+" is no longer a pick"); closeMenu(); return; }
  if (cx==="list"){ addToShortlist(s.title); closeMenu(); return; }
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
  if (!localStorage.getItem("kp_ctxHint2")){
    const tell = ()=>{
      localStorage.setItem("kp_ctxHint2","1");
      toast(matchMedia("(hover:none)").matches
        ? "Press and hold a poster, or tap ⋯ under it, for options"
        : "Press and hold a poster, or click ⋯ under it, for options");
    };
    addEventListener("load", ()=>setTimeout(tell, 4000), {once:true});
  }
} catch(_){}
})();
