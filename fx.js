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
    vx:R(-.6,.6), vy:R(.8,1.8), g:.006, sway:R(.5,1.5), s:R(8,15), max:R(420,640), drag:1,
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
  setTimeout(addToggle, 500); setTimeout(()=>{ if (on) welcome(); }, 900); scheduleCameo(6000); return r; };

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

/* ── cameos: famous scenes from real shows wandering across the screen ── */
const FIG = (x, skin, hair, top, flip)=>`<g transform="translate(${x} 0)${flip?" scale(-1 1)":""}">
  <circle cx="0" cy="14" r="7" fill="${skin}"/><path d="M-7 13 a7 7 0 0 1 14 0 q-3 -5 -7 -4 q-4 -1 -7 4z" fill="${hair}"/>
  <path d="M-7 23 q7 -4 14 0 l3 20 h-20z" fill="${top}"/><rect x="-6" y="43" width="4" height="15" fill="#2a1420"/><rect x="2" y="43" width="4" height="15" fill="#2a1420"/></g>`;
const SKIN = "#f1c9a5", SKIN2 = "#e9bd98", HAIR = "#24160f";
const CAMEOS = [
  { key:"cloy", show:"crash-landing-on-you", title:"Crash Landing on You", path:"float",
    line:"A paragliding accident, a gust of wind, and Yoon Se-ri lands in a tree in North Korea, right on top of Captain Ri.",
    svg:`<svg viewBox="-60 -50 120 130"><path d="M-55 -10 Q0 -50 55 -10 Q40 -18 0 -16 Q-40 -18 -55 -10z" fill="${PAL.sky}"/>
      <path d="M-55 -10 Q0 -50 55 -10" fill="none" stroke="#3f6ea8" stroke-width="2"/>
      ${[-50,-25,0,25,50].map(x=>`<line x1="${x}" y1="${-12-(x===0?4:0)}" x2="0" y2="30" stroke="#3f6ea8" stroke-width=".8"/>`).join("")}
      <g transform="translate(0 22)">${FIG(0,SKIN,HAIR,"#f4f1ea")}</g></svg>` },
  { key:"runner", show:"lovely-runner", title:"Lovely Runner", path:"ground",
    line:"Rain at the bus stop, and Im Sol hands Ryu Sun-jae her yellow umbrella. The beginning of everything.",
    svg:`<svg viewBox="-60 -40 120 110"><path d="M-50 2 Q0 -42 50 2 Q37 -6 25 2 Q12 -6 0 2 Q-12 -6 -25 2 Q-37 -6 -50 2z" fill="#f5c518"/>
      <path d="M-50 2 Q0 -42 50 2" fill="none" stroke="#b8860b" stroke-width="2"/><line x1="0" y1="-20" x2="0" y2="36" stroke="#6b4b10" stroke-width="2.5"/>
      <g transform="translate(0 6)">${FIG(-13,SKIN,HAIR,"#f4f1ea")}${FIG(13,SKIN2,HAIR,"#2c3e66",true)}</g>
      ${[-40,-20,25,45].map((x,i)=>`<line x1="${x}" y1="${-30+i*6}" x2="${x-4}" y2="${-20+i*6}" stroke="#8fb8e8" stroke-width="1.5"/>`).join("")}</svg>` },
  { key:"woo", show:"extraordinary-attorney-woo", title:"Extraordinary Attorney Woo", path:"float",
    line:"Whenever Woo Young-woo cracks a case, a whale comes swimming through her head. Whoosh. 🐋",
    svg:`<svg viewBox="0 0 160 80"><path d="M10 45 Q40 12 95 22 Q135 28 140 45 Q130 60 95 62 Q45 66 10 45z" fill="#3d6f9e"/>
      <path d="M18 47 Q60 62 130 50 Q120 60 95 62 Q45 66 18 47z" fill="#cfe3f3"/><circle cx="118" cy="38" r="2.5" fill="#102033"/>
      <path d="M10 45 L-8 30 L0 46 L-8 60z" fill="#3d6f9e"/><path d="M120 18 q-4 -12 4 -16 M124 18 q4 -12 12 -12" stroke="#8fd0ff" stroke-width="2.5" fill="none" stroke-linecap="round"/></svg>` },
  { key:"star", show:"my-love-from-the-star", title:"My Love from the Star", path:"comet",
    line:"Do Min-joon has been waiting 400 years for his ride home, and then he falls for the loud actress next door ✦",
    svg:`<svg viewBox="0 0 220 40"><defs><linearGradient id="fxTail"><stop offset="0" stop-color="${PAL.goldL}" stop-opacity="0"/><stop offset="1" stop-color="${PAL.goldL}"/></linearGradient></defs>
      <path d="M0 22 L200 18 L200 24z" fill="url(#fxTail)"/><circle cx="204" cy="21" r="7" fill="${PAL.cream}"/><circle cx="204" cy="21" r="12" fill="${PAL.goldL}" opacity=".35"/></svg>` },
  { key:"fencer", show:"twenty-five-twenty-one", title:"Twenty-Five Twenty-One", path:"ground",
    line:"Na Hee-do, sabre up, lunging for the national team. Nothing stops her, not even 1998.",
    svg:`<svg viewBox="-50 -10 110 80"><circle cx="0" cy="12" r="8" fill="#e8e8e8"/><path d="M-6 8 h12 v9 h-12z" fill="#555" opacity=".6"/>
      <path d="M-8 22 q8 -4 16 0 l2 20 h-20z" fill="#f7f7f7"/><path d="M-8 42 l-14 18 M6 42 l12 18" stroke="#f7f7f7" stroke-width="5" stroke-linecap="round"/>
      <path d="M8 26 l18 -6" stroke="#f7f7f7" stroke-width="4" stroke-linecap="round"/><path d="M26 20 L58 8" stroke="#c9c9c9" stroke-width="1.6"/></svg>` },
  { key:"lift", show:"weightlifting-fairy", title:"Weightlifting Fairy Kim Bok-joo", path:"ground",
    line:"Kim Bok-joo, college weightlifter, lifting more than her body weight and still blushing at the swimmer.",
    svg:`<svg viewBox="-60 -30 120 100"><rect x="-55" y="-16" width="110" height="4" fill="#666"/>
      <rect x="-52" y="-26" width="9" height="24" rx="2" fill="#c0263c"/><rect x="43" y="-26" width="9" height="24" rx="2" fill="#c0263c"/>
      <path d="M-6 6 L-12 -12 M6 6 L12 -12" stroke="${SKIN}" stroke-width="4" stroke-linecap="round"/>
      <g transform="translate(0 0)">${FIG(0,SKIN,HAIR,"#c0263c")}</g></svg>` },
  { key:"doll", show:"squid-game", title:"Squid Game", path:"ground",
    line:"Red light, green light. Do. Not. Move.",
    svg:`<svg viewBox="-30 -10 60 80"><circle cx="0" cy="10" r="10" fill="${SKIN}"/><path d="M-10 8 a10 10 0 0 1 20 0 l2 10 -6 -6 -6 4 -6 -4 -6 6z" fill="#1a1a1a"/>
      <circle cx="-4" cy="11" r="1.6" fill="#111"/><circle cx="4" cy="11" r="1.6" fill="#111"/>
      <path d="M-12 22 h24 l4 26 h-32z" fill="#f2a20f"/><rect x="-12" y="22" width="24" height="8" fill="#fff"/>
      <rect x="-8" y="48" width="5" height="16" fill="${SKIN}"/><rect x="3" y="48" width="5" height="16" fill="${SKIN}"/></svg>` },
  { key:"reaper", show:"goblin", title:"Goblin", path:"ground",
    line:"The Grim Reaper in his black hat and coat, the goblin's moody housemate. Don't look him in the eye ☕",
    svg:`<svg viewBox="-30 -20 60 90"><ellipse cx="0" cy="2" rx="16" ry="3" fill="#111"/><path d="M-9 2 q0 -12 9 -12 q9 0 9 12z" fill="#111"/>
      <circle cx="0" cy="10" r="7" fill="#f0d0b8"/><path d="M-10 20 q10 -5 20 0 l4 36 h-28z" fill="#151515"/>
      <rect x="-6" y="56" width="4" height="10" fill="#111"/><rect x="2" y="56" width="4" height="10" fill="#111"/></svg>` },
  { key:"wpanel", show:"w", title:"W", path:"float",
    line:"Kang Chul climbs out of a webtoon and into Oh Yeon-joo's world. Two worlds, one very confused surgeon.",
    svg:`<svg viewBox="-50 -20 100 100"><rect x="-38" y="-14" width="76" height="86" fill="#fffdf6" stroke="#111" stroke-width="3"/>
      <path d="M-38 -14 l10 10 h56 l10 -10" fill="none" stroke="#111" stroke-width="1"/><text x="-30" y="2" font-size="10" font-family="Arial Black" fill="#c0263c">W</text>
      <g transform="translate(10 8)">${FIG(0,SKIN,HAIR,"#1d2a44")}</g><path d="M38 30 l10 -4 M38 40 l12 0 M38 50 l10 4" stroke="#111" stroke-width="2"/></svg>` },
  { key:"butterfly", show:"its-okay-to-not-be-okay", title:"It's Okay to Not Be Okay", path:"float",
    line:"The butterfly that follows Ko Moon-young and Moon Gang-tae: pretty, and a little bit haunting 🦋",
    svg:`<svg viewBox="-30 -25 60 50"><g class="fx-flap" style="transform-origin:0 0"><path d="M0 0 C-10 -24 -30 -20 -24 -4 C-20 6 -8 4 0 0z" fill="#7b5cc7"/>
      <path d="M0 0 C-8 6 -22 14 -14 22 C-8 26 -2 14 0 0z" fill="#a98ee6"/><path d="M0 0 C10 -24 30 -20 24 -4 C20 6 8 4 0 0z" fill="#7b5cc7"/>
      <path d="M0 0 C8 6 22 14 14 22 C8 26 2 14 0 0z" fill="#a98ee6"/></g><rect x="-1.2" y="-8" width="2.4" height="18" rx="1.2" fill="#2a1420"/></svg>` },
  { key:"fox", show:"tale-of-the-nine-tailed", title:"Tale of the Nine-Tailed", path:"ground",
    line:"Lee Yeon, the gumiho with nine tails, guarding the line between this world and the next 🦊",
    svg:`<svg viewBox="-70 -30 130 80">${[0,1,2,3,4,5,6,7,8].map(i=>`<path d="M-20 25 Q${-50-i*2} ${-20+i*6} ${-62+i*3} ${-24+i*8}" stroke="#f3efe6" stroke-width="7" fill="none" stroke-linecap="round" opacity="${.65+i*.04}"/>`).join("")}
      <ellipse cx="0" cy="28" rx="24" ry="11" fill="#f3efe6"/><path d="M20 22 l18 -6 l-4 12z" fill="#f3efe6"/><path d="M28 14 l4 -10 l4 10z M34 14 l4 -9 l3 9z" fill="#f3efe6"/>
      <circle cx="33" cy="20" r="1.5" fill="#c0263c"/><path d="M-14 36 v12 M-4 36 v12 M8 36 v12 M16 36 v12" stroke="#f3efe6" stroke-width="4"/></svg>` }
];
let cameoTimer = null, cameoOut = false;
function scheduleCameo(ms){ clearTimeout(cameoTimer); cameoTimer = setTimeout(cameo, ms || R(28000, 34000)); }
let lastKey = "";
function cameo(force){
  if ((!on || document.hidden || openId || cameoOut) && !force){ scheduleCameo(); return; }
  let c = typeof force==="string" ? CAMEOS.find(x=>x.key===force) : null;
  if (!c){ const pool = CAMEOS.filter(x=>x.key!==lastKey); c = pick(pool); }
  lastKey = c.key;
  const el = document.createElement("button");
  el.type = "button"; el.className = "fx-cameo fx-"+c.path+" fx-k-"+c.key; el.innerHTML = c.svg;
  el.setAttribute("aria-label", c.title+": "+c.line);
  el.title = "Tap me";
  const ltr = Math.random()<.5; if (!ltr) el.classList.add("rtl");
  if (c.path==="float") el.style.top = R(16, 50)+"vh";
  if (c.path==="comet") el.style.top = R(4, 24)+"vh";
  el.style.setProperty("--dur", (c.path==="comet" ? R(4,5.5) : c.path==="float" ? R(24,32) : R(18,24))+"s");
  el.onclick = e=>{ e.stopPropagation(); const r = el.getBoundingClientRect();
    burst(r.left+r.width/2, r.top+r.height/2, ["heart","star","petal"], 46, [PAL.pink,PAL.rose,PAL.gold,PAL.cream], 7);
    caption(c, r); el.classList.add("caught"); };
  document.body.appendChild(el); cameoOut = true;
  el.addEventListener("animationend", ev=>{ if (ev.target===el){ el.remove(); cameoOut = false; scheduleCameo(); } });
}
window.kpCameo = cameo;

