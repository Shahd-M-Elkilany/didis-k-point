/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — little drama moments
   On the little stage above the footer, two tiny original figures walk in from either side,
   meet in the middle and play out a famous K-drama moment with its props.
   No title anywhere: tap the moment to find out which drama it is.
   (The figures are generic and original; the scene is told by its props.)
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const SK = ["#f6d2b6","#efc3a1","#f3cdb0"], INK = "#2a1420";
const HAIR = { short:"#24160f", long:"#3a2418", brown:"#6a3d22", black:"#151010" };

/* one chibi figure: big head, tiny body. opts: hair style, colors, extras */
function chibi(o){
  o = Object.assign({skin:SK[0], hair:"short", hc:HAIR.short, top:"#f4f1ea", bottom:"#3a2b4a", flip:false, extra:"", hat:"", blush:true}, o);
  const hairPath = {
    short:`<path d="M-15 -2 Q-16 -20 0 -21 Q16 -20 15 -2 Q10 -12 0 -12 Q-9 -12 -15 -2z" fill="${o.hc}"/>`,
    long:`<path d="M-16 0 Q-17 -21 0 -22 Q17 -21 16 0 L17 18 Q12 12 12 4 Q8 -10 0 -11 Q-8 -10 -12 4 Q-12 12 -17 18z" fill="${o.hc}"/>`,
    bob:`<path d="M-16 4 Q-17 -21 0 -22 Q17 -21 16 4 Q12 6 12 -2 Q8 -11 0 -11 Q-8 -11 -12 -2 Q-12 6 -16 4z" fill="${o.hc}"/>`,
    bun:`<circle cx="0" cy="-24" r="7" fill="${o.hc}"/><path d="M-15 -2 Q-16 -20 0 -21 Q16 -20 15 -2 Q9 -13 0 -13 Q-9 -13 -15 -2z" fill="${o.hc}"/>`,
    pony:`<path d="M-15 -2 Q-16 -20 0 -21 Q16 -20 15 -2 Q9 -13 0 -13 Q-9 -13 -15 -2z" fill="${o.hc}"/><path d="M13 -14 q12 4 8 20 q-4 -10 -10 -12z" fill="${o.hc}"/>`
  }[o.hair];
  return `<g class="chibi" transform="${o.flip?"scale(-1 1)":""}">
    <g class="chibi-legs"><rect x="-6" y="28" width="5" height="11" rx="2" fill="${o.bottom}"/><rect x="1" y="28" width="5" height="11" rx="2" fill="${o.bottom}"/></g>
    <path d="M-11 12 Q0 6 11 12 L13 30 H-13z" fill="${o.top}"/>
    ${o.extra}
    <circle cx="0" cy="-6" r="15" fill="${o.skin}"/>
    ${hairPath}
    <circle cx="-5" cy="-4" r="1.8" fill="${INK}"/><circle cx="5" cy="-4" r="1.8" fill="${INK}"/>
    ${o.blush?`<ellipse cx="-9" cy="1" rx="3" ry="1.8" fill="#ff9fb4" opacity=".7"/><ellipse cx="9" cy="1" rx="3" ry="1.8" fill="#ff9fb4" opacity=".7"/>`:""}
    <path d="M-2 4 q2 2 4 0" stroke="${INK}" stroke-width="1.3" fill="none" stroke-linecap="round"/>
    ${o.hat}
  </g>`;
}
const heart = (x,y,s,c)=>`<path transform="translate(${x} ${y}) scale(${s})" d="M0 4 C-2 0 -8 -1 -8 3 C-8 7 -3 9 0 12 C3 9 8 7 8 3 C8 -1 2 0 0 4z" fill="${c||"#e2557f"}"/>`;
const rain = n=>Array.from({length:n}).map((_,i)=>`<line class="mo-rain" style="animation-delay:${(i%7)*.13}s" x1="${-110+i*16}" y1="-70" x2="${-114+i*16}" y2="-58" stroke="#8fb8e8" stroke-width="1.6" stroke-linecap="round"/>`).join("");
const snow = n=>Array.from({length:n}).map((_,i)=>`<circle class="mo-snow" style="animation-delay:${(i%6)*.4}s" cx="${-110+i*17}" cy="-70" r="${1.5+(i%3)}" fill="#fff"/>`).join("");
const waves = `<path d="M-130 52 q14 -8 28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0 t28 0" stroke="#8fb8e8" stroke-width="3" fill="none"/>`;
const ground = c=>`<rect x="-130" y="49" width="260" height="4" rx="2" fill="${c||"#c9a27a"}" opacity=".55"/>`;

