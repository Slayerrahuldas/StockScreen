# Current stock (Supabase + static website)

Salespeople open the website (no login) and search the stock list. MIS signs in on `admin.html` and uploads the Excel files; the data is stored in a Supabase database. No server to run.

## One-time setup

1. Create a free project at supabase.com.
2. SQL Editor > New query > paste `supabase.sql` > Run (once).
3. Authentication > Users > Add user > Create new user: the MIS email and password, and tick "Auto Confirm User".
4. **Important:** Authentication > Sign In / Providers > turn **off** "Allow new users to sign up", then save. Otherwise anyone could create an account and upload data.
5. Click Connect at the top of the project (or Project Settings > API Keys): copy the Project URL and the publishable key (`sb_publishable_...`) into `docs/config.js`. Never use the secret key.
6. Put this folder on GitHub, then Settings > Pages > Deploy from branch `main`, folder `/docs`.
7. Open `https://YOUR-NAME.github.io/REPO/admin.html`, sign in, import the master file, then the daily raw file.

Share `https://YOUR-NAME.github.io/REPO/` with salespeople. On Android: Chrome menu > Add to Home screen.

## Every day

MIS opens `admin.html`, signs in and imports the raw CurrentStock file. The list updates for everyone straight away.

## Good to know

- **No login for viewing:** anyone who has the link can see the stock list. The pages ask search engines not to list them, but share the link only with your team.
- Stock is Units ÷ UPC per row, added up per basepack. Items in the raw file but not in the master show as "New item".
- Divisions: CPD, BEVS and FNB show as FNB; PP and OND show as PP. Edit `DIVMAP` in `docs/common.js`.
- Supabase's free plan pauses a project after a week without use. A paused project keeps its data and can be restored from the dashboard.
