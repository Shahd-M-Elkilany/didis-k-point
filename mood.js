/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — "What should I watch?"
   A handful of whimsical questions read the mood (never "pick a genre"),
   then every drama on the site is scored against it — not just the
   watchlist. Shows you've finished or dropped are left out in your own
   diary; on Didi's, her score counts as a recommendation.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

/* each answer nudges genres (g) and traits (t) */
const QUESTIONS = [
  { q:"It's 11pm and it's raining. Where are you?", a:[
    {l:"🫖 Blanket, tea, a sad playlist on repeat",      g:{Melodrama:2, Tragedy:1.5, Romance:1, Drama:1}},
    {l:"🔦 Under the covers, every light on, just in case", g:{Horror:2.5, Suspense:2, Thriller:2, Zombie:1.5}},
    {l:"💃 Dancing in the kitchen in fuzzy socks",       g:{Comedy:2.5, Romance:1.5, Musical:1.5}, t:{light:1}},
    {l:"🗝️ Plotting something. Quietly.",                 g:{Revenge:2.5, Crime:1.5, Psychological:2}} ]},
  { q:"Pick your marathon snack.", a:[
    {l:"🌶️ Tteokbokki, extra extra spicy",               g:{Action:2, Crime:1.5, Suspense:1}},
    {l:"🍓 Strawberry milk and honey butter chips",      g:{Romance:2, Comedy:1.5, School:1.5}, t:{light:1}},
    {l:"🍲 A bowl of grandma's soup",                     g:{Family:2.5, Drama:1.5, Medical:1}, t:{warm:1}},
    {l:"🍜 3am ramyeon, eaten standing — no time to stop", g:{Suspense:2, Survival:2, Thriller:1.5}} ]},
  { q:"A stranger slips you a mysterious letter. You…", a:[
    {l:"✨ Open it right away. Destiny is calling",        g:{Fantasy:2.5, Romance:1}},
    {l:"💌 Check if it's from a secret admirer",          g:{Romance:2.5, School:1}},
    {l:"🕵️ Assume it's a trap and plan three steps ahead", g:{Crime:2, Psychological:2, Legal:1.5, Political:1.5}},
    {l:"😴 Use it as a coaster and go back to your nap",  g:{Comedy:2, Workplace:1.5}, t:{light:1}} ]},
  { q:"Which door do you walk through?", a:[
    {l:"🏮 A palace gate glowing with lanterns",          g:{Historical:3, Fantasy:1}},
    {l:"🌅 A school rooftop at golden hour",              g:{School:3, Romance:1}},
    {l:"🏥 A hospital corridor at 3am",                   g:{Medical:3, Drama:1}},
    {l:"🏢 A glass office tower on a Monday",             g:{Workplace:2.5, Legal:1, Comedy:1}} ]},
  { q:"How many tissues should we pack?", a:[
    {l:"🙅 None. I want to laugh until my face hurts",    g:{Comedy:2}, t:{light:2}},
    {l:"🥹 A couple — the good, warm kind of crying",     g:{Romance:1.5, Family:1.5, Drama:1}, t:{warm:1}},
    {l:"📦 The whole box. Destroy me",                    g:{Tragedy:3, Melodrama:2}},
    {l:"🧤 Tissues are for wiping fingerprints",          g:{Crime:2, Thriller:2, Revenge:1.5}} ]},
  { q:"How long can you stay in this world?", a:[
    {l:"🌙 A weekend fling, nothing serious",             t:{short:2}},
    {l:"🗓️ A whole season of my life, please",           t:{long:2}},
    {l:"🌊 Doesn't matter. Take me",                      t:{}} ]},
  { q:"And when should it be from?", a:[
    {l:"🔥 Brand new, still warm",                         t:{fresh:2}},
    {l:"📼 A comfy classic everyone's seen",              t:{classic:2}},
    {l:"🎲 Surprise me",                                  t:{}} ]}
];

