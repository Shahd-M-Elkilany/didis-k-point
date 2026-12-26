// Didi's K-point — shared drama lookups.
// Visitors' browsers ask this function, and it asks TMDB with the key kept in
// Supabase (Edge Functions → Secrets → TMDB_KEY). The key never reaches the page.
// Only the read-only lookups the site uses are allowed through.
// "Verify JWT" must be OFF for this function: signed-out visitors use it too.

const SITES = ["https://shahd-m-elkilany.github.io", "http://localhost:8000"];

const PATHS = [
  /^\/search\/(tv|movie)$/,
  /^\/discover\/tv$/,
  /^\/(tv|movie)\/\d{1,9}$/,
  /^\/(tv|movie)\/\d{1,9}\/recommendations$/,
];
const PARAMS = [
  "query", "include_adult", "language", "page", "append_to_response",
  "with_origin_country", "sort_by", "vote_count.gte",
  "first_air_date.gte", "first_air_date.lte",
];

// The same public address and publishable key the website itself uses.
const SB_URL = "https://pbamqurelijpasquvmte.supabase.co";
const SB_KEY = "sb_publishable_ki1iJZtkXr4-UXW60RXtTg_XLb2TRpQ";

function askTmdb(ask: URL, key: string) {
  // TMDB gives out a short "API key" and a long "read access token"; either works here.
  const init: RequestInit = {};
  if (key.startsWith("ey")) init.headers = { Authorization: "Bearer " + key };
  else ask.searchParams.set("api_key", key);
  return fetch(ask, init);
}

// Every drama readers have added to their own diaries, for the whole site to use.
// Only the TMDB numbers are taken from the diaries; titles, pictures and stories come
// from TMDB, so nobody can put their own words on the site this way.
let shared: { at: number; body: string } | null = null;
async function sharedDramas(key: string): Promise<string> {
  if (shared && Date.now() - shared.at < 5 * 60_000) return shared.body;
  const r = await fetch(
    SB_URL + "/rest/v1/diary?select=show->tmdbId,show->kind&show->tmdbId=not.is.null" +
      "&order=updated_at.desc&limit=1000",
    { headers: { apikey: SB_KEY } },
  );
  if (!r.ok) throw new Error("diary " + r.status);
  const ids = new Set<string>();
  for (const x of await r.json()) {
    if (Number.isInteger(x.tmdbId) && x.tmdbId > 0) ids.add((x.kind === "film" ? "movie" : "tv") + "/" + x.tmdbId);
  }
  const todo = [...ids].slice(0, 120), shows: unknown[] = [];
  for (let i = 0; i < todo.length; i += 15) {
    const got = await Promise.all(todo.slice(i, i + 15).map(async (p) => {
      try {
        const d = await askTmdb(new URL("https://api.themoviedb.org/3/" + p), key);
        if (!d.ok) return null;
        const t = await d.json();
        if (t.adult) return null;
        return {
          id: t.id, kind: p.split("/")[0], title: t.name || t.title,
          year: String(t.first_air_date || t.release_date || "").slice(0, 4),
          overview: t.overview, poster: t.poster_path,
        };
      } catch (_) {
        return null;
      }
    }));
    shows.push(...got.filter(Boolean));
  }
  const body = JSON.stringify({ shows });
  shared = { at: Date.now(), body };
  return body;
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Origin": SITES.includes(origin) ? origin : SITES[0],
    "Access-Control-Allow-Methods": "GET, OPTIONS",
    "Access-Control-Allow-Headers": "apikey, content-type",
    "Vary": "Origin",
    "Content-Type": "application/json",
  };
  const say = (status: number, message: string) =>
    new Response(JSON.stringify({ message }), { status, headers });

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (req.method !== "GET") return say(405, "Only lookups are allowed.");
  if (!SITES.includes(origin)) return say(403, "This only works from Didi's K-point.");

  const url = new URL(req.url);
  const path = url.pathname.replace(/^(\/functions\/v1)?\/tmdb/, "");
  if (path !== "/shared" && !PATHS.some((p) => p.test(path))) return say(400, "That lookup isn't allowed.");

  const key = (Deno.env.get("TMDB_KEY") ?? "").trim();
  if (!key) return say(401, "TMDB_KEY isn't set in Supabase yet.");

  if (path === "/shared") {
    try {
      const body = await sharedDramas(key);
      headers["Cache-Control"] = "public, max-age=300";
      return new Response(body, { status: 200, headers });
    } catch (_) {
      return say(502, "Couldn't read the shared list.");
    }
  }

  const ask = new URL("https://api.themoviedb.org/3" + path);
  for (const name of PARAMS) {
    const v = url.searchParams.get(name);
    if (v !== null) ask.searchParams.set(name, v.slice(0, 200));
  }
  try {
    const r = await askTmdb(ask, key);
    const body = await r.text();
    if (r.ok) headers["Cache-Control"] = "public, max-age=3600";
    return new Response(body, { status: r.status, headers });
  } catch (_) {
    return say(502, "Couldn't reach TMDB.");
  }
});
