// Reads the two Excel files in the browser (needs the SheetJS library: XLSX).
const key = v => String(v ?? "").toLowerCase().replace(/[^a-z0-9]/g, "");
const text = v => (v == null ? "" : v instanceof Date ? v.toLocaleDateString("en-GB") : String(v).trim());
const num = v => { const s = String(v ?? "").replace(/,/g, "").trim(); const n = s === "" ? NaN : Number(s); return isNaN(n) ? null : n; };
const CODE = ["basepackcode", "bsepackcode", "basepack"];
const RAW = { required: { code: CODE, units: ["units"], upc: ["upc"] }, optional: { division: ["division"], name: ["productname"], mrp: ["mrp"] },
  message: "This does not look like the CurrentStock file (needs Basepack Code, Units and UPC columns)." };
const MASTER = { required: { code: CODE, name: ["itemdescription", "itemname", "description"] }, optional: { division: ["division"], mrp: ["mrp"] },
  message: "This does not look like the master file (needs Basepack Code and Item Description columns)." };

function locate(buf, spec) {
  const wb = XLSX.read(buf, { type: "array" }), wanted = { ...spec.required, ...spec.optional };
  for (const sn of wb.SheetNames) {
    const rows = XLSX.utils.sheet_to_json(wb.Sheets[sn], { header: 1, raw: true, defval: "" });
    for (let h = 0; h < Math.min(rows.length, 60); h++) {
      const keys = rows[h].map(key), cols = {};
      for (const n in wanted) { const j = keys.findIndex(k => wanted[n].includes(k)); cols[n] = j < 0 ? null : j; }
      if (Object.keys(spec.required).every(n => cols[n] !== null)) return { rows, h, cols };
    }
  }
  throw new Error(spec.message);
}
const cell = (row, cols, n) => (cols[n] == null ? undefined : row[cols[n]]);

function parseRaw(buf) {  // cases = Units / UPC, added up per basepack
  const { rows, h, cols } = locate(buf, RAW), items = {};
  let asOf = "", used = 0, skipped = 0;
  for (const row of rows.slice(0, h)) { const k = row.findIndex(c => text(c) === "Date:"); if (k >= 0 && !asOf) asOf = row.slice(k + 1).map(text).find(Boolean) || ""; }
  for (const row of rows.slice(h + 1)) {
    const code = text(cell(row, cols, "code"));
    if (!code) continue;  // the "Grand Total in Units" line has no basepack code
    const units = num(cell(row, cols, "units")), upc = num(cell(row, cols, "upc"));
    if (units === null || !(upc > 0)) { skipped++; continue; }
    const it = items[code] || (items[code] = { code, division: text(cell(row, cols, "division")), name: text(cell(row, cols, "name")), mrp: num(cell(row, cols, "mrp")), cases: 0 });
    it.cases += units / upc; used++;
  }
  const list = Object.values(items);
  if (!list.length) throw new Error("No stock rows were found in the file.");
  return { items: list, asOf, rows: used, skipped };
}

function parseMaster(buf) {
  const { rows, h, cols } = locate(buf, MASTER), seen = new Set(), items = [];
  for (const row of rows.slice(h + 1)) {
    const code = text(cell(row, cols, "code"));
    if (!code || seen.has(code)) continue;
    seen.add(code);
    items.push({ code, division: text(cell(row, cols, "division")), name: text(cell(row, cols, "name")), mrp: num(cell(row, cols, "mrp")) });
  }
  if (!items.length) throw new Error("No items were found in the master file.");
  return items;
}
