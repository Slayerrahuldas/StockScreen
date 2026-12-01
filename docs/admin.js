function note(kind, msg, ok) { const s = $("s-" + kind); s.className = "status " + (ok ? "ok" : "err"); s.textContent = msg; }
function showTools(signedIn) { $("login").hidden = signedIn; $("tools").hidden = !signedIn; }

sb.auth.getSession().then(({ data }) => showTools(!!data.session));
$("signin").addEventListener("click", async () => {
  const { error } = await sb.auth.signInWithPassword({ email: $("email").value.trim(), password: $("pass").value });
  if (error) return note("login", "Sign in failed: " + error.message, false);
  note("login", "", true); $("s-login").className = "status"; showTools(true);
});
$("signout").addEventListener("click", async () => { await sb.auth.signOut(); showTools(false); });

document.querySelectorAll("button[data-kind]").forEach(btn => btn.addEventListener("click", async () => {
  const kind = btn.dataset.kind, file = $("f-" + kind).files[0];
  if (!file) return note(kind, "Choose a file first.", false);
  btn.disabled = true; note(kind, "Importing…", true);
  try {
    const buf = new Uint8Array(await file.arrayBuffer());
    if (kind === "raw") {
      const r = parseRaw(buf);
      const { error } = await sb.rpc("replace_stock", { items: r.items, info: { asOf: r.asOf, importedAt: new Date().toISOString(), source: file.name, rows: r.rows } });
      if (error) throw error;
      note(kind, `Imported ${r.items.length} basepacks from ${r.rows} batch rows` + (r.asOf ? ` (stock as of ${r.asOf})` : "") + (r.skipped ? `. ${r.skipped} rows were skipped because they have no valid UPC.` : "."), true);
    } else {
      const items = parseMaster(buf);
      const { error } = await sb.rpc("replace_master", { items, info: { importedAt: new Date().toISOString(), source: file.name } });
      if (error) throw error;
      note(kind, `Imported ${items.length} items into the master list.`, true);
    }
  } catch (e) { note(kind, "Import failed: " + (e.message || e), false); }
  finally { btn.disabled = false; }
}));