/* the little card that says which scene it was — stays until you've read it */
function caption(c, r){
  $$(".fx-cap").forEach(x=>x.remove());
  const s = get(c.show);
  const el = document.createElement("div");
  el.className = "fx-cap"; el.setAttribute("role","status");
  el.innerHTML = `<button type="button" class="fx-cap-x" aria-label="Close">×</button>
    <span class="label">The scene</span><b>${esc(c.title)}</b><p>${esc(c.line)}</p>
    ${s?`<button type="button" class="fx-cap-go">Open ${esc(s.title)} →</button>`:""}`;
  document.body.appendChild(el);
  const w = Math.min(320, innerWidth-24);
  const left = Math.max(12, Math.min(innerWidth-w-12, r.left + r.width/2 - w/2));
  el.style.left = left+"px"; el.style.width = w+"px";
  const h = el.offsetHeight;
  const top = r.top - 14 - h > 10 ? r.top - 14 - h : Math.min(innerHeight - h - 10, r.bottom + 14);
  el.style.top = Math.max(10, top)+"px";
  const close = ()=>{ el.classList.add("out"); setTimeout(()=>el.remove(), 400); };
  el.querySelector(".fx-cap-x").onclick = close;
  const go = el.querySelector(".fx-cap-go"); if (go) go.onclick = ()=>{ close(); window.location.hash = "#/show/"+c.show; };
  let t = setTimeout(close, 9000);
  el.addEventListener("pointerenter", ()=>clearTimeout(t));
  el.addEventListener("pointerleave", ()=>{ t = setTimeout(close, 3000); });
}

