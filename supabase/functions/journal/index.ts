// Didi's K-point — saving for admins.
// An admin signed in on the site has no GitHub token. Their browser asks this
// function, which checks they're in the admins table and then talks to GitHub with
// the token kept in Supabase (Edge Functions → Secrets → JOURNAL_GITHUB_TOKEN).
// It can only touch the journal's own files, never the site's code.
// "Verify JWT" must be OFF: the function checks the sign-in itself.

const REPO = "Shahd-M-Elkilany/didis-k-point";
const BRANCH = "main";
const SITES = ["https://shahd-m-elkilany.github.io", "http://localhost:8000"];
const PUBLISHABLE_KEY = "sb_publishable_ki1iJZtkXr4-UXW60RXtTg_XLb2TRpQ"; // public, same as on the page

const JOURNAL = /^(data|articles)\.json$/;
const PICTURE = /^images\/[\w-][\w.-]{0,150}\.(jpe?g|png|webp|gif|avif)$/i;

async function isAdmin(auth: string): Promise<boolean> {
  // Asked with the visitor's own sign-in: Supabase checks it is genuine, and the
  // table only ever shows people their own row.
  const r = await fetch(Deno.env.get("SUPABASE_URL") + "/rest/v1/admins?select=role", {
    headers: { apikey: PUBLISHABLE_KEY, Authorization: auth },
  });
  if (!r.ok) return false;
  const rows = await r.json();
  return Array.isArray(rows) && rows.length === 1 && ["owner", "admin"].includes(rows[0].role);
}

Deno.serve(async (req: Request) => {
  const origin = req.headers.get("origin") ?? "";
  const headers: Record<string, string> = {
    "Access-Control-Allow-Origin": SITES.includes(origin) ? origin : SITES[0],
    "Access-Control-Allow-Methods": "GET, PUT, DELETE, OPTIONS",
    "Access-Control-Allow-Headers": "authorization, apikey, content-type, accept",
    "Vary": "Origin",
    "Cache-Control": "no-store",
    "Content-Type": "application/json",
  };
  const say = (status: number, message: string, code?: string) =>
    new Response(JSON.stringify({ message, code }), { status, headers });

  if (req.method === "OPTIONS") return new Response(null, { status: 204, headers });
  if (!["GET", "PUT", "DELETE"].includes(req.method)) return say(405, "Not allowed.");

  const path = new URL(req.url).pathname.replace(/^(\/functions\/v1)?\/journal\//, "");
  const allowed = PICTURE.test(path) || (JOURNAL.test(path) && req.method !== "DELETE");
  if (!allowed) return say(400, "Only the journal and its pictures can be changed here.");

  const auth = req.headers.get("authorization") ?? "";
  if (!/^Bearer \S+$/.test(auth)) return say(401, "Sign in first.");
  if (!(await isAdmin(auth))) return say(403, "This account isn't an admin.");

  const token = (Deno.env.get("JOURNAL_GITHUB_TOKEN") ?? "").trim();
  if (!token) return say(503, "JOURNAL_GITHUB_TOKEN isn't set in Supabase yet.", "site_key");

  const raw = req.method === "GET" && (req.headers.get("accept") ?? "").includes("vnd.github.raw");
  const init: RequestInit = {
    method: req.method,
    headers: {
      Authorization: "Bearer " + token,
      Accept: raw ? "application/vnd.github.raw" : "application/vnd.github+json",
      "X-GitHub-Api-Version": "2022-11-28",
      "User-Agent": "didis-k-point",
    },
  };
  let url = `https://api.github.com/repos/${REPO}/contents/${path}`;
  if (req.method === "GET") {
    url += `?ref=${BRANCH}`;
  } else {
    const b = await req.json().catch(() => null);
    if (!b || typeof b !== "object") return say(400, "Nothing to save.");
    const message = String(b.message ?? "Update the journal").slice(0, 200);
    const sha = typeof b.sha === "string" ? b.sha : undefined;
    init.body = JSON.stringify(
      req.method === "PUT"
        ? { message, content: String(b.content ?? ""), sha, branch: BRANCH }
        : { message, sha, branch: BRANCH },
    );
  }

  try {
    const r = await fetch(url, init);
    if (r.status === 401 || r.status === 403) {
      return say(503, "The site's GitHub key was refused. Renew JOURNAL_GITHUB_TOKEN in Supabase.", "site_key");
    }
    return new Response(await r.text(), { status: r.status, headers });
  } catch (_) {
    return say(502, "Couldn't reach GitHub.");
  }
});
