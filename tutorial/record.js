// Merekam video tutorial Prelove Campus secara otomatis:
// Playwright (Chrome) + teks di layar + narasi suara neural (Edge TTS) + ffmpeg.
// Jalankan: node record.js  → hasil: tutorial-prelove-campus.mp4

const { chromium } = require('playwright-core');
const { spawn, execFileSync } = require('child_process');
const fs = require('fs');
const path = require('path');

const ROOT = __dirname;
const SITE_DIR = path.join(ROOT, '..');
const OUT = path.join(ROOT, 'build');
const PORT = 5187;
const BASE = `http://localhost:${PORT}/`;
const W = 1280, H = 720;

fs.rmSync(OUT, { recursive: true, force: true });
fs.mkdirSync(path.join(OUT, 'audio'), { recursive: true });

/* ---------- Naskah ---------- */
const SCENES = [
  { id: 'intro', step: 'Pengenalan', cap: 'Marketplace barang preloved khusus mahasiswa',
    say: 'Selamat datang di Prelove Campus, tempat jual beli barang preloved khusus mahasiswa. Di video ini, kita belajar cara memakainya sebagai pembeli, lalu sebagai penjual.' },
  { id: 'daftar', step: 'Langkah 1 · Daftar akun', cap: 'Daftar dengan email kampus, pilih peran Pembeli atau Penjual',
    say: 'Pertama, buat akun. Pilih mau bergabung sebagai pembeli atau penjual, lalu isi data diri. Gunakan email kampus, karena hanya mahasiswa yang bisa mendaftar.' },
  { id: 'otp', step: 'Langkah 1 · Verifikasi', cap: 'Masukkan 6 digit kode OTP yang dikirim ke email kampus',
    say: 'Setelah itu, masukkan enam digit kode verifikasi yang dikirim ke email kampus. Akun pun langsung aktif.' },
  { id: 'katalog', step: 'Langkah 2 · Cari barang', cap: 'Gunakan kategori, filter, dan centang “Harga wajar (AI)”',
    say: 'Untuk mencari barang, buka Katalog. Pilih kategori, atur filter kondisi, harga, dan meeting point. Centang harga wajar AI, agar hanya muncul barang dengan harga yang pantas.' },
  { id: 'detail', step: 'Langkah 3 · Cek detail barang', cap: 'Lihat kondisi, kekurangan, dan Cek Harga AI Partner',
    say: 'Di halaman barang, periksa foto asli, kondisi, dan kekurangannya. Bagian Cek Harga AI Partner menunjukkan apakah harga barang ini murah, wajar, atau mahal dibanding pasaran. Profil penjual juga terverifikasi, lengkap dengan rating dan ulasan.' },
  { id: 'cod', step: 'Langkah 4 · Ajukan COD', cap: 'Pilih meeting point kampus, tanggal, dan jam — bayar saat bertemu',
    say: 'Kalau cocok, tekan Ajukan COD. Pilih meeting point di kampus, tanggal, dan jam. Pembayaran dilakukan langsung saat bertemu, setelah barang dicek. Jangan transfer sebelum bertemu.' },
  { id: 'pesanan', step: 'Langkah 5 · Selesaikan & beri ulasan', cap: 'Konfirmasi barang diterima, beri ulasan, kumpulkan poin',
    say: 'Pantau jadwal temu di menu Pesanan. Setelah barang diterima, tandai transaksi selesai dan berikan ulasan untuk penjual.' },
  { id: 'poin', step: 'Langkah 5 · Poin loyalitas', cap: 'Tukar poin menjadi voucher diskon',
    say: 'Setiap transaksi memberi poin loyalitas. Kumpulkan, lalu tukarkan menjadi voucher diskon untuk pembelian berikutnya.' },
  { id: 'switch', step: 'Mode Penjual', cap: 'Satu akun bisa beralih menjadi penjual dari menu profil',
    say: 'Sekarang, bagian penjual. Satu akun bisa beralih peran. Buka menu profil, lalu pilih beralih ke mode penjual. Dashboard menampilkan ringkasan toko, kunjungan, dan permintaan COD.' },
  { id: 'jual', step: 'Langkah 6 · Jual barang', cap: 'Unggah foto asli dan isi kondisi serta kekurangan dengan jujur',
    say: 'Untuk menjual, buka Jual Barang. Unggah foto asli, isi nama barang, kategori, kondisi, dan kekurangannya dengan jujur, lalu pilih meeting point.' },
  { id: 'ai', step: 'Langkah 7 · Harga dari AI Partner', cap: 'AI Partner menyarankan kisaran harga wajar · biaya listing 5–7%',
    say: 'Bingung menentukan harga? Tekan Cek harga pasar. AI Partner merekomendasikan kisaran harga yang wajar. Biaya listing lima sampai tujuh persen dihitung otomatis, lalu barang langsung tayang di katalog.' },
  { id: 'kelola', step: 'Langkah 8 · Kelola listing & COD', cap: 'Perbarui status stok dan terima permintaan COD',
    say: 'Di Listing Saya, ubah status barang menjadi dipesan atau terjual, supaya katalog selalu akurat. Permintaan COD dari pembeli bisa diterima, ditolak, atau diusulkan waktu lain.' },
  { id: 'pengaduan', step: 'Bantuan', cap: 'Pusat Pengaduan · respons admin maksimal 1×24 jam',
    say: 'Jika ada kendala transaksi atau dugaan penipuan, gunakan Pusat Pengaduan. Admin akan merespons paling lambat satu kali dua puluh empat jam.' },
  { id: 'outro', step: '', cap: '',
    say: 'Selesai! Sekarang kamu siap jual beli barang preloved dengan aman di Prelove Campus. Selamat mencoba!' },
];