/* ── hover a drama: it steps forward, the rest dim, and its story appears ── */
if (fine){
  let hovT = null, hovCard = null, tip = null;
  const hideTip = ()=>{ clearTimeout(hovT); if (tip){ tip.classList.remove("on"); } hovCard = null; };
  document.addEventListener("pointerover", e=>{
    if (!on) return;
    const card = e.target.closest && e.target.closest("#grid > .card[data-id]");
    if (card===hovCard) return;
    hideTip();
    if (!card) return;
    hovCard = card;
    hovT = setTimeout(()=>{
      const s = get(card.dataset.id); if (!s || hovCard!==card) return;
      const story = (s.summary||"").trim();
      if (!tip){ tip = document.createElement("div"); tip.className = "fx-story"; document.body.appendChild(tip); }
      const bits = [s.year, countryName(s.country), (s.network||"").split(",")[0], s.episodes?s.episodes+" eps":""].filter(Boolean).join(" · ");
      const ms = myScore(s);
      tip.innerHTML = `<span class="label">${esc(bits)}</span><b>${esc(s.title)}</b>
        ${genresOf(s).length?`<span class="fx-gen">${genresOf(s).slice(0,4).map(esc).join(" · ")}</span>`:""}
        <p>${story ? esc(story.length>320 ? story.slice(0,story.lastIndexOf(" ",310))+"…" : story) : "<i>No story yet.</i>"}</p>
        ${ms!=null?`<span class="fx-sc">★ ${ms} / 5</span>`:""}`;
      const r = card.getBoundingClientRect(), w = 300;
      const right = r.right + 18 + w < innerWidth;
      tip.style.width = w+"px";
      tip.style.left = (right ? r.right + 18 : Math.max(10, r.left - 18 - w)) + "px";
      tip.style.top = Math.max(10, Math.min(innerHeight - 260, r.top + 10)) + "px";
      tip.classList.toggle("left", !right);
      tip.classList.add("on");
      sparkleAt(r.left + r.width/2, r.top + 14, 8);
    }, 380);
  });
  document.addEventListener("scroll", hideTip, {passive:true});
  document.addEventListener("pointerdown", hideTip, true);
}

