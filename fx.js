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
let lastT = 0;
function tick(t){
  /* time-based, so a busy moment on the page doesn't freeze the petals mid-air */
  const dt = lastT ? Math.min(3, (t-lastT)/16.67) : 1; lastT = t;
  cx.clearRect(0,0,W,H);
  parts = parts.filter(p=>p.life < p.max);
  parts.forEach(p=>{
    p.life += dt; const dr = Math.pow(p.drag, dt);
    p.vx *= dr; p.vy = p.vy*dr + p.g*dt;
    p.x += (p.vx + (p.sway ? Math.sin(p.life/18 + p.ph)*p.sway : 0))*dt; p.y += p.vy*dt; p.rot += p.vr*dt;
    const t = p.life/p.max, fade = t>.7 ? 1-(t-.7)/.3 : Math.min(1, p.life/6);
    cx.save(); cx.globalAlpha = fade*p.a; cx.translate(p.x,p.y); cx.rotate(p.rot);
    draw[p.k](p);
    cx.restore();
  });
  if (parts.length) requestAnimationFrame(tick); else { running = false; lastT = 0; cx.clearRect(0,0,W,H); }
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
  spark(p){ cx.fillStyle = p.c; cx.globalAlpha *= .35; cx.beginPath(); cx.arc(0,0,p.s*.8,0,6.28); cx.fill();
    cx.globalAlpha /= .35; cx.beginPath(); cx.arc(0,0,p.s*.35,0,6.28); cx.fill();
    cx.fillRect(-p.s,-.6,p.s*2,1.2); cx.fillRect(-.6,-p.s,1.2,p.s*2); },
  conf(p){ cx.fillStyle = p.c; cx.fillRect(-p.s/2,-p.s/4,p.s,p.s/2); },
  dot(p){ cx.fillStyle = p.c; cx.beginPath(); cx.arc(0,0,p.s/3,0,6.28); cx.fill(); },
  text(p){ cx.fillStyle = p.c; cx.font = `700 ${p.s}px "Cinzel","Cormorant Garamond",serif`;
    cx.textAlign = "center"; cx.textBaseline = "middle"; cx.fillStyle = "#0005"; cx.fillText(p.t,1.5,2); cx.fillStyle = p.c; cx.fillText(p.t,0,0); }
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
  setTimeout(addToggle, 500); whenCalm(()=>{ if (on) welcome(); }); scheduleCameo(7000);  return r; };
