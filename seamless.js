/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — seamless editing
   No edit mode any more. Once this browser is unlocked (GitHub connected,
   or the passcode typed in), everything is editable in place, every change
   saves itself a couple of seconds later, and Undo / Ctrl Z takes any
   change back. The passcode vault lets a new phone or laptop unlock with
   one passcode instead of pasting tokens.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const KEYS_KEY = "kpoint.keys";
const isOwner = ()=>!!(gh && gh.token);

/* ── owner = always editable ─────────────────────────────────── */
function syncOwner(){
  const on = isOwner();
  document.body.classList.toggle("owner", on);
  if (editMode !== on) setEdit(on);
}
syncOwner();

/* ── undo ─────────────────────────────────────────────────────── */
let undoStack = [];          /* {before, after} JSON snapshots */
let lastSnap = null, lastPushAt = 0, quietDirty = false;

window.kp_booted = function(){
  lastSnap = JSON.stringify(DATA);
  syncOwner();
  if (openId) renderReader(); else renderView();
  /* a leftover draft from before autosave existed: ask, don't push it blindly */
  if (dirty && isOwner()) { if (window.kpOldDraft) pill("draft"); else schedule(1500); }
  setTimeout(addStudioButtons, 250);
};
window.kp_dirty = function(snap){
  if (snap===lastSnap) return;
  if (quietDirty || lastSnap===null){ lastSnap = snap; if (quietDirty) schedule(); return; }
  const now = Date.now();
  const top = undoStack[undoStack.length-1];
  if (top && now-lastPushAt < 1500) top.after = snap;   /* one burst of typing = one undo */
  else {
    undoStack.push({before:lastSnap, after:snap});
    if (undoStack.length > 40) undoStack.shift();
  }
  lastPushAt = now;
  lastSnap = snap;
  schedule();
};
window.kp_merged = function(){ lastSnap = JSON.stringify(DATA); };
/* a different diary is on screen now: nothing from the last one may be undone or saved into it */
window.kp_switched = function(){
  clearTimeout(timer); undoStack = []; lastSnap = JSON.stringify(DATA); pill("idle");
};
window.kp_owner = function(){
  syncOwner(); if (openId) renderReader(); else renderView(); schedule(800); addStudioButtons();
  /* just unlocked: swap in GitHub's newest copy, so nothing is edited on top of an old one */
  if (isOwner() && !dirty) freshData().then(d=>{
    if (!d || dirty || !isOwner() || (window.kpMode && kpMode()!=="didi")) return;
    BASE = JSON.stringify(d); DATA = keepRefs(DATA, d); lastSnap = JSON.stringify(DATA);
    renderChrome(); if (openId) renderReader(); else renderView();
  });
};

function undo(){
  const e = undoStack.pop();
  if (!e){ toast("Nothing to undo"); return; }
  /* put back only what that change touched; keep everything else as it is now */
  DATA = keepRefs(DATA, mergeData(JSON.parse(e.after), JSON.parse(e.before), JSON.parse(JSON.stringify(DATA))));
  quietDirty = true; markDirty(); quietDirty = false;
  renderChrome();
  if (openId && !get(openId)) closeShow();
  else if (openId) renderReader(); else renderView();
  toast("Undone");
}
window.kpUndo = undo;
/* a change the site made by itself: saved, but not something Undo steps through */
window.kpQuietDirty = ()=>{ quietDirty = true; markDirty(); quietDirty = false; };

/* ── autosave ─────────────────────────────────────────────────── */
let timer = null, retryMs = 15000, failed = false;
function schedule(ms){
  clearTimeout(timer);
  if (!isOwner()) return;
  timer = setTimeout(run, ms || (typingInField() ? 4000 : 2500));
  pill("pending");
}
async function run(){
  timer = null;
  if (!isOwner() || (!dirty && !trash.length)) return pill("idle");
  if (saving){ schedule(2000); return; }
  if (typingInField() && document.activeElement && document.activeElement.isContentEditable){
    schedule(3000); return;            /* wait for a pause in the typing */
  }
  failed = false;
  await saveAll(true);
  if (dirty && !failed) schedule(1500);      /* a failed save sets its own, slower retry */
}
window.kp_saving = on=>{ if (on) pill("saving"); };
window.kp_saved = ()=>{ retryMs = 15000; window.kpOldDraft = false; if (!dirty) pill("saved"); };
window.kp_saveFailed = err=>{
  failed = true;
  const auth = err && (err.status===401 || err.status===403);
  pill(err && err.siteKey ? "sitekey" : auth ? (gh.account ? "signin" : "auth") : "failed");
  if (!auth){ clearTimeout(timer); timer = setTimeout(run, retryMs); retryMs = Math.min(retryMs*2, 120000); }
};

