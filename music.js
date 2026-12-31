/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — the soundtrack
   Each drama can carry its OST (YouTube links Didi adds on its page).
   Press play and a little vinyl player docks in the corner and keeps
   going while you browse. Radio shuffles every song in the journal.
   Songs play through YouTube's own player, which stays visible.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

let yt = null, ytReady = false, queue = [], at = -1, playing = false, wantPlay = null;
/* open a drama → its OST starts by itself (switch off with ♪ Auto in the player) */
let auto = (()=>{ try { return localStorage.getItem("kpoint.autoost")!=="off"; } catch(e){ return true; } })();
let lastAuto = null;

/* ── YouTube links → video ids ────────────────────────────────── */
function vidOf(u){
  u = String(u||"").trim();
  if (/^[\w-]{11}$/.test(u)) return u;
  try {
    const x = new URL(/^https?:/i.test(u) ? u : "https://"+u);
    if (/youtu\.be$/i.test(x.hostname)) return x.pathname.slice(1,12);
    if (x.searchParams.get("v")) return x.searchParams.get("v").slice(0,11);
    const m = x.pathname.match(/\/(embed|shorts|live|v)\/([\w-]{11})/); if (m) return m[2];
  } catch(e){}
  return "";
}
const songsOf = s=>(Array.isArray(s && s.ost) ? s.ost : []).filter(o=>o && o.v);

/* ── the YouTube player ───────────────────────────────────────── */
function loadYT(){
  if (window.YT && window.YT.Player) return Promise.resolve();
  if (loadYT.p) return loadYT.p;
  loadYT.p = new Promise(res=>{
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = ()=>{ if (prev) prev(); res(); };
    const s = document.createElement("script"); s.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(s);
  });
  return loadYT.p;
}
async function ensurePlayer(){
  dock();
  if (yt) return;
  await loadYT();
  await new Promise(res=>{
    yt = new YT.Player("ytHost", {
      width:"100%", height:"100%", host:"https://www.youtube-nocookie.com",
      playerVars:{ playsinline:1, rel:0, modestbranding:1, autoplay:1 },
      events:{
        onReady:()=>{ ytReady = true; res(); },
        onStateChange:e=>{
          playing = e.data===YT.PlayerState.PLAYING;
          $("#radio").classList.toggle("playing", playing);
          paintBtn();
          if (e.data===YT.PlayerState.ENDED) next();
        },
        onError:()=>{ toast("That song can't play here — skipping"); setTimeout(next, 600); }
      }
    });
  });
}

/* ── queue ────────────────────────────────────────────────────── */
async function playList(list, i, label){
  if (!list.length) return toast("No songs to play yet");
  queue = list; at = Math.max(0, Math.min(i||0, list.length-1));
  $("#radio") || dock();
  $("#radio").dataset.label = label || "";
  await ensurePlayer();
  load();
}
function load(){
  const t = queue[at]; if (!t || !yt) return;
  yt.loadVideoById(t.v);
  paintInfo();
  try { if (window.kpNotes) window.kpNotes(); } catch(e){}
}
function next(){ if (!queue.length) return; at = (at+1) % queue.length; load(); }
function prev(){ if (!queue.length) return; at = (at-1+queue.length) % queue.length; load(); }
function toggle(){ if (!yt || !ytReady) return; playing ? yt.pauseVideo() : yt.playVideo(); }
function stop(){ try { yt && yt.stopVideo(); } catch(e){} $("#radio").classList.remove("on","playing"); playing = false; }

