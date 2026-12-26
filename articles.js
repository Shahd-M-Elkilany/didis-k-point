/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — articles
   Longer writing about K-drama in general, plus any write-up or verdict
   pushed over from a drama's page. Articles live in data.json beside the
   shows, so they save, merge and undo the same way.

   One article: { id, title, intro, body, cover, state, created, published,
                  showId, parts }
   - state is "draft" or "live"
   - parts lists what is pulled in from the drama's page: "review", "verdict".
     The words stay on the drama's page, so there's only ever one copy to edit.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";

const PART = { review:"write-up", verdict:"verdict" };
const canEdit = ()=>!!(gh && gh.token) && (!window.kpMode || window.kpMode()==="didi");
const all = ()=>DATA.articles || [];
const find = id=>all().find(a=>a.id===id);
const today = ()=>{ const d = new Date();
  return d.getFullYear()+"-"+String(d.getMonth()+1).padStart(2,"0")+"-"+String(d.getDate()).padStart(2,"0"); };
const dayLabel = d=>{ const [y,m,n] = String(d||"").split("-"); return n ? +n+" "+MONTHS[+m-1]+" "+y : ""; };
const has = (a,part)=>(a.parts||[]).includes(part);

/* Someone reading their own diary has their own scores on each show;
   Didi's are kept in s.didi, and the articles are always hers. */
const herTake = s=>s && (s.didi || s);
function piecesOf(a){
  const s = a.showId ? get(a.showId) : null, d = herTake(s);
  return { s,
    review: d && has(a,"review") ? (d.review||"").trim() : "",
    score:  d && has(a,"verdict") ? myScore(d) : null,
    marks:  d && has(a,"verdict") && Array.isArray(d.scores) ? d.scores : null };
}
const titleOf = a=>(a.title||"").trim() || (a.showId && get(a.showId) ? get(a.showId).title : "Untitled");
function hasContent(a){ const p = piecesOf(a); return !!((a.body||"").trim() || p.review || p.score!=null); }
const isLive = a=>a.state==="live" && hasContent(a);
const kindOf = a=>has(a,"review") ? "Review" : has(a,"verdict") ? "Verdict" : "Article";
const coverOf = a=>a.cover || (a.showId && get(a.showId) || {}).poster;
function listed(){
  return all().filter(a=>canEdit() || isLive(a)).sort((a,b)=>
    (isLive(a)-isLive(b)) || String(b.published||b.created||"").localeCompare(String(a.published||a.created||"")));
}

