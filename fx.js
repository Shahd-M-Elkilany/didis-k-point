/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — the fun department
   Petals when you finish a drama, fireworks for a five, stars that fly
   into your picks, +1s that float off the poster, posters that tilt,
   little K-drama couples wandering across the screen, a gold-dust cursor,
   and a few secret words to type. Studio → ✨ turns it all off, and it
   stays calm for anyone whose phone asks for reduced motion.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const FX_KEY = "kpoint.fx";
const calm = window.matchMedia && matchMedia("(prefers-reduced-motion: reduce)").matches;
let on = (()=>{ try { const v = localStorage.getItem(FX_KEY); return v ? v==="on" : !calm; } catch(e){ return !calm; } })();
const fine = window.matchMedia && matchMedia("(hover:hover) and (pointer:fine)").matches;
const PAL = { pink:"#e2557f", rose:"#f4a7b9", blush:"#ffd6e0", gold:"#e9c46a", goldL:"#f6e3a8",
              ox:"#6b1d34", plum:"#4a1d3f", cream:"#fff6e6", sky:"#8fb8e8" };
document.body.classList.toggle("fx-on", on);

/* ── one canvas for every particle ────────────────────────────── */
const cv = document.createElement("canvas");
cv.className = "fx-canvas"; cv.setAttribute("aria-hidden","true");
document.body.appendChild(cv);
const cx = cv.getContext("2d");
let W = 0, H = 0, DPR = 1;
function size(){ DPR = Math.min(window.devicePixelRatio||1, 2); W = innerWidth; H = innerHeight;
  cv.width = W*DPR; cv.height = H*DPR; cx.setTransform(DPR,0,0,DPR,0,0); }
size(); addEventListener("resize", size);

let parts = [], running = false;
const R = (a,b)=>a+Math.random()*(b-a);
const pick = a=>a[Math.floor(Math.random()*a.length)];
function add(p){ if (!on) return; parts.push(Object.assign({life:0, max:R(90,160), vx:0, vy:0, g:0.04, rot:R(0,6.28),
  vr:R(-.08,.08), s:R(6,12), a:1, drag:.99, sway:0, ph:R(0,6.28)}, p)); if (!running){ running = true; requestAnimationFrame(tick); } }
function tick(){
  cx.clearRect(0,0,W,H);
  parts = parts.filter(p=>p.life < p.max);
  parts.forEach(p=>{
    p.life++; p.vx *= p.drag; p.vy = p.vy*p.drag + p.g;
    p.x += p.vx + (p.sway ? Math.sin(p.life/18 + p.ph)*p.sway : 0); p.y += p.vy; p.rot += p.vr;
    const t = p.life/p.max, fade = t>.7 ? 1-(t-.7)/.3 : Math.min(1, p.life/6);
    cx.save(); cx.globalAlpha = fade*p.a; cx.translate(p.x,p.y); cx.rotate(p.rot);
    draw[p.k](p);
    cx.restore();
  });
  if (parts.length) requestAnimationFrame(tick); else { running = false; cx.clearRect(0,0,W,H); }
}
const draw = {
  petal(p){ cx.fillStyle = p.c; cx.beginPath();
    cx.moveTo(0,-p.s); cx.bezierCurveTo(p.s*.9,-p.s*.6, p.s*.7,p.s*.7, 0,p.s);
    cx.bezierCurveTo(-p.s*.7,p.s*.7, -p.s*.9,-p.s*.6, 0,-p.s); cx.fill();
    cx.fillStyle = "#ffffff55"; cx.beginPath(); cx.ellipse(-p.s*.2,-p.s*.2,p.s*.18,p.s*.45,0.4,0,6.28); cx.fill(); },
  heart(p){ const s = p.s/12; cx.scale(s,s); cx.fillStyle = p.c; cx.beginPath();
    cx.moveTo(0,4); cx.bezierCurveTo(0,0,-6,-4,-9,-1); cx.bezierCurveTo(-13,3,-8,10,0,15);
    cx.bezierCurveTo(8,10,13,3,9,-1); cx.bezierCurveTo(6,-4,0,0,0,4); cx.fill(); },
  star(p){ cx.fillStyle = p.c; cx.beginPath();
    for (let i=0;i<10;i++){ const r = i%2 ? p.s*.45 : p.s; const a = i*Math.PI/5 - Math.PI/2;
      cx.lineTo(Math.cos(a)*r, Math.sin(a)*r); } cx.closePath(); cx.fill(); },
  spark(p){ cx.fillStyle = p.c; cx.shadowColor = p.c; cx.shadowBlur = 8;
    cx.beginPath(); cx.arc(0,0,p.s*.35,0,6.28); cx.fill();
    cx.fillRect(-p.s,-.6,p.s*2,1.2); cx.fillRect(-.6,-p.s,1.2,p.s*2); },
  conf(p){ cx.fillStyle = p.c; cx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2); },
  dot(p){ cx.fillStyle = p.c; cx.beginPath(); cx.arc(0,0,p.s/3,0,6.28); cx.fill(); },
  text(p){ cx.fillStyle = p.c; cx.font = `700 ${p.s}px "Cinzel","Cormorant Garamond",serif`;
    cx.textAlign = "center"; cx.textBaseline = "middle"; cx.shadowColor = "#0006"; cx.shadowBlur = 6; cx.fillText(p.t,0,0); }
};