const MOODS = {
  Romance:"heart-fluttering, hand-holding", Comedy:"giggly, kitchen-dancing", Melodrama:"rainy-window, soft-sobbing",
  Tragedy:"beautifully devastated", Horror:"lights-on, blanket-fort", Suspense:"edge-of-the-sofa", Thriller:"edge-of-the-sofa",
  Revenge:"quietly-scheming villain-era", Crime:"detective-brain", Psychological:"mind-bending", Fantasy:"starry-eyed, destiny-believing",
  School:"nostalgic, first-crush", Historical:"lantern-lit, hanbok-and-swords", Medical:"3am-hospital, big-heart",
  Workplace:"office-chaos", Family:"warm-soup, cozy", Action:"spicy, adrenaline-chasing", Survival:"can't-stop-won't-stop",
  Legal:"objection-your-honour", Political:"chess-master", Zombie:"apocalypse-ready", Musical:"sing-along", Drama:"deep-feelings"
};

let step = -1, picks = [], results = null, shown = 0;
const mode = ()=> (window.kpMode ? kpMode() : "didi");

function profile(){
  const g = {}, t = {};
  picks.forEach((ai, qi)=>{
    const a = QUESTIONS[qi].a[ai];
    Object.entries(a.g||{}).forEach(([k,v])=>g[k]=(g[k]||0)+v);
    Object.entries(a.t||{}).forEach(([k,v])=>t[k]=(t[k]||0)+v);
  });
  return {g, t};
}

function recommend(){
  const {g, t} = profile();
  const mine = mode()==="mine";
  const topG = Object.entries(g).sort((a,b)=>b[1]-a[1]);
  const list = DATA.shows.filter(s=>{
    if (mine) return !["W","D","S"].includes(s.status);
    return s.status!=="D";
  }).map(s=>{
    const gs = genresOf(s);
    let sc = 0; const hit = [];
    gs.forEach(x=>{ if (g[x]){ sc += g[x]; hit.push([x, g[x]]); } });
    sc = sc / Math.sqrt(Math.max(1, gs.length)) * 1.6;
    if (t.light){ if (gs.some(x=>["Tragedy","Melodrama","Horror"].includes(x))) sc -= 1.5*t.light; if (gs.includes("Comedy")) sc += .5*t.light; }
    if (t.warm && gs.some(x=>["Family","Romance"].includes(x))) sc += .5;
    const eps = s.episodes || 0, why = [];
    if (t.short){ if (eps && eps<=12){ sc += 1.6; why.push(`only ${eps} episodes — a perfect weekend fling`); } else if (eps>=20) sc -= 1.5; }
    if (t.long){ if (eps>=16){ sc += 1.2; why.push(`${eps} episodes to live in`); } else if (eps && eps<=10) sc -= 1; }
    if (t.fresh && s.year){ if (s.year>=thisYear()-1){ sc += 1.6; why.unshift("brand new"); } else if (s.year>=thisYear()-3) sc += .6; else sc -= .6; }
    if (t.classic && s.year){ if (s.year<=2018){ sc += 1.4; why.unshift("a "+s.year+" classic"); } else sc -= .5; }
    const ms = myScore(s);
    if (!mine && ms!=null){ sc += (ms-3.4)*1.1; if (ms>=4) why.push(`Didi gave it ${ms} / 5`); }
    if (s.pick && !mine){ sc += .5; why.push("one of Didi's picks ⭐"); }
    if (s.imdb){ sc += (s.imdb-7.5)*.35; }
    sc += Math.random()*.6;
    hit.sort((a,b)=>b[1]-a[1]);
    if (hit.length) why.unshift(hit.slice(0,2).map(h=>h[0]).join(" + ")+" — right on your mood");
    return {s, sc, why:why.slice(0,3)};
  }).filter(x=>x.sc>0.5).sort((a,b)=>b.sc-a.sc);
  const mood = topG.slice(0,2).map(([k])=>MOODS[k]).filter(Boolean);
  return {list, mood: mood.length ? mood.join(", ") : "wonderfully unpredictable"};
}

