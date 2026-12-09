const http = require('http');
const readline = require('readline');
const HOST = 'localhost';
const PORT = 3000;
const rl = readline.createInterface({ input: process.stdin, output: process.stdout });
function tanya(q) { return new Promise(resolve => rl.question(q, resolve)); }
function request(method, endpoint, data = null) {
  return new Promise((resolve, reject) => {
    const body = data === null ? null : JSON.stringify(data);
    const req = http.request({ hostname: HOST, port: PORT, path: endpoint, method, headers: body ? { 'Content-Type': 'application/json', 'Content-Length': Buffer.byteLength(body) } : {} }, res => {
      let raw = ''; res.on('data', c => raw += c); res.on('end', () => { let parsed = null; try { parsed = raw ? JSON.parse(raw) : null; } catch { parsed = raw; } resolve({ statusCode: res.statusCode, data: parsed }); });
    });
    req.on('error', () => reject(new Error('Tidak dapat terhubung ke server. Pastikan server-film.js sedang berjalan.')));
    if (body) req.write(body); req.end();
  });
}
function printResult(result) { console.log('Status HTTP:', result.statusCode); console.log(JSON.stringify(result.data, null, 2)); }
async function main() {
  let running = true;
  while (running) {
    console.log('\n=== SISTEM REVIEW FILM KELOMPOK 1 ===\n1. Semua review\n2. Cari review berdasarkan judul\n3. Detail review\n4. Tambah review\n5. Ubah review\n6. Hapus review\n7. Cari film TMDB\n8. Detail film TMDB\n0. Keluar');
    const choice = await tanya('Pilih menu (0-8): ');
    try {
      let result, id, data;
      switch (choice) {
        case '1': result = await request('GET', '/reviews'); printResult(result); break;
        case '2': { const q = await tanya('Judul film: '); if (!q.trim()) { console.log('Judul film tidak boleh kosong.'); break; } result = await request('GET', '/reviews?judulFilm=' + encodeURIComponent(q.trim())); printResult(result); break; }
        case '3': id = await tanya('ID review: '); if (!/^\d+$/.test(id)) { console.log('ID review harus berupa angka.'); break; } result = await request('GET', '/reviews/' + id); printResult(result); break;
        case '4':
        case '5':
          if (choice === '5') { id = await tanya('ID review: '); if (!/^\d+$/.test(id)) { console.log('ID review harus berupa angka.'); break; } }
          data = { judulFilm: await tanya('Judul film: '), namaReviewer: await tanya('Nama reviewer: '), rating: await tanya('Rating (0-5): '), komentar: await tanya('Komentar: ') };
          result = await request(choice === '4' ? 'POST' : 'PUT', choice === '4' ? '/reviews' : '/reviews/' + id, data); printResult(result); break;
        case '6': id = await tanya('ID review: '); if (!/^\d+$/.test(id)) { console.log('ID review harus berupa angka.'); break; } if ((await tanya('Yakin hapus? (y/n): ')).toLowerCase() !== 'y') break; result = await request('DELETE', '/reviews/' + id); console.log('Status HTTP:', result.statusCode); break;
        case '7': { const q = await tanya('Judul film: '); result = await request('GET', '/tmdb/search?query=' + encodeURIComponent(q)); printResult(result); break; }
        case '8': id = await tanya('ID TMDB: '); result = await request('GET', '/tmdb/movie/' + encodeURIComponent(id)); printResult(result); break;
        case '0': running = false; break;
        default: console.log('Pilihan tidak valid.');
      }
    } catch (error) { console.log('Terjadi kesalahan:', error.message); }
  }
  rl.close();
}
main();