/* ── the recipes ──────────────────────────────────────────────── */
let lastPt = {x:innerWidth/2, y:innerHeight/2, at:0};
addEventListener("pointerdown", e=>{ lastPt = {x:e.clientX, y:e.clientY, at:Date.now()}; }, true);
const here = ()=> Date.now()-lastPt.at < 2000 ? lastPt : {x:W/2, y:H/2};

function petalRain(n){
  for (let i=0;i<(n||110);i++) setTimeout(()=>add({k:pick(["petal","petal","petal","heart"]), x:R(-20,W+20), y:R(-80,-10),
    vx:R(-.6,.6), vy:R(1,2.6), g:.012, sway:R(.4,1.4), s:R(7,14), max:R(260,420), drag:1,
    c:pick([PAL.pink,PAL.rose,PAL.blush,PAL.rose,"#fbc4d2"])}), i*14);
}
function burst(x, y, kinds, n, colors, power){
  for (let i=0;i<n;i++){ const a = R(0,6.28), v = R(1.5, power||7);
    add({k:pick(kinds), x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v-1.5, g:.09, s:R(5,11), drag:.97, max:R(60,110), c:pick(colors)}); }
}
function fireworks(){
  const shots = 7;
  for (let i=0;i<shots;i++) setTimeout(()=>{
    const x = R(W*.15, W*.85), y = R(H*.15, H*.45);
    for (let j=0;j<46;j++){ const a = j/46*6.28, v = R(3,5.5);
      add({k:pick(["spark","dot","star"]), x, y, vx:Math.cos(a)*v, vy:Math.sin(a)*v, g:.05, drag:.965, s:R(5,9), max:R(70,100),
        c:pick([PAL.gold,PAL.goldL,PAL.pink,PAL.rose,PAL.cream,PAL.sky])}); }
  }, i*260);
}
function floatText(t, x, y, c, s){ add({k:"text", t, x, y, vx:0, vy:-1.6, g:-.005, drag:.995, vr:0, rot:0, s:s||22, max:80, c:c||PAL.gold}); }
function sparkleAt(x, y, n){ burst(x, y, ["spark","star"], n||14, [PAL.gold,PAL.goldL,PAL.cream], 4); }