/* ── the text: plain paragraphs, with a few simple marks ──────── */
const PIC = /^!\[([^\]]*)\]\((images\/[\w.-]+|https:\/\/[^\s"'()<>\\]+)\)$/;
function inline(t){
  return esc(t)
    .replace(/\[([^\]]+)\]\((https?:\/\/[^\s()<>]+)\)/g, '<a href="$2" target="_blank" rel="noopener noreferrer">$1</a>')
    .replace(/\*\*(\S(?:.*?\S)?)\*\*/g, "<strong>$1</strong>")
    .replace(/\*(\S(?:.*?\S)?)\*/g, "<em>$1</em>")
    .replace(/\n/g, "<br>");
}
function bodyHTML(text){
  return String(text||"").trim().split(/\n{2,}/).filter(Boolean).map(b=>{
    b = b.trim();
    const pic = b.match(PIC);
    if (pic) return `<figure class="ar-pic">${imgTag(pic[2],"",pic[1])}${pic[1]?`<figcaption>${esc(pic[1])}</figcaption>`:""}</figure>`;
    if (/^#{1,3} [^\n]+$/.test(b)) return `<h3>${inline(b.replace(/^#+ /,""))}</h3>`;
    if (/^> /.test(b)) return `<blockquote>${inline(b.replace(/^> ?/gm,""))}</blockquote>`;
    return `<p>${inline(b)}</p>`;
  }).join("");
}
const plain = text=>String(text||"").split("\n").filter(l=>!PIC.test(l.trim())).join(" ")
  .replace(/\[([^\]]+)\]\([^)]*\)/g,"$1").replace(/(^|\s)[#>]+ /g,"$1").replace(/\*/g,"").replace(/\s+/g," ").trim();
function teaser(a){
  const t = (a.intro||"").trim() || plain(a.body) || plain(piecesOf(a).review);
  return t.length>190 ? t.slice(0,190).replace(/\s+\S*$/,"")+"…" : t;
}
function minutes(a){
  const n = (plain(a.body)+" "+piecesOf(a).review).split(/\s+/).filter(Boolean).length;
  return n>60 ? Math.max(1,Math.round(n/200))+" min read" : "";
}

/* ── the page ─────────────────────────────────────────────────── */
function where(){
  const [a,id,mode] = (location.hash||"").replace(/^#\/?/,"").split("?")[0].split("/");
  return a==="articles" && id ? { id:decodeURIComponent(id), edit:mode==="edit" } : { id:null, edit:false };
}
const linkTo = (id,edit)=>"articles/"+encodeURIComponent(id)+(edit?"/edit":"");
let shown = "";
window.renderArticles = function(){
  const { id, edit } = where(), a = id && find(id), editing = !!(a && edit && canEdit());
  /* a save finishing in the background must not pull the page out from under the typing */
  const ed = $("#arEd");
  if (editing && ed && ed.dataset.article===id && ed.contains(document.activeElement) && typingInField()) return;
  if (!id) renderList();
  else if (!a || (!isLive(a) && !canEdit())) renderMissing();
  else if (editing) renderEditor(a);
  else renderArticle(a);
  const key = id ? id+(editing?"/edit":"") : "";
  if (key!==shown){ shown = key; $("#page").scrollIntoView({behavior:"instant", block:"start"}); }
};
/* …but a change that alters the editor itself does redraw it */
function redraw(){ if (typingInField()) document.activeElement.blur(); renderArticles(); }
const _renderView = renderView;
renderView = function(){ if (view!=="articles") shown = ""; return _renderView.apply(this, arguments); };
/* closing a drama opened from an article goes back to that article */
const _back = window.kp_backHash;
window.kp_backHash = ()=>view==="articles" && shown ? "#/articles/"+shown.split("/").map(encodeURIComponent).join("/") : (_back ? _back() : "");

function renderList(){
  const list = listed();
  $("#page").innerHTML = `
    <div class="pagehead">
      <h2 class="pagetitle">Articles</h2>
      <p class="fine">Longer thoughts on K-drama, and the reviews worth a page of their own.</p>
      ${canEdit()?`<button class="btn solid" type="button" data-ar="new">+ Write an article</button>`:""}
    </div>
    ${list.length ? `<div class="ar-list">${list.map(rowHTML).join("")}</div>`
      : `<p class="empty">${canEdit()
        ? "Nothing here yet. Write one, or open a drama and tap “Add to Articles” beside your write-up or your verdict."
        : "No articles yet. Check back soon."}</p>`}`;
  hook("articleRows");
}
function rowHTML(a){
  const p = piecesOf(a), pic = imgTag(coverOf(a),"",""), t = teaser(a);
  const meta = [isLive(a)?dayLabel(a.published):"", p.s && p.s.title!==titleOf(a) ? p.s.title : "", minutes(a)].filter(Boolean);
  return `<a class="ar-row" href="#/${esc(linkTo(a.id))}">
    <span class="ar-thumb">${pic||`<svg viewBox="0 0 64 64" aria-hidden="true"><use href="#crest"/></svg>`}</span>
    <span class="ar-txt">
      <span class="label">${kindOf(a)}${isLive(a)?"":` <b class="ar-draft">Draft</b>`}</span>
      <span class="ar-name">${esc(titleOf(a))}</span>
      ${t?`<span class="ar-tease">${esc(t)}</span>`:""}
      <span class="mono ar-meta">${meta.map(esc).join(" · ")}</span>
      ${isLive(a)?`<span class="mono ar-meta" data-counts="${esc(a.id)}"></span>`:""}
    </span>
    ${p.score!=null?`<span class="ar-score">${p.score}<small>/5</small></span>`:""}
  </a>`;
}
function renderMissing(){
  $("#page").innerHTML = `<div class="pagehead"><h2 class="pagetitle">Articles</h2>
    <p class="fine">That article isn't here any more.</p>
    <button class="btn" type="button" data-ar="list">← All articles</button></div>`;
}

function renderArticle(a){
  const p = piecesOf(a), live = isLive(a);
  const facts = [live?dayLabel(a.published):"Draft", minutes(a)].filter(Boolean);
  const paras = p.review ? p.review.split(/\n{2,}/).map(x=>"<p>"+esc(x).replace(/\n/g,"<br>")+"</p>").join("") : "";
  $("#page").innerHTML = `
    <div class="ar-bar">
      <button class="btn" type="button" data-ar="list">← All articles</button>
      ${canEdit()?`<button class="btn" type="button" data-ar="edit" data-aid="${esc(a.id)}">✎ Edit</button>
        <button class="btn ${live?"ghost":"solid"}" type="button" data-ar="state" data-aid="${esc(a.id)}">${live?"Unpublish":"Publish"}</button>`:""}
      ${live?`<button class="btn ghost" type="button" data-ar="share" data-aid="${esc(a.id)}">Share</button>`:""}
    </div>
    <article class="r-body ar-sheet">
      <header class="r-hero"><div class="dots"></div>
        <div class="r-kicker">${kindOf(a)}</div>
        <h1 class="r-title">${esc(titleOf(a))}</h1>
        ${(a.intro||"").trim()?`<p class="ar-intro">${esc(a.intro)}</p>`:""}
        <div class="r-facts">${facts.map(f=>`<span class="fact">${esc(f)}</span>`).join("")}</div>
      </header>
      ${a.cover?imgTag(a.cover,"r-poster ar-cover",""):""}
      ${(a.body||"").trim()?`<section class="sec"><div class="prose">${bodyHTML(a.body)}</div></section>`:""}
      ${paras?`<section class="sec"><div class="prose">${paras}</div></section>`:""}
      ${p.score!=null?verdictHTML(p):""}
      ${p.s?dramaHTML(p.s):""}
      ${live?`<section class="sec" id="arSocial"></section>`:""}
    </article>`;
  if (live) hook("articlePage", a);
}
function verdictHTML(p){
  return `<section class="sec"><div class="sec-h"><h2>The verdict</h2><div class="rule"></div></div>
    ${p.marks?`<div class="scores">${CRITERIA.map(([k,n],i)=>{
      const v = p.marks[i];
      return `<div class="srow"><span class="sn">${n}</span>
        <span class="bar"><i style="width:${v?(v/5*100):0}%"></i></span>
        <span class="sv">${v!=null?Number(v).toFixed(1):"—"}</span></div>`; }).join("")}</div>`:""}
    <div class="verdict"><span class="bignum">${p.score}<small>/5</small></span>
      <span class="label">Didi's verdict</span></div></section>`;
}
function dramaHTML(s){
  const bits = [s.year, s.network, isFilm(s)?"Film":""].filter(Boolean).join(" · ");
  return `<section class="sec"><div class="sec-h"><h2>The drama</h2><div class="rule"></div></div>
    <button type="button" class="ar-drama" data-open="${esc(s.id)}">
      ${imgTag(s.poster,"","")}<span><b>${esc(s.title)}</b><span class="mono">${esc(bits)}</span></span><i>→</i>
    </button></section>`;
}

/* ── writing ──────────────────────────────────────────────────── */
function renderEditor(a){
  const s = a.showId && get(a.showId), live = a.state==="live";
  const shows = DATA.shows.slice().sort((x,y)=>x.title.localeCompare(y.title));
  $("#page").innerHTML = `<div class="ar-ed" id="arEd" data-article="${esc(a.id)}">
    <div class="ar-bar">
      <button class="btn" type="button" data-ar="list">← All articles</button>
      <button class="btn" type="button" data-ar="view" data-aid="${esc(a.id)}">Preview</button>
      <button class="btn ${live?"ghost":"solid"}" type="button" data-ar="state" data-aid="${esc(a.id)}">${live?"Unpublish":"Publish"}</button>
      <button class="btn ghost ar-del" type="button" data-ar="del" data-aid="${esc(a.id)}">Delete…</button>
    </div>
    <p class="fine">${live ? "This one is live. Changes save by themselves and go straight to the site."
      : "This is a draft. It saves by itself and stays off the site until you publish it."}</p>
    <label class="field"><span class="label">Title</span>
      <input id="arTitle" maxlength="160" value="${esc(a.title||"")}"></label>
    <label class="field"><span class="label">Intro (optional)</span>
      <textarea id="arIntro" rows="2" maxlength="400" placeholder="A line or two under the title">${esc(a.intro||"")}</textarea></label>
    <div class="field"><label class="label" for="arBody">The article</label>
      <div class="ar-tools" role="group" aria-label="Formatting">
        <button type="button" data-fmt="head">Heading</button>
        <button type="button" data-fmt="bold"><b>Bold</b></button>
        <button type="button" data-fmt="ital"><i>Italic</i></button>
        <button type="button" data-fmt="quote">Quote</button>
        <button type="button" data-fmt="pic">Picture</button>
      </div>
      <textarea id="arBody" spellcheck="true" placeholder="Say your piece. Leave a blank line between paragraphs.">${esc(a.body||"")}</textarea></div>
    <div class="ar-two">
      <label class="field"><span class="label">About a drama (optional)</span>
        <select id="arShow"><option value="">K-drama in general</option>${shows.map(x=>
          `<option value="${esc(x.id)}"${x.id===a.showId?" selected":""}>${esc(x.title)}${x.year?" ("+x.year+")":""}</option>`).join("")}</select></label>
      <div class="field"><span class="label">Cover picture</span>
        <div class="row"><button class="btn" type="button" data-ar="cover" data-aid="${esc(a.id)}">${a.cover?"Replace":"Add a cover"}</button>
          ${a.cover?`<button class="btn ghost" type="button" data-ar="uncover" data-aid="${esc(a.id)}">Remove</button>`:""}</div>
        ${a.cover?imgTag(a.cover,"ar-mini",""):""}</div>
    </div>
    ${s?`<div class="ar-parts"><span class="label">Bring in from ${esc(s.title)}</span>
      ${Object.keys(PART).map(k=>`<label><input type="checkbox" data-part="${k}"${has(a,k)?" checked":""}> My ${PART[k]}</label>`).join("")}
      <p class="fine">These stay in step with the drama's page. <button type="button" class="linkish" data-open="${esc(s.id)}">Edit them there</button></p></div>`:""}
  </div>`;

  const id = a.id;
  const change = (k,v)=>{ const x = find(id); if (!x) return; if (v) x[k] = v; else delete x[k]; markDirty(); };
  const body = $("#arBody"), grow = ()=>{ const y = scrollY; body.style.height = "auto"; body.style.height = body.scrollHeight+4+"px"; scrollTo({top:y, behavior:"instant"}); };
  $("#arTitle").oninput = e=>change("title", e.target.value);
  $("#arIntro").oninput = e=>change("intro", e.target.value);
  body.oninput = ()=>{ change("body", body.value); grow(); };
  grow();
  $("#arShow").onchange = e=>{
    const x = find(id); if (!x) return;
    if (e.target.value) x.showId = e.target.value; else { delete x.showId; delete x.parts; }
    markDirty(); redraw();
  };
  $$("#arEd [data-part]").forEach(c=>c.onchange = ()=>{
    const x = find(id), k = c.dataset.part; if (!x) return;
    if (c.checked && !ready(get(x.showId), k)){ c.checked = false; return; }
    setPart(x, k, c.checked); markDirty();
  });
  $$("#arEd [data-fmt]").forEach(b=>{
    b.onmousedown = e=>e.preventDefault();         /* keep the selection */
    b.onclick = ()=>format(b.dataset.fmt, id, body);
  });
}
function insert(body, text, from, to){
  const start = body.selectionStart;
  body.setRangeText(text, start, body.selectionEnd, "end");
  if (from!=null) body.setSelectionRange(start+from, start+to);
  body.focus(); body.dispatchEvent(new Event("input"));
}
/* headings, quotes and pictures need a paragraph to themselves */
function ownPara(body, text){
  const v = body.value, before = v.slice(0,body.selectionStart), after = v.slice(body.selectionEnd);
  const gap = !before.trim() || /\n\n$/.test(before) ? "" : /\n$/.test(before) ? "\n" : "\n\n";
  return { text: gap+text+(after && !/^\n\n/.test(after) ? "\n\n" : ""), at:gap.length };
}
function format(kind, id, body){
  const sel = body.value.slice(body.selectionStart, body.selectionEnd).trim();
  if (kind==="bold" || kind==="ital"){
    const m = kind==="bold" ? "**" : "*", t = sel || "text";
    return insert(body, m+t+m, m.length, m.length+t.length);
  }
  if (kind==="pic") return pickFiles("image/*", false, f=>{
    if (tooBig(f[0]) || !find(id) || !body.isConnected) return;
    const o = ownPara(body, "![]("+queueImage("article-"+id, f[0])+")");
    insert(body, o.text, o.at+2, o.at+2);
    toast("Picture added. Type a caption between the [ ] if you want one");
  });
  const mark = kind==="head" ? "## " : "> ", t = (kind==="head" ? sel.replace(/\s*\n\s*/g," ") : sel.replace(/\n+/g,"\n> ")) || (kind==="head"?"Heading":"Quote");
  const o = ownPara(body, mark+t);
  insert(body, o.text, o.at+mark.length, o.at+mark.length+t.length);
}

/* ── changing articles ────────────────────────────────────────── */
function add(a){
  const base = slugify(a.title); let id = base, n = 1;
  while (find(id)) id = base+"-"+(++n);
  a = Object.assign({id, created:today()}, a);
  DATA.articles = [a].concat(all());
  return a;
}
function drop(id){ DATA.articles = all().filter(a=>a.id!==id); }
function setPart(a, part, on){
  const p = Object.keys(PART).filter(k=>k===part ? on : has(a,k));
  if (p.length) a.parts = p; else delete a.parts;
}
function ready(s, part){
  if (!s) return false;
  if (part==="review" && !(s.review||"").trim()){ toast("Write something in the write-up first"); return false; }
  if (part==="verdict" && myScore(s)==null){ toast("Score the drama first"); return false; }
  return true;
}
document.addEventListener("click", e=>{
  const b = e.target.closest && e.target.closest("[data-ar]"); if (!b) return;
  const act = b.dataset.ar, a = b.dataset.aid && find(b.dataset.aid);
  if (act==="list") return go("articles");
  if (act==="share" && a){
    const url = location.origin+location.pathname+"#/"+linkTo(a.id);
    if (navigator.share) navigator.share({title:titleOf(a), url}).catch(()=>{});
    else navigator.clipboard.writeText(url).then(()=>toast("Link copied"), ()=>prompt("Copy this link", url));
    return;
  }
  if (!canEdit()) return;
  if (act==="new"){
    const t = prompt("What's the article called? You can change it later."); if (!t || !t.trim()) return;
    const n = add({ title:t.trim(), state:"draft" });
    markDirty(); return go(linkTo(n.id, true));
  }
  if (act==="push") return push(b.dataset.part);
  if (!a) return;
  if (act==="edit") go(linkTo(a.id, true));
  if (act==="view") go(linkTo(a.id));
  if (act==="state"){
    if (a.state==="live") a.state = "draft";
    else {
      if (!hasContent(a)) return toast("Write something first, then publish");
      a.state = "live"; a.published = a.published || today();
    }
    markDirty(); redraw();
    toast(a.state==="live" ? "Published. It's on the site in about a minute" : "Taken off the site. It's a draft again");
  }
  if (act==="del"){
    if (!confirm("Delete “"+titleOf(a)+"”? You can undo this straight after.")) return;
    drop(a.id); markDirty(); go("articles"); hook("removed", titleOf(a));
  }
  if (act==="cover") pickFiles("image/*", false, f=>{
    const x = find(a.id); if (!x || tooBig(f[0])) return;
    forgetImage(x.cover); x.cover = queueImage("article-"+x.id, f[0]); markDirty(); redraw();
  });
  if (act==="uncover"){ forgetImage(a.cover); delete a.cover; markDirty(); redraw(); }
});

/* ── on a drama's page ────────────────────────────────────────── */
const pushed = (id, part)=>all().find(a=>a.showId===id && has(a,part));
function push(part){
  const s = get(openId); if (!s) return;
  const was = pushed(s.id, part);
  if (was){
    setPart(was, part, false);
    if (!was.parts && !(was.body||"").trim()) drop(was.id);
    markDirty(); toast("Your "+PART[part]+" is out of Articles");
  } else {
    if (!ready(s, part)) return;
    /* the write-up and the verdict of one drama share one article */
    const a = Object.keys(PART).map(k=>pushed(s.id,k)).find(Boolean) || add({ title:s.title, showId:s.id, state:"live", published:today() });
    setPart(a, part, true);
    markDirty(); toast(isLive(a) ? "Your "+PART[part]+" is on the Articles page" : "Added to your draft article. Publish it from Articles");
  }
  pushButtons(s);
}
function pushButtons(s){
  $$("#reader [data-ar=push]").forEach(b=>b.remove());
  if (!canEdit()) return;
  const btn = part=>{ const on = !!pushed(s.id, part);
    return `<button type="button" class="btn ghost ar-push" data-ar="push" data-part="${part}" aria-pressed="${on}"
      title="${on?"Take it off the Articles page":"Show your "+PART[part]+" on the Articles page"}">${on?"✓ In Articles":"+ Add to Articles"}</button>`; };
  const prose = $('#reader [data-edit="review"]'), head = prose && prose.closest("section").querySelector(".sec-h");
  if (head) head.insertAdjacentHTML("beforeend", btn("review"));
  const v = $("#reader .verdict .row"); if (v) v.insertAdjacentHTML("afterbegin", btn("verdict"));
}
const _renderReader = renderReader;
renderReader = function(){
  _renderReader.apply(this, arguments);
  const s = openId && get(openId); if (!s) return;
  pushButtons(s);
  const more = all().filter(a=>a.showId===s.id && isLive(a) && (a.body||"").trim());
  const body = $("#artBody");
  if (more.length && body) body.insertAdjacentHTML("beforeend", `<section class="sec">
    <div class="sec-h"><h2>In the articles</h2><div class="rule"></div></div>
    <div class="ar-more">${more.map(a=>`<a href="#/${esc(linkTo(a.id))}">${esc(titleOf(a))} →</a>`).join("")}</div></section>`);
};

/* the first page may have been drawn before this file arrived */
if (view==="articles" && !openId) renderView();
})();
