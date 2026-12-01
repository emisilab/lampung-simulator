# Data peta mode Jelajah 1:1

Berkas di folder ini tidak termasuk lisensi MIT repo.

- `jalan.json`: turunan data jalan dan lahan **© kontributor OpenStreetMap**, dilisensikan [ODbL 1.0](https://opendatacommons.org/licenses/odbl/1-0/). Lihat <https://www.openstreetmap.org/copyright>. Cakupan: jalan tol sampai kabupaten, jalan desa (`unclassified`), jalan lingkungan (`residential`), dan `living_street` se-Lampung, ditambah gang jenis lain (jalan servis dan setapak) di sekitar Bandar Lampung. Diunduh Desember 2026 lewat Overpass API.
- `tinggi.bin`: kisi ketinggian 250 m, diolah dari [Terrain Tiles](https://registry.opendata.aws/terrain-tiles/) (AWS Open Data, format Terrarium dari Mapzen; memakai SRTM dan sumber terbuka lain, lihat [atribusinya](https://github.com/tilezen/joerd/blob/master/docs/attribution.md)).

Cara mengolah ulang: `node tools/peta/olah.mjs <folder data mentah>`.