/* the "끝" stamp that slams down when a drama's done */
function stamp(title, big){
  if (!on) return;
  const el = document.createElement("div");
  el.className = "fx-stamp"+(big?" big":"");
  el.innerHTML = `<div class="fx-seal"><span class="ko">끝</span><span class="en">${big?"A perfect five":"Finished"}</span></div>
    <div class="fx-st-title">${esc(title||"")}</div>`;
  document.body.appendChild(el);
  setTimeout(()=>el.classList.add("out"), 2300);
  setTimeout(()=>el.remove(), 3000);
}
function flyStar(fromX, fromY){
  const tgt = $("#statBand .band-link[data-stat=picks]") || $("#pickChip");
  const r = tgt ? tgt.getBoundingClientRect() : {left:W-60, top:20, width:20, height:20};
  const el = document.createElement("div"); el.className = "fx-fly"; el.textContent = "★";
  el.style.left = fromX+"px"; el.style.top = fromY+"px";
  document.body.appendChild(el);
  const dx = r.left + r.width/2 - fromX, dy = r.top + r.height/2 - fromY;
  const anim = el.animate([
    {transform:"translate(-50%,-50%) scale(1) rotate(0)", opacity:1},
    {transform:`translate(calc(-50% + ${dx*.45}px), calc(-50% + ${dy*.45 - 120}px)) scale(2.4) rotate(200deg)`, opacity:1, offset:.45},
    {transform:`translate(calc(-50% + ${dx}px), calc(-50% + ${dy}px)) scale(.6) rotate(400deg)`, opacity:.9}
  ], {duration:1100, easing:"cubic-bezier(.5,0,.3,1)"});
  anim.onfinish = ()=>{ el.remove(); sparkleAt(r.left+r.width/2, r.top+r.height/2, 22);
    if (tgt){ tgt.classList.add("fx-bump"); setTimeout(()=>tgt.classList.remove("fx-bump"), 600); } };
}

/* ── noticing what just changed ───────────────────────────────── */
let seen = new Map(), seenData = null;
const sig = s=>({st:s.status, ep:(String(s.progress||"").match(/\d+/)||[0])[0]*1, pk:!!s.pick, sc:myScore(s)});
function snapshot(){ seen = new Map(); (DATA.shows||[]).forEach(s=>seen.set(s.id, sig(s))); seenData = DATA; }
function noticeChanges(){
  if (DATA !== seenData){ snapshot(); return; }       /* switched diaries / reloaded: not an event */
  const p = here();
  (DATA.shows||[]).forEach(s=>{
    const was = seen.get(s.id), now = sig(s);
    seen.set(s.id, now);
    if (!was || !on) return;
    if (now.st==="W" && was.st!=="W"){ petalRain(); stamp(s.title, now.sc===5); if (now.sc===5) fireworks(); return; }
    if (now.sc===5 && was.sc!==5){ fireworks(); stamp(s.title, true); return; }
    if (now.pk && !was.pk) flyStar(p.x, p.y);
    if (!now.pk && was.pk) burst(p.x, p.y, ["dot"], 10, ["#9a8a7a","#c9b9a6"], 3);
    if (now.ep > was.ep){ floatText("+"+(now.ep-was.ep), p.x, p.y-10, PAL.gold, 24); sparkleAt(p.x, p.y, 10);
      if ([10,16,20].includes(now.ep)) setTimeout(()=>floatText("화이팅!", p.x, p.y-40, PAL.pink, 20), 250); }
    if (now.sc!=null && now.sc!==was.sc && now.sc!==5) burst(p.x, p.y, ["star"], Math.round(now.sc*4)+4, [PAL.gold,PAL.goldL], 5);
    if (now.st!==was.st && now.st==="D") burst(p.x, p.y, ["dot","conf"], 18, ["#7a6a6a","#4a3a3a","#a99"], 4);
    if (now.st!==was.st && (now.st==="S")) burst(p.x, p.y, ["conf","heart"], 22, [PAL.gold,"#f2a65a",PAL.pink], 5);
  });
}
const _dirty = window.kp_dirty;
window.kp_dirty = function(snap){ if (_dirty) _dirty(snap); try { noticeChanges(); } catch(e){} };
const _merged = window.kp_merged;
window.kp_merged = function(){ if (_merged) _merged.apply(this, arguments); snapshot(); };
const _booted = window.kp_booted;
window.kp_booted = function(){ const r = _booted && _booted.apply(this, arguments); snapshot();
  setTimeout(addToggle, 500); setTimeout(()=>{ if (on) welcome(); }, 900); scheduleCameo(12000); return r; };