/* a hello on arrival: petals spill out of the crest, then drift slowly down the whole screen */
function welcome(){
  const crest = $(".crest");
  const r = crest ? crest.getBoundingClientRect() : {left:W/2, top:40, width:0, height:0, bottom:60};
  if (r.bottom > 0) for (let i=0;i<34;i++) setTimeout(()=>add({k:pick(["petal","petal","spark"]), x:r.left+r.width/2+R(-30,30), y:r.top+r.height/2,
    vx:R(-2.6,2.6), vy:R(-3,-.8), g:.018, sway:R(.4,1), s:R(7,12), max:R(320,460), drag:.996,
    c:pick([PAL.rose,PAL.blush,PAL.pink,PAL.goldL])}), i*55);
  for (let i=0;i<70;i++) setTimeout(()=>add({k:pick(["petal","petal","petal","heart"]), x:R(-20,W+20), y:R(-60,-10),
    vx:R(-.4,.4), vy:R(.5,1.2), g:.004, sway:R(.6,1.6), s:R(8,15), max:R(620,900), drag:1,
    c:pick([PAL.pink,PAL.rose,PAL.blush,"#fbc4d2",PAL.rose])}), 300 + i*95);
}

/* ── secret words (type them anywhere that isn't a text box) ──── */
let typed = "";
const SECRETS = {
  saranghae: ()=>{ for (let i=0;i<5;i++) setTimeout(()=>burst(R(W*.1,W*.9), R(H*.2,H*.8), ["heart"], 30, [PAL.pink,PAL.rose,"#ff3d6e"], 8), i*200);
    floatText("사랑해 ♡", W/2, H/2, PAL.pink, 46); },
  fighting: ()=>{ floatText("화이팅!!", W/2, H/2, PAL.gold, 54); burst(W/2, H/2, ["conf","star"], 90, [PAL.gold,PAL.pink,PAL.sky,PAL.cream], 11); },
  daebak: ()=>{ fireworks(); floatText("대박!", W/2, H*.4, PAL.goldL, 60); },
  oppa: ()=>{ cameoOut = false; cameo("runner"); floatText("오빠~", W/2, H/2, PAL.rose, 40); },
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
