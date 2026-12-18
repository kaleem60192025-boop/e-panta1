#!/usr/bin/env python3
"""
Build per-district data files for the Land Parcel dashboard.

Usage:
  python build_district.py 502.csv                      # one JS file per district found in the CSV
  python build_district.py new_district.csv             # add / refresh just the districts in that CSV

Output: data/<district>.js  (+ data/manifest.js is updated automatically)
The dashboard (index.html) never needs editing.
"""
import argparse, json, os, re, sys
import pandas as pd

STATUS = {"MATCHED": "M", "EXCESS APFR": "E", "PENDING APFR": "P"}

def slug(s): return re.sub(r"[^a-z0-9]+", "_", s.lower()).strip("_")

def clean(v):
    v = str(v).strip()
    return v

def is_null_id(s):
    return s.str.strip().str.lower().isin(["", "null", "none", "nan", "nil", "0"])

def build(df):
    """Every farmer row is kept. Each village's rows are stored as one JSON string
    (the dashboard unpacks a village only when it is opened or searched), and MATCHED
    rows leave NIC survey/khata blank when identical to APFR to save space."""
    out = []
    for (mandal), dm in df.groupby("mandal_name", sort=True):
        villages = []
        for village, dv in dm.groupby("village_name", sort=True):
            c = {}
            for k, code in STATUS.items():
                d = dv[dv.status == k]
                c[code] = [int(len(d)), int(d.apfr_lp_count.sum()), int(d.nic_lp_count.sum())]
            rows, nn = [], 0
            for r in dv.itertuples(index=False):
                fid = None if r.farmer_id.strip().lower() in ("", "null", "none", "nan", "nil", "0") else r.farmer_id.strip()
                if fid is None: nn += 1
                aS, nS = clean(r.apfr_survey_numbers), clean(r.nic_survey_numbers)
                aK, nK = clean(r.apfr_khata_numbers), clean(r.nic_khata_numbers)
                rows.append([fid, clean(r.farmer_name), clean(r.identifier_name),
                             STATUS.get(r.status, "?"),
                             int(r.apfr_lp_count), int(r.nic_lp_count),
                             aS, "" if nS == aS else nS, aK, "" if nK == aK else nK])
            villages.append({"n": village, "c": c, "nn": nn,
                             "f": json.dumps(rows, ensure_ascii=False, separators=(",", ":"))})
        out.append({"n": mandal, "v": villages})
    return out

def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("csv")
    ap.add_argument("--out", default="data")
    a = ap.parse_args()
    os.makedirs(a.out, exist_ok=True)
    df = pd.read_csv(a.csv, dtype=str, keep_default_na=False)
    for c in ("apfr_lp_count", "nic_lp_count"):
        df[c] = pd.to_numeric(df[c], errors="coerce").fillna(0).astype(int)
    df["status"] = df["status"].str.strip().str.upper()
    for c in ("district_name", "mandal_name", "village_name"):
        df[c] = df[c].str.strip()
    files = []
    for dist, dd in df.groupby("district_name", sort=True):
        payload = {"name": dist,
                   "fields": ["farmerId", "farmerName", "identifierName", "status", "apfrParcels", "nicParcels",
                              "apfrSurvey", "nicSurvey", "apfrKhata", "nicKhata"],
                   "mandals": build(dd)}
        fn = slug(dist) + ".js"
        with open(os.path.join(a.out, fn), "w", encoding="utf-8") as f:
            f.write("DistrictData.register(" + json.dumps(payload, ensure_ascii=False, separators=(",", ":")) + ");\n")
        print(f"{fn}: {len(dd):,} rows, {os.path.getsize(os.path.join(a.out, fn))/1e6:.1f} MB")
        files.append(fn)
    # update manifest (merge with existing)
    mp = os.path.join(a.out, "manifest.js")
    existing = []
    if os.path.exists(mp):
        existing = re.findall(r'"([^"]+\.js)"', open(mp, encoding="utf-8").read())
    allf = sorted(set(existing) | set(files))
    with open(mp, "w", encoding="utf-8") as f:
        f.write("// List of district data files. build_district.py keeps this up to date;\n"
                "// to add a district by hand, drop its .js file in this folder and add its name here.\n")
        f.write("window.DASHBOARD_DISTRICT_FILES = " + json.dumps(allf, indent=2) + ";\n")
    print("manifest:", allf)

if __name__ == "__main__":
    main()