/* ── posters that tilt toward the cursor ──────────────────────── */
if (fine){
  let tilted = null;
  document.addEventListener("pointermove", e=>{
    if (!on) return;
    /* while things are editable, the quick buttons sit on the cover — keep it still so they stay tappable */
    const c = !editMode && e.target.closest && e.target.closest("#grid .card > .cover, #grid .wtile");
    if (tilted && tilted!==c){ tilted.style.transform = ""; tilted.classList.remove("fx-tilt"); tilted = null; }
    if (!c) return;
    const r = c.getBoundingClientRect(), x = (e.clientX-r.left)/r.width-.5, y = (e.clientY-r.top)/r.height-.5;
    c.classList.add("fx-tilt");
    c.style.transform = `perspective(700px) rotateY(${x*14}deg) rotateX(${-y*14}deg) translateY(-6px) scale(1.03)`;
    c.style.setProperty("--gx", (x+.5)*100+"%"); c.style.setProperty("--gy", (y+.5)*100+"%");
    tilted = c;
  }, {passive:true});
  /* gold dust that follows the pointer, gently */
  let lastDust = 0;
  document.addEventListener("pointermove", e=>{
    if (!on || e.pointerType!=="mouse") return;
    const now = performance.now(); if (now-lastDust < 45) return; lastDust = now;
    add({k:Math.random()<.25?"star":"dot", x:e.clientX+R(-4,4), y:e.clientY+R(-4,4), vx:R(-.3,.3), vy:R(-.2,.6), g:.02,
      s:R(3,6), max:R(28,45), c:pick([PAL.gold,PAL.goldL,PAL.rose]), a:.8});
  }, {passive:true});
}

/* ── cameos: little K-drama moments wandering across the screen ── */
const FIG = (x, skin, hair, top, flip)=>`<g transform="translate(${x} 0)${flip?" scale(-1 1)":""}">
  <circle cx="0" cy="14" r="7" fill="${skin}"/><path d="M-7 13 a7 7 0 0 1 14 0 q-3 -5 -7 -4 q-4 -1 -7 4z" fill="${hair}"/>
  <path d="M-7 23 q7 -4 14 0 l3 20 h-20z" fill="${top}"/><rect x="-6" y="43" width="4" height="15" fill="#2a1420"/><rect x="2" y="43" width="4" height="15" fill="#2a1420"/></g>`;
