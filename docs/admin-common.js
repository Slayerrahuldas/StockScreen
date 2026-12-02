// Shared by the MIS and Admin pages. Each page sets window.ROLE to "mis" or "admin" first.
// The password is kept in memory only: reload the page and it asks again.
let pw = "";
function note(kind, msg, ok) { const s = $("s-" + kind); s.className = "status " + (ok ? "ok" : "err"); s.textContent = msg; }
function lock(msg) { pw = ""; $("login").hidden = false; $("tools").hidden = true; if (msg) note("login", msg, false); }

async function rpc(fn, args) {
  const { data, error } = await sb.rpc(fn, args);
  if (error) throw new Error(error.message);
  if (!data.ok) throw new Error(data.error);
  return data;
}

$("signin").addEventListener("click", async () => {
  const typed = $("pass").value;
  try { await rpc("check_password", { who: window.ROLE, pw: typed }); } catch (e) { return note("login", e.message, false); }
  pw = typed; $("pass").value = ""; $("s-login").className = "status";
  $("login").hidden = true; $("tools").hidden = false;
});
$("pass").addEventListener("keydown", e => { if (e.key === "Enter") $("signin").click(); });
$("signout").addEventListener("click", () => lock());

async function importFile(kind, btn) {
  const file = $("f-" + kind).files[0];
  if (!file) return note(kind, "Choose a file first.", false);
  btn.disabled = true; note(kind, "Importing…", true);
  try {
    const buf = new Uint8Array(await file.arrayBuffer()), at = new Date().toISOString();
    if (kind === "raw") {
      const r = parseRaw(buf);
      await rpc("replace_stock", { pw, items: r.items, info: { asOf: r.asOf, importedAt: at, source: file.name, rows: r.rows } });
      note(kind, `Imported ${r.items.length} basepacks from ${r.rows} batch rows` + (r.asOf ? ` (stock as of ${r.asOf})` : "") + (r.skipped ? `. ${r.skipped} rows were skipped because they have no valid UPC.` : "."), true);
    } else {
      const items = parseMaster(buf);
      await rpc("replace_master", { pw, items, info: { importedAt: at, source: file.name } });
      note(kind, `Imported ${items.length} items into the master list.`, true);
    }
  } catch (e) {
    if (e.message === "Wrong password.") return lock("The password was changed. Enter the new one.");
    note(kind, "Import failed: " + e.message, false);
  } finally { btn.disabled = false; }
}
document.querySelectorAll("button[data-kind]").forEach(b => b.addEventListener("click", () => importFile(b.dataset.kind, b)));