/* ── taking a show off completely ─────────────────────────────────
   Didi's journal, or a drama you added yourself: the show goes.
   A drama from Didi's list in your own diary: only your entry goes. */
const inMine = ()=>!!window.kpMode && window.kpMode()==="mine";
window.kp_removeLabel = s=>{
  if (!editMode || s.status==="N") return "";
  return !inMine() ? "Delete completely" : s.status==="L" ? "Remove from my watchlist"
    : s.status==="E" ? "Remove from my Excited for list" : "Remove from my diary";
};
window.kp_remove = function(s){
  if (!window.kp_removeLabel(s)) return;
  const mine = inMine();
  const has = [ (s.review||"").trim() && "write-up", myScore(s)!=null && "score" ].filter(Boolean).join(" and ");
  if (!confirm("Remove “"+s.title+"” from "+(mine ? "your diary" : "the journal")+" completely?"
    +(has ? " Your "+has+" for it will go too." : "")+" You can undo this straight after.")) return;
  if (mine && !s.custom){
    ["scores","myRate","progress","watched","review","pick","touched","due","why"].forEach(k=>delete s[k]);
    s.status = "N";
  } else DATA.shows = DATA.shows.filter(x=>x.id!==s.id);
  markDirty(); renderChrome();
  if (openId) closeShow(); else renderView();
  toast("Removed "+s.title+" — press Undo to bring it back");
};

document.addEventListener("visibilitychange", ()=>{
  if (document.visibilityState==="hidden" && isOwner() && dirty && !saving){ clearTimeout(timer); run(); }
});

/* ── the little status pill (replaces the old save bar) ───────── */
let pillState = "idle", hideTimer = null;
function pill(st){
  pillState = st;
  const bar = $("#saveBar"), txt = $("#saveCount"), u = $("#undoBtn"), sv = $("#saveBtn");
  if (!bar) return;
  clearTimeout(hideTimer);
  const msg = { pending:"Saving in a moment…", saving:"Saving…", saved:"Saved ✓",
    failed:"Couldn't save — trying again soon", auth:"GitHub key expired — Studio → GitHub",
    signin:"Not saved — sign in again", sitekey:"Not saved — the site's GitHub key in Supabase needs renewing",
    draft:"Unsaved changes from an earlier visit", idle:"" }[st];
  txt.textContent = msg;
  bar.dataset.st = st;
  u.hidden = !undoStack.length;
  sv.hidden = !(st==="failed" || st==="auth" || st==="signin" || st==="sitekey" || st==="draft");
  const dc = $("#discardBtn"); if (dc) dc.hidden = st!=="draft";
  bar.classList.toggle("on", st!=="idle");
  if (st==="saved") hideTimer = setTimeout(()=>{ if (pillState==="saved") bar.classList.remove("on"); }, 6000);
}
const _updateSaveBar = updateSaveBar;
updateSaveBar = function(){
  if (!isOwner()) return _updateSaveBar();
  const btn = $("#studioBtn"), line = $("#studioState");
  const work = dirty || trash.length>0;
  if (btn) btn.classList.toggle("dirty", work);
  if (line) line.textContent = work ? "Saving your changes…" : "Everything saved.";
  if (!work && pillState!=="saved" && pillState!=="idle" && !saving) pill("idle");
  if (work && pillState==="idle" && window.kpOldDraft) pill("draft");
};
$("#undoBtn").addEventListener("click", undo);
$("#saveBtn").addEventListener("click", e=>{
  if (pillState==="auth") openGh();
  if (pillState==="signin"){ e.stopImmediatePropagation(); window.kpAuth("in"); }
}, true);

document.addEventListener("keydown", e=>{
  if ((e.metaKey||e.ctrlKey) && !e.shiftKey && (e.key==="z"||e.key==="Z") && !typingInField()){
    e.preventDefault(); undo();
  }
});

/* ── quick actions live in a right-click / long-press menu now (ctxmenu.js) ── */
window.kp_quickMenu = window.kp_quick;
window.kp_quick = function(){ return ""; };

