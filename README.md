# Didi's K-point

A drama journal. Every Korean and Chinese series, scored five ways — plot, sequence,
characters, chemistry, impact on me — with room for a write-up, stills and a trailer.

Live at **https://Shahd-M-Elkilany.github.io/didis-k-point/**

---

## Putting it online (about ten minutes, once)

**1. Make the repository**

Go to [github.com/new](https://github.com/new).

- Repository name: `didis-k-point`
- Set it to **Public** (GitHub Pages needs public on a free account)
- Don't add a README — this folder already has one
- Create repository

**2. Upload these files**

On the new repo's page, click **uploading an existing file**, then drag in everything
from this folder:

```
index.html
style.css
app.js
data.json
README.md
.nojekyll
```

Commit them.

**3. Turn on Pages**

Settings → Pages → under *Build and deployment*, set Source to **Deploy from a branch**,
branch **main**, folder **/ (root)**. Save.

Wait a minute, then open `https://YOUR-USERNAME.github.io/didis-k-point/`.
That link is the one you share. Anyone can open it; nobody can change it but you.

---

## Editing it

**4. Make a token — this is what lets the page save**

Go to [Fine-grained tokens](https://github.com/settings/personal-access-tokens/new).

- Token name: `k-point`
- Expiration: whatever you like (you'll make a new one when it runs out)
- Repository access: **Only select repositories** → pick `didis-k-point`
- Permissions → Repository permissions → **Contents: Read and write**
- Generate, then copy the token

**5. Connect once**

On your live site, click **GitHub** in the top right and fill in your username, the
repo name, `main`, and paste the token. Hit Connect.

The token is stored in that browser only. It is never written into the repo — if it
were, anyone reading the page source could rewrite your magazine.

**6. Now just edit**

Click **✎ Edit mode**. Then:

| To do this | Do that |
|---|---|
| Change a title, genres, or a write-up | Click the text and type |
| Set a score | Click or drag along the bar |
| Add a poster or stills | Drag pictures onto the article, paste a screenshot, or click the dotted box |
| Set a poster without opening the show | Drag a picture straight onto its cover in the grid |
| Change a status fast | Hover a cover: ✓ Watched · ▶ Watching · + Watchlist · ? Unsure · ✕ Dropped |
| Score without opening it | Hover a cover and tap a star (half stars work) |
| Count episodes | **+1 ep** on the cover, in *Continue watching*, or on the show page |
| Log a finished show | **✓ Finished** — date, score and one line in a single sheet |
| Fill gaps in bulk | *Needs attention* above the library → **Fix in a list** |
| Move shows between statuses | Library → **Board**, then drag between columns |
| Add a trailer | Paste a YouTube link in the Watch section — it embeds |
| Change how an article looks | Details → Article layout → Standard, Poster-led, Photo essay, Quick take |
| Add a show | **+ Add a show** in the header |

A bar appears at the bottom whenever something is unsaved. **Save to GitHub** commits
it; the live site catches up in about a minute. `Ctrl+S` / `Cmd+S` works too.

Unsaved work is kept in your browser, so closing the tab by accident won't lose it.

---

## The pages

Each one has its own link, so you can send someone straight to it.

| Page | URL ends with | What it is |
|---|---|---|
| The library | `#/library` | Every title, filterable eleven ways |
| The diary | `#/diary` | Month by month, what you actually finished |
| The ranking | `#/ranking` | Everything scored, in one table. Tap a column to rank by plot, chemistry, anything |
| The numbers | `#/numbers` | Your taste, counted — genres, platforms, score drift, you vs. IMDb |
| Next up | `#/next` | The dramas you're excited for, by month and with a line on why, then the watchlist, plus a shuffle button |
| Articles | `#/articles` | Longer writing about K-drama, plus any review or verdict you add to it |

Individual shows have links too: `#/show/vincenzo`.

**Articles:** tap **+ Write an article** for something general, or open a drama and tap
**+ Add to Articles** beside your write-up or your verdict. A write-up or verdict you add is the
same text as on the drama's page, so editing it there updates both. Drafts don't show on the
site, but like everything else they're stored in `data.json`, which is public on GitHub.

**The 2026 recap:** a ticket on the home page and a pop-up each time the site opens, both playing
back the year of whichever diary is on screen. It's worked out live from the diary, counts dramas
watched in 2026 (anything marked watched on 1 January 2027 is filed under December), and hides itself
after 31 January 2027. `#/recap` links straight to it. Everything is in `recap.js` and `recap.css`.

**Library filters:** search, status, needs-a-write-up, release year, watched-in (down to
the month), score band, country, genre, platform, and thirteen sort orders — including
each of the five marks on its own, and the gap between your score and IMDb's.

---

## How the data is shaped

Everything lives in `data.json`. One entry per show:

```json
{
  "id": "mr-plankton",
  "title": "Mr. Plankton",
  "year": 2024,
  "imdb": 8.1,
  "network": "Netflix",
  "genres": "Drama, Comedy, Romance, Tragedy",
  "status": "W",
  "scores": [4.4, 4.5, 4.5, 4.7, 4.5],
  "watched": "2026-01",
  "review": "…",
  "layout": "standard",
  "poster": "images/mr-plankton-1234.jpg",
  "gallery": [{"src": "images/…", "caption": "…"}],
  "videos": [{"url": "https://youtu.be/…", "title": "Trailer"}]
}
```

- `status` — `W` watched, `S` watching, `L` watchlist, `E` excited for, `U` unsure, `D` dropped
- `due`, `why` — only while a show is `E`: the month (`2027-01`) or year you're expecting it, if you picked one, and why you're excited. With no `due`, the page uses the release date
- `scratch` (top level) — the shortlist, as plain names. `scratchRef` remembers which TMDB drama a name is, for ones picked from the suggestions that aren't on the site
- `scores` — plot, sequence, characters, chemistry, impact. The average is worked out for you
- `myRate` — used instead of `scores` where only one overall number came across from the sheet
- `watched` — `2026-03` or just `2026`. For a dropped drama it's when you dropped it, and for one you're still watching, when you started. This is what the *Watched in* filter reads
- `year` — when it came out, which is a different filter

You can edit `data.json` by hand on GitHub if you ever want to. The page reads it fresh
every load.

---

## Things worth knowing

- **Pictures** are committed into `images/` in the repo. Keep them under a few MB each;
  GitHub rejects anything over 100 MB and the page stops you at 20 MB.
- **Video files** aren't a good fit for GitHub Pages — use YouTube links instead, which
  embed and play inline.
- **Two people editing at once** will overwrite each other. It's a personal journal, so
  this is unlikely to bite, but it's worth knowing.
- **If your token expires**, the Save button will say so. Make a new one and reconnect.

---

## Getting around

- **Grid · Cover wall · Board** — switch above the library (or press **V**).
- Tap a platform, country, genre, year or month anywhere to see everything that matches.
- The address bar keeps your filters, so a filtered view can be bookmarked or sent.
- The diary has a heatmap of what you finished each month; The numbers has clickable charts,
  a radar of your five criteria and a side-by-side comparison of any two shows.
- Suggestions ranks your own watchlist by what your scores say you like, and (with a TMDB
  key) finds shows similar to your favourites.

### Keyboard

| Key | Does |
|---|---|
| `/` | Search |
| `?` | Show all shortcuts |
| `E` | Edit mode on / off |
| `V` | Grid · wall · board |
| `←` `→` | Previous / next show (on a show page) |
| `1`–`5` | Score it (edit mode) |
| `W` `S` `L` `U` `D` | Watched · Watching · Watchlist · Unsure · Dropped (edit mode) |
| `F` | Finished it |
| `+` | One more episode |
| `T` | Play the trailer |


---

## A page for every person

Tap any face or crew name to open that person's page (`#/people/<name>`), with every drama of theirs
in the diary on screen. A drama keeps up to 15 cast names from TMDB. Older dramas that only kept six
are topped up by themselves while an editor has the site open; a name TMDB doesn't list has to be
added to the drama's `cast` and `roles` in `data.json`.

---

## Letting everyone look up dramas

**+ Add a show** searches every drama and film on TMDB. Anyone can open a result to see its poster,
story, cast and trailer, and signed-in readers can put it in their own diary. Dramas that readers
add also show up for everyone under the library. None of this changes Didi's own journal.
The lookups go through a small Supabase function so the TMDB key never appears on the site.
Set it up once in the [Supabase dashboard](https://supabase.com/dashboard/project/pbamqurelijpasquvmte):

1. **Edge Functions → Secrets**: add one called `TMDB_KEY` and paste your TMDB key as the value.
2. **Edge Functions → Deploy a new function → Via Editor**: name it exactly `tmdb`, replace
   the sample code with everything in `supabase/functions/tmdb/index.ts`, and deploy.
3. Open the function's settings and turn **Verify JWT** off, then save. Signed-out visitors
   use it too, and the function only answers this site's own read-only lookups.

---

## Likes, comments and reposts on articles

Anyone can like and comment, with no account: guests show as "Anonymous" and can't post links.
Reposting takes a free diary account and puts the article in that person's own diary, under
**The diary**. People can remove their own comments, and the owner and
admins (see `supabase/ADMINS.md`) can remove anyone's.
Set it up once: in Supabase open **SQL Editor → New query**, paste everything in
`supabase/articles-social.sql` and run it. Until then the buttons simply don't show. If you ran an older copy, run it again: nothing is lost.