/* ── the vinyl dock ───────────────────────────────────────────── */
function dock(){
  let el = $("#radio");
  if (!el){
    el = document.createElement("div"); el.id = "radio"; el.className = "radio";
    el.setAttribute("role","region"); el.setAttribute("aria-label","Now playing");
    el.innerHTML = `<div class="r-top">
        <div class="vinyl"><span class="vinyl-label"></span></div>
        <div class="r-info"><span class="label r-kick">Now playing</span><b class="r-song"></b><span class="r-meta"></span></div>
        <button type="button" class="r-x" data-r="close" aria-label="Stop and close">×</button></div>
      <div class="r-video"><div id="ytHost"></div></div>
      <div class="r-ctl">
        <button type="button" data-r="prev" aria-label="Previous song">⏮︎</button>
        <button type="button" data-r="play" class="r-play" aria-label="Play or pause">⏯︎</button>
        <button type="button" data-r="next" aria-label="Next song">⏭︎</button>
        <button type="button" data-r="open" class="r-open" aria-label="Open this drama">Open</button>
        <button type="button" data-r="auto" class="r-auto" aria-pressed="${auto}" title="Play a drama's OST as soon as you open it">♪ Auto</button>
        <button type="button" data-r="min" class="r-min" aria-label="Make the player smaller">▾</button>
        <button type="button" data-r="close" class="r-close-m" aria-label="Stop and close">×</button>
      </div>`;
    document.body.appendChild(el);
    el.addEventListener("click", e=>{
      const b = e.target.closest("[data-r]"); if (!b) return;
      const a = b.dataset.r;
      if (a==="close") stop();
      if (a==="play") toggle();
      if (a==="next") next();
      if (a==="prev") prev();
      if (a==="min") el.classList.toggle("mini");
      if (a==="auto"){ auto = !auto; b.setAttribute("aria-pressed", String(auto));
        try { localStorage.setItem("kpoint.autoost", auto?"on":"off"); } catch(e){}
        toast(auto ? "OSTs will play when you open a drama" : "OSTs won't start by themselves"); }
      if (a==="open"){ const t = queue[at]; if (t && t.show) location.hash = "#/show/"+t.show; }
    });
  }
  el.classList.add("on");
  return el;
}
function paintInfo(){
  const t = queue[at]; if (!t) return;
  const s = get(t.show);
  $("#radio .r-song").textContent = t.t || "Untitled";
  $("#radio .r-meta").textContent = [t.a, s ? s.title : ""].filter(Boolean).join(" · ");
  $("#radio .r-kick").textContent = $("#radio").dataset.label ? $("#radio").dataset.label+" · "+(at+1)+" of "+queue.length : "Now playing";
  const p = s && mediaSrc(s.poster);
  $("#radio .vinyl-label").style.backgroundImage = p ? `url("${p.replace(/"/g,"%22")}")` : "";
  $("#radio .r-open").hidden = !s;
}
function paintBtn(){ const b = $("#radio .r-play"); if (b) b.textContent = playing ? "⏸︎" : "▶︎"; }