/* ---------- Narasi suara ---------- */
function probeDuration(file) {
  return Number(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', file]).toString().trim());
}
// Suara neural Microsoft Edge (id-ID-ArdiNeural / id-ID-GadisNeural). VOICE=say memakai suara bawaan macOS.
const VOICE = process.env.VOICE || 'id-ID-ArdiNeural';

// Ejaan fonetik agar istilah dibaca seperti pelafalan umum, bukan dieja bahasa Indonesia.
// Hanya untuk suara; teks di layar tetap memakai ejaan asli. Diuji dengan check_pronunciation.py.
const PRONUNCIATION = [
  [/AI Partner/g, 'Ei Ai Patner'],
  [/\bAI\b/g, 'Ei Ai'],
  [/\bCOD\b/g, 'Ce O De'],
  [/meeting point/gi, 'miting poin'],
  [/Prelove Campus/g, 'Prelov Kampus'],
  [/preloved/gi, 'prelov'],
  [/\brating\b/gi, 'reting'],
  [/\bvoucher\b/gi, 'vocer'],
];
const spoken = (text) => PRONUNCIATION.reduce((t, [re, to]) => t.replace(re, to), text);
const EDGE_TTS = path.join(ROOT, '.venv', 'bin', 'edge-tts');
for (const s of SCENES) {
  if (VOICE === 'say') {
    s.audio = path.join(OUT, 'audio', `${s.id}.aiff`);
    execFileSync('say', ['-v', 'Damayanti', '-r', '172', '-o', s.audio, spoken(s.say)]);
  } else {
    s.audio = path.join(OUT, 'audio', `${s.id}.mp3`);
    execFileSync(EDGE_TTS, ['--voice', VOICE, '--rate=+5%', '--text', spoken(s.say), '--write-media', s.audio]);
  }
  s.dur = probeDuration(s.audio);
}
console.log('Narasi:', SCENES.map((s) => `${s.id} ${s.dur.toFixed(1)}s`).join(', '));

/* ---------- Overlay (kursor, teks, kartu judul) ---------- */
const OVERLAY = `
(() => {
  const css = \`
    #tt-cursor{position:fixed;left:640px;top:360px;width:22px;height:22px;margin:-11px 0 0 -11px;border-radius:50%;
      background:rgba(232,131,58,.35);border:2px solid #E8833A;z-index:2147483647;pointer-events:none;
      transition:left .6s cubic-bezier(.4,0,.2,1),top .6s cubic-bezier(.4,0,.2,1),transform .15s}
    #tt-cursor.down{transform:scale(.7);background:rgba(232,131,58,.7)}
    .tt-ripple{position:fixed;width:44px;height:44px;margin:-22px 0 0 -22px;border-radius:50%;border:3px solid #E8833A;
      z-index:2147483646;pointer-events:none;animation:ttr .6s ease-out forwards}
    @keyframes ttr{from{transform:scale(.3);opacity:1}to{transform:scale(1.4);opacity:0}}
    #tt-cap{position:fixed;left:50%;bottom:22px;transform:translateX(-50%);z-index:2147483645;pointer-events:none;
      background:rgba(18,24,20,.88);color:#fff;border-radius:14px;padding:12px 22px;max-width:960px;text-align:center;
      font-family:'Plus Jakarta Sans',system-ui,sans-serif;box-shadow:0 10px 30px rgba(0,0,0,.25);transition:opacity .3s}
    #tt-cap .st{font-size:13px;font-weight:700;letter-spacing:.06em;text-transform:uppercase;color:#9FD8B7}
    #tt-cap .tx{font-size:20px;font-weight:600;margin-top:2px}
    #tt-cap.hide{opacity:0}
    #tt-title{position:fixed;inset:0;z-index:2147483640;display:grid;place-items:center;text-align:center;
      background:linear-gradient(135deg,#1F6F4A,#2F8A5F);color:#fff;font-family:'Plus Jakarta Sans',system-ui,sans-serif;transition:opacity .6s}
    #tt-title.hide{opacity:0;pointer-events:none}
    #tt-title h1{font-size:58px;font-weight:800;letter-spacing:-.03em;margin:14px 0 6px}
    #tt-title p{font-size:22px;opacity:.85;margin:0}
    #tt-title .logo{width:78px;height:78px;border-radius:22px;background:#fff;color:#1F6F4A;display:inline-grid;place-items:center;font-size:40px}
    .toast{bottom:120px !important}
  \`;
  const boot = () => {
    if (document.getElementById('tt-cursor')) return;
    const st = document.createElement('style'); st.textContent = css; document.head.appendChild(st);
    const c = document.createElement('div'); c.id = 'tt-cursor'; document.body.appendChild(c);
    const cap = document.createElement('div'); cap.id = 'tt-cap'; cap.className = 'hide'; cap.innerHTML = '<div class="st"></div><div class="tx"></div>'; document.body.appendChild(cap);
    const t = document.createElement('div'); t.id = 'tt-title'; t.className = 'hide'; document.body.appendChild(t);
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot); else boot();
  window.__tt = {
    move(x, y) { const c = document.getElementById('tt-cursor'); c.style.left = x + 'px'; c.style.top = y + 'px'; },
    press(x, y) {
      const c = document.getElementById('tt-cursor'); c.classList.add('down'); setTimeout(() => c.classList.remove('down'), 180);
      const r = document.createElement('div'); r.className = 'tt-ripple'; r.style.left = x + 'px'; r.style.top = y + 'px';
      document.body.appendChild(r); setTimeout(() => r.remove(), 700);
    },
    cap(step, text) {
      const el = document.getElementById('tt-cap');
      if (!text) { el.classList.add('hide'); return; }
      el.querySelector('.st').textContent = step; el.querySelector('.tx').textContent = text; el.classList.remove('hide');
      el.querySelector('.st').style.display = step ? '' : 'none';
    },
    title(html) { const t = document.getElementById('tt-title'); if (html) { t.innerHTML = html; t.classList.remove('hide'); } else t.classList.add('hide'); },
  };
})();`;

/* ---------- Rekaman ---------- */
(async () => {
  const server = spawn('python3', ['-m', 'http.server', String(PORT), '-d', SITE_DIR], { stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 800));

  const browser = await chromium.launch({ channel: 'chrome', headless: true });

  // Foto barang untuk demo unggah foto (CC BY 2.0, lihat img/CREDITS.md)
  const photo = path.join(ROOT, 'assets', 'rice-cooker.jpg');

  const context = await browser.newContext({
    viewport: { width: W, height: H },
    recordVideo: { dir: OUT, size: { width: W, height: H } },
    locale: 'id-ID',
  });
  await context.addInitScript(OVERLAY);
  // Ikon dimuat dari salinan lokal agar rekaman tidak bergantung pada koneksi ke unpkg
  await context.route('https://unpkg.com/lucide@0.460.0/**', (route) =>
    route.fulfill({ path: path.join(ROOT, 'node_modules/lucide/dist/umd/lucide.min.js'), contentType: 'application/javascript' }));
  const page = await context.newPage();
  const t0 = Date.now();
  const timeline = [];
  const wait = (ms) => page.waitForTimeout(ms);

  async function moveTo(loc) {
    await loc.scrollIntoViewIfNeeded();
    const b = await loc.boundingBox();
    const x = b.x + b.width / 2, y = b.y + b.height / 2;
    await page.evaluate(([x, y]) => window.__tt.move(x, y), [x, y]);
    await wait(700);
    return [x, y];
  }
  async function click(sel) {
    const loc = typeof sel === 'string' ? page.locator(sel).first() : sel;
    const [x, y] = await moveTo(loc);
    await page.evaluate(([x, y]) => window.__tt.press(x, y), [x, y]);
    await loc.click();
    await wait(500);
  }
  async function type(sel, text) {
    const loc = page.locator(sel).first();
    await click(loc);
    await loc.pressSequentially(text, { delay: 35 });
    await wait(200);
  }
  async function select(sel, value) {
    const loc = page.locator(sel).first();
    await moveTo(loc);
    await loc.selectOption(value);
    await wait(400);
  }
  async function scrollBy(y) {
    await page.evaluate((y) => window.scrollBy({ top: y, behavior: 'smooth' }), y);
    await wait(900);
  }
  const caption = (step, text) => page.evaluate(([s, t]) => window.__tt.cap(s, t), [step, text]);
  const title = (html) => page.evaluate((h) => window.__tt.title(h), html);

  async function scene(id, actions) {
    const s = SCENES.find((x) => x.id === id);
    const start = Date.now();
    timeline.push({ audio: s.audio, at: start - t0 });
    await caption(s.step, s.cap);
    try { await actions(); } catch (e) { await page.screenshot({ path: path.join(OUT, `error-${id}.png`) }); throw e; }
    const remain = s.dur * 1000 + 700 - (Date.now() - start);
    if (remain > 0) await wait(remain);
    console.log('✓', id);
  }

  await page.goto(BASE + '#/');
  if ((await page.title()) !== 'Prelove Campus') throw new Error(`Port ${PORT} bukan server Prelove Campus — ganti PORT`);
  await page.evaluate(() => document.fonts.ready);
  await title(`<div><div class="logo">♻️</div><h1>Tutorial Prelove Campus</h1><p>Cara jual-beli barang preloved antar mahasiswa</p></div>`);
  await caption('', '');
  await wait(1500);

  await scene('intro', async () => {
    await wait(2500);
    await title('');
    await wait(1200);
    await scrollBy(520);
    await scrollBy(520);
    await scrollBy(-1040);
  });

  await scene('daftar', async () => {
    await click('#topbar a[href="#/daftar"]');
    await click('.role-opt.seller');
    await click('.role-opt:not(.seller)');
    await type('input[name=name]', 'Raditya Kemal');
    await type('input[name=email]', 'raditya@student.telkomuniversity.ac.id');
    await type('input[name=nim]', '104012600213');
    await type('input[name=prodi]', 'Teknik Industri');
    await type('input[name=wa]', '81298765432');
    await type('input[name=password]', 'rahasia123');
    await click('input[name=agree]');
    await click('button:has-text("Lanjut verifikasi email")');
  });

  await scene('otp', async () => {
    await click('.otp input');
    await page.keyboard.type('482913', { delay: 180 });
    await wait(400);
    await click('button:has-text("Verifikasi & Buat Akun")');
    await wait(1500);
  });

  await scene('katalog', async () => {
    await click('.nav-links a[href="#/katalog"]');
    await click('.chips .chip:has-text("Elektronik")');
    await click('label.filter-opt:has-text("Harga wajar") input');
    await select('.toolbar select', 'low');
    await scrollBy(250);
  });

  await scene('detail', async () => {
    await click('a.p-card[href="#/produk/p6"]');
    await wait(800);
    await moveTo(page.locator('.ai-check'));
    await wait(1500);
    await scrollBy(330);
    await moveTo(page.locator('.seller-box'));
    await wait(1200);
  });

  await scene('cod', async () => {
    await click('button:has-text("Ajukan COD")');
    await select('#modalBody select[name=mp]', 'Gedung Kuliah Umum (GKU)');
    await select('#modalBody select[name=hour]', '13.00');
    await type('#modalBody textarea[name=note]', 'Boleh dites dulu ya kak?');
    await click('#modalBody button[type=submit]');
  });

  await scene('pesanan', async () => {
    await wait(800);
    await click('button:has-text("Barang sudah diterima")');
    await wait(600);
    await click('button:has-text("Beri ulasan")');
    await type('#modalBody textarea[name=text]', 'Barang sesuai deskripsi, COD tepat waktu!');
    await click('#modalBody button[type=submit]');
  });

  await scene('poin', async () => {
    await click('.side-nav a[href="#/poin"]');
    await wait(800);
    await moveTo(page.locator('.voucher').first());
  });

  await scene('switch', async () => {
    await click('.user-menu-btn');
    await click('button.dd-item:has-text("Beralih ke mode Penjual")');
    await wait(1200);
    await moveTo(page.locator('.stat-grid'));
    await moveTo(page.locator('.ai-card'));
  });

  await scene('jual', async () => {
    await click('.side-nav a[href="#/seller/jual"]');
    const file = page.locator('label.photo-slot input[type=file]').first();
    await moveTo(page.locator('label.photo-slot').first());
    await file.setInputFiles(photo);
    await wait(900);
    await type('input[name=title]', 'Rice Cooker Mini 0,8 L');
    await select('select[name=cat]', 'kost');
    await click(page.locator('#condChips .chip').nth(1));
    await type('input[name=newPrice]', '250000');
    await type('input[name=months]', '10');
    await type('textarea[name=defects]', 'Ada lecet kecil di tutup, fungsi normal.');
    await select('select[name=mp]', 'Kantin Asrama Putra');
  });

  await scene('ai', async () => {
    await click('button:has-text("Cek harga pasar")');
    await wait(1800);
    await click('button:has-text("Pakai Rp")');
    await moveTo(page.locator('#feeBox'));
    await click('input[name=honest]');
    await click('button:has-text("Tayangkan barang")');
    await wait(600);
    await click('#modalBody button:has-text("& Tayangkan")');
  });

  await scene('kelola', async () => {
    await wait(600);
    await select('tr:has-text("Meja Belajar") select', 'Dipesan');
    await click('.side-nav a[href="#/seller/cod"]');
    await click('button:has-text("Terima")');
  });

  await scene('pengaduan', async () => {
    await click('.side-nav a[href="#/pengaduan"]');
    await wait(500);
    await click('#ticketType .chip:has-text("Penipuan")');
    await moveTo(page.locator('textarea[name=desc]'));
  });

  await scene('outro', async () => {
    await caption('', '');
    await title(`<div><div class="logo">♻️</div><h1>Selamat mencoba!</h1><p>prelove-campus.vercel.app</p></div>`);
  });
  await wait(1200);

  const total = Date.now() - t0;
  const video = page.video();
  await context.close();
  const webm = await video.path();
  await browser.close();
  server.kill();

  /* ---------- Gabungkan video + narasi ---------- */
  const out = path.join(ROOT, 'tutorial-prelove-campus.mp4');
  const args = ['-y', '-i', webm];
  timeline.forEach((t) => args.push('-i', t.audio));
  const delays = timeline.map((t, i) => `[${i + 1}]adelay=${t.at}|${t.at},aresample=44100[a${i}]`).join(';');
  const mix = timeline.map((_, i) => `[a${i}]`).join('') + `amix=inputs=${timeline.length}:normalize=0[a]`;
  args.push('-filter_complex', `${delays};${mix}`, '-map', '0:v', '-map', '[a]',
    '-c:v', 'libx264', '-preset', 'medium', '-crf', '20', '-pix_fmt', 'yuv420p', '-r', '30',
    '-c:a', 'aac', '-b:a', '160k', '-t', String(total / 1000), '-movflags', '+faststart', out);
  execFileSync('ffmpeg', args, { stdio: 'ignore' });
  console.log('Selesai:', out, `(${(total / 1000).toFixed(1)} detik)`);
})().catch((e) => { console.error(e); process.exit(1); });
