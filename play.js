/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — Play
   Little games built from the journal itself:
     · Guess the drama      — a story with the names blacked out
     · Who's that character — a character name, which drama / who played them
     · Name that OST        — match songs and dramas, the song plays on reveal
     · Drama trivia         — years, platforms, episodes, leads, scores
     · Tier list            — drag (or tap) posters into S / A / B / C / D
   Plus a door to the mood quiz on the Suggestions page.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const ROUNDS = 10;
const BEST_KEY = "kpoint.play.best";
const TIER_KEY = "kpoint.play.tiers";
const $p = ()=>document.getElementById("page");

const R = n=>Math.floor(Math.random()*n);
const shuffle = a=>{ a = a.slice(); for (let i=a.length-1;i>0;i--){ const j=R(i+1); [a[i],a[j]]=[a[j],a[i]]; } return a; };
const pick = a=>a[R(a.length)];
const face = n=>{ try { return (window.KP && window.KP.face) ? window.KP.face(n) : ""; } catch(e){ return ""; } };
const posterOf = s=>mediaSrc(s.poster);
const inits = t=>String(t).split(/\s+/).slice(0,2).map(w=>w[0]||"").join("").toUpperCase();
const thumb = (s, cls)=>{
  const p = posterOf(s);
  return p ? `<img class="${cls||""}" src="${esc(p)}" alt="" loading="lazy">`
           : `<span class="${cls||""} pl-noimg" style="background:${INK_PAIRS[hash(s.id)%INK_PAIRS.length][0]}">${esc(inits(s.title))}</span>`;
};
const whose = ()=> (window.kpMode && kpMode()==="mine") ? "you" : "Didi";
function best(){ try { return JSON.parse(localStorage.getItem(BEST_KEY)||"{}"); } catch(e){ return {}; } }
function setBest(k, v){ const b = best(); if (!(b[k]>=v)){ b[k] = v; try { localStorage.setItem(BEST_KEY, JSON.stringify(b)); } catch(e){} return true; } return false; }

/* distractors: other shows, preferring the same country so it isn't too easy */
function others(s, n, ok){
  const pool = DATA.shows.filter(x=>x.id!==s.id && (!ok || ok(x)));
  const same = shuffle(pool.filter(x=>x.country===s.country));
  const rest = shuffle(pool.filter(x=>x.country!==s.country));
  return same.concat(rest).slice(0, n);
}

/* ═══ the hub ═══════════════════════════════════════════════════ */
const GAMES = [
  {k:"mood",  icon:"🔮", name:"What should I watch?", blurb:"A few whimsical questions read your mood, then I pick from every drama on the site."},
  {k:"drama", icon:"🕵️", name:"Guess the drama",       blurb:"The story's here, the names are blacked out. Ask for hints if you're stuck — fewer hints, more points."},
  {k:"char",  icon:"🎭", name:"Who's that character?", blurb:"A silly little description of a character. Who is it — and which drama are they from?"},
  {k:"ost",   icon:"🎧", name:"Name that OST",          blurb:"Listen for 3 seconds… then 5… then 10. Guess the drama from four posters — the sooner, the more points."},
  {k:"trivia",icon:"🧠", name:"Drama trivia",           blurb:"Years, platforms, leads, genres, which came first — a new mix every round."},
  {k:"tier",  icon:"🏆", name:"Tier list",              blurb:"Rank a stack of dramas from S to D. Drag them on a laptop, tap them on a phone."}
];
let game = null;     /* current game state */

window.renderPlay = function(){
  const page = $p();
  if (game && game.k==="tier") return renderTier();
  if (game) return renderRound();
  const b = best();
  page.innerHTML = `
    <div class="pagehead"><h2 class="pagetitle">Play</h2>
      <p class="fine">Little games made from every drama on the site. Best scores stay on this device.</p></div>
    <div class="pl-hub">${GAMES.map(g=>`
      <button type="button" class="pl-card" data-game="${g.k}">
        <span class="pl-ic">${g.icon}</span>
        <b>${esc(g.name)}</b><span>${esc(g.blurb)}</span>
        ${b[g.k]!=null?`<em class="pl-best">Best: ${b[g.k]}</em>`:""}
      </button>`).join("")}</div>`;
};

/* ═══ round engine for the four question games ══════════════════ */
function start(k){
  if (k==="mood"){ window.kpMoodStart = true; go("suggest"); return; }
  if (k==="tier"){ game = {k:"tier", stage:"pick"}; renderPlay(); return; }
  const make = MAKERS[k];
  const qs = []; const used = new Set();
  for (let tries=0; qs.length<ROUNDS && tries<200; tries++){
    const q = make(used); if (q) qs.push(q);
  }
  if (qs.length < 3){ toast("Not enough dramas with the details this game needs yet"); return; }
  game = {k, qs, i:0, score:0, streak:0, bestStreak:0, answered:false, max:qs.reduce((a,q)=>a+(q.points||1),0)};
  renderPlay();
  window.scrollTo({top:0});
}