function box(){
  const head = document.querySelector("#page .pagehead"); if (!head) return null;
  let el = document.getElementById("moodBox");
  if (!el){ el = document.createElement("section"); el.id = "moodBox"; el.className = "sec mood"; head.insertAdjacentElement("afterend", el); }
  return el;
}
function paint(){
  const el = box(); if (!el) return;
  if (step<0){
    el.innerHTML = `<div class="mood-start"><span class="mood-orb">🔮</span>
      <div><h2>What should I watch tonight?</h2>
      <p>Answer a few silly questions, and I'll read your mood and pick from every drama on the site${mode()==="mine"?" you haven't seen yet":""}.</p></div>
      <button type="button" class="btn solid" data-mood="go">Read my mood</button></div>`;
    return;
  }
  if (step < QUESTIONS.length){
    const Q = QUESTIONS[step];
    el.innerHTML = `<div class="mood-q">
      <div class="mood-dots">${QUESTIONS.map((_,i)=>`<i class="${i<step?"done":i===step?"now":""}"></i>`).join("")}</div>
      <h2>${esc(Q.q)}</h2>
      <div class="mood-ans">${Q.a.map((a,i)=>`<button type="button" class="mood-a" data-ans="${i}">${esc(a.l)}</button>`).join("")}</div>
      <div class="mood-nav">${step>0?`<button type="button" class="mini" data-mood="back">← Back</button>`:""}
        <button type="button" class="mini" data-mood="reset">Start over</button></div></div>`;
    return;
  }
  if (!results){ results = recommend(); shown = 5; }
  const items = results.list.slice(0, shown);
  el.innerHTML = `<div class="mood-res">
    <p class="label">Your mood reading</p>
    <h2>You're in a <em>${esc(results.mood)}</em> mood.</h2>
    <p class="fine">So here's what I'd put on${mode()==="mine"?" — nothing you've already finished":""}:</p>
    <div class="mood-list">${items.map(({s,why},i)=>{
      const p = mediaSrc(s.poster);
      return `<button type="button" class="mood-item" data-open="${esc(s.id)}" style="--d:${i*70}ms">
        ${p?`<img src="${esc(p)}" alt="" loading="lazy">`:`<span class="mood-noimg">${esc(s.title.slice(0,2))}</span>`}
        <span><b>${i===0?"✨ ":""}${esc(s.title)}</b>
          <span class="mono">${[s.year, countryName(s.country), netsOf(s)[0], s.episodes?s.episodes+" eps":""].filter(Boolean).map(esc).join(" · ")}</span>
          ${why.map(w=>`<em>${esc(w)}</em>`).join("")}
          ${s.summary?`<span class="mood-sum">${esc(s.summary.length>170 ? s.summary.slice(0, s.summary.lastIndexOf(" ",165))+"…" : s.summary)}</span>`:""}</span>
      </button>`;}).join("") || `<p class="noyet">Hmm, nothing fits that exact mood — try again with different answers.</p>`}</div>
    <div class="mood-nav">${results.list.length>shown?`<button type="button" class="btn" data-mood="more">Show me more</button>`:""}
      <button type="button" class="btn ghost" data-mood="reset">Ask me again</button></div></div>`;
}

document.addEventListener("click", e=>{
  const b = e.target.closest && e.target.closest("#moodBox [data-mood], #moodBox [data-ans]");
  if (!b) return;
  e.stopPropagation();
  const m = b.dataset.mood;
  if (m==="go"){ step = 0; picks = []; results = null; }
  else if (m==="back"){ step = Math.max(0, step-1); picks = picks.slice(0, step); }
  else if (m==="reset"){ step = 0; picks = []; results = null; }
  else if (m==="more"){ shown += 5; }
  else if (b.dataset.ans!=null){
    picks[step] = +b.dataset.ans; step++;
    if (window.kpBurstAt){ const r = b.getBoundingClientRect(); try { window.kpBurstAt(r.left+r.width/2, r.top+r.height/2); } catch(_){} }
  }
  paint();
  const el = document.getElementById("moodBox"); if (el && m!=="more") el.scrollIntoView({block:"start", behavior:"smooth"});
}, true);

/* sit at the top of the Suggestions page */
const _render = window.renderSuggest;
window.renderSuggest = function(){
  if (_render) _render.apply(this, arguments);
  if (window.kpMoodStart){ window.kpMoodStart = false; step = 0; picks = []; results = null; }
  paint();
};
})();