/* each moment: left figure, right figure, props that appear when they meet, a backdrop */
const M = [
 { show:"lovely-runner", title:"Lovely Runner", line:"Rain at the bus stop, and a girl holds her yellow umbrella over the boy who was about to give up. That's how it all began.",
   back:rain(16)+`<rect x="92" y="-30" width="4" height="80" fill="#6b6b6b"/><rect x="80" y="-40" width="28" height="16" rx="3" fill="#2f6db5"/><text x="94" y="-28" font-size="9" text-anchor="middle" fill="#fff">BUS</text>`+ground(),
   L:{hair:"long", hc:HAIR.long, top:"#f4f1ea", bottom:"#7a8fb5"}, R:{hair:"short", top:"#2c3e66", bottom:"#1f2433", skin:SK[1]},
   prop:`<g class="mo-pop"><path d="M-40 -42 Q0 -82 40 -42 Q30 -48 20 -42 Q10 -48 0 -42 Q-10 -48 -20 -42 Q-30 -48 -40 -42z" fill="#f5c518"/><line x1="0" y1="-62" x2="-14" y2="12" stroke="#7a5a10" stroke-width="2.5"/></g>` },
 { show:"crash-landing-on-you", title:"Crash Landing on You", line:"A paragliding accident, a gust of wind, and she lands right out of the sky onto a soldier on the other side of the border.",
   back:`<path d="M-130 50 L-80 10 L-40 40 L0 0 L50 38 L90 12 L130 50z" fill="#7aa35b" opacity=".45"/>`+ground("#7aa35b"),
   L:{hair:"bob", hc:HAIR.brown, top:"#f4f1ea", bottom:"#c9a27a", extra:`<g class="mo-glide"><path d="M-30 -70 Q0 -96 30 -70 Q15 -76 0 -74 Q-15 -76 -30 -70z" fill="#8fb8e8"/><line x1="-28" y1="-70" x2="-6" y2="-14" stroke="#3f6ea8" stroke-width=".8"/><line x1="28" y1="-70" x2="6" y2="-14" stroke="#3f6ea8" stroke-width=".8"/></g>`},
   R:{hair:"short", top:"#5b6b3a", bottom:"#4a5a30", skin:SK[1], hat:`<rect x="-14" y="-22" width="28" height="7" rx="3" fill="#4a5a30"/>`},
   prop:`<g class="mo-pop">${heart(0,-58,1.4)}</g>`, from:"sky" },
 { show:"goblin", title:"Goblin", line:"A girl blows out the candle on her birthday cake by the sea, and a 939-year-old immortal appears out of nowhere.",
   back:waves,
   L:{hair:"long", hc:HAIR.black, top:"#f2e6c8", bottom:"#2a2a40", extra:`<g transform="translate(18 18)"><rect x="-10" y="0" width="20" height="10" rx="2" fill="#fff6e6"/><rect x="-10" y="0" width="20" height="3" fill="#e2557f"/><rect x="-1" y="-8" width="2" height="8" fill="#8fb8e8"/><ellipse class="mo-flame" cx="0" cy="-10" rx="2" ry="3.5" fill="#ffb703"/></g>`},
   R:{hair:"short", top:"#1b1b1b", bottom:"#151515", skin:SK[2], extra:`<path d="M-13 12 L-16 34 M13 12 L16 34" stroke="#1b1b1b" stroke-width="5"/>`},
   prop:`<g class="mo-pop"><circle r="34" cx="34" cy="-4" fill="none" stroke="#e9c46a" stroke-width="1.5" opacity=".6"/>${heart(4,-50,1.1,"#ffd166")}</g>`, rIn:"poof" },
 { show:"descendants-of-the-sun", title:"Descendants of the Sun", line:"A special-forces captain and a surgeon who keep finding each other, from Seoul all the way to a war zone.",
   back:`<circle cx="96" cy="-46" r="14" fill="#ffd166" opacity=".8"/>`+ground("#d9b27a"),
   L:{hair:"long", hc:HAIR.long, top:"#fafafa", bottom:"#7a8fb5", extra:`<path d="M-4 14 v10 M-7 19 h6" stroke="#e2263c" stroke-width="2"/>`},
   R:{hair:"short", top:"#5b6b3a", bottom:"#4a5a30", skin:SK[1], hat:`<path d="M-15 -18 Q0 -28 15 -18 L15 -14 H-15z" fill="#4a5a30"/>`, extra:`<path class="mo-salute" d="M10 14 L20 -2" stroke="#5b6b3a" stroke-width="5" stroke-linecap="round"/>`},
   prop:`<g class="mo-pop">${heart(0,-54,1.2)}</g>` },
 { show:"business-proposal", title:"Business Proposal", line:"She shows up to a blind date in a wild disguise, pretending to be her friend. The man across the table is her own CEO.",
   back:`<rect x="-26" y="20" width="52" height="5" rx="2" fill="#7a4b1c"/><rect x="-3" y="25" width="6" height="24" fill="#7a4b1c"/><rect x="-8" y="12" width="8" height="8" rx="2" fill="#fff"/><path d="M8 20 h8 v-7 h-8z" fill="#c0263c"/>`+ground(),
   L:{hair:"bob", hc:"#a33a2a", top:"#c0263c", bottom:"#2a1420", extra:`<rect x="-12" y="-9" width="10" height="7" rx="3" fill="#111" class="mo-shades"/><rect x="2" y="-9" width="10" height="7" rx="3" fill="#111" class="mo-shades"/>`},
   R:{hair:"short", top:"#1d2a44", bottom:"#1d2a44", skin:SK[1], extra:`<path d="M-2 12 l2 10 l2 -10" fill="#c0263c"/>`},
   prop:`<g class="mo-pop"><text x="0" y="-48" font-size="22" text-anchor="middle">❗</text></g>` },
 { show:"hometown-cha-cha-cha", title:"Hometown Cha-Cha-Cha", line:"A city dentist moves to a seaside village where one cheerful guy seems to do every job in town.",
   back:waves+`<circle cx="-92" cy="-40" r="12" fill="#ffb27a" opacity=".85"/>`,
   L:{hair:"long", hc:HAIR.brown, top:"#f4c6d2", bottom:"#f4f1ea"},
   R:{hair:"short", top:"#f4f1ea", bottom:"#6b8fb5", skin:SK[1], extra:`<g transform="translate(-20 20)"><rect x="-8" y="0" width="16" height="11" rx="2" fill="#c0263c"/><path d="M-4 0 v-3 h8 v3" stroke="#7a1525" stroke-width="2" fill="none"/></g>`},
   prop:`<g class="mo-pop">${heart(0,-54,1.1)}${heart(-16,-40,.7,"#ff9fb4")}</g>` },
 { show:"twenty-five-twenty-one", title:"Twenty-Five Twenty-One", line:"A teenage fencer who won't quit and a boy delivering newspapers to get through 1998. Rainbows, tunnels, first love.",
   back:`<path d="M-80 40 A80 80 0 0 1 80 40" fill="none" stroke="#e2557f" stroke-width="4" opacity=".5"/><path d="M-70 40 A70 70 0 0 1 70 40" fill="none" stroke="#ffd166" stroke-width="4" opacity=".5"/><path d="M-60 40 A60 60 0 0 1 60 40" fill="none" stroke="#8fb8e8" stroke-width="4" opacity=".5"/>`+ground(),
   L:{hair:"pony", hc:HAIR.black, top:"#fafafa", bottom:"#fafafa", extra:`<path d="M10 16 L34 4" stroke="#c9c9c9" stroke-width="1.6"/>`},
   R:{hair:"short", top:"#6b4b8a", bottom:"#2a2a40", skin:SK[1], extra:`<rect x="-24" y="14" width="12" height="10" fill="#f4f1ea" stroke="#999"/>`},
   prop:`<g class="mo-pop">${heart(0,-52,1.2,"#ffd166")}</g>` },
 { show:"extraordinary-attorney-woo", title:"Extraordinary Attorney Woo", line:"Whenever she cracks a case, a whale comes swimming through her head. Whoosh!",
   back:ground("#8fb8e8"),
   L:{hair:"bob", hc:HAIR.black, top:"#1d2a44", bottom:"#1d2a44"},
   R:{hair:"short", top:"#f4f1ea", bottom:"#6b6b6b", skin:SK[1]},
   prop:`<g class="mo-whale"><path d="M-40 -60 Q-10 -84 30 -74 Q55 -68 58 -58 Q50 -48 30 -46 Q-8 -42 -40 -60z" fill="#3d6f9e"/><path d="M-34 -58 Q0 -46 52 -54 Q45 -47 30 -46 Q-8 -42 -34 -58z" fill="#cfe3f3"/><circle cx="40" cy="-62" r="2" fill="#102033"/><path d="M-40 -60 L-54 -72 L-50 -60 L-56 -48z" fill="#3d6f9e"/><path d="M40 -76 q-3 -10 3 -12 M43 -76 q3 -10 10 -9" stroke="#8fd0ff" stroke-width="2.5" fill="none"/></g>` },
 { show:"my-love-from-the-star", title:"My Love from the Star", line:"He arrived from another planet 400 years ago and can stop time, and then the loud actress next door happens.",
   back:Array.from({length:10}).map((_,i)=>`<circle cx="${-110+i*24}" cy="${-60+(i%3)*14}" r="1.4" fill="#f6e3a8"/>`).join(""),
   L:{hair:"long", hc:HAIR.brown, top:"#e2557f", bottom:"#2a1420"},
   R:{hair:"short", top:"#2a2a40", bottom:"#1b1b1b", skin:SK[2]},
   prop:`<g class="mo-comet"><path d="M-120 -80 L-20 -56 L-20 -50z" fill="#f6e3a8" opacity=".8"/><circle cx="-16" cy="-53" r="5" fill="#fff6e6"/></g><g class="mo-pop">${heart(0,-48,1.1,"#f6e3a8")}</g>` },
 { show:"weightlifting-fairy", title:"Weightlifting Fairy Kim Bok-joo", line:"A college weightlifter who can lift anything except her nerves around the boy from the swim team.",
   back:ground("#c9a27a"),
   L:{hair:"short", hc:HAIR.black, top:"#c0263c", bottom:"#c0263c", extra:`<g class="mo-lift"><rect x="-28" y="-34" width="56" height="3" fill="#666"/><rect x="-30" y="-40" width="6" height="15" rx="2" fill="#c0263c"/><rect x="24" y="-40" width="6" height="15" rx="2" fill="#c0263c"/><path d="M-8 12 L-12 -32 M8 12 L12 -32" stroke="${SK[0]}" stroke-width="4"/></g>`},
   R:{hair:"short", top:"#2f6db5", bottom:"#1f2433", skin:SK[1], hat:`<path d="M-15 -8 Q-15 -23 0 -23 Q15 -23 15 -8z" fill="#2f6db5"/>`},
   prop:`<g class="mo-pop">${heart(0,-58,1.1)}</g>` },
 { show:"w", title:"W", line:"A surgeon gets pulled into her father's webtoon, and its hero climbs right out of the panel to meet her.",
   back:`<rect x="16" y="-50" width="64" height="96" fill="#fffdf6" stroke="#111" stroke-width="3"/><path d="M16 -50 l10 10 h44 l10 -10" fill="none" stroke="#111"/>`,
   L:{hair:"long", hc:HAIR.long, top:"#fafafa", bottom:"#7a8fb5"},
   R:{hair:"short", top:"#1d2a44", bottom:"#1b1b1b", skin:SK[1]},
   prop:`<g class="mo-pop"><text x="0" y="-50" font-size="18" text-anchor="middle" font-family="Arial Black" fill="#c0263c">W</text></g>`, rIn:"panel" },
 { show:"queen-of-tears", title:"Queen of Tears", line:"The queen of a department-store empire and the husband from the countryside. A marriage that has to fall apart to fall in love.",
   back:ground("#e9c46a"),
   L:{hair:"long", hc:HAIR.brown, top:"#f4f1ea", bottom:"#e9c46a", hat:`<path d="M-9 -22 L-9 -28 L-4 -24 L0 -30 L4 -24 L9 -28 L9 -22z" fill="#e9c46a"/>`},
   R:{hair:"short", top:"#3a2b4a", bottom:"#1b1b1b", skin:SK[1]},
   prop:`<g class="mo-pop"><path d="M-4 -40 q-4 7 0 10 q4 -3 0 -10z" fill="#8fd0ff"/>${heart(14,-54,1)}</g>` },
 { show:"my-demon", title:"My Demon", line:"A demon wakes up powerless, and his powers have turned up as a cross mark on a stubborn heiress's wrist.",
   back:Array.from({length:6}).map((_,i)=>`<circle cx="${70+i*7}" cy="${-50+i*5}" r="${3+i}" fill="#3a2b4a" opacity=".2"/>`).join(""),
   L:{hair:"long", hc:HAIR.black, top:"#f4f1ea", bottom:"#2a1420", extra:`<path class="mo-cross" d="M12 20 h8 M16 16 v8" stroke="#c0263c" stroke-width="2.5"/>`},
   R:{hair:"short", top:"#111", bottom:"#111", skin:SK[2], extra:`<circle cx="-5" cy="-4" r="1.8" fill="#e2263c" class="mo-redeye"/><circle cx="5" cy="-4" r="1.8" fill="#e2263c" class="mo-redeye"/>`},
   prop:`<g class="mo-pop"><path d="M-6 -50 h12 M0 -56 v12" stroke="#e2263c" stroke-width="3"/></g>` },
 { show:"our-beloved-summer", title:"Our Beloved Summer", line:"Their high-school documentary went viral, so the two exes are back in front of the camera for a sequel.",
   back:`<g transform="translate(96 -10)"><rect x="-14" y="-10" width="22" height="16" rx="3" fill="#333"/><circle cx="-3" cy="-2" r="5" fill="#111" stroke="#666"/><path d="M8 -6 l9 -4 v16 l-9 -4z" fill="#444"/><path d="M-6 6 l-6 40 M0 6 v40 M6 6 l6 40" stroke="#555" stroke-width="2"/><circle cx="-11" cy="-7" r="1.6" fill="#e2263c"/></g>`+ground(),
   L:{hair:"long", hc:HAIR.brown, top:"#8fb8e8", bottom:"#f4f1ea"},
   R:{hair:"short", hc:HAIR.black, top:"#f4f1ea", bottom:"#2a2a40", skin:SK[1]},
   prop:`<g class="mo-pop"><text x="0" y="-48" font-size="16" text-anchor="middle">😳</text></g>` },
 { show:"its-okay-to-not-be-okay", title:"It's Okay to Not Be Okay", line:"A children's-book author with a sharp tongue and a gentle caregiver, and a butterfly that won't leave them alone.",
   back:ground(),
   L:{hair:"long", hc:"#1a1010", top:"#c0263c", bottom:"#2a1420"},
   R:{hair:"short", top:"#f4f1ea", bottom:"#6b8fb5", skin:SK[1]},
   prop:`<g class="mo-fly"><path d="M0 -50 C-8 -66 -22 -62 -18 -52 C-14 -46 -6 -48 0 -50z M0 -50 C8 -66 22 -62 18 -52 C14 -46 6 -48 0 -50z" fill="#7b5cc7"/><path d="M0 -50 C-6 -44 -14 -38 -8 -34 C-4 -34 -2 -42 0 -50z M0 -50 C6 -44 14 -38 8 -34 C4 -34 2 -42 0 -50z" fill="#a98ee6"/></g>` },
 { show:"tale-of-the-nine-tailed", title:"Tale of the Nine-Tailed", line:"A TV producer chasing urban legends finds one of them: a nine-tailed fox who's been searching for her for centuries.",
   back:`<circle cx="-90" cy="-44" r="13" fill="#fff6e6" opacity=".9"/>`+ground("#6b5a7a"),
   L:{hair:"long", hc:HAIR.brown, top:"#c9a27a", bottom:"#2a2a40", extra:`<rect x="10" y="14" width="12" height="9" rx="2" fill="#333"/><circle cx="16" cy="18.5" r="2.5" fill="#888"/>`},
   R:{hair:"long", hc:"#d9d4cc", top:"#1b1b1b", bottom:"#1b1b1b", skin:SK[0], hat:`<path d="M-12 -18 l-4 -10 l8 5z M12 -18 l4 -10 l-8 5z" fill="#d9d4cc"/>`,
      extra:Array.from({length:5}).map((_,i)=>`<path d="M-8 24 Q${-30-i*4} ${10+i*6} ${-34-i*2} ${-4+i*8}" stroke="#f3efe6" stroke-width="5" fill="none" stroke-linecap="round" class="mo-tail" style="animation-delay:${i*.1}s"/>`).join("")},
   prop:`<g class="mo-pop">${heart(0,-56,1.1)}</g>` },
 { show:"bon-appetit-your-majesty", title:"Bon Appétit, Your Majesty", line:"A modern chef slips back to the Joseon era and ends up cooking for a tyrant king with a very picky palate.",
   back:`<path d="M60 48 L60 -10 L74 -26 L118 -26 L132 -10 L132 48z" fill="#c0263c" opacity=".35"/>`+ground("#c9a27a"),
   L:{hair:"bun", hc:HAIR.black, top:"#fafafa", bottom:"#2a2a40", hat:`<path d="M-9 -22 q-5 -10 3 -12 q3 -7 9 0 q7 2 3 12z" fill="#fff" stroke="#ddd"/>`, extra:`<g transform="translate(20 12)"><ellipse cx="0" cy="0" rx="11" ry="3.5" fill="#fafafa" stroke="#ccc"/><path d="M-6 -2 q6 -9 12 0" fill="#f2a65a"/></g>`},
   R:{hair:"short", top:"#c0263c", bottom:"#c0263c", skin:SK[1], hat:`<path d="M-12 -20 h24 l-2 -9 h-20z" fill="#111"/><rect x="-16" y="-21" width="32" height="3" fill="#111"/>`},
   prop:`<g class="mo-pop"><text x="0" y="-50" font-size="16" text-anchor="middle">😋</text></g>` },
 { show:"squid-game", title:"Squid Game", line:"Red light, green light. Don't. Move.",
   back:ground("#e8d3a0"),
   L:{hair:"short", top:"#2a8a6a", bottom:"#2a8a6a"},
   R:{hair:"bob", hc:HAIR.black, top:"#2a8a6a", bottom:"#2a8a6a", skin:SK[1]},
   prop:`<g class="mo-doll" transform="translate(0 -40)"><circle r="13" fill="${SK[0]}"/><path d="M-13 -2 a13 13 0 0 1 26 0 l2 12 -7 -7 -6 5 -6 -5 -7 7z" fill="#1a1a1a"/><circle cx="-4" cy="1" r="1.6" fill="#111"/><circle cx="4" cy="1" r="1.6" fill="#111"/><path d="M-12 14 h24 l3 16 h-30z" fill="#f2a20f"/><rect x="-12" y="14" width="24" height="6" fill="#fff"/></g>`, freeze:true }
];

