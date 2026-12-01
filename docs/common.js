// Division merging. Edit here to change the grouping; no re-import is needed.
const DIVMAP = { CPD: "FNB", BEVS: "FNB", FNB: "FNB", OND: "PP", PP: "PP" };
const normDiv = d => { d = String(d || "").trim().toUpperCase(); return DIVMAP[d] || d; };
const sb = supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY);
const $ = id => document.getElementById(id);
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const fmt = (n, d) => n.toLocaleString("en-IN", { minimumFractionDigits: d, maximumFractionDigits: d });
const numOrNull = v => (v == null ? null : Number(v));

async function fetchAll(table, orderBy) {  // the API returns at most 1000 rows per request
  const out = [];
  for (let from = 0; ; from += 1000) {
    const { data, error } = await sb.from(table).select("*").order(orderBy).range(from, from + 999);
    if (error) throw error;
    out.push(...data);
    if (data.length < 1000) return out;
  }
}

// Master list + latest stock file -> one list. Items only in the stock file are marked isNew.
async function loadStock() {
  const [master, stock, meta] = await Promise.all([fetchAll("master_items", "pos"), fetchAll("stock", "code"), sb.from("meta").select("*")]);
  if (meta.error) throw meta.error;
  const info = Object.fromEntries(meta.data.map(m => [m.key, m.value]));
  const hasStock = !!info.stock, got = new Map(stock.map(s => [s.code, s])), known = new Set();
  const items = master.map(m => {
    known.add(m.code);
    const s = got.get(m.code);
    return { code: m.code, name: m.name, isNew: false, division: normDiv(m.division || (s && s.division)),
             mrp: numOrNull(m.mrp != null ? m.mrp : s && s.mrp), cases: hasStock ? (s ? Number(s.cases) : 0) : null };
  });
  stock.filter(s => !known.has(s.code)).forEach(s => items.push({ code: s.code, name: s.name || s.code, isNew: true,
    division: normDiv(s.division), mrp: numOrNull(s.mrp), cases: Number(s.cases) }));
  return { items, info, hasStock, hasMaster: master.length > 0 };
}
