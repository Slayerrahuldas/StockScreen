# Current stock (Supabase + static website)

Salespeople open `index.html` (no login) and search the stock list. MIS uses `mis.html` to upload the daily stock file. The admin uses `admin.html` to upload the daily file and the master file, and to change both passwords. There are no emails, only two passwords, kept hashed inside the database.

## One-time setup

1. Create a free project at supabase.com.
2. SQL Editor > New query > paste `supabase.sql` > Run.
3. New query, then run this with your own passwords (at least 8 characters each):

       select set_initial_passwords('YOUR-ADMIN-PASSWORD', 'YOUR-MIS-PASSWORD');

   Do not save these passwords in any file or in GitHub. You can change both later on the admin page.
4. Click Connect at the top of the project (or Project Settings > API Keys): copy the Project URL and the publishable key (`sb_publishable_...`) into `docs/config.js`. Never use the secret key.
5. Put this folder on GitHub, then Settings > Pages > Deploy from branch `main`, folder `/docs`.
6. Open `https://YOUR-NAME.github.io/REPO/admin.html`, enter the admin password, import the master file, then the daily raw file.

Share `index.html` with salespeople and `mis.html` with the MIS person. On Android: Chrome menu > Add to Home screen.

## Good to know

- After 10 wrong passwords in 15 minutes, further tries are refused for a while.
- Forgot the admin password? In the SQL Editor run:
  `update app_auth set hash = extensions.crypt('NEW-PASSWORD', extensions.gen_salt('bf')) where who = 'admin';`
- Anyone with the link can view the stock list. The pages ask search engines not to list them.
- MRP comes from the daily file: for each basepack, the batch with the latest PKM (packing month); a tie goes to the later expiry date. If an item is not in today's file the tool shows the last MRP it saw, and then the MRP in the master list.
- Search: one box for code or name, one for MRP (exact match, so 235 finds MRP 235 only), and the division filter.
- Stock is Units ÷ UPC per row, added up per basepack. Items in the raw file but not in the master show as "New item".
- Divisions: CPD, BEVS and FNB show as FNB; PP and OND show as PP. Edit `DIVMAP` in `docs/common.js`.
- Supabase's free plan pauses a project after a week without use. A paused project keeps its data.