/* wait for posters to load and the page to go quiet before the petals start */
function whenCalm(fn){
  const go = ()=> ("requestIdleCallback" in window) ? requestIdleCallback(()=>setTimeout(fn, 150), {timeout:2000}) : setTimeout(fn, 800);
  if (document.readyState==="complete") setTimeout(go, 600); else addEventListener("load", ()=>setTimeout(go, 600), {once:true});
}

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
  ,
  /* ── more scenes ── */
  { key:"dots", show:"descendants-of-the-sun", title:"Descendants of the Sun", path:"ground",
    line:"Captain Yoo Si-jin, special forces, salutes his way into Dr. Kang Mo-yeon's heart. Big Boss, reporting.",
    svg:`<svg viewBox="-40 -10 80 80"><g>${FIG(0,SKIN,HAIR,"#5b6b3a")}</g><rect x="-8" y="0" width="16" height="6" rx="2" fill="#4a5a30"/>
      <path d="M7 26 L16 12 L12 6" stroke="${SKIN}" stroke-width="4" fill="none" stroke-linecap="round"/><circle cx="-3" cy="30" r="1.6" fill="#e9c46a"/></svg>` },
  { key:"queen", show:"queen-of-tears", title:"Queen of Tears", path:"float",
    line:"Hong Hae-in, queen of the Queens department stores, and a marriage that falls apart before it falls back in love 👑",
    svg:`<svg viewBox="-40 -40 80 80"><path d="M-30 10 L-30 -16 L-15 -2 L0 -24 L15 -2 L30 -16 L30 10z" fill="#e9c46a" stroke="#b8860b" stroke-width="2"/>
      <circle cx="0" cy="-24" r="4" fill="#e2557f"/><circle cx="-30" cy="-16" r="3" fill="#8fb8e8"/><circle cx="30" cy="-16" r="3" fill="#8fb8e8"/>
      <rect x="-30" y="6" width="60" height="7" fill="#b8860b"/><path d="M4 22 q-5 8 0 12 q5 -4 0 -12z" fill="#8fd0ff"/></svg>` },
  { key:"proposal", show:"business-proposal", title:"Business Proposal", path:"ground",
    line:"Shin Ha-ri shows up to a blind date in disguise, pretending to be her friend. The date? Her own CEO, Kang Tae-moo.",
    svg:`<svg viewBox="-40 -14 80 80">${FIG(0,SKIN,"#7a2c1c","#c0263c")}<path d="M-12 7 a12 12 0 0 1 24 0 l2 14 h-28z" fill="#7a2c1c"/>
      <circle cx="0" cy="14" r="7" fill="${SKIN}"/><rect x="-8" y="11" width="7" height="5" rx="2" fill="#111"/><rect x="1" y="11" width="7" height="5" rx="2" fill="#111"/>
      <path d="M-3 19 q3 2 6 0" stroke="#c0263c" stroke-width="2" fill="none"/></svg>` },
  { key:"chacha", show:"hometown-cha-cha-cha", title:"Hometown Cha-Cha-Cha", path:"ground",
    line:"Chief Hong, the seaside village of Gongjin's fix-anything guy, meets the city dentist who just moved in 🌊",
    svg:`<svg viewBox="-50 -14 100 84">${FIG(0,SKIN2,HAIR,"#f4f1ea")}<rect x="12" y="38" width="22" height="14" rx="2" fill="#c0263c"/><path d="M17 38 v-4 h12 v4" stroke="#7a1525" stroke-width="2" fill="none"/>
      <path d="M-50 64 q12 -8 25 0 t25 0 t25 0 t25 0" stroke="#8fb8e8" stroke-width="3" fill="none"/></svg>` },
  { key:"penthouse", show:"the-penthouse", title:"The Penthouse: War in Life", path:"float",
    line:"Hera Palace: the 100-floor tower where the richest families in Seoul scheme, scream and slap their way through three seasons.",
    svg:`<svg viewBox="-30 -50 60 110"><rect x="-16" y="-40" width="32" height="98" fill="#2a1a33"/><path d="M-16 -40 L0 -50 L16 -40z" fill="#e9c46a"/>
      ${Array.from({length:12}).map((_,i)=>`<rect x="-11" y="${-34+i*8}" width="6" height="4" fill="${i%3?'#f6e3a8':'#e2557f'}"/><rect x="5" y="${-34+i*8}" width="6" height="4" fill="${i%4?'#f6e3a8':'#6b4b8a'}"/>`).join("")}</svg>` },
  { key:"gold", show:"vincenzo", title:"Vincenzo", path:"ground",
    line:"Mafia consigliere Vincenzo Cassano flies to Seoul for the tons of gold hidden under Geumga Plaza, and stays for the neighbours.",
    svg:`<svg viewBox="-50 -10 100 80">${FIG(-14,SKIN,"#120a08","#1b1b1b")}<path d="M-17 23 l3 6 l3 -6" fill="#c0263c"/>
      ${[[6,52],[22,52],[38,52],[14,44],[30,44],[22,36]].map(([x,y])=>`<path d="M${x-7} ${y+8} l3 -8 h8 l3 8z" fill="#e9c46a" stroke="#b8860b"/>`).join("")}</svg>` },
  { key:"snowdrop", show:"snowdrop", title:"Snowdrop", path:"float",
    line:"Seoul, 1987. A student finds a man bleeding in her dorm and hides him. Small white flowers, very big trouble.",
    svg:`<svg viewBox="-30 -40 60 80"><path d="M0 36 Q4 4 -2 -16" stroke="#4f7a3a" stroke-width="2.5" fill="none"/>
      <path d="M-2 -16 q-12 6 -10 20 q6 -6 10 -10 q4 4 10 10 q2 -14 -10 -20z" fill="#fbfbf6" stroke="#cfd8c4"/><circle cx="-2" cy="-17" r="3" fill="#8fbf6a"/>
      ${[-20,14,22,-14].map((x,i)=>`<circle cx="${x}" cy="${-30+i*14}" r="2" fill="#fff"/>`).join("")}</svg>` },
  { key:"orchid", show:"little-women", title:"Little Women", path:"float",
    line:"Three poor sisters, 70 billion won that isn't theirs, and a blue orchid that turns up wherever someone dies.",
    svg:`<svg viewBox="-36 -36 72 72">${[0,72,144,216,288].map(a=>`<ellipse cx="0" cy="-15" rx="9" ry="16" fill="#3f6fd1" transform="rotate(${a})" opacity=".92"/>`).join("")}
      <circle r="7" fill="#c9d8ff"/><circle r="3" fill="#e9c46a"/></svg>` },
  { key:"baduk", show:"the-glory", title:"The Glory", path:"ground",
    line:"Moon Dong-eun waits eighteen years, then learns baduk to get close to her bully's husband. Every stone is a move in her revenge.",
    svg:`<svg viewBox="-60 -10 120 70"><rect x="-50" y="18" width="100" height="40" fill="#d9a35b"/>${[0,1,2,3,4].map(i=>`<line x1="${-45+i*22}" y1="20" x2="${-45+i*22}" y2="56" stroke="#7a4b1c"/>`).join("")}
      ${[0,1].map(i=>`<line x1="-48" y1="${28+i*18}" x2="48" y2="${28+i*18}" stroke="#7a4b1c"/>`).join("")}
      <circle cx="-23" cy="28" r="7" fill="#111"/><circle cx="-1" cy="46" r="7" fill="#fafafa" stroke="#bbb"/><circle cx="21" cy="28" r="7" fill="#111"/><circle cx="0" cy="2" r="7" fill="#fafafa" stroke="#bbb"/></svg>` },
  { key:"cross", show:"my-demon", title:"My Demon", path:"ground",
    line:"Demon Jung Koo-won wakes up powerless, and his powers have turned up as a cross tattoo on Do Do-hee's wrist. Awkward.",
    svg:`<svg viewBox="-50 -14 100 80">${FIG(-14,SKIN,HAIR,"#111")}<circle cx="-17" cy="14" r="1.4" fill="#e2263c"/><circle cx="-11" cy="14" r="1.4" fill="#e2263c"/>
      ${FIG(16,SKIN2,HAIR,"#f4f1ea",true)}<path d="M2 30 h10 M7 25 v10" stroke="#c0263c" stroke-width="3"/></svg>` },
  { key:"phone", show:"when-the-phone-rings", title:"When the Phone Rings", path:"float",
    line:"One ransom call, and a cold marriage of convenience starts to thaw. Pick up. 📞",
    svg:`<svg viewBox="-36 -40 72 80"><rect x="-16" y="-26" width="32" height="56" rx="6" fill="#1b1b1b"/><rect x="-12" y="-20" width="24" height="40" rx="2" fill="#8fb8e8"/>
      <path d="M-26 -18 q-8 10 0 20 M-32 -24 q-12 16 0 32 M26 -18 q8 10 0 20 M32 -24 q12 16 0 32" stroke="#e2557f" stroke-width="2.5" fill="none" stroke-linecap="round"/>
      <path d="M-6 -6 q6 -4 12 0 l-2 4 h-8z" fill="#fff"/></svg>` },
  { key:"chef", show:"bon-appetit-your-majesty", title:"Bon Appétit, Your Majesty", path:"ground",
    line:"Chef Yeon Ji-yeong slips back to Joseon and ends up cooking for a tyrant king with a very picky palate 🍳",
    svg:`<svg viewBox="-50 -24 100 90">${FIG(0,SKIN,HAIR,"#fafafa")}<path d="M-9 4 q-4 -12 4 -14 q4 -8 10 0 q8 2 4 14z" fill="#fff" stroke="#ddd"/>
      <path d="M10 30 l22 -8" stroke="#333" stroke-width="3" stroke-linecap="round"/><ellipse cx="38" cy="20" rx="12" ry="4" fill="#333"/>
      <circle cx="36" cy="10" r="3" fill="#f2c14e"/><circle cx="41" cy="4" r="2" fill="#e2557f"/></svg>` },
  { key:"undercover", show:"undercover-high-school", title:"Undercover High School", path:"ground",
    line:"An NIS agent goes back to high school, uniform, backpack and all, to find a missing royal treasure.",
    svg:`<svg viewBox="-40 -10 80 80">${FIG(0,SKIN,HAIR,"#1d2a44")}<path d="M-3 24 l3 10 l3 -10" fill="#c0263c"/><rect x="-9" y="11" width="18" height="5" rx="2" fill="#111"/>
      <rect x="-18" y="26" width="8" height="14" rx="3" fill="#6b1d34"/></svg>` },
  { key:"mermaid", show:"legend-of-the-blue-sea", title:"The Legend of the Blue Sea", path:"float",
    line:"A mermaid follows a charming con man all the way from the sea to Seoul 🧜‍♀️",
    svg:`<svg viewBox="-60 -30 120 70"><circle cx="-34" cy="-4" r="8" fill="${SKIN}"/><path d="M-42 -8 q-6 20 6 24 q-14 -12 -6 -24z" fill="#e2a24a"/>
      <path d="M-28 4 Q0 -6 26 8 Q12 18 -26 14z" fill="#3aa39a"/><path d="M26 8 L46 -6 L40 10 L48 24z" fill="#2c8a83"/>
      <path d="M-30 6 q6 -4 12 -2" stroke="#f6e3a8" stroke-width="2" fill="none"/></svg>` },
  { key:"robot", show:"im-not-a-robot", title:"I'm Not a Robot", path:"ground",
    line:"Kim Kang-ah has to pretend to be a robot for a lonely tech heir who's allergic to people. Beep boop, heart racing.",
    svg:`<svg viewBox="-30 -20 60 86"><rect x="-10" y="-6" width="20" height="18" rx="4" fill="#d8dde3" stroke="#8a929c"/><circle cx="-4" cy="3" r="2" fill="#3fa9f5"/><circle cx="4" cy="3" r="2" fill="#3fa9f5"/>
      <line x1="0" y1="-6" x2="0" y2="-14" stroke="#8a929c" stroke-width="2"/><circle cx="0" cy="-15" r="2.5" fill="#e2557f"/>
      <rect x="-12" y="14" width="24" height="26" rx="3" fill="#c3cad2"/><path d="M-4 24 q4 -5 8 0 q-4 6 -4 6 q0 0 -4 -6z" fill="#e2557f"/>
      <rect x="-9" y="40" width="6" height="18" fill="#8a929c"/><rect x="3" y="40" width="6" height="18" fill="#8a929c"/></svg>` },
  { key:"odyssey", show:"a-korean-odyssey", title:"A Korean Odyssey", path:"float",
    line:"Son Oh-gong, the Monkey King, rides his cloud through modern Seoul, bound to the one girl who can see spirits ☁",
    svg:`<svg viewBox="-50 -30 100 80">${FIG(0,SKIN,HAIR,"#c0263c")}<path d="M-14 -2 q14 -8 28 0" stroke="#e9c46a" stroke-width="3" fill="none"/>
      <path d="M-44 56 q-6 -16 12 -14 q4 -14 20 -8 q10 -12 24 -2 q16 -4 18 12 q14 2 6 14z" fill="#fff6e6" stroke="#e9c46a"/></svg>` },
  { key:"alhambra", show:"memories-of-the-alhambra", title:"Memories of the Alhambra", path:"ground",
    line:"An AR game in Granada, where the swords are holograms and the duels with Emma's knight are very real.",
    svg:`<svg viewBox="-50 -16 100 86"><g opacity=".9">${FIG(0,"#c8d6e6","#6d7f99","#8fa6c4")}</g><rect x="-9" y="2" width="18" height="12" rx="3" fill="#6d7f99"/>
      <path d="M12 34 L44 -2" stroke="#9fe2ff" stroke-width="3"/><path d="M8 38 l8 -8" stroke="#e9c46a" stroke-width="4"/>
      <path d="M-44 -8 h10 M-44 -8 v10 M44 64 h-10 M44 64 v-10" stroke="#3fa9f5" stroke-width="2"/></svg>` },
  { key:"alarm", show:"love-alarm", title:"Love Alarm", path:"float",
    line:"An app that rings when someone within 10 metres likes you. Kim Jo-jo's phone is about to go off 💗",
    svg:`<svg viewBox="-40 -40 80 80"><circle r="26" fill="#ffe1ea" stroke="#e2557f" stroke-width="3"/>
      <path d="M0 10 C-4 4 -16 0 -12 -10 C-8 -18 0 -12 0 -8 C0 -12 8 -18 12 -10 C16 0 4 4 0 10z" fill="#e2557f"/>
      <circle r="34" fill="none" stroke="#e2557f" stroke-width="1.5" opacity=".5"/><circle r="40" fill="none" stroke="#e2557f" stroke-width="1" opacity=".3"/></svg>` },
  { key:"rooftop", show:"rooftop-prince", title:"Rooftop Prince", path:"ground",
    line:"Crown Prince Lee Gak and his three loyal (useless) retainers fall 300 years into a modern Seoul rooftop flat.",
    svg:`<svg viewBox="-50 -20 100 86">${FIG(0,SKIN,HAIR,"#c0263c")}<path d="M-10 6 q10 -18 20 0z" fill="#111"/><rect x="-6" y="-6" width="12" height="6" fill="#111"/>
      <circle cx="0" cy="30" r="3" fill="#e9c46a"/><rect x="-50" y="60" width="100" height="6" fill="#7a5a3a"/></svg>` },
  { key:"dreamhigh", show:"dream-high", title:"Dream High", path:"ground",
    line:"Kirin Art School, where everyone's training to be a star. Sing it with your whole chest 🎤",
    svg:`<svg viewBox="-50 -20 100 86">${FIG(0,SKIN,HAIR,"#6b4b8a")}<path d="M8 26 l12 -16" stroke="#333" stroke-width="3"/><circle cx="21" cy="8" r="5" fill="#555"/>
      <text x="-34" y="0" font-size="16" fill="#e2557f">♪</text><text x="28" y="-6" font-size="14" fill="#e9c46a">♫</text><text x="-22" y="-14" font-size="12" fill="#8fb8e8">♪</text></svg>` },
  { key:"cells", show:"yumis-cells", title:"Yumi's Cells", path:"float",
    line:"Inside Yumi's head, the Love Cell, Hungry Cell and friends hold an emergency meeting about Woong 💛",
    svg:`<svg viewBox="-50 -30 100 60">${[[-28,"#ff8fb1"],[0,"#ffd166"],[28,"#8fd0ff"]].map(([x,c])=>`<g transform="translate(${x} 0)"><ellipse cx="0" cy="6" rx="12" ry="14" fill="${c}"/>
      <circle cx="-4" cy="2" r="2" fill="#2a1420"/><circle cx="4" cy="2" r="2" fill="#2a1420"/><path d="M-3 9 q3 3 6 0" stroke="#2a1420" stroke-width="1.5" fill="none"/></g>`).join("")}
      <path d="M-28 -12 q-2 -8 4 -10" stroke="#ff8fb1" stroke-width="2" fill="none"/><text x="-32" y="-14" font-size="8" fill="#e2557f">♥</text></svg>` },
  { key:"summer", show:"our-beloved-summer", title:"Our Beloved Summer", path:"ground",
    line:"A high-school documentary goes viral, so the exes who hated each other on camera have to film a sequel 🎥",
    svg:`<svg viewBox="-40 -10 90 80"><rect x="-26" y="16" width="38" height="26" rx="4" fill="#333"/><circle cx="-7" cy="29" r="9" fill="#111" stroke="#666" stroke-width="2"/>
      <path d="M12 22 l16 -8 v30 l-16 -8z" fill="#444"/><circle cx="-20" cy="20" r="2" fill="#e2263c"/><path d="M-12 42 l-8 22 M-2 42 l0 22 M6 42 l8 22" stroke="#555" stroke-width="2.5"/></svg>` },
  { key:"hotel", show:"king-the-land", title:"King the Land", path:"ground",
    line:"Cheon Sa-rang, the hotel employee with the brightest smile, and the heir who can't stand fake smiles 🏨",
    svg:`<svg viewBox="-40 -14 80 84">${FIG(0,SKIN,HAIR,"#6b1d34")}<rect x="-7" y="22" width="14" height="3" fill="#e9c46a"/>
      <path d="M-4 18 q4 3 8 0" stroke="#c0263c" stroke-width="1.6" fill="none"/><text x="14" y="10" font-size="12" fill="#e9c46a">✦</text></svg>` },
  { key:"rewind", show:"marry-my-husband", title:"Marry My Husband", path:"float",
    line:"Kang Ji-won wakes up ten years in the past and decides her cheating husband and best friend deserve each other ⏪",
    svg:`<svg viewBox="-40 -40 80 80"><circle r="28" fill="#fff6e6" stroke="#6b1d34" stroke-width="3"/>${Array.from({length:12}).map((_,i)=>`<line x1="0" y1="-24" x2="0" y2="-20" stroke="#6b1d34" stroke-width="2" transform="rotate(${i*30})"/>`).join("")}
      <line x1="0" y1="0" x2="0" y2="-16" stroke="#6b1d34" stroke-width="3" class="fx-rewind"/><line x1="0" y1="0" x2="11" y2="5" stroke="#c0263c" stroke-width="2"/>
      <path d="M-34 -8 a34 34 0 0 1 12 -24" stroke="#e2557f" stroke-width="3" fill="none"/><path d="M-26 -34 l4 2 l-1 5" stroke="#e2557f" stroke-width="3" fill="none"/></svg>` },
  { key:"judge", show:"the-judge-from-hell", title:"The Judge from Hell", path:"ground",
    line:"A demon from hell takes over a judge's body and starts handing out very final verdicts ⚖",
    svg:`<svg viewBox="-50 -20 100 86">${FIG(0,SKIN,"#120a08","#111")}<path d="M-8 2 l-4 -10 l7 6 M8 2 l4 -10 l-7 6" fill="#c0263c" stroke="#c0263c" stroke-width="2"/>
      <rect x="16" y="22" width="16" height="7" rx="2" fill="#7a4b1c" transform="rotate(-30 24 25)"/><path d="M14 34 l10 -6" stroke="#7a4b1c" stroke-width="3"/></svg>` },
  { key:"noodles", show:"the-uncanny-counter", title:"The Uncanny Counter", path:"float",
    line:"By day they run a noodle shop. By night they're Counters, hunting evil spirits that escaped the afterlife 🍜",
    svg:`<svg viewBox="-40 -40 80 80"><path d="M-28 0 h56 q-4 26 -28 26 q-24 0 -28 -26z" fill="#c0263c"/><path d="M-28 0 h56" stroke="#7a1525" stroke-width="3"/>
      <path d="M-16 0 q4 -14 0 -22 M-4 0 q4 -14 0 -26 M8 0 q4 -14 0 -22" stroke="#f6e3a8" stroke-width="3" fill="none"/>
      <path d="M14 -30 l12 26 M20 -32 l12 26" stroke="#7a4b1c" stroke-width="2.5"/></svg>` },
  { key:"celebrity", show:"celebrity", title:"Celebrity", path:"float",
    line:"Seo A-ri goes from door-to-door saleswoman to top influencer, and learns what the likes really cost ❤",
    svg:`<svg viewBox="-40 -40 80 80"><rect x="-16" y="-28" width="32" height="56" rx="6" fill="#fff" stroke="#ddd"/>
      <path d="M0 6 C-4 0 -14 -2 -10 -10 C-7 -16 0 -11 0 -8 C0 -11 7 -16 10 -10 C14 -2 4 0 0 6z" fill="#e2557f"/>
      <text x="-10" y="22" font-size="9" fill="#333">999+</text><text x="18" y="-20" font-size="12" fill="#e2557f">♥</text><text x="-30" y="-6" font-size="10" fill="#e2557f">♥</text></svg>` },
  { key:"sunshine", show:"daily-dose-of-sunshine", title:"Daily Dose of Sunshine", path:"float",
    line:"Nurse Jung Da-eun moves to the psychiatric ward and learns that bright days come back, a little at a time ☀",
    svg:`<svg viewBox="-40 -40 80 80"><circle r="16" fill="#ffd166"/>${Array.from({length:10}).map((_,i)=>`<line x1="0" y1="-22" x2="0" y2="-30" stroke="#ffb703" stroke-width="3" stroke-linecap="round" transform="rotate(${i*36})"/>`).join("")}
      <circle cx="-5" cy="-2" r="2" fill="#7a4b1c"/><circle cx="5" cy="-2" r="2" fill="#7a4b1c"/><path d="M-6 5 q6 5 12 0" stroke="#7a4b1c" stroke-width="2" fill="none"/>
      <path d="M-8 -14 h16 v-6 h-16z" fill="#fff"/><path d="M-2 -19 h4 v4 h-4z" fill="#e2263c"/></svg>` }
];
let cameoTimer = null, cameoOut = false, cameoEl = null;
function scheduleCameo(ms){ if (window.kpMomentsReady) return; clearTimeout(cameoTimer); cameoTimer = setTimeout(cameo, ms || R(27000, 33000)); }
function retire(el){ if (!el) return; el.remove(); if (cameoEl===el){ cameoEl = null; cameoOut = false; scheduleCameo(); } }
let lastKey = "";
function stillOf(c){
  const s = get(c.show); if (!s) return "";
  if (Array.isArray(s.stills) && s.stills.length) return pick(s.stills);
  return mediaSrc(s.poster) || "";
}
function cameo(force){
  if ((!on || document.hidden || cameoOut) && !force){ scheduleCameo(); return; }
  if (force && cameoEl) retire(cameoEl);
  let c = typeof force==="string" ? CAMEOS.find(x=>x.key===force) : null;
  if (!c){ const pool = CAMEOS.filter(x=>x.key!==lastKey && get(x.show)); c = pick(pool.length?pool:CAMEOS); }
  lastKey = c.key;
  const img = stillOf(c);
  const el = document.createElement("button");
  el.type = "button";
  el.setAttribute("aria-label", c.title+": "+c.line);
  const ltr = Math.random()<.5;
  if (img){
    el.className = "fx-cameo fx-pol"+(ltr?"":" rtl");
    el.innerHTML = `<span class="pol"><span class="pol-img"><img src="${esc(img)}" alt="" loading="eager" onerror="this.closest('.pol-img').classList.add('noimg')"></span>
      <span class="pol-sticker">${c.svg}</span><span class="pol-t">${esc(c.title)}</span></span>`;
    el.style.top = R(12, 58)+"vh";
    el.style.setProperty("--tilt", R(-9, 9).toFixed(1)+"deg");
    el.style.setProperty("--dur", R(26, 32)+"s");
  } else {
    el.className = "fx-cameo fx-"+c.path+" fx-k-"+c.key+(ltr?"":" rtl");
    el.innerHTML = c.svg;
    if (c.path==="float") el.style.top = R(16, 50)+"vh";
    if (c.path==="comet") el.style.top = R(4, 24)+"vh";
    el.style.setProperty("--dur", (c.path==="comet" ? R(5,6.5) : c.path==="float" ? R(24,32) : R(18,24))+"s");
  }
  el.title = "Tap me";
  el.onclick = e=>{ e.preventDefault(); e.stopPropagation();
    const r = el.getBoundingClientRect();
    burst(r.left+r.width/2, r.top+r.height/2, ["heart","star","petal"], 46, [PAL.pink,PAL.rose,PAL.gold,PAL.cream], 7);
    caption(c, r, img); el.classList.add("caught"); setTimeout(()=>retire(el), 450); };
  /* a press anywhere on it freezes it first, so it's easy to catch */
  el.addEventListener("pointerdown", e=>{ e.stopPropagation(); el.classList.add("held"); });
  document.body.appendChild(el); cameoOut = true; cameoEl = el;
  el.addEventListener("animationend", ev=>{ if (ev.target===el) retire(el); });
  const secs = parseFloat(el.style.getPropertyValue("--dur")) || 30;
  setTimeout(()=>{ if (el.isConnected && !el.matches(":hover")) retire(el); }, (secs+3)*1000);
}
window.kpCameo = cameo;
/* hearts and stars for the drama moments */
window.kpBurstAt = (x, y, big)=>burst(x, y, ["heart","star","petal"], big?46:22, [PAL.pink,PAL.rose,PAL.gold,PAL.cream], big?7:4);

