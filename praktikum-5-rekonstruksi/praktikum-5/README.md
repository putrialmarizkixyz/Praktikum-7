# Praktikum 5 - Sistem Review Film

**Catatan penting:** arsip ini merupakan rekonstruksi kerja berdasarkan laporan Praktikum 5 yang tersedia, bukan ZIP asli yang pernah dikumpulkan. Laporan menyebut file `server-film.js`, `client-film.js`, dan `data/reviews.json`, endpoint CRUD `/reviews`, serta integrasi TMDB. Beberapa detail implementasi server tidak tampil lengkap di laporan sehingga kode ini disusun ulang agar dapat dijalankan.

## Persyaratan
- Node.js 18 atau lebih baru (menggunakan `fetch` bawaan Node.js).
- API key TMDB untuk fitur pencarian/detail film.

## Menjalankan server
```bash
node server-film.js
```
Server berjalan di `http://localhost:3000`.

## Menjalankan client console
Buka terminal kedua:
```bash
node client-film.js
```

## Endpoint review
- `GET /reviews`
- `GET /reviews?judulFilm=Avengers`
- `GET /reviews/:id`
- `POST /reviews`
- `PUT /reviews/:id`
- `DELETE /reviews/:id`

Contoh body POST/PUT:
```json
{
  "judulFilm": "The Avengers",
  "namaReviewer": "Nama Reviewer",
  "rating": 4.5,
  "komentar": "Film yang menarik."
}
```

## Endpoint TMDB
- `GET /tmdb/search?query=Avengers`
- `GET /tmdb/movie/24428`

Atur `TMDB_API_KEY` sebagai environment variable. Contoh PowerShell:
```powershell
$env:TMDB_API_KEY="API_KEY_KAMU"
node server-film.js
```

## Data
Review disimpan secara lokal pada `data/reviews.json`.