/* ── full-screen writing space for the write-up ──────────────── */
const _renderReader = renderReader;
renderReader = function(){
  _renderReader.apply(this, arguments);
  if (!editMode || !openId) return;
  const prose = document.querySelector('#reader [data-edit="review"]');
  const head = prose && prose.closest("section") && prose.closest("section").querySelector(".sec-h");
  if (head && !head.querySelector("[data-writer]"))
    head.insertAdjacentHTML("beforeend", `<button type="button" class="btn ghost writer-btn" data-writer>✎ Write full screen</button>`);
};
document.addEventListener("click", e=>{
  if (e.target.closest && e.target.closest("[data-writer]")) openWriter(get(openId));
});
function openWriter(s){
  if (!s) return;
  let el = $("#writer");
  if (!el){
    el = document.createElement("div"); el.id = "writer"; el.className = "writer";
    el.innerHTML = `<div class="writer-top"><span class="label" id="wrTitle"></span>
        <span class="label" id="wrCount"></span>
        <button type="button" class="btn solid" id="wrDone">Done</button></div>
      <textarea id="wrText" spellcheck="true" placeholder="Say your piece. Leave a blank line between paragraphs."></textarea>`;
    document.body.appendChild(el);
  }
  const ta = $("#wrText"), count = ()=>{ const w = (ta.value.trim().match(/\S+/g)||[]).length;
    $("#wrCount").textContent = w+" word"+(w===1?"":"s"); };
  $("#wrTitle").textContent = s.title;
  ta.value = s.review || ""; count();
  ta.oninput = ()=>{ s.review = ta.value.replace(/\n{3,}/g,"\n\n"); count(); markDirty(); };
  const close = ()=>{ el.classList.remove("on"); document.body.style.overflow=""; s.review = (s.review||"").trim() || undefined;
    if (s.review===undefined) delete s.review; markDirty(); renderReader(); };
  $("#wrDone").onclick = close;
  el.onkeydown = e=>{ if (e.key==="Escape"){ e.stopPropagation(); close(); } };
  el.classList.add("on"); document.body.style.overflow="hidden";
  setTimeout(()=>{ ta.focus(); ta.setSelectionRange(ta.value.length, ta.value.length); }, 30);
}

/* ═══ passcode vault ═════════════════════════════════════════════
   Your GitHub token and TMDB / OMDb / Gemini keys, locked with a passcode
   (AES-GCM, key stretched with 600,000 rounds of PBKDF2) and kept in
   vault.json in the repo. Without the passcode it's unreadable noise. */
const enc = new TextEncoder(), dec = new TextDecoder();
const toB64 = b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const fromB64 = s=>Uint8Array.from(atob(s), c=>c.charCodeAt(0));
async function vaultKey(pass, salt){
  const base = await crypto.subtle.importKey("raw", enc.encode(pass), "PBKDF2", false, ["deriveKey"]);
  return crypto.subtle.deriveKey({name:"PBKDF2", salt, iterations:600000, hash:"SHA-256"},
    base, {name:"AES-GCM", length:256}, false, ["encrypt","decrypt"]);
}
async function lockVault(pass){
  let keys = {}; try { keys = JSON.parse(localStorage.getItem(KEYS_KEY)||"{}"); } catch(e){}
  const payload = enc.encode(JSON.stringify({gh, keys, at:new Date().toISOString()}));
  const salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
  const data = await crypto.subtle.encrypt({name:"AES-GCM", iv}, await vaultKey(pass, salt), payload);
  const out = {v:1, kdf:"PBKDF2-SHA256-600000", cipher:"AES-GCM", salt:toB64(salt), iv:toB64(iv), data:toB64(data)};
  await putFile("vault.json", b64text(JSON.stringify(out,null,1)+"\n"), "Update the locked keys");
}
async function unlockVault(pass){
  const r = await fetch("vault.json?_="+Date.now(), {cache:"no-store"});
  if (!r.ok) throw new Error("novault");
  const v = await r.json();
  let plain;
  try {
    plain = await crypto.subtle.decrypt({name:"AES-GCM", iv:fromB64(v.iv)},
      await vaultKey(pass, fromB64(v.salt)), fromB64(v.data));
  } catch(e){ throw new Error("wrong"); }
  const o = JSON.parse(dec.decode(plain));
  /* right passcode, but the GitHub token inside may have run out since it was locked */
  try {
    const t = await fetch(`https://api.github.com/repos/${o.gh.owner}/${o.gh.repo}`, {headers: ghHeaders(o.gh), cache:"no-store"});
    if (t.status===401) throw new Error("expired");
  } catch(e){ if (e.message==="expired") throw e; }
  localStorage.setItem(GH_KEY, JSON.stringify(o.gh));
  localStorage.setItem(KEYS_KEY, JSON.stringify(Object.assign(
    (()=>{ try { return JSON.parse(localStorage.getItem(KEYS_KEY)||"{}"); } catch(e){ return {}; } })(), o.keys||{})));
}

