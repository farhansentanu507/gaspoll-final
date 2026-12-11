// Mesin prediksi di browser untuk model hasil Colab (DATA DUMMY).
// Mereplikasi pipeline scikit-learn: SimpleImputer(median) + StandardScaler untuk fitur numerik,
// SimpleImputer(modus) + OneHotEncoder(handle_unknown="ignore") untuk kategori, lalu
// HistGradientBoostingClassifier (jumlah nilai daun + baseline -> sigmoid) atau Regresi Logistik.
(function (global) {
  'use strict';

  function kosong(v) { return v === undefined || v === null || v === '' || v === 'nan' || v === 'NaN'; }

  // Ubah satu baris (objek kolom -> teks) menjadi vektor fitur hasil praproses.
  function vektor(baris, pre, ganti) {
    const out = [];
    for (let i = 0; i < pre.num.length; i++) {
      const s = baris[pre.num[i]];
      let x = kosong(s) ? NaN : Number(s);
      if (Number.isNaN(x)) x = pre.median[i];
      out.push((x - pre.mean[i]) / pre.scale[i]);
    }
    for (let j = 0; j < pre.kat.length; j++) {
      const kol = pre.kat[j];
      let v = ganti && kol in ganti ? ganti[kol] : baris[kol];
      if (kosong(v)) v = pre.modus[j];
      const kat = pre.kategori[j];
      for (let c = 0; c < kat.length; c++) out.push(kat[c] === v ? 1 : 0);
    }
    return out;
  }

  function sigmoid(z) { return 1 / (1 + Math.exp(-z)); }

  function prosesHgb(hgb, x) {
    let z = hgb.baseline;
    const P = hgb.pohon;
    for (let i = 0; i < P.length; i++) {
      const p = P[i];
      let n = 0;
      while (!p.d[n]) {
        const v = x[p.f[n]];
        n = Number.isNaN(v) ? (p.m[n] ? p.l[n] : p.r[n]) : (v <= p.t[n] ? p.l[n] : p.r[n]);
      }
      z += p.v[n];
    }
    return sigmoid(z);
  }

  function prosesLr(lr, x) {
    let z = lr.intercept;
    for (let i = 0; i < x.length; i++) z += lr.coef[i] * x[i];
    return sigmoid(z);
  }

  function Model(json) {
    this.j = json;
    this.fitur = json.fitur_num.concat(json.fitur_kat);
  }
  // P(bayar 30 hari). ganti = {kolom: nilai} untuk simulasi (mis. jenis_tindakan).
  Model.prototype.peluang = function (baris, ganti) {
    const x = vektor(baris, this.j.pre, ganti);
    return this.j.tipe === 'hgb' ? prosesHgb(this.j.hgb, x) : prosesLr(this.j.lr, x);
  };
  // Kontribusi log-odds per fitur asli dari model penjelas linear (relatif terhadap rata-rata data latih).
  Model.prototype.kontribusi = function (baris, ganti) {
    const pj = this.j.penjelas;
    const x = vektor(baris, pj.pre, ganti);
    const hasil = {};
    for (let i = 0; i < x.length; i++) {
      const f = pj.asal[i];
      hasil[f] = (hasil[f] || 0) + (x[i] - pj.mu[i]) * pj.coef[i];
    }
    return hasil;
  };

  // CSV sederhana (mendukung tanda kutip) -> array objek
  function bacaCsv(teks) {
    const baris = [];
    let i = 0, sel = '', rec = [], kutip = false;
    while (i < teks.length) {
      const ch = teks[i];
      if (kutip) {
        if (ch === '"') {
          if (teks[i + 1] === '"') { sel += '"'; i++; } else kutip = false;
        } else sel += ch;
      } else if (ch === '"') kutip = true;
      else if (ch === ',') { rec.push(sel); sel = ''; }
      else if (ch === '\n' || ch === '\r') {
        if (ch === '\r' && teks[i + 1] === '\n') i++;
        rec.push(sel); sel = '';
        if (rec.length > 1 || rec[0] !== '') baris.push(rec);
        rec = [];
      } else sel += ch;
      i++;
    }
    if (sel !== '' || rec.length) { rec.push(sel); baris.push(rec); }
    const kepala = baris.shift();
    return baris.map((r) => { const o = {}; kepala.forEach((k, j) => { o[k] = r[j]; }); return o; });
  }

  const api = { Model, bacaCsv, vektor };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else global.GaspollModel = api;
})(typeof window !== 'undefined' ? window : globalThis);