/* little notes rising off the record while a song plays */
setInterval(()=>{
  const v = document.querySelector("#radio.on.playing .vinyl"); if (!v || !on || document.hidden) return;
  const r = v.getBoundingClientRect();
  add({k:"text", t:pick(["♪","♫","♩","♬"]), x:r.left+r.width/2+R(-10,10), y:r.top, vx:R(-.6,.6), vy:R(-1.4,-.8), g:-.004,
    sway:R(.3,.8), s:R(14,22), max:R(90,130), drag:1, vr:0, rot:0, c:pick([PAL.goldL,PAL.rose,PAL.pink,PAL.cream])});
}, 900);

/* real stills: Didi's browser asks TMDB once for a few scene images per show and
   saves them with the journal, so everyone sees actual frames from the dramas */
async function gatherStills(){
  if (!(gh && gh.token)) return;
  let key = ""; try { key = (JSON.parse(localStorage.getItem("kpoint.keys")||"{}")||{}).tmdb || ""; } catch(e){}
  if (!key || (window.kpMode && window.kpMode()!=="didi")) return;
  const todo = [...new Set(CAMEOS.map(c=>c.show))].map(get).filter(s=>s && s.tmdbId && !Array.isArray(s.stills));
  let changed = 0;
  for (const s of todo){
    try {
      const kind = isFilm(s) ? "movie" : "tv";
      const r = await fetch(`https://api.themoviedb.org/3/${kind}/${s.tmdbId}/images?api_key=${encodeURIComponent(key)}&include_image_language=null,ko,en`);
      if (!r.ok) continue;
      const j = await r.json();
      const bd = (j.backdrops||[]).slice().sort((a,b)=>((a.iso_639_1?1:0)-(b.iso_639_1?1:0)) || (b.vote_average-a.vote_average));
      s.stills = bd.slice(0,6).map(b=>"https://image.tmdb.org/t/p/w780"+b.file_path);
      changed++;
    } catch(e){}
    await new Promise(r=>setTimeout(r, 260));
  }
  if (changed) markDirty();
}

/* the little card that says which scene it was — stays until you've read it */
function caption(c, r, img){
  $$(".fx-cap").forEach(x=>x.remove());
  const s = get(c.show);
  const el = document.createElement("div");
  el.className = "fx-cap"; el.setAttribute("role","status");
  el.innerHTML = `<button type="button" class="fx-cap-x" aria-label="Close">×</button>
    ${img?`<img class="fx-cap-img" src="${esc(img)}" alt="">`:""}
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
  let t = setTimeout(close, 12000);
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
  oppa: ()=>{ if (window.kpMoment) window.kpMoment("lovely-runner"); floatText("오빠~", W/2, H/2, PAL.rose, 40); },
  aigoo: ()=>{ petalRain(60); floatText("아이고…", W/2, H/2, PAL.cream, 40); },
  kdrama: ()=>{ if (window.kpMomentParade) window.kpMomentParade(); }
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
