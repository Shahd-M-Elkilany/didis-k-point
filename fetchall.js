/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — fetch everything
   One button in Studio that walks the whole journal and fills the gaps:
     1. details & posters from TMDB (only blanks, same rules as ⚡ Fill in details)
     2. the OST: Gemini searches the web for each drama's best-known songs and
        their official YouTube videos; every video is checked with YouTube
        before it's kept, so a wrong guess never lands in the player.
   It can be stopped and picked up again — finished dramas are skipped.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const E = s=>esc(String(s==null?"":s));
const wait = ms=>new Promise(r=>setTimeout(r, ms));
const norm = s=>String(s||"").toLowerCase().normalize("NFKC").replace(/[^\p{L}\p{N}]+/gu, "");
let stop = false, noSearch = false, quotaHits = 0, busy = 0;

/* ── checking a YouTube id is real and is the right song ──────── */
async function lookVid(v){
  const u = "https://www.youtube.com/watch?v="+v;
  for (const api of ["https://www.youtube.com/oembed?format=json&url=", "https://noembed.com/embed?url="]){
    try {
      const r = await fetch(api+encodeURIComponent(u));
      if (r.status===404 || r.status===400 || r.status===401) return {missing:true};
      if (r.ok){ const j = await r.json(); if (j && j.title) return j; if (j && j.error) return {missing:true}; }
    } catch(e){}
  }
  return null;            /* couldn't ask anyone */
}
function looksRight(meta, song, s, orig){
  const t = norm(meta.title)+" "+norm(meta.author_name);
  const bits = [song.t, s.title, orig].map(norm).filter(x=>x && x.length>=2);
  return bits.some(b=>t.includes(b)) || /ost/i.test(meta.title||"");
}

/* ── one drama's soundtrack ───────────────────────────────────── */
async function findOst(s){
  const KP = window.KP;
  let orig = "";
  try {
    if (s.tmdbId && KP.hasTmdb()){
      const d = await KP.tmdb(`/${isFilm(s)?"movie":"tv"}/${s.tmdbId}`);
      orig = d.original_name || d.original_title || "";
    }
  } catch(e){}
  const where = countryName(s.country) || "Asian";
  const prompt = `Search the web. For the ${where} ${isFilm(s)?"film":"drama"} "${s.title}" (${s.year||""})${orig?`, original title "${orig}"`:""}, list up to 4 of its best-known original soundtrack (OST) songs.
For each song give: the song title in English, the artist, and the YouTube video ID (the 11 characters after "watch?v=") of the OFFICIAL music video or official audio, uploaded by the label, broadcaster or streaming service (for example 1theK, Stone Music Entertainment, Genie Music, CJ ENM, KBS, SBS, MBC, tvN, Netflix, YG, SM, JYP, Kakao).
Only use video IDs that you actually saw in search results. If you are not sure of an ID, leave it as "".
If this title has no OST songs you can find, return an empty list.
Reply with JSON only, no other words: {"songs":[{"t":"","a":"","v":""}]}`;
  const { text, links } = await KP.searchGemini(noSearch ? prompt.replace("Search the web. ","") : prompt, noSearch);
  const m = text.match(/\{[\s\S]*\}/);
  let songs = [];
  try { songs = (JSON.parse(m ? m[0] : "{}").songs || []); } catch(e){ songs = []; }
  /* ids sometimes only appear in the links Gemini read */
  const seenIds = new Set();
  links.forEach(l=>{ const x = String(l.uri||"")+" "+String(l.title||""); (x.match(/[?&]v=([\w-]{11})/g)||[]).forEach(q=>seenIds.add(q.slice(-11))); });
  const out = [];
  for (const g of songs.slice(0,4)){
    const song = { t:String(g.t||"").trim().slice(0,120), a:String(g.a||"").trim().slice(0,80) };
    if (!song.t) continue;
    let v = /^[\w-]{11}$/.test(String(g.v||"")) ? g.v : "";
    if (v){
      const meta = await lookVid(v);
      if (!meta || meta.missing || !looksRight(meta, song, s, orig)) v = "";
    }
    out.push(v ? Object.assign(song, {v}) : song);
    await wait(120);
  }
  return out;
}