function renderRound(){
  const g = game, page = $p();
  const meta = GAMES.find(x=>x.k===g.k);
  if (g.i >= g.qs.length) return renderEnd();
  const q = g.qs[g.i];
  page.innerHTML = `
    <div class="pagehead pl-head"><h2 class="pagetitle">${meta.icon} ${esc(meta.name)}</h2>
      <div class="pl-bar"><span>Round ${g.i+1} of ${g.qs.length}</span><span>Score <b>${g.score}</b></span>
        ${g.streak>1?`<span class="pl-streak">🔥 ${g.streak} in a row</span>`:""}
        <button type="button" class="mini" data-pl="quit">Back to games</button></div>
      <div class="pl-prog"><i style="width:${(g.i)/g.qs.length*100}%"></i></div></div>
    <div class="pl-q">
      ${q.prompt}
      ${q.hints && !g.answered ? `<div class="pl-hints">${q.hints.slice(0, q.shown||0).map(h=>`<span class="pl-hint">${h}</span>`).join("")}
        ${(q.shown||0) < q.hints.length ? `<button type="button" class="mini" data-pl="hint">💡 Hint (${q.hints.length-(q.shown||0)} left)</button>`:""}</div>`:""}
      <div class="pl-opts">${q.options.map((o,i)=>`
        <button type="button" class="pl-opt${g.answered ? (o.ok?" right": (g.choice===i?" wrong":" dim")) : ""}" data-opt="${i}" ${g.answered?"disabled":""}>
          ${o.html||esc(o.label)}</button>`).join("")}</div>
      ${g.answered ? `<div class="pl-reveal">
          <p class="pl-verdict">${g.wasRight ? pick(["Daebak! 🎉","Correct! ✨","You know your dramas 💖","Spot on 🌟"]) : pick(["Aigoo, not quite 💔","So close… 🥲","Nope — but now you know 🌸"])}</p>
          ${q.reveal}
          <button type="button" class="btn solid" data-pl="next">${g.i+1<g.qs.length?"Next →":"See my score"}</button></div>` : ""}
    </div>`;
  if (q.snippet && !g.answered) snipPrepare(q);
}

function answer(i){
  const g = game, q = g.qs[g.i];
  if (g.answered) return;
  if (q.snippet && !q.plays){ toast("Have a listen first ▶︎"); return; }
  snipKill();
  g.answered = true; g.choice = i;
  g.wasRight = !!q.options[i].ok;
  if (g.wasRight){
    const pts = Math.max(1, (q.points||1) - (q.shown||0));
    g.score += pts; g.streak++; g.bestStreak = Math.max(g.bestStreak, g.streak);
    if (window.kpBurstAt){ const b = document.querySelector(`[data-opt="${i}"]`); if (b){ const r = b.getBoundingClientRect(); try { window.kpBurstAt(r.left+r.width/2, r.top+r.height/2); } catch(e){} } }
  } else g.streak = 0;
  renderRound();
  const rv = document.querySelector(".pl-reveal"); if (rv) rv.scrollIntoView({block:"nearest", behavior:"smooth"});
}

function renderEnd(){
  const g = game, meta = GAMES.find(x=>x.k===g.k);
  const pct = g.score / Math.max(1,g.max);
  const record = setBest(g.k, g.score);
  const line = pct>=.9 ? "A true K-drama oracle. Bow down 👑"
    : pct>=.7 ? "Seriously impressive — you've done the hours 📺"
    : pct>=.45 ? "Solid! A few more weekend marathons and you're unstoppable 💪"
    : "Every great fan starts somewhere. Go watch something 🍿";
  $p().innerHTML = `
    <div class="pagehead"><h2 class="pagetitle">${meta.icon} ${esc(meta.name)}</h2></div>
    <div class="pl-end">
      <div class="pl-big">${g.score}<small>/ ${g.max}</small></div>
      ${record?`<p class="pl-rec">✨ New best on this device ✨</p>`:""}
      <p class="pl-line">${line}</p>
      ${g.bestStreak>2?`<p class="fine">Longest streak: ${g.bestStreak} 🔥</p>`:""}
      <div class="pl-endbtns"><button type="button" class="btn solid" data-pl="again">Play again</button>
        <button type="button" class="btn" data-pl="quit">Other games</button></div>
    </div>`;
  if (pct>=.7 && window.kpFireworks) try { window.kpFireworks(); } catch(e){}
}

/* ═══ question makers ═══════════════════════════════════════════ */
const card = s=>`<div class="pl-show">${thumb(s,"pl-th")}<div><b>${esc(s.title)}</b>
  <span class="mono">${[s.year, countryName(s.country), netsOf(s)[0], s.episodes?s.episodes+" eps":""].filter(Boolean).map(esc).join(" · ")}</span>
  <button type="button" class="mini" data-open="${esc(s.id)}">Open its page →</button></div></div>`;
