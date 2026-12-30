/* ═══════════════════════════════════════════════════════════════════
   Didi's K-point — likes, comments and reposts on articles
   Kept in Supabase (supabase/articles-social.sql). Everyone can read them.
   Liking and commenting work without an account, anonymously; reposting
   needs one. A repost puts the article in your own diary,
   where anyone reading it can find it. Until the tables exist, none of
   this shows and the articles work as before.
   ═══════════════════════════════════════════════════════════════ */
(function(){
"use strict";
const sb = window.kpSupabase; if (!sb) return;

let me = null;                    /* signed-in user's id */
let off = false;                  /* the tables aren't set up */
let staff = null;                 /* user id → "owner" / "admin" */
let counts = {}, reposts = [];    /* for the lists */
const pages = {};                 /* article id → { likes, reposts, mine:Set, comments, reposters } */
const drafts = {};                /* a comment half-written survives the page being redrawn */

/* A guest is known only by a random key kept in this browser, so they can take
   back their own like or comment. canGuest turns on once the database allows it. */
const GUEST = "kpoint.guest";
let canGuest = false, spare = null;
function guest(){
  try {
    let g = localStorage.getItem(GUEST);
    if (!g) localStorage.setItem(GUEST, g = crypto.randomUUID());
    return g;
  } catch(e){ return spare = spare || crypto.randomUUID(); }
}

const missing = e=>e && /^(PGRST205|PGRST202|42P01|42501)$/.test(e.code||"");
const nameOf = r=>(r.profiles && r.profiles.display_name) || "Someone";
const person = r=>!r.user_id ? `<b class="so-name">Anonymous</b>` : `<button type="button" class="linkish so-name" data-acct="read" data-id="${esc(r.user_id)}" data-name="${esc(nameOf(r))}">${esc(nameOf(r))}</button>`;
const plural = (n,w)=>n+" "+w+(n===1?"":"s");
const articleOf = id=>(DATA.articles||[]).find(a=>a.id===id);
const live = id=>{ const a = articleOf(id); return !!a && a.state==="live"; };
function when(t){
  const m = Math.floor((Date.now()-new Date(t))/60000);
  if (m<1) return "just now";
  if (m<60) return m+" min ago";
  if (m<1440) return plural(Math.floor(m/60),"hour")+" ago";
  return new Date(t).toLocaleDateString("en-GB",{day:"numeric",month:"long",year:"numeric"});
}
async function loadStaff(){
  if (staff) return;
  const { data, error } = await sb.rpc("article_staff");
  if (!error) staff = Object.fromEntries((data||[]).map(r=>[r.user_id, r.role]));
}
const role = id=>(staff||{})[id];

/* ── under an article ─────────────────────────────────────────── */
window.kp_articlePage = function(a){
  const el = $("#arSocial"); if (!el || off) return;
  el.dataset.article = a.id;
  if (pages[a.id]) draw(a.id);
  load(a.id);
};
async function load(id){
  const as = me;
  const [sums, state, mine, com, who] = await Promise.all([
    sb.from("article_counts").select("likes,reposts").eq("article_id",id).maybeSingle(),
    sb.rpc("guest_state",{article:id, guest:guest()}),
    me ? sb.from("article_reactions").select("kind").eq("article_id",id).eq("user_id",me) : { data:[] },
    sb.from("article_comments").select("id,user_id,body,created_at,profiles(display_name)",{count:"exact"})
      .eq("article_id",id).order("created_at",{ascending:false}).limit(200),
    sb.from("article_reactions").select("user_id,profiles(display_name)").eq("article_id",id).eq("kind","repost")
      .order("created_at",{ascending:false}).limit(3),
    loadStaff()
  ]);
  if (as!==me) return;                             /* signed in or out meanwhile: that loads again */
  if (missing(com.error)){ off = true; return; }
  if (!state.error) canGuest = true; else if (missing(state.error)) canGuest = false;
  if (com.error || sums.error || mine.error || who.error){
    const el = $("#arSocial");
    if (el && el.dataset.article===id && !pages[id])
      el.innerHTML = `<p class="fine">Couldn't load the comments. <button type="button" class="linkish" data-so="retry">Try again</button></p>`;
    return;
  }
  const own = state.data || { liked:false, comments:[] }, sum = sums.data || {};
  pages[id] = { likes:sum.likes||0, reposts:sum.reposts||0, own:new Set(own.comments), guestLiked:own.liked,
    mine:new Set((mine.data||[]).map(r=>r.kind).concat(!me && own.liked ? "like" : [])),
    comments:(com.data||[]).reverse(), total:com.count||0, reposters:who.data||[] };
  draw(id);
}
function draw(id){
  const el = $("#arSocial"), p = pages[id];
  if (!el || !p || el.dataset.article!==id) return;
  const old = $("#soText"), typing = old && document.activeElement===old && [old.selectionStart, old.selectionEnd];
  const react = (kind,icon,word,n)=>`<button type="button" class="btn so-act" data-so="${kind}" aria-pressed="${p.mine.has(kind)}">${icon} ${word}<b>${n||""}</b></button>`;
  const more = p.reposts - p.reposters.length;
  el.innerHTML = `
    <div class="row so-acts">
      ${react("like", p.mine.has("like")?"♥":"♡", p.mine.has("like")?"Liked":"Like", p.likes)}
      ${react("repost", "↻", p.mine.has("repost")?"Reposted":"Repost", p.reposts)}
    </div>
    ${p.reposters.length?`<p class="fine so-by">Reposted by ${p.reposters.map(person).join(", ")}${more>0?" and "+plural(more,"other"):""}</p>`:""}
    <div class="sec-h"><h2>${p.total?plural(p.total,"comment"):"Comments"}</h2><div class="rule"></div></div>
    ${p.total>p.comments.length?`<p class="fine">Showing the newest ${p.comments.length}.</p>`:""}
    ${p.comments.length?`<ol class="so-list">${p.comments.map(c=>`<li>
        <div class="so-head">${person(c)}${role(c.user_id)?`<span class="so-role">${role(c.user_id)==="owner"?"Owner":"Admin"}</span>`:""}
          <span class="mono">${esc(when(c.created_at))}</span>
          ${p.own.has(c.id) || (me && (c.user_id===me || role(me)))?`<button type="button" class="linkish so-rm" data-so="remove" data-cid="${esc(c.id)}">Remove</button>`:""}</div>
        <p>${esc(c.body)}</p></li>`).join("")}</ol>`
      : `<p class="fine">No comments yet.</p>`}
    ${me || canGuest ? `<label class="field"><span class="label">${me?"Add a comment":"Add a comment anonymously"}</span>
        <textarea id="soText" rows="3" maxlength="2000">${esc(drafts[id]||"")}</textarea></label>
      <div class="row so-send"><button type="button" class="btn solid" data-so="send">Post comment</button>
        ${me?"":`<span class="fine">Want your name on it? <button type="button" class="linkish" data-so="signin">Sign in</button></span>`}</div>`
      : `<div class="row so-send"><button type="button" class="btn" data-so="signin">Sign in to comment</button></div>`}`;
  const t = $("#soText");
  if (t){
    t.oninput = ()=>{ drafts[id] = t.value; };
    if (typing){ t.focus({preventScroll:true}); t.setSelectionRange(typing[0], typing[1]); }
  }
}

function askSignIn(why){ toast(why); if (window.kpAuth) window.kpAuth("in"); }
async function toggle(id, kind){
  const p = pages[id], on = !p.mine.has(kind), field = kind==="like" ? "likes" : "reposts";
  const flip = yes=>{ yes ? p.mine.add(kind) : p.mine.delete(kind); p[field] += yes ? 1 : -1; draw(id); };
  flip(on);
  const { error } = !me ? await sb.rpc("guest_like",{article:id, guest:guest(), liked:on})
    : on ? await sb.from("article_reactions").insert({article_id:id, kind})
    : await sb.from("article_reactions").delete().eq("article_id",id).eq("user_id",me).eq("kind",kind);
  if (error && error.code!=="23505"){ flip(!on); return toast(error.code==="P0001" ? error.message : "That didn't save. Try again"); }
  /* liked as a guest before signing in: one person, one like */
  if (me && on && kind==="like" && p.guestLiked) await sb.rpc("guest_like",{article:id, guest:guest(), liked:false});
  if (kind==="repost") toast(on ? "Reposted. It's in your diary now" : "Taken out of your diary");
  await load(id);
}
let busy = false;
document.addEventListener("click", async e=>{
  const b = e.target.closest && e.target.closest("[data-so]"); if (!b) return;
  const el = $("#arSocial"), id = el && el.dataset.article, act = b.dataset.so; if (!id) return;
  if (act==="signin") return askSignIn("Sign in or make a free diary to comment");
  if (act==="retry") return load(id);
  if (!me && !(canGuest && act!=="repost")) return askSignIn(act==="like" ? "Sign in or make a free diary to like this" : "Sign in or make a free diary to repost this");
  if (busy) return;
  busy = true;
  try {
    if (act==="like" || act==="repost") await toggle(id, act);
    if (act==="send"){
      const body = (drafts[id]||"").trim(); if (!body) return;
      b.disabled = true;
      const { error } = me ? await sb.from("article_comments").insert({article_id:id, body})
        : await sb.rpc("guest_comment",{article:id, guest:guest(), words:body});
      b.disabled = false;
      if (error) return toast(error.code==="P0001" ? error.message : "That didn't post. Your comment is still here, so try again");
      delete drafts[id]; const t = $("#soText"); if (t) t.value = "";
      await load(id); toast("Comment posted");
    }
    if (act==="remove"){
      if (!confirm("Remove this comment? This can't be undone.")) return;
      const cid = +b.dataset.cid;
      const { data, error } = pages[id].own.has(cid) ? await sb.rpc("guest_uncomment",{comment:cid, guest:guest()})
        : await sb.from("article_comments").delete().eq("id", cid).select("id");
      if (error || !data || data.length===0) toast("Couldn't remove it. Try again");
      await load(id);
    }
  } catch(err){ toast("Couldn't reach the site. Try again"); }
  finally { busy = false; }
});

/* ── in the list of articles ──────────────────────────────────── */
window.kp_articleRows = function(){ if (off) return; drawRows(); loadRows(); };
async function loadRows(){
  const [c, r] = await Promise.all([
    sb.from("article_counts").select("*"),
    sb.from("article_reactions").select("article_id,user_id,profiles(display_name)").eq("kind","repost")
      .order("created_at",{ascending:false}).limit(300)
  ]);
  if (missing(c.error)){ off = true; return; }
  if (c.error || r.error) return;
  counts = Object.fromEntries((c.data||[]).map(x=>[x.article_id, x])); reposts = r.data||[];
  drawRows();
}
function drawRows(){
  $$("#page [data-counts]").forEach(el=>{
    const id = el.dataset.counts, c = counts[id]; if (!c) return void (el.textContent = "");
    const by = reposts.find(r=>r.article_id===id);
    el.textContent = [c.likes ? "♥ "+c.likes : "", c.comments ? plural(c.comments,"comment") : "",
      c.reposts ? "↻ "+(by ? nameOf(by)+(c.reposts>1 ? " and "+plural(c.reposts-1,"other") : "")+" reposted" : c.reposts) : ""].filter(Boolean).join("  ·  ");
  });
}

/* ── in a person's diary: what they reposted ──────────────────── */
const _renderDiary = renderDiary;
renderDiary = function(){ _renderDiary.apply(this, arguments); showReposts(); };
async function showReposts(){
  const mode = window.kpMode && window.kpMode();
  const who = mode==="mine" ? me : mode==="other" ? new URLSearchParams(location.search).get("diary") : null;
  if (!who || off) return;
  const head = $("#page .pagehead");
  const { data, error } = await sb.from("article_reactions").select("article_id,created_at").eq("user_id",who).eq("kind","repost")
    .order("created_at",{ascending:false}).limit(50);
  if (missing(error)){ off = true; return; }
  const list = (data||[]).map(r=>articleOf(r.article_id)).filter(a=>a && live(a.id));
  if (!list.length || !head || !head.isConnected || view!=="diary") return;    /* the page moved on meanwhile */
  $$("#page .so-reposts").forEach(x=>x.remove());
  head.insertAdjacentHTML("afterend", `<section class="sec so-reposts">
    <div class="sec-h"><h2>Reposted articles</h2><div class="rule"></div></div>
    <div class="ar-more">${list.map(a=>`<a href="#/articles/${esc(encodeURIComponent(a.id))}">↻ ${esc(a.title||"Untitled")}</a>`).join("")}</div></section>`);
}

/* ── who's here ───────────────────────────────────────────────── */
function seen(session){
  const id = session && session.user ? session.user.id : null;
  if (id===me) return;
  me = id;
  Object.keys(pages).forEach(k=>delete pages[k]);
  /* let the sign-in finish first: Supabase holds its lock during this call */
  setTimeout(()=>{ const el = $("#arSocial"); if (el && el.dataset.article) load(el.dataset.article); }, 0);
}
sb.auth.onAuthStateChange((ev, session)=>seen(session));
sb.auth.getSession().then(({data})=>seen(data && data.session));

if (view==="articles" && !openId) renderView();
})();
