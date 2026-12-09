const http = require('http');
const fs = require('fs');
const path = require('path');

const HOST = 'localhost';
const PORT = Number(process.env.PORT || 3000);
const DATA_DIR = path.join(__dirname, 'data');
const DATA_FILE = path.join(DATA_DIR, 'reviews.json');
const TMDB_BASE = 'https://api.themoviedb.org/3';

if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, '[]\n');

function readReviews() {
  const raw = fs.readFileSync(DATA_FILE, 'utf8');
  const data = JSON.parse(raw);
  if (!Array.isArray(data)) throw new Error('Format reviews.json harus berupa array');
  return data;
}
function writeReviews(data) {
  fs.writeFileSync(DATA_FILE, JSON.stringify(data, null, 2) + '\n');
}
function send(res, status, data) {
  res.writeHead(status, { 'Content-Type': 'application/json; charset=utf-8' });
  res.end(data === null ? '' : JSON.stringify(data));
}
function readBody(req) {
  return new Promise((resolve, reject) => {
    let body = '';
    req.on('data', chunk => { body += chunk; if (body.length > 1e6) reject(new Error('Body terlalu besar')); });
    req.on('end', () => {
      if (!body) return resolve({});
      try { resolve(JSON.parse(body)); } catch { reject(new Error('Body harus berupa JSON yang valid')); }
    });
    req.on('error', reject);
  });
}
function validateReview(data) {
  const { judulFilm, namaReviewer, rating, komentar } = data;
  if (![judulFilm, namaReviewer, komentar].every(v => typeof v === 'string' && v.trim())) return 'judulFilm, namaReviewer, dan komentar wajib diisi';
  if (rating === undefined || rating === null || rating === '' || !Number.isFinite(Number(rating)) || Number(rating) < 0 || Number(rating) > 5) return 'rating harus berupa angka dari 0 sampai 5';
  return null;
}
async function tmdbRequest(endpoint, params = {}) {
  const apiKey = process.env.TMDB_API_KEY;
  if (!apiKey) { const e = new Error('TMDB_API_KEY belum diatur di environment'); e.status = 500; throw e; }
  const url = new URL(TMDB_BASE + endpoint);
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('language', 'id-ID');
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  let response;
  try { response = await fetch(url); } catch { const e = new Error('Gagal menghubungi server TMDB'); e.status = 502; throw e; }
  if (response.status === 404) { const e = new Error('Data tidak ditemukan di TMDB'); e.status = 404; throw e; }
  if (response.status === 401) { const e = new Error('API key TMDB tidak valid'); e.status = 500; throw e; }
  if (!response.ok) { const e = new Error(`TMDB mengembalikan status ${response.status}`); e.status = 502; throw e; }
  return response.json();
}
function movieSummary(movie) {
  return {
    tmdbId: movie.id,
    judul: movie.title,
    tanggalRilis: movie.release_date || null,
    ratingTMDB: movie.vote_average,
    sinopsis: movie.overview,
    poster: movie.poster_path ? `https://image.tmdb.org/t/p/w500${movie.poster_path}` : null
  };
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, `http://${req.headers.host || 'localhost'}`);
  const pathname = url.pathname;
  try {
    // Review CRUD
    if (pathname === '/reviews' && req.method === 'GET') {
      let reviews = readReviews();
      const keyword = url.searchParams.get('judulFilm');
      if (keyword) reviews = reviews.filter(r => r.judulFilm.toLowerCase().includes(keyword.toLowerCase()));
      return send(res, 200, reviews);
    }
    if (pathname === '/reviews' && req.method === 'POST') {
      const body = await readBody(req); const error = validateReview(body);
      if (error) return send(res, 400, { error });
      const reviews = readReviews();
      const id = reviews.reduce((max, r) => Math.max(max, Number(r.id) || 0), 0) + 1;
      const review = { id, judulFilm: body.judulFilm.trim(), namaReviewer: body.namaReviewer.trim(), rating: Number(body.rating), komentar: body.komentar.trim() };
      reviews.push(review); writeReviews(reviews); return send(res, 201, review);
    }
    const reviewMatch = pathname.match(/^\/reviews\/([^/]+)$/);
    if (reviewMatch) {
      const idText = reviewMatch[1];
      if (!/^\d+$/.test(idText) || Number(idText) < 1) return send(res, 400, { error: 'id harus berupa bilangan bulat positif' });
      const id = Number(idText); const reviews = readReviews(); const index = reviews.findIndex(r => Number(r.id) === id);
      if (req.method === 'GET') return index < 0 ? send(res, 404, { error: 'Review tidak ditemukan', id }) : send(res, 200, reviews[index]);
      if (req.method === 'PUT') {
        if (index < 0) return send(res, 404, { error: 'Review tidak ditemukan', id });
        const body = await readBody(req); const error = validateReview(body);
        if (error) return send(res, 400, { error });
        reviews[index] = { id, judulFilm: body.judulFilm.trim(), namaReviewer: body.namaReviewer.trim(), rating: Number(body.rating), komentar: body.komentar.trim() };
        writeReviews(reviews); return send(res, 200, reviews[index]);
      }
      if (req.method === 'DELETE') {
        if (index < 0) return send(res, 404, { error: 'Review tidak ditemukan', id });
        reviews.splice(index, 1); writeReviews(reviews); res.writeHead(204); return res.end();
      }
      res.setHeader('Allow', 'GET, PUT, DELETE'); return send(res, 405, { error: `method ${req.method} tidak didukung` });
    }
    // TMDB endpoints
    if (pathname === '/tmdb/search') {
      if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return send(res, 405, { error: `method ${req.method} tidak didukung` }); }
      const query = url.searchParams.get('query');
      if (!query || !query.trim()) return send(res, 400, { error: 'parameter query wajib diisi' });
      const result = await tmdbRequest('/search/movie', { query: query.trim() });
      return send(res, 200, (result.results || []).map(movieSummary));
    }
    const tmdbMovie = pathname.match(/^\/tmdb\/movie\/([^/]+)$/);
    if (tmdbMovie) {
      if (req.method !== 'GET') { res.setHeader('Allow', 'GET'); return send(res, 405, { error: `method ${req.method} tidak didukung` }); }
      if (!/^\d+$/.test(tmdbMovie[1]) || Number(tmdbMovie[1]) < 1) return send(res, 400, { error: 'id harus bilangan bulat positif' });
      const movie = await tmdbRequest(`/movie/${tmdbMovie[1]}`);
      const reviews = readReviews().filter(r => r.judulFilm.toLowerCase() === String(movie.title || '').toLowerCase());
      return send(res, 200, { ...movieSummary(movie), sinopsis: movie.overview, genre: (movie.genres || []).map(g => g.name), durasiMenit: movie.runtime, reviewLokal: reviews });
    }
    if (pathname.startsWith('/tmdb/')) return send(res, 404, { error: 'endpoint TMDB tidak ditemukan' });
    if (pathname === '/reviews' || reviewMatch) return send(res, 405, { error: `method ${req.method} tidak didukung` });
    return send(res, 404, { error: 'endpoint tidak ditemukan' });
  } catch (error) {
    return send(res, error.status || (error.message.includes('JSON') ? 400 : 500), { error: error.message });
  }
});

server.listen(PORT, HOST, () => console.log(`Server Review Film berjalan di http://${HOST}:${PORT}`));
