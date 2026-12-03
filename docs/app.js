const COLS = [["division", "Division"], ["code", "Basepack code"], ["name", "Item description"], ["mrp", "MRP", 1], ["cases", "Stock (cases)", 1]];
let items = [], hasStock = false, sortKey = null, sortDir = 1;

function render() {
  const toks = $("q").value.trim().toLowerCase().split(/\s+/).filter(Boolean), dv = $("div").value;
  const mtxt = $("qm").value.trim().replace(/,/g, ""), mn = mtxt === "" ? null : Number(mtxt);
  let list = items.filter(r => (!dv || r.division === dv) &&
    toks.every(t => r.name.toLowerCase().includes(t) || r.code.startsWith(t)) &&
    (mn === null || (!isNaN(mn) && r.mrp != null && Math.abs(r.mrp - mn) < 0.005)));
  if (sortKey) {
    const v = r => { const x = sortKey === "code" ? Number(r.code) : r[sortKey]; return x == null ? -1 : x; };
    list = list.slice().sort((a, b) => { const x = v(a), y = v(b); return (typeof x === "string" ? x.localeCompare(y) : x - y) * sortDir; });
  }
  $("head").innerHTML = COLS.map(c => `<th data-k="${c[0]}"${c[2] ? ' class="n"' : ""}>${c[1]}${sortKey === c[0] ? (sortDir > 0 ? " ▲" : " ▼") : ""}</th>`).join("");
  $("body").innerHTML = list.length ? list.map(r => `<tr><td class="div">${esc(r.division)}</td><td class="code">${esc(r.code)}</td>` +
    `<td class="name">${esc(r.name)}${r.isNew ? '<span class="tag">New item</span>' : ""}</td>` +
    `<td class="mrp n">${r.mrp == null ? "–" : fmt(r.mrp, r.mrp % 1 ? 2 : 0)}</td>` +
    `<td class="stock n${r.cases === 0 ? " z" : ""}">${r.cases == null ? "–" : fmt(r.cases, 2)}</td></tr>`).join("")
    : '<tr><td colspan="5" class="empty">No items match. Try a different name, code or MRP.</td></tr>';
  const total = list.reduce((s, r) => s + (r.cases || 0), 0);
  $("sum").textContent = hasStock ? `${list.length} items, ${fmt(total, 2)} cases in total` : `${list.length} items`;
}

async function init() {
  try {
    const d = await loadStock();
    items = d.items; hasStock = d.hasStock;
    const divs = [...new Set(items.map(i => i.division).filter(Boolean))].sort();
    $("div").innerHTML = '<option value="">All divisions</option>' + divs.map(x => `<option>${esc(x)}</option>`).join("");
    const s = d.info.stock, news = items.filter(i => i.isNew).length;
    $("meta").textContent = !d.hasMaster ? "No master list yet. MIS needs to import one."
      : !d.hasStock ? "No stock file has been imported yet."
      : `Stock as of ${s.asOf || "unknown date"}. Last updated ${new Date(s.importedAt).toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}.` +
        (news ? ` ${news} items are not in the master list and are marked “New item”.` : "");
    render();
  } catch { $("meta").textContent = "Can’t load the stock list. Check your internet connection and try again."; }
}

$("q").addEventListener("input", render);
$("qm").addEventListener("input", render);
$("div").addEventListener("change", render);
$("head").addEventListener("click", e => {
  const th = e.target.closest("th");
  if (!th) return;
  sortDir = sortKey === th.dataset.k ? -sortDir : 1; sortKey = th.dataset.k;
  render();
});
render(); init();