function passSheet(mode){
  let el = $("#vaultSheet");
  if (!el){
    el = document.createElement("div");
    el.className = "sheet"; el.id = "vaultSheet"; el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true");
    document.body.appendChild(el);
    el.addEventListener("click", e=>{ if (e.target===el) el.classList.remove("on"); });
  }
  const lock = mode==="lock";
  el.innerHTML = `<div class="sheet-card vault-card">
    <div class="sec-h"><h2>${lock?"Lock your keys with a passcode":"Unlock with your passcode"}</h2><div class="rule"></div>
      <button class="x big" type="button" data-vx aria-label="Close">×</button></div>
    <p class="fine">${lock
      ? "Your GitHub token and TMDB / OMDb / Gemini keys get scrambled with this passcode and stored on the site. On your phone or any new laptop, open Studio → Unlock and type it once. Use something long you won't forget — a short sentence is perfect. If you forget it, just lock again here with a new one."
      : "Type your passcode once and this device can fetch info and save, just like your laptop."}</p>
    <label class="field"><span class="label">Passcode</span>
      <input type="password" id="vp1" autocomplete="${lock?"new-password":"current-password"}"></label>
    ${lock?`<label class="field"><span class="label">Same again</span><input type="password" id="vp2" autocomplete="new-password"></label>`:""}
    <div class="row" style="margin-top:16px"><button class="btn solid" type="button" id="vgo">${lock?"Lock & save":"Unlock"}</button></div>
    <p class="fine" id="vsay"></p></div>`;
  const say = m=>{ $("#vsay").textContent = m; };
  el.querySelector("[data-vx]").onclick = ()=>el.classList.remove("on");
  const go = async ()=>{
    const p1 = $("#vp1").value;
    if (lock){
      if (p1.length < 8) return say("At least 8 characters, please — longer is safer.");
      if (p1 !== $("#vp2").value) return say("Those two don't match.");
      say("Locking…");
      try { await lockVault(p1); say("Locked and saved. Your phone can unlock in about a minute.");
            toast("Keys locked — unlock on your phone from Studio"); setTimeout(()=>el.classList.remove("on"), 1600); }
      catch(e){ say("Couldn't save it: "+e.message); }
    } else {
      say("Unlocking…");
      try { await unlockVault(p1); say("Unlocked ✓"); setTimeout(()=>location.reload(), 600); }
      catch(e){ say(e.message==="wrong" ? "That passcode didn't work." :
                    e.message==="expired" ? "The passcode is right, but the GitHub key saved with it has expired. On your laptop: Studio → GitHub for a new key, then Studio → Lock keys for my phone." :
                    e.message==="novault" ? "No keys have been locked yet — do it from the laptop first." : e.message); }
    }
  };
  $("#vgo").onclick = go;
  el.querySelectorAll("input").forEach(i=>i.addEventListener("keydown", e=>{ if (e.key==="Enter") go(); }));
  el.classList.add("on");
  setTimeout(()=>$("#vp1").focus(), 30);
}

function addVaultButton(into){
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn"; b.dataset.vault = isOwner() ? "lock" : "unlock";
  b.textContent = isOwner() ? "🔒 Lock keys for my phone" : "🔑 Unlock with passcode";
  b.onclick = ()=>{ closeSheet("studioSheet"); passSheet(b.dataset.vault); };
  into.insertBefore(b, into.firstChild);
}
function addStudioButtons(){
  const into = $("#studioTools"); if (!into) return;
  into.querySelectorAll("[data-vault]").forEach(b=>b.remove());
  if (!gh.account) addVaultButton(into);
  if (isOwner() && !into.querySelector("[data-attn]")){
    const a = document.createElement("button");
    a.type = "button"; a.className = "btn"; a.dataset.attn = "1";
    const lab = ()=>{ a.textContent = window.kpAttn ? "🧹 Hide what needs attention" : "🧹 Show what needs attention"; };
    lab();
    a.onclick = ()=>{ window.kpAttn = !window.kpAttn; lab(); closeSheet("studioSheet"); if (view!=="library") go("library"); else renderView(); };
    into.appendChild(a);
  }
}
window.kpVault = passSheet;

})();
