THAI LOST TERRITORIES (thai-lost-territories)

TO USE IT
  Unzip the whole folder, then double-click index.html.
  Nothing to install, no server and no build step.

THE MODERN MAP
  With internet: OpenStreetMap data from OpenFreeMap (no key, no sign-up).
  Without it: the page switches to a built-in map with today's borders,
  provinces, rivers and cities. OpenFreeMap is free and has no uptime
  guarantee. To use another MapLibre style host, change LIVE near the top
  of js/app.js. Keep the OpenStreetMap credit shown on the map.

TO PUT IT ONLINE
  Upload the contents of this folder to any static host (GitHub Pages,
  Netlify, Cloudflare Pages or ordinary web space). index.html must sit at
  the top level.

LINK TO ONE MAP
  #rtsd-1940  #phunphon-1957  #thongbai-1963  #wyatt-1984
  #rtsd-2003  #video-2008     #crma-2013

FILES
  index.html             Page text
  css/style.css          Look
  js/claims.js           Map titles, references, dates, recipients and areas
  js/app.js              Behaviour, zone colours, map settings
  data/zones.js          Traced zones as GeoJSON. version "snap" is matched to
                         real borders, "drawn" is as the map drew them.
  data/outlines.js       Lines for "Outline another map", Thailand included
  data/basemap.js        The built-in modern map (Natural Earth)
  data/scans/            Straightened scans, stored as text so they load
                         straight from disk. Web Mercator, 93 to 110 E and
                         0.5 to 25.2 N.
  gis/                   The same data for QGIS: GeoPackage, GeoJSON and CSV.
                         The page doesn't read these files.
  lib/, fonts/           MapLibre GL JS 5.24.0 (BSD-3), Sarabun and Trirong
                         (SIL OFL)

ACCURACY
  Printed maps: roughly 5 to 15 km. Video map: roughly 50 km.
  On the video map, about 16,000 km2 between zones 7 and 10 (Nha Trang to
  Phan Thiet) is filled in. The original scan still shows the gap. The shapes show what each map claims, not
  borders that existed at the time.