/* ── the soundtrack section on a drama's page ─────────────────── */
const _renderReader = renderReader;
renderReader = function(){
  _renderReader.apply(this, arguments);
  if (!openId){ lastAuto = null; return; }
  const s = get(openId); if (!s) return;
  const list = songsOf(s);
  const owner = editMode && !document.body.classList.contains("user");
  const rows = owner ? (Array.isArray(s.ost) ? s.ost : []) : list;   /* Didi also sees songs still waiting for a video */
  if (!rows.length && !owner) return;
  const body = $("#artBody"); if (!body) return;
  const sec = document.createElement("section");
  sec.className = "sec ost";
  sec.innerHTML = `<div class="sec-h"><h2>♪ The soundtrack</h2><div class="rule"></div>
      ${list.length?`<button type="button" class="btn solid ost-all">▶︎ Play all ${list.length}</button>`:""}</div>
    ${rows.length ? `<ol class="ost-list">${rows.map((o,i)=>`<li class="${o.v?"":"novid"}">
        ${o.v ? `<button type="button" class="ost-play" data-i="${list.indexOf(o)}" aria-label="Play ${esc(o.t||"this song")}">▶︎</button>`
              : `<a class="ost-find" target="_blank" rel="noopener noreferrer" title="Find it on YouTube, then paste the link here"
                   href="https://www.youtube.com/results?search_query=${encodeURIComponent([o.t,o.a,s.title,"OST"].filter(Boolean).join(" "))}">🔍</a>`}
        <span class="ost-t"><b>${esc(o.t||"Untitled")}</b>${o.a?`<span>${esc(o.a)}</span>`:""}${o.v?"":`<span class="ost-need">No video yet — 🔍 find it, then <button type="button" class="linkish ost-link" data-r="${i}">paste the link</button></span>`}</span>
        ${owner?`<button type="button" class="ost-rm" data-r="${i}" aria-label="Remove">×</button>`:""}</li>`).join("")}</ol>`
      : `<p class="fine">No songs yet. Paste a YouTube link to the OST below.</p>`}
    ${owner?`<div class="ost-add">
      <input class="ost-url" placeholder="YouTube link to the song" inputmode="url">
      <input class="ost-name" placeholder="Song name">
      <input class="ost-by" placeholder="Singer">
      <button type="button" class="btn ost-addbtn">+ Add song</button></div>`:""}`;
  const review = body.querySelector('[data-edit="review"]');
  const anchor = review ? review.closest("section") : null;
  if (anchor) body.insertBefore(sec, anchor); else body.appendChild(sec);

  const hero = $("#reader .hero-acts");
  if (list.length && hero && !hero.querySelector(".hero-ost"))
    hero.insertAdjacentHTML("beforeend", `<button type="button" class="hero-btn hero-ost">♪ Play the OST</button>`);

  const playFrom = i=>playList(list.map(o=>Object.assign({show:s.id}, o)), i, s.title);
  /* the OST bursts in when you open the drama — once per visit, and not if it's already playing */
  if (auto && list.length && lastAuto!==s.id){
    lastAuto = s.id;
    const already = queue[at] && queue[at].show===s.id;
    if (!already) playFrom(0);
    else if (!playing && yt && ytReady) yt.playVideo();
  }
  sec.querySelectorAll(".ost-play").forEach(b=>b.onclick = ()=>playFrom(+b.dataset.i));
  const all = sec.querySelector(".ost-all"); if (all) all.onclick = ()=>playFrom(0);
  const ho = $("#reader .hero-ost"); if (ho) ho.onclick = ()=>playFrom(0);
  sec.querySelectorAll(".ost-rm").forEach(b=>b.onclick = ()=>{
    s.ost.splice(+b.dataset.r, 1); if (!s.ost.length) delete s.ost; markDirty(); renderReader(); });
  sec.querySelectorAll(".ost-link").forEach(b=>b.onclick = ()=>{
    const v = vidOf(prompt("Paste the YouTube link for “"+(s.ost[+b.dataset.r].t||"this song")+"”") || "");
    if (!v) return; s.ost[+b.dataset.r].v = v; markDirty(); renderReader(); toast("Ready to play ♪"); });
  const add = sec.querySelector(".ost-addbtn");
  if (add) add.onclick = async ()=>{
    const v = vidOf(sec.querySelector(".ost-url").value);
    if (!v) return toast("That doesn't look like a YouTube link");
    let t = sec.querySelector(".ost-name").value.trim(), a = sec.querySelector(".ost-by").value.trim();
    if (!t){
      try {
        const r = await fetch("https://www.youtube.com/oembed?format=json&url="+encodeURIComponent("https://www.youtube.com/watch?v="+v));
        if (r.ok){ const j = await r.json(); t = j.title || ""; if (!a) a = j.author_name || ""; }
      } catch(e){}
    }
    s.ost = songsOf(s).concat([{t:t||"Untitled", a:a||undefined, v}]);
    markDirty(); renderReader(); toast("Added to the soundtrack ♪");
  };
};

/* ── 📻 the K-point radio: every song in the journal, shuffled ── */
function radioAll(){
  const all = [];
  DATA.shows.forEach(s=>songsOf(s).forEach(o=>all.push(Object.assign({show:s.id}, o))));
  for (let i=all.length-1;i>0;i--){ const j = Math.floor(Math.random()*(i+1)); [all[i],all[j]] = [all[j],all[i]]; }
  if (!all.length) return toast("Add songs on a drama's page first — then the radio has something to play");
  playList(all, 0, "📻 K-point radio");
}
window.kpRadio = radioAll;
function radioBtn(){
  const corner = $(".mast-corner"); if (!corner || $("#radioBtn")) return;
  const b = document.createElement("button");
  b.id = "radioBtn"; b.type = "button"; b.className = "acct-add radio-btn"; b.textContent = "Radio";
  b.title = "Shuffle every OST in the journal";
  b.onclick = radioAll;
  corner.insertBefore(b, corner.firstChild);
}
const _booted = window.kp_booted;
window.kp_booted = function(){ const r = _booted && _booted.apply(this, arguments); setTimeout(radioBtn, 300);
  /* warm up YouTube early so a drama's OST can start the moment it opens */
  setTimeout(()=>{ loadYT().catch(()=>{}); }, 2500); return r; };

/* the hover story card mentions it when a drama has songs */
window.kpHasOst = s=>songsOf(s).length;

})();
