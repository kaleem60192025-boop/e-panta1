Land Parcel Reconciliation - Executive Dashboard
================================================
Open index.html in Chrome/Edge (keep the "data" folder next to it).

Menu
  Overview ................. executive summary, district league table, priority mandals
  Khata / LP search ........ district > mandal > village, then type a khata number:
                             numbers in that village are suggested as you type
  District-wise land parcels drill down district > mandal > village > farmers
  Registrations to be done .. Farmer ID null, and Pending APFR
  Shortcut: press "/" anywhere to open Khata search.

Add a new district (index.html never changes):
  python build_district.py new_district.csv
  -> writes data/<district>.js and adds it to data/manifest.js
Or by hand: drop the district .js file in data/ and add its file name to data/manifest.js.