/* ── the sheet ────────────────────────────────────────────────── */
function needsDetails(s){
  return !s.summary || !s.poster || !s.episodes || !s.network || !s.country || !(s.cast||[]).length;
}
const needsOst = s=>!Array.isArray(s.ost) && !s.ostTried;
function order(list){
  const rank = s=>(s.pick?0:1)*10 + ({W:0,S:1,L:2,U:3,D:4}[s.status] ?? 5);
  return list.slice().sort((a,b)=>rank(a)-rank(b) || (b.year||0)-(a.year||0));
}
function openFetchAll(){
  const KP = window.KP;
  if (!KP){ toast("The research desk hasn't loaded yet"); return; }
  if (!KP.hasTmdb()){ KP.openKeys(); return; }
  const all = DATA.shows;
  const det = order(all.filter(needsDetails)), ost = order(all.filter(needsOst));
  let el = $("#fetchAllSheet");
  if (!el){
    el = document.createElement("div"); el.className = "sheet"; el.id = "fetchAllSheet";
    el.setAttribute("role","dialog"); el.setAttribute("aria-modal","true");
    document.body.appendChild(el);
  }
  const gem = KP.hasGemini();
  el.innerHTML = `<div class="sheet-card fa-card">
    <div class="sec-h"><h2>Fetch everything</h2><div class="rule"></div>
      <button class="x big" type="button" data-fx aria-label="Close">×</button></div>
    <p class="fine">I'll go through your journal, picks and watched dramas first, and fill only what's missing.
      Everything saves by itself as it goes. You can stop any time and pick up later.</p>
    <label class="fa-row"><input type="checkbox" id="faDet" ${det.length?"checked":"disabled"}>
      <span><b>Details & posters</b> — ${det.length} dramas are missing a poster, story, episodes, platform, country or cast (from TMDB)</span></label>
    <label class="fa-row"><input type="checkbox" id="faOst" ${ost.length&&gem?"checked":""} ${gem?"":"disabled"}>
      <span><b>OST</b> — ${ost.length} dramas have no soundtrack yet. ${gem
        ? "Gemini searches the web for each one's songs and official videos; every video is checked with YouTube before it's kept."
        : `Needs a Gemini key: <button type="button" class="linkish" data-fkeys>add one in the research desk</button>.`}</span></label>
    <div class="row" style="margin-top:16px">
      <button class="btn solid" type="button" data-fgo>Start</button>
      <button class="btn ghost" type="button" data-fstop hidden>Stop</button></div>
    <div class="fa-run" hidden>
      <div class="prog"><i id="faBar"></i></div>
      <p class="label" id="faText"></p>
      <div class="runlog" id="faLog"></div>
    </div></div>`;
  el.querySelector("[data-fx]").onclick = ()=>{ stop = true; el.classList.remove("on"); };
  const fk = el.querySelector("[data-fkeys]"); if (fk) fk.onclick = ()=>{ el.classList.remove("on"); KP.openKeys(); };
  el.querySelector("[data-fgo]").onclick = e=>{
    e.target.disabled = true; el.querySelector("[data-fstop]").hidden = false;
    run(el, $("#faDet").checked ? det : [], $("#faOst").checked ? ost : []);
  };
  el.querySelector("[data-fstop]").onclick = ()=>{ stop = true; };
  el.classList.add("on");
}
async function run(el, det, ost){
  stop = false;
  const KP = window.KP;
  el.querySelector(".fa-run").hidden = false;
  const bar = $("#faBar"), txt = $("#faText"), log = $("#faLog");
  const say = (c,m)=>{ log.insertAdjacentHTML("beforeend", `<div class="${c}">${m}</div>`); log.scrollTop = log.scrollHeight; };
  const total = det.length + ost.length; let n = 0, review = [];
  let filled = 0, songs = 0, withVid = 0, none = 0;

  for (const s of det){
    if (stop) break;
    n++; bar.style.width = (n/total*100)+"%"; txt.textContent = `Details ${n} of ${det.length} · ${s.title}`;
    try {
      const r = await KP.fetchOne(s, false);
      if (r.status==="filled"){ filled++; say("ok", `✓ ${E(s.title)} — ${E((r.fields||[]).join(", ")||"already complete")}`); }
      else { review.push(s); say("q", `? ${E(s.title)} — ${E(r.why||"needs you to pick")}`); }
    } catch(err){ say("no", `✕ ${E(s.title)} — ${E(String(err.message).slice(0,80))}`); if (/key/i.test(err.message)) break; }
    await wait(220);
  }
  if (det.length){ markDirty(); renderChrome(); }

  let i = 0;
  for (let k = 0; k < ost.length; k++){
    const s = ost[k];
    if (stop) break;
    i++; n++; bar.style.width = (n/total*100)+"%"; txt.textContent = `OST ${i} of ${ost.length} · ${s.title}`;
    try {
      const found = await findOst(s);
      quotaHits = 0;
      const playable = found.filter(x=>x.v);
      if (found.length){
        s.ost = found; songs += found.length; withVid += playable.length;
        say(playable.length ? "ok" : "q", `${playable.length?"♪":"?"} ${E(s.title)} — ${found.map(x=>E(x.t)+(x.v?"":" <i>(no video yet)</i>")).join(", ")}`);
      } else { none++; s.ostTried = new Date().toISOString().slice(0,10); say("no", `· ${E(s.title)} — no OST found`); }
      markDirty();
    } catch(err){
      const msg = String(err.message||err);
      say("no", `✕ ${E(s.title)} — ${E(msg.slice(0,90))}`);
      if (err.status===503 || /high demand|overloaded|unavailable|try again later/i.test(msg)){
        busy = (busy||0) + 1;
        if (busy <= 2){ say("q", "Gemini is busy — waiting 20 seconds and trying again…"); await wait(20000); i--; n--; k--; continue; }
        busy = 0;
        const nxt = await KP.nextModel().catch(()=>null);
        if (nxt){ say("q", `Still busy — switching to ${E(nxt)}…`); i--; n--; k--; continue; }
        say("no", "Gemini is too busy right now. Press Start again later and it carries on from here."); break;
      }
      if (err.status===429 || /quota|rate|exhausted/i.test(msg)){
        quotaHits++;
        const perMinute = /per.?minute|retry in \d+(\.\d+)?s/i.test(msg) && !/limit: 0\b/.test(msg) && quotaHits < 3;
        if (perMinute){ say("q", "Gemini needs a breather — waiting a minute, then carrying on…"); await wait(60000); }
        else {
          const nxt = await KP.nextModel().catch(()=>null);
          if (nxt){ say("q", `This model is out of free searches — switching to ${E(nxt)}…`); }
          else if (!noSearch){ noSearch = true; await KP.firstModel().catch(()=>{});
            say("q", "Gemini's free web search is used up — carrying on without it. Songs come from Gemini's own knowledge, and every video is still checked with YouTube."); }
          else { say("no", "Your Gemini key has no free quota left on any model, so I've stopped. Tell Claude — it can find the songs another way."); break; }
          quotaHits = 0;
        }
        i--; n--; k--; continue;      /* try this drama again */
      }
      else if (/no longer available|not found|not supported/i.test(msg)){
        const nxt = await KP.nextModel().catch(()=>null);
        if (nxt){ say("q", `That model is retired — switching to ${E(nxt)}…`); i--; n--; k--; continue; }
        say("no", "Stopped — none of Gemini's models will take this key right now. Tell Claude what the message says."); break;
      }
      else if (/key|permission/i.test(msg)){ say("no", "Stopped — Gemini can't run right now. Tell Claude what the message says."); break; }
    }
    await wait(4500);       /* stay inside Gemini's free-tier limits */
  }
  txt.textContent = stop ? "Stopped — press Start again any time to carry on"
    : `Done · ${filled} filled in · ${songs} songs found (${withVid} ready to play)${none?` · ${none} with no OST`:""}`;
  el.querySelector("[data-fstop]").hidden = true;
  const go = el.querySelector("[data-fgo]"); go.disabled = false; go.textContent = "Start again";
  if (review.length){
    const b = document.createElement("button");
    b.className = "btn solid"; b.type = "button"; b.style.marginTop = "12px";
    b.textContent = `Pick the right match for ${review.length} →`;
    b.onclick = ()=>{ el.classList.remove("on"); KP.batch(review); };
    el.querySelector(".sheet-card").appendChild(b);
  }
  renderView(); if (openId) renderReader();
}
window.kpFetchAll = openFetchAll;

/* the Studio button */
function addBtn(){
  const into = $("#studioTools"); if (!into || into.querySelector("[data-fetchall]")) return;
  if (!(gh && gh.token)) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn solid"; b.dataset.fetchall = "1"; b.textContent = "⚡ Fetch everything (details + OST)";
  b.onclick = ()=>{ closeSheet("studioSheet"); openFetchAll(); };
  into.insertBefore(b, into.firstChild);
}
const _booted = window.kp_booted;
window.kp_booted = function(){ const r = _booted && _booted.apply(this, arguments); setTimeout(addBtn, 700); return r; };
const _owner = window.kp_owner;
window.kp_owner = function(){ const r = _owner && _owner.apply(this, arguments); setTimeout(addBtn, 300); return r; };

})();
