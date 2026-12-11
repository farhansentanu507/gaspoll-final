# Dashboard GASPOLL · UC-03 (DATA DUMMY)

> ⚠️ **DATA DUMMY.** Seluruh data fiktif, termasuk nomor polisi (format TNKB, nilai acak).
> Hasil model hanya menunjukkan pipeline berfungsi, bukan kinerja pada data nyata Jasa Raharja.

Dashboard prediktif prioritisasi target penagihan tunggakan SWDKLLJ.
Skor prioritas = P(bayar dalam 30 hari) × nominal tunggakan SWDKLLJ (PMK 16/PMK.010/2017).

- **Dashboard live (GitHub Pages):** [ISI LINK GITHUB PAGES]
- **Proses ML (Google Colab):** [ISI LINK COLAB]
- **Kode lengkap & data (Google Drive):** [ISI LINK DRIVE]

## Cara kerja

Repositori ini hanya berisi **halaman statis** (HTML/CSS/JS) dan **model hasil Google Colab**; tidak ada server.

| File | Isi |
|---|---|
| `model.json` | Model terlatih hasil Colab (dilatih di **Google Colab**, 11 Des 2026 20:26 WIB; model **Gradient Boosting**): parameter praproses (imputasi, standardisasi, one-hot) + seluruh pohon keputusan, ditambah model penjelas Regresi Logistik |
| `model.js` | Mesin prediksi di browser: **memuat `model.json`** lalu menghitung P(bayar) tiap nopol — tidak melatih ulang |
| `data.csv.gz` | 59.689 nopol aktif (data uji, hanya fitur; tanpa label) |
| `app.js`, `index.html`, `style.css` | Tampilan: filter, kartu, peta (Plotly.js), tabel yang bisa diurutkan, unduh CSV |
| `kinerja.html` | Halaman ② Kinerja Model (metrik data uji, dibuat di Colab) |

Saat dibuka, dashboard memeriksa sendiri bahwa peluang hasil browser **sama** dengan hasil Python di Colab
(500 sampel; keterangan di bagian bawah halaman).

## Menjalankan dari nol

- **Online:** Settings → Pages → *Deploy from a branch* → `main` / `(root)` → Save. Tunggu ±1–2 menit.
- **Lokal:** di folder ini jalankan `python -m http.server 8000`, lalu buka http://localhost:8000
  (perlu server lokal karena browser memuat `model.json` dan `data.csv.gz`).

Model dan data dibuat ulang di Google Colab (`notebooks/uc03_colab.ipynb` di Drive); ekspor ke folder ini
dengan `python src/ekspor_web.py`.

## Pustaka pihak ketiga

| Pustaka | Kegunaan | Sumber |
|---|---|---|
| NumPy, pandas, scikit-learn, joblib | data, pipeline, Regresi Logistik, HistGradientBoosting (di Colab) | numpy.org, pandas.pydata.org, scikit-learn.org |
| Plotly.js (geo) | peta gelembung Kantor Wilayah | plotly.com/javascript |
| Plus Jakarta Sans | huruf tampilan (Google Fonts, SIL Open Font License) | fonts.google.com |

Tarif & denda SWDKLLJ mengikuti PMK 16/PMK.010/2017. Koordinat peta = perkiraan ibu kota provinsi.
Nama Kantor Wilayah & kode wilayah nopol hanya label; seluruh angka per Kanwil fiktif.

## Anggota kelompok

| Nama | NIM | Peran |
|---|---|---|
| | | |

## Pernyataan penggunaan AI

(diisi kelompok: alat AI, untuk bagian apa, dan cara verifikasinya)