const CAMEOS = [
  { key:"umbrella", line:"Umbrella sharing — the oldest first-love move in the book ☂", path:"float",
    svg:`<svg viewBox="-60 -40 120 110"><path d="M-55 0 Q0 -45 55 0 Q42 -8 28 0 Q14 -8 0 0 Q-14 -8 -28 0 Q-42 -8 -55 0z" fill="${PAL.pink}"/>
      <path d="M-55 0 Q0 -45 55 0" fill="none" stroke="${PAL.ox}" stroke-width="2"/><line x1="0" y1="-20" x2="0" y2="38" stroke="${PAL.ox}" stroke-width="2.5"/>
      <path d="M0 38 q0 6 -5 6" fill="none" stroke="${PAL.ox}" stroke-width="2.5"/>
      <g transform="translate(0 4)">${FIG(-12,"#f1c9a5","#2b1a14",PAL.cream)}${FIG(12,"#eec0a0","#3a2418",PAL.ox,true)}</g>
      <path d="M-3 20 q3 -4 6 0 q-3 5 -3 5 q0 0 -3 -5z" fill="${PAL.pink}"/></svg>` },
  { key:"bike", line:"Back-of-the-bike ride: someone's about to hold on to his waist 🚲", path:"ground",
    svg:`<svg viewBox="-70 -10 140 90"><g class="fx-wheel"><circle cx="-40" cy="62" r="15" fill="none" stroke="${PAL.ox}" stroke-width="3"/><path d="M-40 47v30M-55 62h30" stroke="${PAL.ox}" stroke-width="1.5"/></g>
      <g class="fx-wheel" style="transform-origin:40px 62px"><circle cx="40" cy="62" r="15" fill="none" stroke="${PAL.ox}" stroke-width="3"/><path d="M40 47v30M25 62h30" stroke="${PAL.ox}" stroke-width="1.5"/></g>
      <path d="M-40 62 L-10 40 L25 40 L40 62 M-10 40 L-14 30 M25 40 L28 24" fill="none" stroke="${PAL.gold}" stroke-width="3"/>
      <g transform="translate(0 -12) scale(.85)">${FIG(28,"#eec0a0","#1f140f",PAL.plum)}${FIG(-6,"#f3cfae","#3a2418",PAL.pink)}</g></svg>` },
  { key:"piggy", line:"The drunk piggyback. Every second lead's worst nightmare 🍶", path:"ground",
    svg:`<svg viewBox="-50 -30 100 100">${FIG(0,"#eec0a0","#20140f",PAL.ox)}
      <g transform="translate(-6 -22) rotate(-12)">${FIG(0,"#f3cfae","#5a3423",PAL.rose)}</g>
      <text x="22" y="-14" font-size="12" fill="${PAL.pink}">♡</text></svg>` },
  { key:"cranes", line:"A thousand paper cranes for one wish 🕊", path:"float",
    svg:`<svg viewBox="0 0 160 60">${[0,1,2,3,4].map(i=>`<g transform="translate(${i*30} ${(i%2)*18}) " class="fx-flap" style="animation-delay:${i*.15}s">
      <path d="M0 20 L14 12 L22 20 L14 16z" fill="${pick([PAL.pink,PAL.gold,PAL.cream,PAL.rose,PAL.sky])}"/><path d="M8 18 L16 2 L18 18z" fill="${PAL.goldL}"/></g>`).join("")}</svg>` },
  { key:"star", line:"My Love from the Star energy ✦ make a wish", path:"comet",
    svg:`<svg viewBox="0 0 220 40"><defs><linearGradient id="fxTail"><stop offset="0" stop-color="${PAL.goldL}" stop-opacity="0"/><stop offset="1" stop-color="${PAL.goldL}"/></linearGradient></defs>
      <path d="M0 22 L200 18 L200 24z" fill="url(#fxTail)"/><circle cx="204" cy="21" r="7" fill="${PAL.cream}"/><circle cx="204" cy="21" r="12" fill="${PAL.goldL}" opacity=".35"/></svg>` },
  { key:"wrist", line:"The wrist grab. \"Don't go.\" Cue the OST 🎻", path:"ground",
    svg:`<svg viewBox="-50 -10 100 80">${FIG(-16,"#f3cfae","#2b1a14",PAL.cream,true)}${FIG(16,"#eec0a0","#20140f",PAL.plum)}
      <path d="M-8 30 L8 28" stroke="#eec0a0" stroke-width="4" stroke-linecap="round"/><text x="-4" y="0" font-size="11" fill="${PAL.pink}">!</text></svg>` }
];
let cameoTimer = null, cameoOut = false;
function scheduleCameo(ms){ clearTimeout(cameoTimer); cameoTimer = setTimeout(cameo, ms || R(45000, 90000)); }
function cameo(force){
  if ((!on || document.hidden || openId || cameoOut) && !force){ scheduleCameo(); return; }
  const c = typeof force==="string" ? CAMEOS.find(x=>x.key===force) : pick(CAMEOS);
  const el = document.createElement("button");
  el.type = "button"; el.className = "fx-cameo fx-"+c.path+" fx-k-"+c.key; el.innerHTML = c.svg;
  el.setAttribute("aria-label", c.line);
  const ltr = Math.random()<.5; if (!ltr) el.classList.add("rtl");
  if (c.path==="float") el.style.top = R(14, 46)+"vh";
  if (c.path==="comet") el.style.top = R(4, 24)+"vh";
  el.style.setProperty("--dur", (c.path==="comet" ? R(3.5,5) : c.path==="float" ? R(22,30) : R(16,22))+"s");
  el.onclick = e=>{ e.stopPropagation(); const r = el.getBoundingClientRect();
    burst(r.left+r.width/2, r.top+r.height/2, ["heart","star","petal"], 40, [PAL.pink,PAL.rose,PAL.gold,PAL.cream], 7);
    toast(c.line); el.classList.add("caught"); };
  document.body.appendChild(el); cameoOut = true;
  el.addEventListener("animationend", ev=>{ if (ev.target===el){ el.remove(); cameoOut = false; scheduleCameo(); } });
}
window.kpCameo = cameo;

