/* =====================================================================
   aadhaar_district.js  -  Farmer ID NULL / Aadhaar-hash mapped records
   District > Mandal > Village > Farmer drill-down for the dashboard.
   Data (built from the NIC Excel file) lives in data/aadhaar/:
     summary.js   district/mandal/village totals (loaded once)
     m_<id>.js    farmer rows of one mandal (loaded when opened)
   ===================================================================== */
(function () {
  "use strict";
  window.AADHAAR = window.AADHAAR || { rows: {} };
  AADHAAR.put = (id, rows) => { AADHAAR.rows[id] = rows; };
  const BASE = "data/aadhaar/", PAGE_SZ = 100, BUILD = "20261217c";
  const A = { state: "idle", err: "", d: null, m: null, v: null, all: false, sort: null, q: "", page: 0, busy: false };

  const loadJs = src => new Promise((res, rej) => {
    const s = document.createElement("script"); s.src = src + "?v=" + BUILD; s.charset = "utf-8";
    s.onload = () => { s.remove(); res(); }; s.onerror = () => rej(new Error(src)); document.head.appendChild(s);
  });
  const sum = () => AADHAAR.summary;
  const dObj = () => sum().districts.find(x => x.n === A.d);
  const mObj = () => dObj().m.find(x => x.n === A.m);
  const vObj = () => A.v == null ? null : mObj().v[A.v];

  async function init() {
    A.state = "loading"; refresh();
    try { await loadJs(BASE + "summary.js"); A.state = "ok"; }
    catch (e) { A.state = "error"; A.err = "Could not load " + BASE + "summary.js. Keep the data/aadhaar folder next to index.html."; }
    refresh();
  }
  async function ensureMandal() {
    const m = mObj(); if (AADHAAR.rows[m.id]) return true;
    A.busy = true; refresh();
    try { await loadJs(BASE + "m_" + m.id + ".js"); } catch (e) { A.busy = false; A.err = "Could not load " + BASE + "m_" + m.id + ".js (mandal " + m.n + "). Replace the whole data/aadhaar folder with the latest one, then press Ctrl+F5."; refresh(); return false; }
    A.busy = false; return true;
  }

  /* ---------- helpers ---------- */
  const F = { hash: 0, name: 1, father: 2, vi: 3, tr: 4, ts: 5, sn: 6, tk: 7, kh: 8 };
  const sortBy = (list, key) => {
    if (!A.sort) return list;
    const { col, dir } = A.sort, g = x => col === "n" ? x.n : x[col];
    return list.slice().sort((a, b) => { const p = g(a), q = g(b); return dir * (typeof p === "string" ? p.localeCompare(q) : p - q); });
  };
  const th = (label, col, left) => '<th class="' + (left ? "l" : "") + '" data-as="' + col + '">' + label +
    (A.sort && A.sort.col === col ? '<span class="ar">' + (A.sort.dir > 0 ? "▲" : "▼") + "</span>" : "") + "</th>";
  const tot = list => list.reduce((a, x) => ({ f: a.f + x.f, r: a.r + x.r, s: a.s + x.s, k: a.k + x.k }), { f: 0, r: 0, s: 0, k: 0 });

  function levelTable(list, label, attr, extraCol) {
    const T = tot(list), rows = sortBy(list, A.sort ? A.sort.col : "n");
    let h = '<div class="tw"><table><thead><tr>' + th(label, "n", true) + (extraCol ? th(extraCol.h, "cnt") : "") +
      th("Farmers", "f") + th("Land records", "r") + th("Survey nos.", "s") + th("Khata nos.", "k") + "</tr></thead><tbody>";
    for (const x of rows)
      h += '<tr class="dr" ' + attr + '="' + esc(x._key != null ? x._key : x.n) + '"><td class="name">' + esc(x.n) + "</td>" +
        (extraCol ? "<td>" + fmt(extraCol.f(x)) + "</td>" : "") + "<td>" + fmt(x.f) + "</td><td>" + fmt(x.r) + "</td><td>" + fmt(x.s) + "</td><td>" + fmt(x.k) + "</td></tr>";
    return h + "</tbody><tfoot><tr><td>Total</td>" + (extraCol ? "<td>" + fmt(list.reduce((a, x) => a + extraCol.f(x), 0)) + "</td>" : "") +
      "<td>" + fmt(T.f) + "</td><td>" + fmt(T.r) + "</td><td>" + fmt(T.s) + "</td><td>" + fmt(T.k) + "</td></tr></tfoot></table></div>";
  }
  function kpis(list, title, sub) {
    const T = tot(list);
    const c = (cls, k, v, d) => '<div class="ins ' + cls + '"><div class="k">' + k + '</div><div class="v num">' + fmt(v) + "</div>" + (d ? '<div class="d">' + d + "</div>" : "") + "</div>";
    return '<div class="grid3">' + c("P", "Farmers (Farmer ID NULL, Aadhaar hash mapped)", T.f, sub || "") + c("E", "Land records", T.r, "") + c("M", "Survey numbers", T.s, "") + c("", "Khata numbers", T.k, "") + "</div>";
  }
  function bars(list, attr, label) {
    const arr = list.slice().sort((a, b) => b.f - a.f), mx = arr.length ? arr[0].f : 1;
    return arr.map(x => '<button class="wl" ' + attr + '="' + esc(x._key != null ? x._key : x.n) + '"><div class="nm">' + esc(x.n) + '</div><div class="vv">' + fmt(x.f) +
      '</div><div class="tr"><i style="width:' + x.f / mx * 100 + '%;background:var(--P)"></i></div></button>').join("");
  }

  /* ---------- farmer list ---------- */
  function farmerRows() {
    const m = mObj(), all = AADHAAR.rows[m.id] || [], q = A.q.trim().toLowerCase();
    let rows = A.all ? all : all.filter(r => r[F.vi] === A.v);
    if (q) rows = rows.filter(r => r[F.hash].includes(q) || r[F.name].toLowerCase().includes(q) || r[F.father].toLowerCase().includes(q) || r[F.sn].toLowerCase().includes(q) || r[F.kh].toLowerCase().includes(q));
    return rows;
  }
  function farmerTable() {
    if (!AADHAAR.rows[mObj().id]) return '<div class="empty"><b>Farmer data not loaded</b>' + esc(A.err || "Loading…") + '<br><button class="btn" data-aretry>Retry</button></div>';
    const rows = farmerRows(), m = mObj(), pages = Math.max(1, Math.ceil(rows.length / PAGE_SZ));
    if (A.page >= pages) A.page = pages - 1;
    if (!rows.length) return '<div class="empty"><b>No farmers found</b>Try clearing the search.</div>';
    const sl = rows.slice(A.page * PAGE_SZ, A.page * PAGE_SZ + PAGE_SZ);
    let h = '<div class="tw"><table><thead><tr><th class="l">Aadhaar hash</th><th class="l">Farmer name</th><th class="l">Father / husband</th>' + (A.all ? '<th class="l">Village</th>' : "") +
      '<th>Land records</th><th>Survey nos.</th><th class="l">Survey numbers</th><th>Khata nos.</th><th class="l">Khata numbers</th></tr></thead><tbody>';
    for (const r of sl)
      h += '<tr><td class="l" style="font-family:monospace;font-size:12px" title="' + esc(r[F.hash]) + '">' + esc(r[F.hash].slice(0, 12)) + '…<button class="btn" style="padding:1px 8px;margin-left:6px;font-size:11px" data-copy="' + esc(r[F.hash]) + '">Copy</button></td>' +
        '<td class="l">' + esc(r[F.name]) + '</td><td class="l">' + esc(r[F.father]) + "</td>" + (A.all ? '<td class="l">' + esc(m.v[r[F.vi]].n) + "</td>" : "") +
        "<td>" + fmt(r[F.tr]) + "</td><td>" + fmt(r[F.ts]) + '</td><td class="sv">' + esc(r[F.sn]) + "</td><td>" + fmt(r[F.tk]) + '</td><td class="sv">' + esc(r[F.kh]) + "</td></tr>";
    return h + '</tbody></table></div><div class="pager"><span>' + fmt(A.page * PAGE_SZ + 1) + "–" + fmt(Math.min(rows.length, A.page * PAGE_SZ + PAGE_SZ)) + " of " + fmt(rows.length) +
      '</span><span><button class="btn" data-apg="-1"' + (A.page ? "" : " disabled") + '>Prev</button> <button class="btn" data-apg="1"' + (A.page < pages - 1 ? "" : " disabled") + ">Next</button></span></div>";
  }
  function csv() {
    const m = mObj(), rows = farmerRows(), q = v => '"' + String(v == null ? "" : v).replace(/"/g, '""') + '"';
    const lines = [["aadhaar_hash", "farmer_name", "father_or_husband_name", "district", "mandal", "village", "land_records", "survey_numbers_count", "survey_numbers", "khata_numbers_count", "khata_numbers"].join(",")];
    for (const r of rows) lines.push([r[F.hash], r[F.name], r[F.father], A.d, A.m, m.v[r[F.vi]].n, r[F.tr], r[F.ts], r[F.sn], r[F.tk], r[F.kh]].map(q).join(","));
    const a = document.createElement("a");
    a.href = URL.createObjectURL(new Blob(["\ufeff" + lines.join("\n")], { type: "text/csv;charset=utf-8" }));
    a.download = "farmers_" + (A.all ? A.m : mObj().v[A.v].n).replace(/\W+/g, "_") + ".csv"; a.click(); URL.revokeObjectURL(a.href);
  }

  /* ---------- views ---------- */
  function view() {
    let h = "";
    if (A.state === "idle" || A.state === "loading") return '<h2 class="pg">Farmer ID NULL · Aadhaar mapped</h2><div class="empty"><b>Loading data…</b></div>';
    if (A.state === "error") return '<h2 class="pg">Farmer ID NULL · Aadhaar mapped</h2><div class="note">' + esc(A.err) + "</div>";
    if (A.err) h += '<div class="note">' + esc(A.err) + "</div>";
    const S0 = sum();
    if (A.d == null) {
      const nm = S0.districts.reduce((a, d) => a + d.m.length, 0), nv = S0.districts.reduce((a, d) => a + d.m.reduce((b, m) => b + m.v.length, 0), 0);
      h += '<h2 class="pg">Farmer ID NULL · Aadhaar mapped</h2><p class="sub">Farmers whose Farmer ID is NULL but whose Aadhaar hash is mapped, grouped by district. ' +
        S0.districts.length + " districts · " + fmt(nm) + " mandals · " + fmt(nv) + " villages. Click a district to open it.</p>" + kpis(S0.districts);
      h += '<div class="grid2" style="grid-template-columns:1fr 2fr"><div class="panel"><div class="ph"><h3>Farmers by district</h3></div><div class="pb">' + bars(S0.districts, "data-ad") + "</div></div>" +
        '<div class="panel"><div class="ph"><h3>District-wise detail</h3></div>' + levelTable(S0.districts, "District", "data-ad", { h: "Mandals", f: d => d.m.length }) + "</div></div>";
    } else if (A.m == null) {
      const d = dObj();
      h += '<h2 class="pg">' + esc(d.n) + '</h2><p class="sub">' + d.m.length + " mandals. Click a mandal to open its villages.</p>" + kpis(d.m);
      h += '<div class="panel"><div class="ph"><h3>Mandal-wise</h3></div>' + levelTable(d.m, "Mandal", "data-am", { h: "Villages", f: m => m.v.length }) + "</div>";
    } else if (A.v == null && !A.all) {
      const m = mObj(), vl = m.v.map((v, i) => Object.assign({ _key: i }, v));
      h += '<h2 class="pg">' + esc(m.n) + '</h2><p class="sub">' + esc(A.d) + " district · " + vl.length + " villages. Click a village to see its farmers, or " +
        '<button class="btn" data-aall>view all ' + fmt(m.f) + " farmers in this mandal</button></p>" + kpis(vl);
      h += '<div class="panel"><div class="ph"><h3>Village-wise</h3></div>' + levelTable(vl, "Village", "data-av") + "</div>";
    } else {
      const m = mObj(), v = vObj();
      h += '<h2 class="pg">' + esc(A.all ? m.n + " (all villages)" : v.n) + '</h2><p class="sub">' + esc(A.d) + " district · " + esc(m.n) + " mandal</p>";
      h += kpis(A.all ? m.v : [v]);
      h += '<div class="panel"><div class="ph"><h3>Farmers</h3><div class="tools"><input type="search" id="aq" placeholder="Search Aadhaar hash, name, survey / khata no." value="' + esc(A.q) +
        '"><button class="btn" data-acsv>Download CSV</button></div></div><div id="arec">' + (A.busy ? '<div class="empty"><b>Loading farmers…</b></div>' : farmerTable()) + "</div></div>";
    }
    return h;
  }
  function crumbHtml() {
    const b = (g, t) => '<button data-a="' + g + '">' + esc(t) + '</button><span class="sep">/</span>';
    let h = '<button data-go="home">Overview</button><span class="sep">/</span>';
    if (A.d == null) return h + '<span class="cur">Farmer ID NULL · Aadhaar mapped</span>';
    h += b("root", "Farmer ID NULL");
    if (A.m == null) return h + '<span class="cur">' + esc(A.d) + "</span>";
    h += b("d", A.d);
    if (A.v == null && !A.all) return h + '<span class="cur">' + esc(A.m) + "</span>";
    return h + b("m", A.m) + '<span class="cur">' + esc(A.all ? "All villages" : mObj().v[A.v].n) + "</span>";
  }

  /* ---------- events ---------- */
  function go(p) { Object.assign(A, { sort: null, q: "", page: 0, err: "" }, p); refresh(); const mn = document.getElementById("main"); if (mn) mn.scrollTop = 0; }
  async function open(p) { go(p); if (await ensureMandal()) refresh(); }
  function wire(el) {
    el.onclick = e => {
      const t = e.target; let b;
      if ((b = t.closest("[data-copy]"))) { navigator.clipboard && navigator.clipboard.writeText(b.dataset.copy); b.textContent = "Copied"; setTimeout(() => b.textContent = "Copy", 1200); return; }
      if ((b = t.closest("[data-ad]"))) return go({ d: b.dataset.ad, m: null, v: null, all: false });
      if ((b = t.closest("[data-am]"))) return go({ m: b.dataset.am, v: null, all: false });
      if ((b = t.closest("[data-av]"))) return open({ v: +b.dataset.av, all: false });
      if (t.closest("[data-aall]")) return open({ v: null, all: true });
      if (t.closest("[data-acsv]")) return csv();
      if (t.closest("[data-aretry]")) return open({});
      if ((b = t.closest("[data-apg]"))) { A.page += +b.dataset.apg; document.getElementById("arec").innerHTML = farmerTable(); return; }
      if ((b = t.closest("[data-as]"))) {
        const c = b.dataset.as === "cnt" ? "n" : b.dataset.as;
        A.sort = A.sort && A.sort.col === c ? { col: c, dir: -A.sort.dir } : { col: c, dir: c === "n" ? 1 : -1 }; refresh();
      }
    };
    const q = el.querySelector("#aq");
    if (q) { let tm; q.oninput = () => { clearTimeout(tm); tm = setTimeout(() => { A.q = q.value; A.page = 0; document.getElementById("arec").innerHTML = farmerTable(); }, 250); }; }
  }
  function refresh() {
    if (S.view !== "aadhaar") return;
    const el = document.getElementById("view");
    document.getElementById("crumbs").innerHTML = A.state === "ok" ? crumbHtml() : '<button data-go="home">Overview</button><span class="sep">/</span><span class="cur">Farmer ID NULL · Aadhaar mapped</span>';
    el.classList.remove("first"); el.innerHTML = view(); wire(el);
  }

  /* ---------- hook into the dashboard (its own code is not edited) ---------- */
  const _route = window.route, _buildNav = window.buildNav;
  window.route = function () {
    if (S.view !== "aadhaar") return _route();
    markNav(); if (A.state === "idle") init(); else refresh(); refresh();
  };
  window.buildNav = function () {
    _buildNav();
    const nv = document.getElementById("nav"), anchor = [...nv.querySelectorAll(".grp")].find(g => /District-wise land/i.test(g.textContent));
    const g = document.createElement("div"); g.className = "grp"; g.textContent = "Farmer ID NULL";
    const b = document.createElement("button"); b.className = "nav"; b.dataset.v = "aadhaar";
    b.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2"/></svg><span class="t">Aadhaar mapped · districts</span>';
    nv.insertBefore(g, anchor || null); nv.insertBefore(b, anchor || null);
  };
  document.getElementById("crumbs").addEventListener("click", e => {
    const b = e.target.closest("[data-a]"); if (!b || S.view !== "aadhaar") return;
    const g = b.dataset.a;
    if (g === "root") go({ d: null, m: null, v: null, all: false });
    else if (g === "d") go({ m: null, v: null, all: false });
    else if (g === "m") go({ v: null, all: false });
  });
})();