/* ── the stage ────────────────────────────────────────────────── */
/* they have their own little stage above the footer, so they never cover a poster;
   they only play while the stage is on screen */
const stage = document.createElement("div"); stage.className = "mo-stage";
const foot = document.querySelector("footer.foot"); if (foot) foot.prepend(stage);
let timer = null, out = null, last = -1, inView = false, ready = false;
const on = ()=>document.body.classList.contains("fx-on");
function schedule(ms){ clearTimeout(timer); if (ready && inView) timer = setTimeout(()=>play(), ms || 5000); }
new IntersectionObserver(es=>{ inView = es[es.length-1].isIntersecting; schedule(500); }, {threshold:.6}).observe(stage);
function pickMoment(key){
  if (key) { const i = M.findIndex(m=>m.show===key); if (i>=0) return i; }
  const pool = M.map((m,i)=>i).filter(i=>i!==last && get(M[i].show));
  return (pool.length ? pool : M.map((m,i)=>i))[Math.floor(Math.random()*(pool.length||M.length))];
}
function play(key, force){
  if (!force && (!on() || document.hidden || out || openId)){ schedule(); return; }
  if (out) out.remove();
  const i = pickMoment(key); last = i;
  const m = M[i];
  const el = document.createElement("button");
  el.type = "button"; el.className = "mo";
  el.setAttribute("aria-label", "A little drama moment — tap to find out which drama");
  el.innerHTML = `<svg viewBox="-130 -100 260 160" aria-hidden="true">
      <g class="mo-back">${m.back||""}</g>
      <g class="mo-l ${m.from==="sky"?"from-sky":""}" ><g class="mo-walk">${chibi(m.L)}</g></g>
      <g class="mo-r ${m.rIn||""}"><g class="mo-walk">${chibi(Object.assign({flip:true}, m.R))}</g></g>
      <g class="mo-props">${m.prop||""}</g>
    </svg><span class="mo-tap">✨ tap me</span>`;
  if (m.freeze) el.classList.add("freeze");
  el.onclick = e=>{ e.stopPropagation(); reveal(m, el); };
  el.addEventListener("pointerdown", e=>e.stopPropagation());
  (force ? document.body : stage).appendChild(el); out = el;
  /* hearts when they meet */
  setTimeout(()=>{ if (el.isConnected && window.kpBurstAt && (force || (inView && !openId))){ const r = el.getBoundingClientRect(); window.kpBurstAt(r.left+r.width/2, r.top+r.height*.35); } }, 1900);
  el._t = setTimeout(()=>leave(el), 11000);
  el.addEventListener("pointerenter", ()=>clearTimeout(el._t));
  el.addEventListener("pointerleave", ()=>{ clearTimeout(el._t); el._t = setTimeout(()=>leave(el), 4000); });
}
function leave(el){
  if (!el.isConnected) return;
  el.classList.add("bye");
  setTimeout(()=>{ el.remove(); if (out===el){ out = null; schedule(); } }, 700);
}
function reveal(m, el){
  $$(".fx-cap").forEach(x=>x.remove());
  const s = get(m.show);
  const cap = document.createElement("div");
  cap.className = "fx-cap"; cap.setAttribute("role","status");
  cap.innerHTML = `<button type="button" class="fx-cap-x" aria-label="Close">×</button>
    <span class="label">You found a moment from</span><b>${esc(m.title)}</b><p>${esc(m.line)}</p>
    ${s?`<button type="button" class="fx-cap-go">Go to ${esc(s.title)} →</button>`:""}`;
  document.body.appendChild(cap);
  const r = el.getBoundingClientRect(), w = Math.min(320, innerWidth-24);
  cap.style.width = w+"px";
  cap.style.left = Math.max(12, Math.min(innerWidth-w-12, r.left + r.width/2 - w/2))+"px";
  const h = cap.offsetHeight;
  cap.style.top = Math.max(10, r.top - 12 - h)+"px";
  if (window.kpBurstAt) window.kpBurstAt(r.left+r.width/2, r.top+r.height/2, true);
  const close = ()=>{ cap.classList.add("out"); setTimeout(()=>cap.remove(), 400); };
  cap.querySelector(".fx-cap-x").onclick = close;
  const go = cap.querySelector(".fx-cap-go"); if (go) go.onclick = ()=>{ close(); leave(el); location.hash = "#/show/"+m.show; };
  let t = setTimeout(close, 14000);
  cap.addEventListener("pointerenter", ()=>clearTimeout(t));
  cap.addEventListener("pointerleave", ()=>{ t = setTimeout(close, 4000); });
  clearTimeout(el._t); el._t = setTimeout(()=>leave(el), 6000);
}

window.kpMoment = (key)=>play(key, true);
window.kpMomentParade = ()=>M.forEach((m,i)=>setTimeout(()=>play(m.show, true), i*3500));
window.kpMomentsReady = true;
const _booted = window.kp_booted;
window.kp_booted = function(){ const r = _booted && _booted.apply(this, arguments); ready = true; schedule(500); return r; };

})();
