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
  if (!PATHS.some((p) => p.test(path))) return say(400, "That lookup isn't allowed.");

  const key = (Deno.env.get("TMDB_KEY") ?? "").trim();
  if (!key) return say(401, "TMDB_KEY isn't set in Supabase yet.");

  const ask = new URL("https://api.themoviedb.org/3" + path);
  for (const name of PARAMS) {
    const v = url.searchParams.get(name);
    if (v !== null) ask.searchParams.set(name, v.slice(0, 200));
  }
  // TMDB gives out a short "API key" and a long "read access token"; either works here.
  const init: RequestInit = {};
  if (key.startsWith("ey")) init.headers = { Authorization: "Bearer " + key };
  else ask.searchParams.set("api_key", key);

  try {
    const r = await fetch(ask, init);
    const body = await r.text();
    if (r.ok) headers["Cache-Control"] = "public, max-age=3600";
    return new Response(body, { status: r.status, headers });
  } catch (_) {
    return say(502, "Couldn't reach TMDB.");
  }
});