/* a small hello on arrival: petals drift down from the crest */
function welcome(){
  const crest = $(".crest"); if (!crest) return;
  const r = crest.getBoundingClientRect(); if (r.bottom < 0) return;
  for (let i=0;i<26;i++) setTimeout(()=>add({k:pick(["petal","petal","spark"]), x:r.left+r.width/2+R(-30,30), y:r.top+r.height/2,
    vx:R(-2.2,2.2), vy:R(-2.5,-.5), g:.03, sway:R(.3,.9), s:R(5,10), max:R(140,220), drag:.995,
    c:pick([PAL.rose,PAL.blush,PAL.gold,PAL.goldL])}), i*40);
}

/* ── secret words (type them anywhere that isn't a text box) ──── */
let typed = "";
const SECRETS = {
  saranghae: ()=>{ for (let i=0;i<5;i++) setTimeout(()=>burst(R(W*.1,W*.9), R(H*.2,H*.8), ["heart"], 30, [PAL.pink,PAL.rose,"#ff3d6e"], 8), i*200);
    floatText("사랑해 ♡", W/2, H/2, PAL.pink, 46); },
  fighting: ()=>{ floatText("화이팅!!", W/2, H/2, PAL.gold, 54); burst(W/2, H/2, ["conf","star"], 90, [PAL.gold,PAL.pink,PAL.sky,PAL.cream], 11); },
  daebak: ()=>{ fireworks(); floatText("대박!", W/2, H*.4, PAL.goldL, 60); },
  oppa: ()=>{ cameo("bike"); floatText("오빠~", W/2, H/2, PAL.rose, 40); },
  aigoo: ()=>{ petalRain(60); floatText("아이고…", W/2, H/2, PAL.cream, 40); },
  kdrama: ()=>{ CAMEOS.forEach((c,i)=>setTimeout(()=>{ cameoOut = false; cameo(c.key); }, i*1400)); }
};
document.addEventListener("keydown", e=>{
  if (!on || e.metaKey || e.ctrlKey || e.altKey || typingInField() || e.key.length!==1) return;
  typed = (typed + e.key.toLowerCase()).slice(-12);
  for (const w in SECRETS) if (typed.endsWith(w)){ typed = ""; SECRETS[w](); break; }
});

/* ── the switch ───────────────────────────────────────────────── */
function addToggle(){
  const into = $("#studioTools"); if (!into || into.querySelector("[data-fxt]")) return;
  const b = document.createElement("button");
  b.type = "button"; b.className = "btn"; b.dataset.fxt = "1";
  const label = ()=>{ b.textContent = on ? "✨ Effects: on" : "✨ Effects: off"; b.setAttribute("aria-pressed", String(on)); };
  label();
  b.onclick = ()=>{ on = !on; try { localStorage.setItem(FX_KEY, on?"on":"off"); } catch(e){}
    document.body.classList.toggle("fx-on", on); label();
    if (on){ petalRain(50); scheduleCameo(8000); } else { parts = []; $$(".fx-cameo").forEach(x=>x.remove()); cameoOut = false; } };
  into.appendChild(b);
  /* visitors and friends don't see Studio, so they get a tiny toggle in the corner instead */
  if (!$("#fxCorner")){
    const c = document.createElement("button"); c.id = "fxCorner"; c.type = "button"; c.className = "fx-corner";
    c.title = "Animations on / off"; c.textContent = "✨";
    c.onclick = ()=>{ b.click(); c.classList.toggle("off", !on); };
    c.classList.toggle("off", !on);
    document.body.appendChild(c);
  }
}

})();
