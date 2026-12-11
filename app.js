// Dashboard GASPOLL statis (DATA DUMMY): memuat model hasil Colab (model.json), menskor nopol di browser,
// lalu menyusun kartu, peta, dan tabel. Tidak ada server dan tidak ada pelatihan ulang.
(() => {
  'use strict';
  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => [...el.querySelectorAll(s)];
  const NOM = 'nominal_tunggakan_SWDKLLJ';
  const BIRU = '#1D4ED8', BIRU_M = '#60A5FA', BIRU_T = '#DBEAFE', ABU = '#CBD5E1', ORANYE = '#EA580C';
  const FONT = 'font-family="Plus Jakarta Sans, Segoe UI, Arial, sans-serif"';
  const TK = { 'Kunjungan Petugas': ['Kunjungan', '#DBEAFE', '#1E3A8A'], 'Telepon': ['Telepon', '#E0F2FE', '#075985'],
    'SMS/WA': ['SMS/WA', '#F1F5F9', '#334155'] };
  const MAKS_TABEL = 300, PORSI_K = 0.125;

  let META, MODEL, DATA, kManual = false, tunda = null;
  const skorCache = {};
  const pilihan = { kanwil: new Set(), golongan: new Set(), kepemilikan: new Set() };

  // ---------------------------------------------------------------- format --
  const koma = (x, d = 1) => Number(x).toLocaleString('id-ID', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (x, d = 0) => `${koma(x * 100, d)}%`;
  function rp(x, d = 1) {
    const a = Math.abs(x);
    if (a >= 1e9) return `Rp${koma(x / 1e9, d)} M`;
    if (a >= 1e6) return `Rp${koma(x / 1e6, d)} jt`;
    return `Rp${koma(x / 1e3, 0)} rb`;
  }
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const h2 = (j, chip, o = false, g = '') => `<h2 class="g-ct"${g ? ` style="${g}"` : ''}>${j}<span class="g-kc${o ? ' o' : ''}">${chip}</span></h2>`;
  const kt = (l, v, bar, w, cap, wv = '#FFFFFF') => `<div class="g-kt"><span class="l">${l}</span><span class="v" style="color: ${wv}">${v}</span>`
    + `<div class="g-mb"><div style="width: ${Math.max(bar, 1.5).toFixed(1)}%; background: ${w}"></div></div><span class="c">${cap}</span></div>`;
  const hero = (j, a, sub, isi = '') => `<div class="g-hero"><div style="display: flex; justify-content: flex-end">`
    + `<span class="g-pill" style="background: #F59E0B; color: #451A03">DATA DUMMY</span></div>`
    + `<div style="display: flex; flex-direction: column; gap: 6px"><h1>${j} <span>${a}</span></h1><div class="g-sub">${sub}</div></div>${isi}</div>`;
  const num = (v) => (v === '' || v == null ? NaN : Number(v));
  const kanwilPendek = (s) => String(s || '').replace('Kantor Wilayah ', '');

  // ---------------------------------------------------------------- data ----
  async function ambilGz(url) {
    const r = await fetch(url);
    if (!r.ok) throw new Error(`${url}: ${r.status}`);
    if ('DecompressionStream' in window) {
      const s = r.body.pipeThrough(new DecompressionStream('gzip'));
      return await new Response(s).text();
    }
    throw new Error('Browser tidak mendukung DecompressionStream; pakai Chrome/Edge/Firefox terbaru.');
  }

  // skor semua nopol untuk satu skenario tindakan (disimpan agar tidak dihitung ulang)
  function skorSemua(skenario) {
    const key = skenario || 'rencana';
    if (!skorCache[key]) {
      const ganti = skenario ? { jenis_tindakan: skenario } : null;
      skorCache[key] = DATA.map((r, i) => {
        const p = MODEL.peluang(r, ganti);
        return { i, p, skor: p * num(r[NOM]), tindakan: skenario || r.jenis_tindakan };
      }).sort((a, b) => b.skor - a.skor);
    }
    return skorCache[key];
  }

  function terfilter(skenario) {
    const kw = pilihan.kanwil, gl = pilihan.golongan, kp = pilihan.kepemilikan;
    return skorSemua(skenario).filter((s) => {
      const r = DATA[s.i];
      return (!kw.size || kw.has(r.kantor_wilayah)) && (!gl.size || gl.has(r.jenis_kendaraan))
        && (!kp.size || kp.has(r.status_kepemilikan));
    });
  }

  // ---------------------------------------------------------------- ringkasan
  function median(a) {
    const b = a.filter((x) => !Number.isNaN(x)).sort((x, y) => x - y);
    if (!b.length) return 0;
    const m = b.length >> 1;
    return b.length % 2 ? b[m] : (b[m - 1] + b[m]) / 2;
  }

  function ringkasan(S, k) {
    const n = S.length;
    k = Math.min(k, n);
    const top = S.slice(0, k);
    let tung = 0, pot = 0, lama = 0;
    for (const s of S) { const r = DATA[s.i]; const nom = num(r[NOM]); tung += nom; pot += s.skor; if (num(r.umur_tunggakan_hari) > 365) lama += nom; }
    const R = { n, k, tung, potensi: pot, porsi_k: n ? k / n : 0, porsi_lama: tung ? lama / tung : 0, potensi_pct: tung ? pot / tung : 0 };
    R.est_top = top.reduce((a, s) => a + s.skor, 0);
    R.p_top = k ? top.reduce((a, s) => a + s.p, 0) / k : 0;
    R.n50_top = top.filter((s) => s.p >= 0.5).length;
    R.tung_top = top.reduce((a, s) => a + num(DATA[s.i][NOM]), 0);
    R.umur_top = k ? median(top.map((s) => num(DATA[s.i].umur_tunggakan_hari))) : 0;
    R.est_top_pct = pot ? R.est_top / pot : 0;
    // umur
    const B = META.umur_batas, LBL = META.umur_label;
    const u = LBL.map((kel) => ({ kel, nom: 0, est: 0, ps: 0, n: 0 }));
    for (const s of S) {
      const r = DATA[s.i], umur = num(r.umur_tunggakan_hari);
      if (Number.isNaN(umur)) continue;
      let j = -1;
      for (let b = 0; b < B.length - 1; b++) if (umur > B[b] && umur <= B[b + 1] || (b === 0 && umur === B[0])) { j = b; break; }
      if (j < 0) continue;
      u[j].nom += num(r[NOM]); u[j].est += s.skor; u[j].ps += s.p; u[j].n++;
    }
    R.umur = u.map((x) => ({ kel: x.kel, pn: tung ? x.nom / tung : 0, pe: pot ? x.est / pot : 0, p: x.n ? x.ps / x.n : null, n: x.n }));
    // kanwil, golongan, kepemilikan, tindakan
    const kw = {}, gl = {}, kp = {};
    S.forEach((s, idx) => {
      const r = DATA[s.i], dalam = idx < k;
      const nm = kanwilPendek(r.kantor_wilayah);
      (kw[nm] = kw[nm] || { nama: nm, est: 0, top: 0 }); kw[nm].est += s.skor; kw[nm].top += dalam;
      const g = r.jenis_kendaraan;
      (gl[g] = gl[g] || { gol: g, est: 0, ps: 0, n: 0, top: 0 }); gl[g].est += s.skor; gl[g].ps += s.p; gl[g].n++; gl[g].top += dalam;
      const o = r.status_kepemilikan;
      if (o) { (kp[o] = kp[o] || { n: 0, nom: 0, est: 0, ps: 0 }); kp[o].n++; kp[o].nom += num(r[NOM]); kp[o].est += s.skor; kp[o].ps += s.p; }
    });
    R.kanwil = Object.values(kw).sort((a, b) => b.est - a.est);
    R.kanwil_top3 = pot ? R.kanwil.slice(0, 3).reduce((a, x) => a + x.est, 0) / pot : 0;
    R.golongan = Object.values(gl).map((x) => ({ gol: x.gol, est: x.est, p: x.ps / x.n, top: x.top })).sort((a, b) => b.est - a.est);
    R.kepemilikan = {};
    for (const [o, x] of Object.entries(kp)) R.kepemilikan[o] = { n: x.n, nom: x.nom, est: x.est, p: x.ps / x.n };
    R.tindakan_top = {};
    top.forEach((s) => { R.tindakan_top[s.tindakan] = (R.tindakan_top[s.tindakan] || 0) + 1; });
    return R;
  }

  function pendorong(s) {
    const r = DATA[s.i];
    const kon = MODEL.kontribusi(r, s.tindakan !== r.jenis_tindakan ? { jenis_tindakan: s.tindakan } : null);
    let f = null, best = 0;
    for (const [nm, v] of Object.entries(kon)) if (nm !== 'jenis_tindakan' && v > best) { best = v; f = nm; }
    return f ? (META.pendorong[f] || META.nama_fitur[f] || f) : '-';
  }

  function barisTabel(S, n) {
    return S.slice(0, n).map((s) => {
      const r = DATA[s.i];
      return { id: r.id_target, nopol: r.nopol_dummy, kanwil: kanwilPendek(r.kantor_wilayah), gol: r.jenis_kendaraan,
        umur: num(r.umur_tunggakan_hari), tindakan: s.tindakan, p: s.p, nominal: num(r[NOM]), skor: s.skor, pendorong: pendorong(s) };
    });
  }

  // ---------------------------------------------------------------- kartu ---
  function heroPrioritas(R) {
    const k = R.k;
    const t = '<div class="g-grid4">'
      + kt('Nopol aktif', koma(R.n, 0), R.porsi_k * 100, BIRU_M, `<b>${koma(k, 0)}</b> ditindak (${pct(R.porsi_k)})`)
      + kt('Tunggakan', rp(R.tung), R.porsi_lama * 100, '#FB923C', `<b>${pct(R.porsi_lama)}</b> berumur &gt; 1 tahun`)
      + kt('Potensi pulih', rp(R.potensi), R.potensi_pct * 100, BIRU_M, `hanya <b>${pct(R.potensi_pct)}</b> dari tunggakan`)
      + kt(`Hasil ${koma(k, 0)} nopol`, rp(R.est_top), R.est_top_pct * 100, BIRU_M, `<b>${pct(R.est_top_pct)}</b> dari potensi`, '#93C5FD')
      + '</div>';
    return hero('Dashboard Prioritas Penagihan', 'GASPOLL', 'Tunggakan SWDKLLJ · skor prioritas = peluang bayar × nominal · 29 Kantor Wilayah', t);
  }

  function kartuProfil(R) {
    const k = R.k, p = R.p_top, C = 2 * Math.PI * 30;
    const ring = `<svg width="54" height="54" viewBox="0 0 76 76" aria-hidden="true"><circle cx="38" cy="38" r="30" fill="none" stroke="${BIRU_T}" stroke-width="10"/>`
      + `<circle cx="38" cy="38" r="30" fill="none" stroke="${BIRU}" stroke-width="10" stroke-linecap="round" stroke-dasharray="${(C * p).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 38 38)"/></svg>`;
    const bar = (w) => `<div style="height: 10px; border-radius: 999px; background: ${BIRU_T}; overflow: hidden"><div style="height: 100%; width: ${w.toFixed(0)}%; background: ${BIRU}; border-radius: 999px"></div></div>`;
    const um = R.umur_top, pos = Math.min(um / 730, 1) * 100;
    const t1 = `<div class="g-ubin" style="flex-direction: row; align-items: center; justify-content: space-between"><div style="display: flex; flex-direction: column; gap: 8px"><span class="l">Rata-rata peluang</span><span class="v">${pct(p)}</span></div>${ring}</div>`;
    const t2 = `<div class="g-ubin"><span class="l">Nopol peluang ≥ 50%</span><span class="v">${koma(R.n50_top, 0)}<small> / ${koma(k, 0)}</small></span>${bar(k ? R.n50_top / k * 100 : 0)}</div>`;
    const t3 = `<div class="g-ubin"><span class="l">Tunggakan dipilih</span><span class="v">${rp(R.tung_top)}<small> / ${rp(R.tung, 0)}</small></span>${bar(R.tung ? R.tung_top / R.tung * 100 : 0)}</div>`;
    const t4 = `<div class="g-ubin"><span class="l">Median umur tunggakan</span><span class="v">${koma(um, 0)} hari</span>`
      + `<div style="position: relative; height: 26px"><div style="position: absolute; left: 0; right: 0; top: 6px; height: 6px; border-radius: 999px; background: linear-gradient(90deg, #DBEAFE, #FED7AA)"></div>`
      + `<div style="position: absolute; left: calc(${pos.toFixed(1)}% - 7px); top: 2px; width: 14px; height: 14px; border-radius: 50%; background: ${BIRU}; border: 3px solid #FFFFFF; box-sizing: border-box; box-shadow: 0 0 0 1px ${BIRU}"></div>`
      + `<span style="position: absolute; left: 0; top: 16px; font-size: 10.5px; color: #475569">0</span><span style="position: absolute; left: 50%; top: 16px; transform: translateX(-50%); font-size: 10.5px; color: #475569">1 th</span>`
      + `<span style="position: absolute; right: 0; top: 16px; font-size: 10.5px; color: #475569">2 th</span></div></div>`;
    return `<div class="g-card">${h2(`Profil ${koma(k, 0)} Nopol Prioritas`, `dari ${koma(R.n, 0)} nopol`)}<div class="g-grid2" style="flex: 1">${t1}${t2}${t3}${t4}</div></div>`;
  }

  function kartuUmur(R) {
    const U = R.umur, W = 440, H = 230, base = H - 58, top = 26;
    const mx = Math.max(...U.map((u) => u.pn), ...U.map((u) => u.pe), 0.5);
    const skala = mx <= 0.5 ? 50 : 100, sc = (base - top) / skala;
    const o = [`<svg viewBox="0 0 ${W} ${H}" class="g-svg" role="img" aria-label="Porsi tunggakan dan porsi estimasi pemulihan per umur tunggakan">`];
    for (const v of [0, skala / 2, skala]) {
      const y = base - v * sc;
      o.push(`<line x1="34" y1="${y.toFixed(1)}" x2="436" y2="${y.toFixed(1)}" stroke="${v === 0 ? '#94A3B8' : '#EEF2F7'}"/><text x="28" y="${(y + 4).toFixed(1)}" text-anchor="end" font-size="11" fill="#475569" ${FONT}>${v}%</text>`);
    }
    U.forEach((r, i) => {
      const cx = 70 + i * 66;
      [[r.pn, ABU, '#475569'], [r.pe, BIRU, BIRU]].forEach(([v, col, tc], j) => {
        const x = cx - 25 + j * 26, h = v * 100 * sc;
        o.push(`<rect x="${x}" y="${(base - h).toFixed(1)}" width="24" height="${Math.max(h, 1.5).toFixed(1)}" rx="3" fill="${col}"/>`
          + `<text x="${x + 12}" y="${(base - h - 5).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="800" fill="${tc}" ${FONT}>${koma(v * 100, 0)}</text>`);
      });
      o.push(`<text x="${cx}" y="${base + 15}" text-anchor="middle" font-size="11" font-weight="700" fill="#0F172A" ${FONT}>${r.kel}</text>`);
      if (r.p !== null) {
        const w = r.p >= 0.15 ? BIRU : r.p < 0.05 ? '#C2410C' : '#475569';
        o.push(`<text x="${cx}" y="${base + 30}" text-anchor="middle" font-size="10.5" font-weight="700" fill="${w}" ${FONT}>p ${pct(r.p)}</text>`);
      }
    });
    o.push(`<g font-size="11" ${FONT}><rect x="34" y="${H - 12}" width="10" height="10" rx="2" fill="${ABU}"/><text x="48" y="${H - 3}" fill="#334155">% tunggakan</text>`
      + `<rect x="140" y="${H - 12}" width="10" height="10" rx="2" fill="${BIRU}"/><text x="154" y="${H - 3}" fill="#334155">% estimasi pulih</text>`
      + `<text x="436" y="${H - 3}" text-anchor="end" fill="#475569">p = peluang bayar model</text></g></svg>`);
    const last = U[U.length - 1];
    let chip, or = false;
    if (last.n) { chip = `&gt; 2 th: ${pct(last.pe)} pulih`; or = true; } else chip = `Terbesar: ${U.reduce((a, b) => (b.pe > a.pe ? b : a)).kel}`;
    return `<div class="g-card">${h2('Tunggakan vs Pemulihan per Umur', chip, or)}${o.join('')}</div>`;
  }

  function kartuPeta(R) {
    const kw = R.kanwil, top3 = new Set(kw.slice(0, 3).map((x) => x.nama));
    const titik = kw.filter((x) => META.koord[x.nama]).map((x) => ({ nama: x.nama, lon: META.koord[x.nama][0], lat: META.koord[x.nama][1],
      est: x.est, top: x.top, label: rp(x.est), utama: top3.has(x.nama) }));
    const mx = (kw[0] && kw[0].est) || 1;
    const g = 'grid-template-columns: 118px 1fr 78px 44px; gap: 6px; align-items: center; white-space: nowrap';
    const rows = [`<div style="display: grid; ${g}; font-size: 10.5px; font-weight: 700; color: #475569; letter-spacing: .4px; text-transform: uppercase"><span>Kanwil</span><span></span><span style="text-align: right">Estimasi</span><span style="text-align: right">Nopol</span></div>`];
    kw.slice(0, 6).forEach((x, i) => {
      const hi = i < 3;
      rows.push(`<div style="display: grid; ${g}; color: ${hi ? '#0F172A' : '#475569'}"><span style="font-weight: ${hi ? 800 : 500}">${esc(x.nama)}</span>`
        + `<div style="height: 14px; border-radius: 4px; background: ${hi ? BIRU : BIRU_M}; width: ${(x.est / mx * 100).toFixed(0)}%"></div>`
        + `<b style="text-align: right">${rp(x.est)}</b><span style="text-align: right; font-size: 11px">${koma(x.top, 0)}</span></div>`);
    });
    window.__titik = titik;
    return `<div class="g-card">${h2('Estimasi Pemulihan per Kantor Wilayah', `Top 3 = ${pct(R.kanwil_top3)}`)}`
      + `<div class="g-peta-row"><div id="peta" class="g-peta"><div class="g-peta-muat">Memuat peta…</div></div>`
      + `<div style="display: flex; flex-direction: column; gap: 9px; font-size: 12px">${rows.join('')}</div></div>`
      + `<div style="font-size: 11px; color: #475569">Kolom "Nopol" = jumlah nopol prioritas di Kanwil tersebut.</div></div>`;
  }

  function kartuGolongan(R) {
    const G = R.golongan, tot = G.reduce((a, g) => a + g.est, 0) || 1, mx = (G[0] && G[0].est) || 1;
    const dua = G.slice(0, 2).map((g) => g.gol), porsi2 = G.slice(0, 2).reduce((a, g) => a + g.est, 0) / tot;
    const gg = 'grid-template-columns: 30px 1fr 64px 44px 58px; gap: 8px; align-items: center';
    const rows = [`<div style="display: grid; ${gg}; font-size: 10.5px; font-weight: 700; color: #475569; letter-spacing: .4px; text-transform: uppercase"><span>Gol</span><span>Estimasi pemulihan</span><span></span><span style="text-align: right">Peluang</span><span style="text-align: right">Nopol</span></div>`];
    for (const g of G) {
      const hi = dua.includes(g.gol);
      rows.push(`<div style="display: grid; ${gg}; font-size: 12px; color: ${hi ? '#0F172A' : '#475569'}"><b>${esc(g.gol)}</b>`
        + `<div style="height: 13px; border-radius: 5px; background: #F1F5F9"><div style="height: 100%; width: ${Math.max(g.est / mx * 100, 0.8).toFixed(1)}%; border-radius: 5px; background: ${hi ? BIRU : ABU}"></div></div>`
        + `<b style="text-align: right">${rp(g.est)}</b><span style="text-align: right; font-size: 11px">p ${pct(g.p)}</span><span style="text-align: right; font-size: 11px">${koma(g.top, 0)}</span></div>`);
    }
    const chip = dua.length === 2 ? `${dua.join(' + ')} = ${pct(porsi2)}` : (dua.length ? `${dua[0]} = 100%` : '-');
    return `<div class="g-card">${h2('Estimasi per Golongan', chip)}<div style="display: flex; flex-direction: column; gap: 7px">${rows.join('')}</div></div>`;
  }

  function kartuKepemilikan(R) {
    const ksg = { n: 0, nom: 0, est: 0, p: 0 }, po = R.kepemilikan['Perorangan'] || ksg, bu = R.kepemilikan['Badan Usaha'] || ksg;
    const stack = (label, a, b) => {
      const s = a + b || 1, pa = a / s * 100, pb = b / s * 100;
      return `<div style="display: flex; flex-direction: column; gap: 5px"><span style="font-size: 12px; font-weight: 700; color: #475569">${label}</span>`
        + `<div style="display: flex; height: 26px; border-radius: 8px; overflow: hidden; font-size: 12px; font-weight: 800">`
        + `<div style="width: ${pa.toFixed(1)}%; background: #BFDBFE; color: #0B1F3A; display: flex; align-items: center; padding-left: 10px; white-space: nowrap">${pa >= 25 ? `Perorangan ${koma(pa, 0)}%` : ''}</div>`
        + `<div style="width: ${pb.toFixed(1)}%; background: ${BIRU}; color: #FFFFFF; display: flex; align-items: center; justify-content: center">${pb >= 6 ? `${koma(pb, 0)}%` : ''}</div></div></div>`;
    };
    const ubin = (v, l, w) => `<div style="background: #EFF6FF; border-radius: 12px; padding: 9px 12px"><div style="font-size: 20px; font-weight: 800; color: ${w}">${v}</div><div style="font-size: 11px; color: #475569; font-weight: 600">${l}</div></div>`;
    const totEst = po.est + bu.est || 1;
    return `<div class="g-card" style="justify-content: space-between">${h2('Jenis Kepemilikan', `Badan Usaha ${pct(bu.est / totEst)} estimasi`)}`
      + stack('Porsi nopol', po.n, bu.n) + stack('Porsi tunggakan', po.nom, bu.nom) + stack('Porsi estimasi pemulihan', po.est, bu.est)
      + `<div class="g-grid2">${ubin(pct(po.p, 1), 'peluang · Perorangan', '#3B82F6')}${ubin(pct(bu.p, 1), 'peluang · Badan Usaha', BIRU)}</div></div>`;
  }

  function kartuTabel(rows, k) {
    const kol = [['Peringkat', 'n'], ['Nopol', 's'], ['Kanwil', 's'], ['Gol', 's'], ['Umur (hari)', 'n'], ['Tindakan', 's'],
      ['Peluang bayar', 'n'], ['Tunggakan', 'n'], ['Skor prioritas', 'n'], ['Pendorong utama', 's']];
    const th = kol.map(([nm, t], i) => `<th data-tipe="${t}" data-kol="${i}" tabindex="0">${nm}<span class="g-panah"></span></th>`).join('');
    const smax = (rows[0] && rows[0].skor) || 1;
    const tr = rows.map((r, i) => {
      const tk = TK[r.tindakan] || [r.tindakan, '#F1F5F9', '#334155'];
      const umur = Number.isNaN(r.umur) ? -1 : r.umur;
      return `<tr><td data-v="${i + 1}"><b>${i + 1}</b></td>`
        + `<td data-v="${esc(r.nopol)}"><b>${esc(r.nopol)}</b><div class="g-mini">${esc(r.id)}</div></td>`
        + `<td data-v="${esc(r.kanwil)}">${esc(r.kanwil)}</td><td data-v="${esc(r.gol)}">${esc(r.gol)}</td>`
        + `<td data-v="${umur}" style="text-align: right">${umur >= 0 ? koma(umur, 0) : '-'}</td>`
        + `<td data-v="${esc(tk[0])}"><span class="g-pill" style="background: ${tk[1]}; color: ${tk[2]}">${tk[0]}</span></td>`
        + `<td data-v="${r.p.toFixed(4)}"><div class="g-sel"><div class="g-tr"><div style="width: ${(r.p * 100).toFixed(0)}%; background: ${BIRU}"></div></div><b>${pct(r.p)}</b></div></td>`
        + `<td data-v="${r.nominal}" style="text-align: right">${rp(r.nominal)}</td>`
        + `<td data-v="${r.skor.toFixed(0)}"><div class="g-sel"><div class="g-tr"><div style="width: ${(r.skor / smax * 100).toFixed(0)}%; background: #0B1F3A"></div></div><b>${rp(r.skor)}</b></div></td>`
        + `<td data-v="${esc(r.pendorong)}"><span class="g-pill" style="background: #EDE9FE; color: #5B21B6">${esc(r.pendorong)}</span></td></tr>`;
    }).join('');
    const ket = rows.length < k ? `Menampilkan ${koma(rows.length, 0)} teratas dari ${koma(k, 0)} nopol prioritas; unduh CSV untuk daftar lengkap.` : `${koma(k, 0)} nopol prioritas.`;
    return `<div class="g-card"><div class="g-baris">${h2('Peringkat Nopol', 'klik judul kolom untuk mengurutkan', false, 'justify-content: flex-start')}`
      + `<button type="button" id="unduh" class="g-btn">⬇ Unduh ${koma(k, 0)} nopol (CSV)</button></div>`
      + `<div class="g-tabel-wrap"><table class="g-t" id="tabel-prioritas"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></div>`
      + `<div style="font-size: 11px; color: #475569">${ket}</div></div>`;
  }

  function aksi(R) {
    const tt = R.tindakan_top, mulai = R.kanwil.slice(0, 3).map((x) => esc(x.nama)).join(', ');
    return `<div class="g-aksi"><span style="font-size: 12px; color: #93C5FD; font-weight: 700">AKSI · ${koma(R.k, 0)} NOPOL TERATAS</span>`
      + `<div style="display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 15px; font-weight: 800">`
      + `<span class="g-pill g-pill-l" style="background: #1D4ED8; color: #FFFFFF">${koma(tt['Kunjungan Petugas'] || 0, 0)} kunjungan</span>`
      + `<span class="g-pill g-pill-l" style="background: #3B82F6; color: #FFFFFF">${koma(tt['Telepon'] || 0, 0)} telepon</span>`
      + `<span class="g-pill g-pill-l" style="background: #93C5FD; color: #0B1F3A">${koma(tt['SMS/WA'] || 0, 0)} SMS/WA</span>`
      + `<span style="margin-left: 4px">mulai ${mulai}</span></div><a href="#kinerja" class="g-link">Bisa dipercaya? Lihat ② Kinerja Model →</a></div>`;
  }

  // ---------------------------------------------------------------- perbarui
  let S_kini = [], k_kini = 0;
  function perbarui(resetK) {
    const skenario = $('#tindakan').value === 'Sesuai rencana' ? null : $('#tindakan').value;
    const S = terfilter(skenario), n = S.length;
    const sl = $('#k'), an = $('#k-angka');
    sl.max = an.max = Math.max(n, 1);
    if (!n) {
      $('#hero').innerHTML = hero('Dashboard Prioritas Penagihan', 'GASPOLL', 'Tidak ada nopol untuk kombinasi filter ini.');
      $('#isi').innerHTML = '<div class="g-card">Tidak ada nopol yang cocok dengan filter. Kurangi pilihan filter.</div>';
      return;
    }
    let k = resetK || !kManual ? Math.max(1, Math.round(n * PORSI_K)) : Number(an.value) || 1;
    k = Math.max(1, Math.min(k, n));
    sl.value = an.value = k;
    sl.disabled = an.disabled = n <= 1;
    const R = ringkasan(S, k);
    S_kini = S; k_kini = k;
    $('#hero').innerHTML = heroPrioritas(R);
    $('#isi').innerHTML = `<div class="g-row g-r1">${kartuProfil(R)}${kartuUmur(R)}</div>${kartuPeta(R)}`
      + `<div class="g-row g-r2">${kartuGolongan(R)}${kartuKepemilikan(R)}</div>${kartuTabel(barisTabel(S, Math.min(k, MAKS_TABEL)), k)}${aksi(R)}`;
    gambarPeta();
    pasangTabel();
    $('#unduh').addEventListener('click', unduhCsv);
  }

  function jadwal(resetK = false) {
    clearTimeout(tunda);
    $('#muat').hidden = false;
    tunda = setTimeout(() => {
      try { perbarui(resetK); } finally { $('#muat').hidden = true; }
    }, 60);
  }

  function unduhCsv() {
    const kepala = ['peringkat', 'id_target', 'nopol_dummy', 'kantor_wilayah', 'jenis_kendaraan', 'umur_tunggakan_hari', 'jenis_tindakan',
      NOM, 'p_bayar', 'skor_prioritas', 'pendorong_utama'];
    const q = (v) => (/[",\n]/.test(String(v)) ? `"${String(v).replace(/"/g, '""')}"` : String(v ?? ''));
    const baris = S_kini.slice(0, k_kini).map((s, i) => {
      const r = DATA[s.i];
      return [i + 1, r.id_target, r.nopol_dummy, r.kantor_wilayah, r.jenis_kendaraan, r.umur_tunggakan_hari, s.tindakan, r[NOM],
        s.p.toFixed(4), Math.round(s.skor), pendorong(s)].map(q).join(',');
    });
    const isi = '# DATA DUMMY - seluruh nopol & angka fiktif\n' + kepala.join(',') + '\n' + baris.join('\n') + '\n';
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([isi], { type: 'text/csv' }));
    a.download = `gaspoll_prioritas_${k_kini}_DATA_DUMMY.csv`;
    document.body.appendChild(a); a.click(); a.remove();
  }

  function gambarPeta() {
    const el = $('#peta');
    if (!el) return;
    const titik = window.__titik || [];
    if (!window.Plotly) { $('.g-peta-muat', el).textContent = 'Peta butuh koneksi internet (Plotly).'; return; }
    if (!titik.length) { $('.g-peta-muat', el).textContent = 'Tidak ada data peta.'; return; }
    const mx = Math.max(...titik.map((t) => t.est)) || 1;
    const urut = [...titik].sort((a, b) => b.est - a.est), label = urut.slice(0, 5);
    Plotly.newPlot(el, [
      { type: 'scattergeo', mode: 'markers', lon: urut.map((t) => t.lon), lat: urut.map((t) => t.lat),
        text: urut.map((t) => `<b>${t.nama}</b><br>${t.label} · ${koma(t.top, 0)} nopol prioritas`), hovertemplate: '%{text}<extra></extra>',
        marker: { size: urut.map((t) => 8 + 40 * Math.sqrt(t.est / mx)), color: urut.map((t) => (t.utama ? BIRU : BIRU_M)), opacity: 0.8, line: { width: 1.2, color: '#FFFFFF' } } },
      { type: 'scattergeo', mode: 'text', lon: label.map((t) => t.lon), lat: label.map((t) => t.lat - 1.4),
        text: label.map((t) => `<b>${t.nama}</b> ${t.label}`), hoverinfo: 'skip', textfont: { size: 11, color: '#0B1F3A', family: 'Plus Jakarta Sans, Segoe UI, Arial' } },
    ], {
      geo: { projection: { type: 'mercator' }, lonaxis: { range: [94, 142] }, lataxis: { range: [-11.5, 7] }, resolution: 50, showland: true,
        landcolor: '#E2E8F0', showocean: false, showlakes: false, showcountries: true, countrycolor: '#FFFFFF', coastlinecolor: '#CBD5E1',
        showframe: false, bgcolor: 'rgba(0,0,0,0)' },
      height: 300, margin: { l: 0, r: 0, t: 0, b: 0 }, paper_bgcolor: 'rgba(0,0,0,0)', showlegend: false,
    }, { displayModeBar: false, responsive: true });
  }

  function pasangTabel() {
    const t = $('#tabel-prioritas');
    if (!t) return;
    const ths = $$('th', t);
    const urutkan = (th) => {
      const i = Number(th.dataset.kol), angka = th.dataset.tipe === 'n', naik = th.dataset.arah !== 'naik';
      ths.forEach((h) => { delete h.dataset.arah; $('.g-panah', h).textContent = ''; h.removeAttribute('aria-sort'); });
      th.dataset.arah = naik ? 'naik' : 'turun';
      $('.g-panah', th).textContent = naik ? '▲' : '▼';
      th.setAttribute('aria-sort', naik ? 'ascending' : 'descending');
      const body = $('tbody', t), baris = $$('tr', body);
      baris.sort((a, b) => {
        let x = a.children[i].dataset.v, y = b.children[i].dataset.v;
        if (angka) { x = Number(x); y = Number(y); return naik ? x - y : y - x; }
        return naik ? x.localeCompare(y, 'id') : y.localeCompare(x, 'id');
      });
      baris.forEach((r) => body.appendChild(r));
    };
    ths.forEach((th) => {
      th.addEventListener('click', () => urutkan(th));
      th.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); urutkan(th); } });
    });
  }

  // ---------------------------------------------------------------- filter --
  function buatMultiselect(el, nilai) {
    const nama = el.dataset.nama, label = el.dataset.label, semua = el.dataset.semua;
    el.innerHTML = `<span>${label}</span><button type="button" class="g-ms-btn" aria-haspopup="true" aria-expanded="false"></button>`
      + `<div class="g-ms-panel" hidden><input type="search" placeholder="Cari ${label.toLowerCase()}…" aria-label="Cari ${label}">`
      + `<div class="g-ms-list"></div><div class="g-ms-aksi"><button type="button" data-a="bersih">Bersihkan</button><button type="button" data-a="tutup">Selesai</button></div></div>`;
    const btn = $('.g-ms-btn', el), panel = $('.g-ms-panel', el), list = $('.g-ms-list', el), cari = $('input', panel);
    list.innerHTML = nilai.map((v) => `<label><input type="checkbox" value="${esc(v)}"> ${esc(kanwilPendek(v))}</label>`).join('');
    const tulis = () => { const n = pilihan[nama].size; btn.textContent = n === 0 ? semua : (n === 1 ? kanwilPendek([...pilihan[nama]][0]) : `${n} dipilih`); };
    tulis();
    btn.addEventListener('click', () => {
      const buka = panel.hidden;
      $$('.g-ms-panel').forEach((p) => { p.hidden = true; });
      panel.hidden = !buka; btn.setAttribute('aria-expanded', String(buka));
      if (buka) cari.focus();
    });
    cari.addEventListener('input', () => { const q = cari.value.toLowerCase(); $$('label', list).forEach((l) => { l.hidden = !l.textContent.toLowerCase().includes(q); }); });
    list.addEventListener('change', (e) => { e.target.checked ? pilihan[nama].add(e.target.value) : pilihan[nama].delete(e.target.value); tulis(); jadwal(!kManual); });
    panel.addEventListener('click', (e) => {
      if (e.target.dataset.a === 'bersih') { pilihan[nama].clear(); $$('input[type=checkbox]', list).forEach((c) => { c.checked = false; }); tulis(); jadwal(!kManual); }
      if (e.target.dataset.a === 'tutup') { panel.hidden = true; btn.setAttribute('aria-expanded', 'false'); }
    });
  }
  document.addEventListener('click', (e) => { if (!e.target.closest('.g-ms')) $$('.g-ms-panel').forEach((p) => { p.hidden = true; }); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') $$('.g-ms-panel').forEach((p) => { p.hidden = true; }); });

  // ---------------------------------------------------------------- navigasi
  let kinerjaTermuat = false;
  async function rute() {
    const hal = location.hash === '#kinerja' ? 'kinerja' : 'prioritas';
    $('#hal-prioritas').hidden = hal !== 'prioritas';
    $('#hal-kinerja').hidden = hal !== 'kinerja';
    $('#tab-prioritas').classList.toggle('on', hal === 'prioritas');
    $('#tab-kinerja').classList.toggle('on', hal === 'kinerja');
    if (hal === 'kinerja' && !kinerjaTermuat) {
      $('#kinerja').innerHTML = await (await fetch('kinerja.html')).text();
      kinerjaTermuat = true;
    }
    window.scrollTo(0, 0);
  }

  // ---------------------------------------------------------------- mulai ---
  function cekModel(mj) {
    // kesamaan prediksi browser vs Python (sampel kunci yang disimpan saat ekspor)
    const indeks = new Map(DATA.map((r, i) => [r.id_target, i]));
    let maks = 0, n = 0;
    mj.cek.id.forEach((id, j) => {
      const i = indeks.get(id);
      if (i === undefined) return;
      maks = Math.max(maks, Math.abs(MODEL.peluang(DATA[i]) - mj.cek.p[j])); n++;
    });
    return { maks, n };
  }

  async function mulai() {
    $('#muat').hidden = false;
    $('#muat').textContent = 'Memuat model & data…';
    try {
      const [meta, mj, teks] = await Promise.all([fetch('meta.json').then((r) => r.json()), fetch('model.json').then((r) => r.json()), ambilGz('data.csv.gz')]);
      META = meta;
      MODEL = new GaspollModel.Model(mj);
      DATA = GaspollModel.bacaCsv(teks);
      const c = cekModel(mj);
      $('#info-model').textContent = `Model: ${meta.model} · dilatih di ${meta.lingkungan} ${meta.dibuat || ''} · dimuat di browser`
        + (c.n ? ` · cek kesamaan dengan Python: ${c.maks < 1e-9 ? 'cocok' : 'BEDA ' + c.maks.toExponential(1)} (${c.n} sampel)` : '');
      const uniq = (kol) => [...new Set(DATA.map((r) => r[kol]).filter((v) => v))].sort();
      buatMultiselect($('[data-nama=kanwil]'), uniq('kantor_wilayah'));
      buatMultiselect($('[data-nama=golongan]'), uniq('jenis_kendaraan'));
      buatMultiselect($('[data-nama=kepemilikan]'), uniq('status_kepemilikan'));
      $('#tindakan').innerHTML = ['Sesuai rencana', ...meta.tindakan].map((t) => `<option>${esc(t)}</option>`).join('');
      $('#tindakan').addEventListener('change', () => jadwal(!kManual));
      const sl = $('#k'), an = $('#k-angka');
      sl.addEventListener('input', () => { kManual = true; an.value = sl.value; jadwal(); });
      an.addEventListener('change', () => { kManual = true; sl.value = an.value; jadwal(); });
      window.addEventListener('hashchange', rute);
      $('#muat').textContent = 'Menghitung…';
      perbarui(true);
      rute();
    } catch (e) {
      $('#isi').innerHTML = `<div class="g-card">Gagal memuat dashboard: ${esc(e.message)}</div>`;
    } finally {
      $('#muat').hidden = true;
    }
  }
  mulai();
})();