const titleOpts = (s, n=3, ok)=>shuffle([{label:s.title, ok:true}, ...others(s, n, ok).map(x=>({label:x.title}))]);

/* keep the story short: the first sentence or two, about 150 characters */
function shortStory(text){
  const sents = String(text||"").replace(/\s+/g," ").match(/[^.!?]+[.!?]+["')]*\s*|[^.!?]+$/g) || [];
  let out = "";
  for (const x of sents){ if (out && (out+x).length > 170) break; out += x; if (out.length >= 110) break; }
  out = out.trim();
  if (out.length > 190) out = out.slice(0, out.lastIndexOf(" ", 175)) + "…";
  return out;
}

/* hidden bits become little labels instead of black bars, so the sentence still reads:
   "an investigator ⟨someone⟩ hunts…", "forms a ⟨the title⟩" */
const NAME_TOK = "\u0001", TITLE_TOK = "\u0002";
function redact(text, s){
  let t = String(text||"");
  const rx = n=>n.replace(/[.*+?^${}()|[\]\\]/g,"\\$&");
  t = t.replace(new RegExp("\\b"+rx(String(s.title))+"\\b", "gi"), TITLE_TOK);
  const names = [...(s.cast||[]), ...(s.roles||[]).flatMap(r=>String(r).split("/"))].map(x=>String(x||"").trim()).filter(x=>x.length>2);
  const parts = new Set();
  names.forEach(n=>{ parts.add(n); n.split(/\s+/).forEach(w=>{ if (w.length>2 && /^[A-Z]/.test(w)) parts.add(w); }); });
  [...parts].sort((a,b)=>b.length-a.length).forEach(n=>{
    t = t.replace(new RegExp("\\b"+rx(n)+"\\b", "g"), NAME_TOK);
  });
  t = t.replace(/\b[A-Z][a-z]{0,4}\s+[A-Z][a-z]+-[a-z]+\b/g, NAME_TOK).replace(/\b[A-Z][a-z]+-[a-z]+\b/g, NAME_TOK);
  /* "Name Name" left over after a partial match collapses to one label */
  t = t.replace(new RegExp(NAME_TOK+"(\\s+"+NAME_TOK+")+","g"), NAME_TOK);
  return t;
}
function redactHTML(text, s){
  return esc(redact(text, s))
    .split(NAME_TOK).join(`<span class="pl-hide">someone</span>`)
    .split(TITLE_TOK).join(`<span class="pl-hide">the title</span>`);
}

const MAKERS = {
  drama(used){
    const s = pick(DATA.shows.filter(x=>!used.has(x.id) && (x.summary||"").length>60)); if (!s) return null;
    used.add(s.id);
    const hints = [];
    if (genresOf(s).length) hints.push("Genres: "+esc(genresOf(s).slice(0,3).join(", ")));
    hints.push(esc([s.year, netsOf(s)[0]].filter(Boolean).join(" · ") || countryName(s.country)));
    if ((s.cast||[]).length) hints.push("Stars "+esc(s.cast[0]));
    return { points:3, hints, shown:0,
      prompt:`<p class="pl-ask">Which drama is this?</p><blockquote class="pl-story">${redactHTML(shortStory(s.summary), s)}</blockquote>`,
      options:titleOpts(s), reveal:card(s) };
  },
  char(used){
    /* a whimsical clue, never the name: who is it — or which drama are they from? */
    const bank = (window.KP_CHARACTERS||[]).filter(c=>get(c[0]));
    const c = pick(bank.filter(x=>!used.has("c:"+x[1]+x[0])));
    if (!c) return null;
    used.add("c:"+c[1]+c[0]);
    const [id, name, actor, clue] = c, s = get(id);
    const f = face(actor);
    const reveal = `<div class="pl-char">${f?`<img src="${esc(f)}" alt="">`:""}<p>It's <b>${esc(name)}</b>, played by <b>${esc(actor)}</b>, in</p></div>${card(s)}`;
    const prompt = q=>`<p class="pl-ask">${q}</p><blockquote class="pl-story pl-clue">${esc(clue)}</blockquote>`;
    if (Math.random()<.5){
      const decoys = shuffle(bank.filter(x=>x[0]!==id)).filter((x,i,a)=>a.findIndex(y=>y[0]===x[0])===i).slice(0,3);
      if (decoys.length<3) return null;
      return { prompt:prompt("Who is this character?"),
        options:shuffle([{html:`<b>${esc(name)}</b> <span>${esc(s.title)}</span>`, ok:true},
          ...decoys.map(x=>({html:`<b>${esc(x[1])}</b> <span>${esc(get(x[0]).title)}</span>`}))]), reveal };
    }
    return { prompt:prompt("Which drama is this character from?"),
      options:shuffle([{html:`${thumb(s,"pl-opt-th")}<b>${esc(s.title)}</b>`, ok:true},
        ...others(s,3).map(x=>({html:`${thumb(x,"pl-opt-th")}<b>${esc(x.title)}</b>`}))]), reveal };
  },
  ost(used){
    /* heardle-style: listen for 3 seconds, then 5, then 10 — fewer listens, more points */
    const withSongs = DATA.shows.filter(x=>(x.ost||[]).some(o=>o && o.v));
    const bad = badVids();
    const s = pick(withSongs.filter(x=>!used.has(x.id) && x.ost.some(o=>o && o.v && !bad.has(o.v)))); if (!s) return null;
    used.add(s.id);
    const song = pick(s.ost.filter(o=>o && o.v && !bad.has(o.v)));
    const player = `<div class="pl-player"><iframe title="${esc(song.t)}" allow="autoplay; encrypted-media"
      src="https://www.youtube-nocookie.com/embed/${esc(song.v)}?autoplay=1&playsinline=1&rel=0&modestbranding=1"></iframe></div>`;
    return { points:3, shown:0, sid:s.id, snippet:{v:song.v, start:40},
      prompt:`<p class="pl-ask">Listen… which drama is this song from?</p>
        <div class="pl-snip"><div class="pl-snip-box" id="plSnipBox"><div id="plSnipHost"></div>
          <div class="pl-vinyl" aria-hidden="true"><i></i><span>♪ listening…</span></div></div>
          <button type="button" class="btn solid pl-snip-btn" data-pl="snip">▶︎ Play 3 seconds</button>
          <p class="fine pl-snip-note">Guess any time. After 3 seconds it's worth 3 points, after 5 it's 2, after 10 it's 1.</p></div>`,
      options:shuffle([s, ...others(s, 3, x=>(x.ost||[]).length>0)]).map(x=>({html:`${thumb(x,"pl-opt-th")}<b>${esc(x.title)}</b>`, ok:x===s})),
      reveal:`<p class="pl-song">♪ <b>${esc(song.t)}</b> — ${esc(song.a||"")}</p>${player}${card(s)}` };
  },
  trivia(used){
    const kinds = shuffle(["year","net","eps","lead","score","star","first","genre","country","year","lead","star"]);
    for (const k of kinds){
      const q = TRIVIA[k](used); if (q) return q;
    }
    return null;
  }
};

const TRIVIA = {
  year(used){
    const s = pick(DATA.shows.filter(x=>x.year && !used.has(x.id))); if (!s) return null; used.add(s.id);
    const ys = new Set([s.year]); while (ys.size<4) ys.add(s.year + pick([-3,-2,-1,1,2,3]));
    return { prompt:`<p class="pl-ask">What year did <b>${esc(s.title)}</b> come out?</p>`,
      options:shuffle([...ys].map(y=>({label:String(y), ok:y===s.year}))), reveal:card(s) };
  },
  net(used){
    const s = pick(DATA.shows.filter(x=>netsOf(x).length && !used.has(x.id))); if (!s) return null; used.add(s.id);
    const right = netsOf(s)[0];
    const all = [...new Set(DATA.shows.flatMap(x=>netsOf(x)))].filter(n=>!netsOf(s).includes(n));
    if (all.length<3) return null;
    return { prompt:`<p class="pl-ask">Where did <b>${esc(s.title)}</b> air?</p>`,
      options:shuffle([{label:right, ok:true}, ...shuffle(all).slice(0,3).map(n=>({label:n}))]), reveal:card(s) };
  },
  eps(used){
    const s = pick(DATA.shows.filter(x=>x.episodes && !isFilm(x) && !used.has(x.id))); if (!s) return null; used.add(s.id);
    const e = s.episodes, set = new Set([e]);
    [6,8,10,12,14,16,20,24,32,36,40].sort(()=>Math.random()-.5).forEach(n=>{ if (set.size<4 && Math.abs(n-e)>=2) set.add(n); });
    return { prompt:`<p class="pl-ask">How many episodes does <b>${esc(s.title)}</b> have?</p>`,
      options:shuffle([...set].map(n=>({label:n+" episodes", ok:n===e}))), reveal:card(s) };
  },
  lead(used){
    const s = pick(DATA.shows.filter(x=>(x.cast||[]).length && !used.has(x.id))); if (!s) return null; used.add(s.id);
    const right = s.cast[0];
    const pool = [...new Set(shuffle(DATA.shows.filter(x=>x.id!==s.id)).flatMap(x=>(x.cast||[]).slice(0,1)))].filter(n=>!(s.cast||[]).includes(n));
    if (pool.length<3) return null;
    const f = face(right);
    return { prompt:`<p class="pl-ask">Who's the lead in <b>${esc(s.title)}</b>?</p>`,
      options:shuffle([{label:right, ok:true}, ...pool.slice(0,3).map(n=>({label:n}))]),
      reveal:`${f?`<div class="pl-char"><img src="${esc(f)}" alt=""><p><b>${esc(right)}</b></p></div>`:""}${card(s)}` };
  },
  star(used){
    /* an actor → which drama are they in? */
    const s = pick(DATA.shows.filter(x=>(x.cast||[]).length && !used.has("s:"+x.id))); if (!s) return null; used.add("s:"+s.id);
    const actor = s.cast[0];
    const opts = others(s, 12).filter(x=>!(x.cast||[]).includes(actor)).slice(0,3);
    if (opts.length<3) return null;
    const f = face(actor);
    return { prompt:`<p class="pl-ask">Which drama stars <b>${esc(actor)}</b>?</p>${f?`<div class="pl-char pl-char-q"><img src="${esc(f)}" alt=""></div>`:""}`,
      options:shuffle([s, ...opts]).map(x=>({html:`${thumb(x,"pl-opt-th")}<b>${esc(x.title)}</b>`, ok:x===s})), reveal:card(s) };
  },
  first(used){
    /* which came out first? */
    const pool = DATA.shows.filter(x=>x.year);
    for (let t=0;t<20;t++){
      const a = pick(pool), b = pick(pool);
      if (a.id===b.id || a.year===b.year || used.has("f:"+a.id+b.id)) continue;
      used.add("f:"+a.id+b.id);
      const w = a.year<b.year ? a : b;
      return { prompt:`<p class="pl-ask">Which came out first?</p>`,
        options:shuffle([a,b]).map(x=>({html:`${thumb(x,"pl-opt-th")}<b>${esc(x.title)}</b>`, ok:x===w})),
        reveal:`<p class="pl-song"><b>${esc(a.title)}</b>: ${a.year} · <b>${esc(b.title)}</b>: ${b.year}</p>` };
    }
    return null;
  },
  genre(used){
    /* which one is a ___ drama? */
    const gs = {};
    DATA.shows.forEach(s=>genresOf(s).forEach(g=>{ (gs[g]=gs[g]||[]).push(s); }));
    const g = pick(Object.keys(gs).filter(k=>gs[k].length>=4 && gs[k].length<DATA.shows.length*.5 && !used.has("g:"+k)));
    if (!g) return null; used.add("g:"+g);
    const s = pick(gs[g]);
    const opts = shuffle(DATA.shows.filter(x=>!genresOf(x).includes(g))).slice(0,3);
    return { prompt:`<p class="pl-ask">Which one is a <b>${esc(g.toLowerCase())}</b> drama?</p>`,
      options:shuffle([s, ...opts]).map(x=>({html:`${thumb(x,"pl-opt-th")}<b>${esc(x.title)}</b>`, ok:x===s})),
      reveal:`<p class="pl-song">${esc(s.title)}: ${esc(genresOf(s).join(", "))}</p>${card(s)}` };
  },
  country(used){
    const s = pick(DATA.shows.filter(x=>x.country && !used.has("k:"+x.id))); if (!s) return null; used.add("k:"+s.id);
    const all = [...new Set(DATA.shows.map(x=>x.country).filter(Boolean))].filter(c=>c!==s.country);
    if (all.length<2) return null;
    return { prompt:`<p class="pl-ask">Where is <b>${esc(s.title)}</b> from?</p>`,
      options:shuffle([s.country, ...shuffle(all).slice(0,3)]).map(c=>({label:countryName(c), ok:c===s.country})), reveal:card(s) };
  },
  score(used){
    const scored = DATA.shows.filter(x=>myScore(x)!=null);
    if (scored.length<4) return null;
    for (let t=0;t<20;t++){
      const a = pick(scored), b = pick(scored);
      if (a.id===b.id || Math.abs(myScore(a)-myScore(b))<0.5) continue;
      const w = myScore(a)>myScore(b) ? a : b;
      return { prompt:`<p class="pl-ask">Which did ${whose()} score higher?</p>`,
        options:shuffle([a,b]).map(x=>({html:`${thumb(x,"pl-opt-th")}<b>${esc(x.title)}</b>`, ok:x===w})),
        reveal:`<p class="pl-song"><b>${esc(a.title)}</b>: ${myScore(a)} / 5 · <b>${esc(b.title)}</b>: ${myScore(b)} / 5</p>` };
    }
    return null;
  }
};

/* ═══ tier list ═════════════════════════════════════════════════ */
const TIERS = [["S","#A81E5B"],["A","#C9963F"],["B","#2F6B8F"],["C","#6E4A8E"],["D","#5b5555"]];
const TIER_N = 15;
function tierPools(){
  const gs = {};
  DATA.shows.forEach(s=>genresOf(s).forEach(g=>{ gs[g]=(gs[g]||0)+1; }));
  const topG = Object.entries(gs).filter(([,n])=>n>=8).sort((a,b)=>b[1]-a[1]).slice(0,8).map(([g])=>g);
  const scored = ()=>DATA.shows.filter(s=>myScore(s)!=null).sort((a,b)=>myScore(b)-myScore(a));
  /* each pool is a big bucket; every time you open one, 15 are drawn at random */
  return [
    {k:"watched", name:(whose()==="you"?"Your":"Didi's")+" finished dramas", list:()=>DATA.shows.filter(s=>s.status==="W")},
    {k:"top",     name:"Top-rated favourites", list:()=>scored().slice(0, 45)},
    {k:"new",     name:"The newest dramas", list:()=>DATA.shows.slice().sort((a,b)=>(b.year||0)-(a.year||0)).slice(0, 45)},
    {k:"random",  name:"Anything goes", list:()=>DATA.shows.slice()},
    ...topG.map(g=>({k:"g:"+g, name:g+" dramas", list:()=>DATA.shows.filter(s=>genresOf(s).includes(g))}))
  ];
}

function renderTier(){
  const g = game, page = $p();
  if (g.stage==="pick"){
    page.innerHTML = `
      <div class="pagehead pl-head"><h2 class="pagetitle">🏆 Tier list</h2>
        <div class="pl-bar"><span>Pick what to rank — you get ${TIER_N} random dramas from it, different every time</span>
          <button type="button" class="mini" data-pl="quit">Back to games</button></div></div>
      <div class="pl-pools">${tierPools().map(p=>`<button type="button" class="pl-pool" data-pool="${esc(p.k)}">
        <b>${esc(p.name)}</b><em>${p.list().length} to draw from</em></button>`).join("")}</div>`;
    return;
  }
  const tile = id=>{ const s = get(id); if (!s) return "";
    return `<div class="tl-it${g.sel===id?" sel":""}" draggable="true" data-tid="${esc(id)}" title="${esc(s.title)}">${thumb(s,"tl-img")}<span>${esc(s.title)}</span></div>`; };
  const selS = g.sel && get(g.sel);
  page.innerHTML = `
    <div class="pagehead pl-head"><h2 class="pagetitle">🏆 ${esc(g.name)}</h2>
      <div class="pl-bar">
        <button type="button" class="mini" data-pl="tierreset">🔀 New dramas</button>
        <button type="button" class="mini" data-pl="tierimg">⬇ Save as image</button>
        <button type="button" class="mini" data-pl="tierback">Another list</button>
        <button type="button" class="mini" data-pl="quit">Back to games</button></div>
      <p class="fine tl-help">Tap a poster, then tap its tier. ${matchMedia("(hover:none)").matches?"":"Or drag it straight into a row."}</p></div>
    <div class="tl" id="tierBoard">
      <div class="tl-tray-wrap"><div class="tl-row tl-tray" data-row="tray"><div class="tl-lab tl-lab-tray">To rank</div>
        <div class="tl-drop tl-strip" data-row="tray">${(g.rows.tray||[]).map(tile).join("") || `<p class="fine tl-done">All ranked! 🎉 Save it as an image, or shuffle new dramas.</p>`}</div></div></div>
      ${TIERS.map(([t,c])=>`<div class="tl-row" data-row="${t}"><div class="tl-lab" style="background:${c}">${t}</div>
        <div class="tl-drop" data-row="${t}">${(g.rows[t]||[]).map(tile).join("")}</div></div>`).join("")}
    </div>
    ${selS?`<div class="tl-send" role="toolbar">
      <span class="tl-send-t">${thumb(selS,"tl-send-img")}<b>${esc(selS.title)}</b></span>
      <span class="tl-send-b">${TIERS.map(([t,c])=>`<button type="button" class="tl-send-btn" data-send="${t}" style="background:${c}">${t}</button>`).join("")}
        ${(g.rows.tray||[]).includes(g.sel)?"":`<button type="button" class="tl-send-btn tl-send-back" data-send="tray" title="Back to unranked">↩</button>`}</span>
    </div>`:""}`;
}
function tierOpen(k){
  const p = tierPools().find(x=>x.k===k); if (!p) return;
  const rows = {S:[],A:[],B:[],C:[],D:[], tray:shuffle(p.list()).slice(0, TIER_N).map(s=>s.id)};
  game = {k:"tier", stage:"board", pool:k, name:p.name, rows, sel:null};
  renderTier(); window.scrollTo({top:0});
}
function tierMove(id, to){
  const rows = game.rows;
  Object.keys(rows).forEach(r=>{ rows[r] = rows[r].filter(x=>x!==id); });
  (rows[to] = rows[to]||[]).push(id);
  game.sel = null; renderTier();
}
async function tierImage(){
  const W = 1080, rowH = 200, pad = 16, th = 168, tw = 120;
  const rows = TIERS.map(([t,c])=>({t, c, ids:game.rows[t]||[]}));
  const perRow = Math.floor((W-pad*2-130)/(tw+10));
  const lines = rows.map(r=>Math.max(1, Math.ceil(r.ids.length/perRow)));
  const H = 110 + lines.reduce((a,n)=>a+n*(th+20)+12, 0) + 40;
  const cv = document.createElement("canvas"); cv.width = W; cv.height = H;
  const x = cv.getContext("2d");
  x.fillStyle = "#F2E6D0"; x.fillRect(0,0,W,H);
  x.fillStyle = "#3A1020"; x.font = "600 38px Cinzel, serif"; x.textAlign = "center";
  x.fillText(game.name.toUpperCase(), W/2, 62);
  x.font = "400 18px Jost, sans-serif"; x.fillStyle = "#8A6420"; x.fillText("DIDI'S K·POINT · TIER LIST", W/2, 92);
  const load = src=>new Promise(res=>{ const im = new Image(); im.crossOrigin = "anonymous"; im.onload = ()=>res(im); im.onerror = ()=>res(null); im.src = src; });
  let y = 110;
  for (let i=0;i<rows.length;i++){
    const r = rows[i], h = lines[i]*(th+20);
    x.fillStyle = r.c; x.fillRect(pad, y, 110, h);
    x.fillStyle = "#fff"; x.font = "800 56px Cinzel, serif"; x.textAlign = "center"; x.fillText(r.t, pad+55, y+h/2+20);
    x.fillStyle = "#E7D9C0"; x.fillRect(pad+120, y, W-pad*2-120, h);
    for (let j=0;j<r.ids.length;j++){
      const s = get(r.ids[j]); if (!s) continue;
      const cx = pad+130 + (j%perRow)*(tw+10), cy = y+10 + Math.floor(j/perRow)*(th+20);
      const src = posterOf(s); const im = src ? await load(src) : null;
      if (im) x.drawImage(im, cx, cy, tw, th);
      else { x.fillStyle = "#3A1020"; x.fillRect(cx, cy, tw, th); x.fillStyle = "#EFCE86"; x.font = "600 14px Jost"; x.fillText(s.title.slice(0,14), cx+tw/2, cy+th/2); }
    }
    y += h + 12;
  }
  try {
    const url = cv.toDataURL("image/png");
    const a = document.createElement("a"); a.href = url; a.download = "tier-list-"+slugify(game.name)+".png"; a.click();
  } catch(e){ toast("Some posters can't go into an image from this browser — try a screenshot instead"); }
}

/* ═══ OST snippets ══════════════════════════════════════════════ */
const SNIP = [3,5,10];
const BAD_KEY = "kpoint.play.badvideos";
function badVids(){ try { return new Set(JSON.parse(localStorage.getItem(BAD_KEY)||"[]")); } catch(e){ return new Set(); } }
function markBad(v){ const b = badVids(); b.add(v); try { localStorage.setItem(BAD_KEY, JSON.stringify([...b])); } catch(e){} }
/* a song YouTube won't play: swap in another from the same drama, or a whole new question */
function snipFailed(q, code){
  markBad(q.snippet.v);
  /* on Didi's own diary, clear the dead link so the drama page shows "paste a link" for it */
  if (editMode && [100,101,150].includes(code)){
    DATA.shows.forEach(s=>(s.ost||[]).forEach(o=>{ if (o && o.v===q.snippet.v) o.v = ""; }));
    markDirty();
  }
  const used = new Set(game.qs.map(x=>x.sid).filter(Boolean));
  let nq = null;
  for (let i=0;i<30 && !nq;i++) nq = MAKERS.ost(used);
  if (!nq){ toast("That song won't play here — skipping it"); game.qs.splice(game.i,1); renderRound(); return; }
  game.qs[game.i] = nq;
  toast("That song won't play on YouTube — here's another one");
  renderRound();
}
let snip = null;      /* {player, q, stopTimer, want} */
function ytReady(){
  if (window.YT && window.YT.Player) return Promise.resolve();
  return new Promise(res=>{
    const prev = window.onYouTubeIframeAPIReady;
    window.onYouTubeIframeAPIReady = ()=>{ if (prev) prev(); res(); };
    if (!document.querySelector('script[src*="youtube.com/iframe_api"]')){
      const sc = document.createElement("script"); sc.src = "https://www.youtube.com/iframe_api"; document.head.appendChild(sc);
    }
    const poll = setInterval(()=>{ if (window.YT && window.YT.Player){ clearInterval(poll); res(); } }, 200);
  });
}
function snipKill(){
  if (!snip) return;
  clearTimeout(snip.stopTimer);
  try { snip.player.destroy(); } catch(e){}
  snip = null;
}
/* the player is made (paused) as soon as the round opens, so a tap can start it right away on phones;
   it only shows while it's actually playing */
function snipPrepare(q){
  snipKill();
  const host = document.getElementById("plSnipHost"); if (!host) return;
  const mine = {q, player:null, ready:false, want:0, stopTimer:null};
  snip = mine;
  ytReady().then(()=>{
    if (snip!==mine || !document.getElementById("plSnipHost")) return;
    mine.player = new YT.Player("plSnipHost", {
      width:320, height:180, videoId:q.snippet.v,
      playerVars:{controls:0, disablekb:1, playsinline:1, rel:0, modestbranding:1, fs:0, iv_load_policy:3, start:q.snippet.start},
      events:{
        onReady:()=>{ mine.ready = true; },
        onError:e=>{
          if (snip!==mine) return;
          const box = document.getElementById("plSnipBox"); if (box) box.classList.remove("on");
          snipKill(); snipFailed(q, e.data);
        },
        onStateChange:e=>{
          if (e.data===YT.PlayerState.PLAYING && mine.want){
            clearTimeout(mine.stopTimer);
            const d = mine.want; mine.want = 0;
            mine.stopTimer = setTimeout(()=>{
              try { mine.player.pauseVideo(); mine.player.seekTo(q.snippet.start, true); } catch(_){}
              const box = document.getElementById("plSnipBox"); if (box) box.classList.remove("on");
            }, d*1000);
          }
        }
      }
    });
  });
}
function snipPlay(){
  const q = game && game.qs[game.i]; if (!q || !snip || snip.q!==q) return;
  if (!snip.ready){ toast("The song is still loading — tap again in a second"); return; }
  const n = q.plays||0, d = SNIP[Math.min(n, SNIP.length-1)];
  q.plays = n+1; q.shown = Math.min(n, 2);
  snip.want = d;
  const box = document.getElementById("plSnipBox"); if (box) box.classList.add("on");
  try { snip.player.seekTo(q.snippet.start, true); snip.player.playVideo(); } catch(e){}
  const btn = document.querySelector("[data-pl='snip']");
  if (btn){ const nd = SNIP[Math.min(q.plays, SNIP.length-1)]; btn.textContent = q.plays>=SNIP.length ? "▶︎ Play 10 seconds again" : `▶︎ Play ${nd} seconds`; }
}

/* ═══ clicks ═════════════════════════════════════════════════════ */
document.addEventListener("click", e=>{
  if (view!=="play") return;
  const t = e.target.closest && e.target.closest("[data-game],[data-pl],[data-opt],[data-pool],[data-send],.tl-it,.tl-drop");
  if (!t) return;
  if (t.dataset.send && game && game.sel){ tierMove(game.sel, t.dataset.send); return; }
  if (t.dataset.game){ start(t.dataset.game); return; }
  if (t.dataset.opt!=null){ answer(+t.dataset.opt); return; }
  if (t.dataset.pool){ tierOpen(t.dataset.pool); return; }
  const a = t.dataset.pl;
  if (a==="quit"){ snipKill(); game = null; renderPlay(); window.scrollTo({top:0}); return; }
  if (a==="again"){ start(game.k); return; }
  if (a==="next"){ game.i++; game.answered = false; renderRound(); window.scrollTo({top:0, behavior:"smooth"}); return; }
  if (a==="snip"){ snipPlay(); return; }
  if (a==="hint"){ const q = game.qs[game.i]; q.shown = (q.shown||0)+1; renderRound(); return; }
  if (a==="tierback"){ game = {k:"tier", stage:"pick"}; renderTier(); return; }
  if (a==="tierreset"){ tierOpen(game.pool); return; }
  if (a==="tierimg"){ tierImage(); return; }
  if (t.classList.contains("tl-it")){ e.stopPropagation(); game.sel = game.sel===t.dataset.tid ? null : t.dataset.tid; renderTier(); return; }
  if (t.classList.contains("tl-drop") && game && game.sel){ tierMove(game.sel, t.dataset.row); return; }
}, true);

/* tier list: drag and drop on a laptop */
document.addEventListener("dragstart", e=>{
  const it = e.target.closest && e.target.closest(".tl-it"); if (!it) return;
  e.stopPropagation();
  e.dataTransfer.setData("text/kp-tier", it.dataset.tid); e.dataTransfer.effectAllowed = "move";
  it.classList.add("dragging");
}, true);
document.addEventListener("dragover", e=>{
  if (e.dataTransfer && e.dataTransfer.types.includes("text/kp-tier")){
    const edge = 110;
    if (e.clientY < edge) window.scrollBy(0, -Math.ceil((edge-e.clientY)/4));
    else if (e.clientY > innerHeight-edge) window.scrollBy(0, Math.ceil((e.clientY-(innerHeight-edge))/4));
  }
  const d = e.target.closest && e.target.closest(".tl-drop"); if (!d || !e.dataTransfer.types.includes("text/kp-tier")) return;
  e.preventDefault(); d.classList.add("over");
});
document.addEventListener("dragleave", e=>{ const d = e.target.closest && e.target.closest(".tl-drop"); if (d) d.classList.remove("over"); });
document.addEventListener("drop", e=>{
  const d = e.target.closest && e.target.closest(".tl-drop"); if (!d) return;
  const id = e.dataTransfer.getData("text/kp-tier"); if (!id) return;
  e.preventDefault(); e.stopPropagation(); tierMove(id, d.dataset.row);
}, true);

addEventListener("hashchange", ()=>{ snipKill(); if (!/^#\/play/.test(location.hash)) { const pl = document.querySelector(".pl-player iframe"); if (pl) pl.remove(); } });
})();
