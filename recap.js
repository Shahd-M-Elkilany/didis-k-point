/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — the 2026 drama recap
   Whoever's diary is open gets its year played back as a little story:
   how many, which month, which genre, which face, the top five and every
   title. There is a ticket on the home page and a pop-up each time the site
   opens. Nothing is stored: it is worked out from the diary on the spot, so
   a drama added a minute ago is already in it.

   Dates (in the reader's own time zone):
   · it stays up through 31 January 2027, then hides itself;
   · dramas finished in 2026 count, and so does anything added on 1 January
     2027 — logMonth() in app.js files that day's finishes under December.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const YEAR = 2026;
const CLOSES   = new Date(YEAR+1, 1, 1);          /* 1 Feb 2027, 00:00 */
const LAST_ADD = (YEAR+1)+"-01-01";
const live = ()=>new Date() < CLOSES;

const still = ()=>!document.body.classList.contains("fx-on") ||
  !!(window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches);
const who = ()=>window.kpWho ? window.kpWho() : {mode:"didi", name:"Didi", user:false};
const plural = (n, w)=>n+" "+w+(n===1?"":"s");

/* ── the sums ─────────────────────────────────────────────────── */
function build(shows){
  const inTime = s=>!s.touched || String(s.touched).slice(0,10) <= LAST_ADD;
  const dated = s=>String(s.watched||"").slice(0,4)===String(YEAR);
  /* a 2026 release marked watched with no date can only have been watched this year */
  const done = shows.filter(s=>s.status==="W" && (dated(s) || (!s.watched && +s.year===YEAR && inTime(s))));
  const r = {
    done,
    /* dated when it was marked dropped; an old undated one could be from any year, so it's left out */
    dropped: shows.filter(s=>s.status==="D" && (dated(s) || (!s.watched && +s.year===YEAR && inTime(s)))),
    /* started this year; an undated one only counts if it came out this year */
    watching: shows.filter(s=>s.status==="S" && (dated(s) || (!s.watched && +s.year===YEAR))),
    list: shows.filter(s=>s.status==="L" && inTime(s))
  };
  r.empty = !(done.length || r.dropped.length || r.watching.length || r.list.length);
  r.episodes = done.reduce((n,s)=>n+(isFilm(s) ? 0 : (+s.episodes||0)), 0);
  r.films = done.filter(isFilm).length;
  r.hours = r.episodes + r.films*2;               /* an episode is about an hour */

  r.months = Array(12).fill(0);
  done.forEach(s=>{ const m = +String(s.watched||"").split("-")[1]; if (m>=1 && m<=12) r.months[m-1]++; });
  r.topMonth = Math.max(...r.months) ? r.months.indexOf(Math.max(...r.months)) : -1;

  const g = {};
  done.forEach(s=>new Set(genresOf(s)).forEach(x=>{ if (x!=="Drama") g[x] = (g[x]||0)+1; }));
  r.genres = Object.entries(g).sort((a,b)=>b[1]-a[1] || a[0].localeCompare(b[0])).slice(0,4);

  const scored = done.filter(s=>myScore(s)!=null)
    .sort((a,b)=>myScore(b)-myScore(a) || (b.pick?1:0)-(a.pick?1:0) || String(b.watched||"").localeCompare(String(a.watched||"")));
  r.ranked = scored; r.top = scored.slice(0,5);
  r.avg = scored.length ? scored.reduce((n,s)=>n+myScore(s),0)/scored.length : null;

  const f = {};
  done.forEach(s=>new Set((s.cast||[]).slice(0,6)).forEach(n=>(f[n] = f[n]||[]).push(s)));
  const best = l=>l.reduce((n,s)=>n+(myScore(s)||0),0)/l.length;
  const face = Object.entries(f).filter(x=>x[1].length>1).sort((a,b)=>b[1].length-a[1].length || best(b[1])-best(a[1]))[0];
  r.face = face ? {name:face[0], shows:face[1]} : null;
  return r;
}

/* whose recap is on screen, and how to talk about them */
function subject(catalog){
  const w = who(), didi = !!catalog || w.mode==="didi", you = !didi && w.mode==="mine";
  const name = didi ? "Didi" : w.name || "Someone";
  return { you, name, id: didi ? null : w.id, guest: !w.user && !(gh && gh.token),
    whose: you ? "Your" : name+"'s", They: you ? "You" : name,
    r: build((catalog || DATA).shows || []) };
}

/* ── pieces ───────────────────────────────────────────────────── */
/* K-dramas and C-dramas, kept apart */
const KINDS_OF = [["KR","K-drama"],["CN","C-drama"],["JP","J-drama"],["OT","Other"]];
const kindOf = s=>(KINDS_OF.find(k=>k[0]===s.country) || KINDS_OF[3]);
const from = (list, k)=>list.filter(s=>kindOf(s)[0]===k);
const many = (label, n)=>label==="Other" ? label : label+(n===1?"":"s");
/* one list, split under a small heading for each kind */
const split = (list, html)=>KINDS_OF.map(([k,label])=>[label, from(list,k)]).filter(x=>x[1].length)
  .map(([label,l])=>`<h4>${many(label,l.length)} <b>${l.length}</b></h4>${html(l)}`).join("");

/* a wavy-edged frame, like the stickers in the monthly wrap-ups */
(function(){
  const pts = [], N = 360, waves = 34;
  for (let i=0;i<N;i++){
    const t = i/N*Math.PI*2, c = Math.cos(t), s = Math.sin(t), k = .478 + .016*Math.cos(waves*t);
    pts.push((.5+k*Math.sign(c)*Math.pow(Math.abs(c),.42)).toFixed(4)+" "+(.5+k*Math.sign(s)*Math.pow(Math.abs(s),.42)).toFixed(4));
  }
  const d = document.createElement("div");
  d.className = "rc-defs"; d.setAttribute("aria-hidden","true");
  d.innerHTML = `<svg width="0" height="0"><clipPath id="rcWavy" clipPathUnits="objectBoundingBox"><path d="M${pts.join("L")}Z"/></clipPath></svg>`;
  document.body.appendChild(d);
})();
const BOW = `<svg class="rc-bow" viewBox="0 0 120 70" aria-hidden="true"><g fill="none" stroke="currentColor" stroke-width="6" stroke-linecap="round" stroke-linejoin="round"><path d="M60 28C40 2 10 4 10 22s30 20 50 6c20 14 50 12 50-6S80 2 60 28z"/><path d="M57 32 36 62M63 32l21 30"/></g></svg>`;

function poster(s, cls, open){
  const pair = INK_PAIRS[hash(s.id)%INK_PAIRS.length], src = mediaSrc(s.poster), tag = open ? "button" : "span";
  return `<${tag}${open?` type="button" data-rcshow="${esc(s.id)}" aria-label="Open ${esc(s.title)}"`:""} class="rc-poster ${cls||""}" style="background:${pair[0]};color:${pair[1]}">
    <span class="rc-ptitle">${esc(s.title)}</span>${src?`<img src="${esc(src)}" alt="" onerror="this.remove()">`:""}</${tag}>`;
}
const fan = list=>`<div class="rc-fan" aria-hidden="true">${list.slice(0,5).map((s,i,a)=>
  `<span class="rc-fanin" style="--i:${i-(a.length-1)/2};--n:${i}">${poster(s)}</span>`).join("")}</div>`;
function covers(r){
  const seen = new Set();
  return [...r.top, ...r.done, ...r.watching, ...r.list].filter(s=>s.poster && !seen.has(s.id) && seen.add(s.id)).slice(0,5);
}
const num = (n, unit)=>`<b class="rc-num" data-n="${n}">${n.toLocaleString("en")}</b><span class="rc-unit">${unit}</span>`;

const TYPES = {
  Romance:["The hopeless romantic","One umbrella scene and it's over."],
  Comedy:["The happy crier","Here for the bickering, the banter and the side couple."],
  Suspense:["The 2 a.m. detective","“One more episode” was never going to be one."],
  Thriller:["The 2 a.m. detective","“One more episode” was never going to be one."],
  Mystery:["The 2 a.m. detective","Everyone is a suspect, even the second lead."],
  Crime:["The honorary detective","A corkboard and red string would not be out of place."],
  Action:["The hallway-fight expert","If nobody's running across a rooftop, is it even on?"],
  Fantasy:["The believer","Goblins, reapers, time slips: yes to all of it."],
  Historical:["The palace regular","Knows exactly who poisoned the tea."],
  Horror:["The brave one","Lights off. Volume up. No regrets, some regrets."],
  School:["The forever classmate","Still in uniform at heart."],
  Workplace:["The office gossip","Would survive any team dinner in Gangnam."],
  Melodrama:["The professional weeper","Tissues are part of the setup."],
  Tragedy:["The professional weeper","Tissues are part of the setup."],
  Revenge:["The revenge planner","A glare across a party is a love language."],
  Medical:["The unofficial doctor","Can shout “clear!” in Korean."]
};

/* ── the slides ───────────────────────────────────────────────── */
function slides(v){
  const r = v.r, n = r.done.length, out = [];
  const S = (look, name, html)=>out.push({look, name, html});

  S("ox", "The year", `${fan(covers(r))}
    <p class="rc-kick rc-in" style="--d:.5s">${esc(v.whose)} drama recap</p>
    <h2 class="rc-year rc-pop" style="--d:.6s">${YEAR}</h2>
    <p class="rc-say rc-in" style="--d:.9s">${n ? `${plural(n,"drama")}. A lot of feelings. Let's go through them.`
      : `Nothing finished yet, but there are plans.`}</p>`);

  if (n) S("fuchsia", "The numbers", `<p class="rc-kick rc-in">${esc(v.They)} finished</p>
    <div class="rc-big rc-pop" style="--d:.15s">${num(n, n===1?"drama":"dramas")}</div>
    <div class="rc-duo">
      ${r.episodes ? `<div class="rc-sticker rc-pop" style="--d:.5s;--r:-4deg">${num(r.episodes,"episodes")}</div>`:""}
      ${r.hours ? `<div class="rc-sticker gold rc-pop" style="--d:.7s;--r:3deg">${num(r.hours,"hours, roughly")}</div>`:""}
      ${r.watching.length ? `<div class="rc-sticker rc-pop" style="--d:.9s;--r:3deg">${num(r.watching.length,"still watching")}</div>`:""}
      ${r.dropped.length ? `<div class="rc-sticker gold rc-pop" style="--d:1.05s;--r:-3deg">${num(r.dropped.length,"dropped")}</div>`:""}
    </div>
    ${r.hours>=24 ? `<p class="rc-say rc-in" style="--d:1s">That's ${plural(Math.round(r.hours/24),"full day")} of “just one more episode”.</p>`:""}`);

  const K = from(r.done,"KR"), C = from(r.done,"CN");
  if (K.length || C.length){
    const col = (k, label, list, d)=>{
      const best = r.ranked.find(s=>s.country===k) || list[0];
      const w = from(r.watching,k).length, x = from(r.dropped,k).length;
      return `<div class="rc-side-${k.toLowerCase()} rc-pop" style="--d:${d}s"><h3>${label}</h3>${num(list.length,"finished")}
        <p>${w} watching<br>${x} dropped</p>
        ${best?`<div class="rc-best">${poster(best,"",true)}</div><small>${r.ranked.includes(best)?"The favourite":"Finished"}: <b>${esc(best.title)}</b></small>`:""}</div>`; };
    S("persimmon", "K-drama or C-drama", `<p class="rc-kick rc-in">K-drama or C-drama?</p>
      <h2 class="rc-title rc-in" style="--d:.1s">${K.length===C.length ? "A perfect tie" : K.length>C.length ? "Team K-drama" : "Team C-drama"}</h2>
      <div class="rc-versus">${col("KR","K-dramas",K,.3)}${col("CN","C-dramas",C,.55)}</div>`);
  }

  if (r.topMonth>=0 && n>1){
    const max = r.months[r.topMonth], tops = MONTHS.filter((m,i)=>r.months[i]===max), loose = n - r.months.reduce((a,b)=>a+b,0);
    S("sapphire", "The months", `<p class="rc-kick rc-in">${tops.length>1?"The busiest months, tied":"The busiest month"}</p>
      <h2 class="rc-title rc-pop" style="--d:.15s">${tops.length<3?tops.join(" & "):tops.length+"-way tie"}</h2>
      <div class="rc-bars" role="img" aria-label="Dramas finished each month: ${MONTHS.map((m,i)=>m+" "+r.months[i]).join(", ")}">
        ${r.months.map((c,i)=>`<div class="rc-bar${c===max?" top":""}"><span>${c||""}</span><i style="--h:${c/max};--d:${.25+i*.05}s"></i><em>${MONTHS[i][0]}</em></div>`).join("")}</div>
      <p class="rc-say rc-in" style="--d:1s">${plural(max,"drama")} finished in ${tops.length>1?"each":"that month"}.${loose?` <small>${loose} more had no month written down.</small>`:""}</p>`);
  }

  if (r.genres.length){
    const [top] = r.genres[0], t = TYPES[top] || ["The "+top+" loyalist","Always knows what to put on next."];
    S("emerald", "The type", `<p class="rc-kick rc-in">${esc(v.you?"You are":v.name+" is")}</p>
      <h2 class="rc-title rc-pop" style="--d:.15s">${esc(t[0])}</h2>
      <p class="rc-say rc-in" style="--d:.45s">${esc(t[1])}</p>
      <ol class="rc-genres">${r.genres.map(([g,c],i)=>`<li class="rc-in" style="--d:${.6+i*.12}s"><span>${esc(g)}</span><b>${c}</b><i style="--w:${c/r.genres[0][1]};--d:${.7+i*.12}s"></i></li>`).join("")}</ol>`);
  }

  if (r.face){
    const src = window.KP && KP.face ? KP.face(r.face.name) : "";
    S("plum", "The face", `<p class="rc-kick rc-in">${esc(v.They)} couldn't escape</p>
      <div class="rc-face rc-pop" style="--d:.15s"><span>${esc(r.face.name[0])}</span>${src?`<img src="${esc(src)}" alt="" onerror="this.remove()">`:""}</div>
      <h2 class="rc-title rc-in" style="--d:.4s">${esc(r.face.name)}</h2>
      <p class="rc-say rc-in" style="--d:.55s">${plural(r.face.shows.length,"drama")} this year.</p>
      <div class="rc-row">${r.face.shows.slice(0,4).map((s,i)=>`<span class="rc-pop" style="--d:${.7+i*.12}s">${poster(s,"",true)}</span>`).join("")}</div>`);
  }

  if (r.top.length>1) S("champagne", "The runners-up", `<p class="rc-kick rc-in">So close to the crown</p>
    <ol class="rc-rank">${r.top.slice(1).map((s,i,a)=>`<li class="rc-in" style="--d:${.2+(a.length-1-i)*.4}s">
      <b>${i+2}</b>${poster(s,"",true)}<span>${esc(s.title)}${s.country?`<small>${kindOf(s)[1]}</small>`:""}</span><em>★ ${myScore(s)}</em></li>`).join("")}</ol>`);

  if (r.top.length){
    const s = r.top[0];
    out.push({look:"persimmon", name:"The one", party:true, html:`<p class="rc-kick rc-in">${esc(v.whose)} drama of the year</p>
      <div class="rc-crown rc-pop" style="--d:.5s">${BOW}<div class="rc-wavy">${poster(s,"",true)}</div>
        <span class="rc-sticker gold rc-score">★ ${myScore(s)}</span></div>
      <h2 class="rc-title rc-in" style="--d:.9s">${esc(s.title)}</h2>
      ${s.country?`<p class="rc-say rc-in" style="--d:1s">${kindOf(s)[1]}</p>`:""}`});
  }

  /* a page of posters with their names underneath */
  const named = (look, name, kick, list, say, note)=>{ if (list.length) S(look, name, `<div class="rc-head">
      <p class="rc-kick rc-in">${kick}</p>
      <div class="rc-count rc-pop" style="--d:.15s">${num(list.length, list.length===1?"drama":"dramas")}</div>
      <p class="rc-say rc-in" style="--d:.35s">${say}</p></div>
    <div class="rc-scroll rc-fit" tabindex="0" aria-label="${name}">${split(list, l=>`<div class="rc-names">${l.map((s,i)=>
      `<div class="rc-pop" style="--d:${Math.min(.45+i*.07,1.4)}s">${poster(s,"",true)}<b>${esc(s.title)}</b>${note(s)?`<small>${esc(note(s))}</small>`:""}</div>`).join("")}</div>`)}</div>`); };
  const ep = s=>{ const m = String(s.progress||"").match(/\d+/); return m ? "ep "+m[0]+(s.episodes?" of "+s.episodes:"") : ""; };
  named("sapphire", "Still watching", `${esc(v.They)} ${v.you?"are":"is"} still watching`, r.watching, `Started in ${YEAR}, and the story isn't over yet.`, ep);
  named("plum", "Dropped", `${esc(v.They)} dropped`, r.dropped, "It's not you, it's the plot.", s=>ep(s) && "stopped at "+ep(s).split(" of ")[0]);

  const shelf = (label, list, max)=>list.length ? `<h3>${label} <b>${list.length}</b></h3>
    ${split(list.slice(0,max), l=>`<div class="rc-wall">${l.map((s,i)=>`<span class="rc-pop" style="--d:${Math.min(i*.04,1)}s">${poster(s,"",true)}</span>`).join("")}</div>`)}
    ${list.length>max?`<p class="rc-more">and ${list.length-max} more</p>`:""}` : "";
  S("ox", "Every title", `<div class="rc-scroll" tabindex="0" aria-label="Every drama in this recap">
    ${shelf("Finished", r.done, 400)}${shelf("Still watching", r.watching, 400)}
    ${shelf("Dropped", r.dropped, 400)}${shelf("Waiting on the watchlist", r.list, 12)}</div>`);

  S("fuchsia", "See you in "+(YEAR+1), `${n?`<div class="rc-ticket rc-pop"><p class="rc-kick">${esc(v.whose)} ${YEAR}</p>
      <dl><div><dt>Finished</dt><dd>${n}</dd></div>
      ${K.length||C.length?`<div><dt>K-drama / C-drama</dt><dd>${K.length} / ${C.length}</dd></div>`:""}
      ${r.watching.length?`<div><dt>Still watching</dt><dd>${r.watching.length}</dd></div>`:""}
      ${r.dropped.length?`<div><dt>Dropped</dt><dd>${r.dropped.length}</dd></div>`:""}
      ${r.avg!=null?`<div><dt>Average score</dt><dd>${r.avg.toFixed(1)}</dd></div>`:""}
      ${r.genres.length?`<div><dt>Top genre</dt><dd>${esc(r.genres[0][0])}</dd></div>`:""}
      ${r.top.length?`<div><dt>Drama of the year</dt><dd>${esc(r.top[0].title)}</dd></div>`:""}</dl></div>`
      : `<h2 class="rc-title rc-pop">See you in ${YEAR+1}</h2>`}
    <div class="rc-acts rc-in" style="--d:.4s">
      <button type="button" class="rc-btn gold" data-rc="share">Share this recap</button>
      ${v.guest?`<button type="button" class="rc-btn" data-rc="join">Get my own recap</button>`:""}
      <button type="button" class="rc-btn" data-rc="again">Watch it again</button></div>
    ${v.you && new Date() < new Date(YEAR+1,0,2) ? `<p class="rc-say rc-in" style="--d:.7s"><small>Anything you add up to 1 January still makes it in.</small></p>`:""}`);
  return out;
}

/* ── one overlay, used by both the pop-up and the story ───────── */
const box = document.createElement("div");
box.className = "rc"; box.hidden = true; box.tabIndex = -1;
box.setAttribute("role","dialog"); box.setAttribute("aria-modal","true");
document.body.appendChild(box);
let kind = null, view_ = null, deck = [], at = 0, fromCatalog = null, lastFocus = null, oldOverflow = "", countRun = 0;

/* the story turns its own pages; the pause button (or Space) holds any page as long as you like */
const pageTime = ()=>box.querySelector(".rc-scroll") ? 12000 : 7000;      /* longer where there are names to read */
let paused = false, spent = 0, tickAt = 0, timer = 0;
function setPaused(p){
  paused = p; const b = box.querySelector("[data-rc=pause]"); if (!b) return;
  b.innerHTML = p ? `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 4l13 8-13 8z"/></svg>Play`
                  : `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 4h4v16H6zM14 4h4v16h-4z"/></svg>Pause`;
  b.setAttribute("aria-label", p ? "Play the recap" : "Pause on this page");
}
function runClock(){
  clearInterval(timer); tickAt = performance.now();
  timer = setInterval(()=>{
    const t = performance.now(), dt = Math.min(t-tickAt, 250); tickAt = t;
    if (kind!=="story"){ clearInterval(timer); return; }
    if (paused || document.hidden || at===deck.length-1) return;
    spent += dt;
    const seg = box.querySelectorAll(".rc-segs i")[at]; if (seg) seg.style.setProperty("--p", Math.min(1, spent/pageTime()));
    if (spent>=pageTime()) paint(at+1);
  }, 60);
}

function show(k){
  if (box.hidden){
    lastFocus = document.activeElement; oldOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden"; box.hidden = false;
  }
  kind = k; box.classList.toggle("still", still());
}
function close(){
  if (box.hidden) return;
  box.hidden = true; box.innerHTML = ""; kind = null; fromCatalog = null; countRun++; clearInterval(timer);
  document.body.style.overflow = oldOverflow;
  if (/^#\/?recap/.test(location.hash)) history.replaceState(null, "", location.pathname+location.search+"#/library");
  if (lastFocus && lastFocus.isConnected && lastFocus.focus) lastFocus.focus({preventScroll:true});
}

function openPopup(){
  const v = view_ = subject(), r = v.r;
  if (r.empty && !v.you) return;
  show("pop"); box.setAttribute("aria-label", YEAR+" drama recap");
  const art = r.empty ? covers(build(((who().catalog||DATA).shows)||[])) : covers(r);
  box.innerHTML = `<div class="rc-pop-card">
    <button type="button" class="rc-x" data-rc="close" aria-label="Close">×</button>
    <div class="rc-ribbon">${BOW}</div>${fan(art)}
    <p class="rc-kick rc-in" style="--d:.7s">${esc(v.whose)} drama recap ${r.empty?"is waiting":"is here"}</p>
    <h2 class="rc-year rc-pop" style="--d:.8s">${YEAR}</h2>
    <p class="rc-say rc-in" style="--d:1s">${r.empty ? "Add what you watched this year and it builds itself."
      : r.done.length ? `${plural(r.done.length,"drama")}, ${r.top.length?"one crown":"one year"}. Ready?` : "A look at what's on the list."}</p>
    <div class="rc-acts rc-in" style="--d:1.1s">
      ${r.empty ? `<button type="button" class="rc-btn gold" data-rc="add">Add a drama</button>
                   <button type="button" class="rc-btn" data-rc="didi">See Didi's recap</button>`
        : `<button type="button" class="rc-btn gold" data-rc="open">Play the recap</button>
           ${v.guest?`<button type="button" class="rc-btn" data-rc="join">Get my own</button>`
                    :`<button type="button" class="rc-btn" data-rc="close">Not now</button>`}`}
    </div></div>`;
  box.focus({preventScroll:true});
}

function openStory(catalog){
  if (!live()) return;
  fromCatalog = catalog || null;
  view_ = subject(fromCatalog);
  if (view_.r.empty){ if (view_.you) openPopup(); else toast("Nothing in this diary for "+YEAR+" yet"); return; }
  deck = slides(view_); show("story");
  box.setAttribute("aria-label", view_.whose+" "+YEAR+" drama recap");
  box.innerHTML = `<button type="button" class="rc-side" data-rc="prev" aria-label="Back">‹</button>
    <div class="rc-card"><div class="rc-segs" aria-hidden="true">${deck.map(()=>"<i></i>").join("")}</div>
      <button type="button" class="rc-x" data-rc="close" aria-label="Close the recap">×</button>
      <div class="rc-slide"></div>
      <div class="rc-nav"><button type="button" data-rc="prev">Back</button><button type="button" class="rc-pause" data-rc="pause"></button><button type="button" data-rc="next">Next</button></div></div>
    <button type="button" class="rc-side" data-rc="next" aria-label="Next">›</button>`;
  setPaused(still()); paint(0); runClock();
  box.focus({preventScroll:true});
}
function paint(i){
  at = i; spent = 0; const s = deck[i], last = i===deck.length-1, el = box.querySelector(".rc-slide");
  box.querySelector(".rc-card").dataset.look = s.look;
  el.innerHTML = s.html;
  /* a new element each time, so the entrance plays again */
  el.replaceWith(el.cloneNode(true));
  box.querySelectorAll(".rc-segs i").forEach((x,j)=>x.style.setProperty("--p", j<i || last ? 1 : 0));
  box.querySelector(".rc-slide").setAttribute("aria-label", s.name);
  box.querySelector(".rc-pause").style.visibility = last ? "hidden" : "";
  box.querySelectorAll("[data-rc=prev]").forEach(b=>b.disabled = !i);
  box.querySelector(".rc-nav [data-rc=next]").textContent = last ? "Done" : "Next";
  box.querySelector(".rc-side[data-rc=next]").disabled = last;
  countUp();
  if (s.party && !still() && window.kpBurstAt){
    const run = countRun;
    [0,350,800].forEach((t,k)=>setTimeout(()=>{ if (run===countRun) window.kpBurstAt(innerWidth/2+[0,-110,110][k], innerHeight*.42, !k); }, 700+t));
  }
}
function countUp(){
  const run = ++countRun; if (still()) return;
  const els = [...box.querySelectorAll(".rc-num")], t0 = performance.now();
  if (!els.length) return;
  (function step(t){
    if (run!==countRun) return;
    const p = Math.min(1, Math.max(0,(t-t0))/1300), e = 1-Math.pow(1-p,3);
    els.forEach(x=>x.textContent = Math.round(x.dataset.n*e).toLocaleString("en"));
    if (p<1) requestAnimationFrame(step);
  })(t0);
}
const step = d=>{ const n = at+d; if (n>=deck.length) close(); else if (n>=0) paint(n); };

async function share(btn){
  const url = location.origin+location.pathname+(view_.id?"?diary="+encodeURIComponent(view_.id):"")+"#/recap";
  if (navigator.share){
    try { await navigator.share({title:(view_.you?"My":view_.whose)+" "+YEAR+" drama recap", url}); return; }
    catch(e){ if (e.name==="AbortError") return; }
  }
  try { await navigator.clipboard.writeText(url); btn.textContent = "Link copied"; }
  catch(e){ prompt("Copy this link:", url); }
}

box.addEventListener("click", e=>{
  const s = e.target.closest("[data-rcshow]");
  if (s){ const id = s.dataset.rcshow; close(); go("show/"+encodeURIComponent(id)); return; }
  const b = e.target.closest("[data-rc]"), a = b && b.dataset.rc;
  if (!a){ if (e.target===box) close(); return; }
  if (a==="close") close();
  if (a==="open") openStory();
  if (a==="didi") openStory(who().catalog);
  if (a==="pause") setPaused(!paused);
  if (a==="next") step(1);
  if (a==="prev") step(-1);
  if (a==="again"){ setPaused(still()); paint(0); }
  if (a==="share") share(b);
  if (a==="join"){ close(); if (window.kpAuth) window.kpAuth("up"); }
  if (a==="add"){ close(); if (window.kpAddShow) window.kpAddShow(); }
});
/* looking through a long list holds the page */
["wheel","touchmove"].forEach(n=>box.addEventListener(n, e=>{
  const l = kind==="story" && !paused && e.target.closest && e.target.closest(".rc-scroll");
  if (l && l.scrollHeight>l.clientHeight+4 && (n==="wheel" || Math.abs(e.touches[0].clientY-sy)>12)) setPaused(true);
}, {passive:true}));
/* swipe */
let sx = null, sy = 0;
box.addEventListener("touchstart", e=>{ sx = e.touches.length===1 ? e.touches[0].clientX : null; sy = e.touches[0].clientY; }, {passive:true});
box.addEventListener("touchend", e=>{
  if (sx==null || kind!=="story") return;
  const dx = e.changedTouches[0].clientX-sx, dy = e.changedTouches[0].clientY-sy; sx = null;
  if (Math.abs(dx)>50 && Math.abs(dx)>Math.abs(dy)*1.5){ if (dx>0) step(-1); else if (at<deck.length-1) step(1); }
}, {passive:true});
/* first in line for the keyboard while it's open, so Escape doesn't also close the page underneath */
window.addEventListener("keydown", e=>{
  if (box.hidden) return;
  if (e.key==="Escape"){ e.preventDefault(); e.stopPropagation(); close(); return; }
  if (e.key==="Tab"){
    const f = [...box.querySelectorAll("button:not([disabled]),[tabindex='0']")].filter(x=>x.offsetParent!==null || x.getClientRects().length);
    if (!f.length) return;
    const i = f.indexOf(document.activeElement);
    if (i<0 || (e.shiftKey ? i===0 : i===f.length-1)){ e.preventDefault(); f[e.shiftKey?f.length-1:0].focus(); }
  }
  if (kind==="story" && e.key===" " && !/^BUTTON$/.test(document.activeElement.tagName)){ e.preventDefault(); setPaused(!paused); }
  if (kind==="story" && e.key==="ArrowRight" && at<deck.length-1) step(1);
  if (kind==="story" && e.key==="ArrowLeft") step(-1);
  if (!e.metaKey && !e.ctrlKey) e.stopPropagation();       /* page shortcuts wait */
}, true);

/* ── the ticket on the home page ──────────────────────────────── */
const ticket = document.createElement("div");
ticket.className = "rc-home";
const band = document.querySelector(".band"); if (band) band.insertAdjacentElement("afterend", ticket);
function drawTicket(){
  const show = live() && view==="library";
  ticket.hidden = !show; if (!show) return;
  const v = subject(), n = v.r.done.length;
  ticket.innerHTML = `<button type="button" class="rc-cta"><span class="rc-cta-y">${YEAR}</span>
    <span class="rc-cta-t"><b>${esc(v.whose)} drama recap</b>
      <small>${n ? plural(n,"drama")+" finished" : v.you ? "Add what you watched and it builds itself" : "See what's in it"} · up until 31 January</small></span>
    <span class="rc-cta-go">Play</span></button>`;
  ticket.firstChild.onclick = ()=>openStory();
}
const _renderView = renderView;
renderView = function(){ _renderView.apply(this, arguments); drawTicket(); };
const _renderChrome = renderChrome;
renderChrome = function(){
  _renderChrome.apply(this, arguments); drawTicket();
  /* signed in, or switched diary, while the pop-up was already up */
  if (kind==="pop" && view_ && (view_.whose!==subject().whose)) openPopup();
};

/* ── opening ──────────────────────────────────────────────────── */
function fromLink(){
  if (!/^#\/?recap/.test(location.hash)) return false;
  if (live()) openStory(); else toast("The "+YEAR+" recap has closed");
  return true;
}
addEventListener("hashchange", fromLink);
const _booted = window.kp_booted;
window.kp_booted = function(){
  const r = _booted && _booted.apply(this, arguments);
  drawTicket();
  /* wait to learn whose diary this is, but not forever on a slow connection */
  Promise.race([Promise.resolve(r).catch(()=>{}), new Promise(ok=>setTimeout(ok, 5000))]).then(()=>{
    if (fromLink() || !live()) return;
    let tries = 0;
    (function pop(){
      if (!box.hidden) return;
      /* never land on top of a sign-in form or someone typing */
      if (document.querySelector(".sheet.on") || /^(INPUT|TEXTAREA)$/.test((document.activeElement||{}).tagName||"")){
        if (tries++ < 40) setTimeout(pop, 1500); return;
      }
      openPopup();
    })();
  });
  return r;
};
window.kpRecap = ()=>openStory();
})();
