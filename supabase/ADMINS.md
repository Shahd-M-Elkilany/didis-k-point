# Setting up admins (once)

After this, you sign in with an email and password on any phone or laptop and the journal is
editable there, on all of them at once. You can also make other people admins.
Everything happens in the [Supabase dashboard](https://supabase.com/dashboard/project/pbamqurelijpasquvmte).

1. **Your account.** On the site, tap **Start your own diary** and sign up with the email you
   want to be the owner (skip this if you already have one).
2. **The admins table.** Open **SQL Editor → New query**, paste everything in `admins.sql`, put
   your email where it says `PUT-YOUR-EMAIL-HERE`, and run it. It should answer "Done".
3. **The GitHub key.** [Make a fine-grained token](https://github.com/settings/personal-access-tokens/new):
   only the `didis-k-point` repository, **Contents: Read and write**. In Supabase open
   **Edge Functions → Secrets** and add it as `JOURNAL_GITHUB_TOKEN`.
4. **The function.** **Edge Functions → Deploy a new function → Via Editor**. Name it exactly
   `journal`, replace the sample code with everything in `functions/journal/index.ts`, deploy,
   then turn **Verify JWT** off in its settings. The function checks the sign-in itself.

Then sign in on each device. To add someone, tap your name → **Admins** and type the email they
signed up with.

- Admins can edit the whole journal, write-ups and scores included, but not the site's code.
- When the GitHub token runs out, admins see "the site's GitHub key in Supabase needs renewing".
  Make a new token and replace the secret.
- To let admins pause and delete accounts, also run `manage-accounts.sql` in the SQL Editor (nothing
  to fill in). The owner can do this to anyone else; an admin only to readers, not other admins.
- A browser that is already unlocked with a token or passcode keeps working as before.
