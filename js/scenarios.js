/**
 * Skenario uji untuk sistem pakar diagnosis WiFi (10 skenario utama + 4 kasus tambahan).
 * Hasil aktual selalu dihitung langsung dari eksekusi Engine.infer(), bukan ditulis manual.
 */
(function initScenariosModule(root) {
  'use strict';

  const defaultKnowledge =
    typeof Knowledge !== 'undefined'
      ? Knowledge
      : typeof require !== 'undefined'
        ? require('./knowledge.js')
        : null;

  const defaultEngine =
    typeof Engine !== 'undefined'
      ? Engine
      : typeof require !== 'undefined'
        ? require('./engine.js')
        : null;

  function buildAllSymptomsInput(value, knowledge) {
    const input = {};
    for (const symptom of knowledge.symptoms) {
      input[symptom.code] = value;
    }
    return input;
  }

  const SCENARIO_LIST = [
    {
      no: 1,
      category: 'Skenario Utama',
      title: 'Gangguan ISP (Golden Test)',
      input: { G05: 0.8, G06: 0.8 },
      expected: 'K1 teratas dengan CF ≈ 0,8254 (Sangat mungkin); K3 tidak terpicu',
      analysis:
        'Lampu WAN/LOS bermasalah (G05) memicu fakta turunan D1 (0,72), lalu D1 bersama G06 memicu R07 (0,648) dan R08 (0,504) yang digabung menjadi 0,8254.',
      check: (res) =>
        res.valid &&
        res.conclusions.length > 0 &&
        res.conclusions[0].code === 'K1' &&
        Math.abs(res.conclusions[0].cf - 0.8254) < 1e-4 &&
        !res.conclusions.some((c) => c.code === 'K3')
    },
    {
      no: 2,
      category: 'Skenario Utama',
      title: 'Interferensi kanal WiFi',
      input: { G08: 0.8, G10: 0.8, G03: 0.8 },
      expected: 'K2 teratas (Interferensi kanal WiFi)',
      analysis:
        'Kabel LAN lancar namun WiFi lambat (G10) dan banyaknya WiFi tetangga (G08) menguatkan D2, lalu putus-nyambung (G03) memicu R09 ke K2.',
      check: (res) =>
        res.valid && res.conclusions.length > 0 && res.conclusions[0].code === 'K2'
    },
    {
      no: 3,
      category: 'Skenario Utama',
      title: 'Masalah DNS',
      input: { G09: 0.8, G06: 0.8 },
      expected: 'K3 teratas (Masalah DNS) tanpa K1',
      analysis:
        'Tanpa G05 atau G01+G07, D1 tidak terbentuk sehingga K1 tidak aktif; G06 dan G09 langsung memicu R11 dan R12 ke K3.',
      check: (res) =>
        res.valid &&
        res.conclusions.length > 0 &&
        res.conclusions[0].code === 'K3' &&
        !res.conclusions.some((c) => c.code === 'K1')
    },
    {
      no: 4,
      category: 'Skenario Utama',
      title: 'Router/modem bermasalah',
      input: { G11: 0.8, G12: 0.8, G03: 0.6 },
      expected: 'K4 teratas (Router/modem bermasalah)',
      analysis:
        'Sering restart (G11) dan sangat panas (G12) digabung membentuk D3 tinggi, lalu D3 dan G03 memicu R13 dan R14 ke K4.',
      check: (res) =>
        res.valid && res.conclusions.length > 0 && res.conclusions[0].code === 'K4'
    },
    {
      no: 5,
      category: 'Skenario Utama',
      title: 'Jangkauan sinyal tidak memadai',
      input: { G04: 0.8, G10: 0.8 },
      expected: 'K5 teratas (Jangkauan sinyal tidak memadai)',
      analysis:
        'Sinyal lemah di ruangan jauh (G04) bersama WiFi lambat padahal LAN lancar (G10) memicu R15 dan R16 sehingga K5 unggul.',
      check: (res) =>
        res.valid && res.conclusions.length > 0 && res.conclusions[0].code === 'K5'
    },
    {
      no: 6,
      category: 'Skenario Utama',
      title: 'Masalah pada perangkat pengguna',
      input: { G02: 0.8 },
      expected: 'K6 teratas (Masalah pada perangkat pengguna)',
      analysis:
        'Lambat hanya di satu perangkat (G02) langsung mengarah ke R17 (K6) tanpa mengaktifkan jalur masalah jaringan global.',
      check: (res) =>
        res.valid && res.conclusions.length > 0 && res.conclusions[0].code === 'K6'
    },
    {
      no: 7,
      category: 'Skenario Utama',
      title: 'Campuran gejala ambigu',
      input: { G01: 0.8, G07: 0.8, G03: 0.8, G08: 0.8 },
      expected: 'Lebih dari satu kesimpulan muncul (K2 dan K1) dengan CF sedang/rendah',
      analysis:
        'Tidak tunggal karena G01+G07 mengarah ke kepadatan ISP (D1→K1) sedangkan G08+G03+G07 mengarah ke interferensi WiFi saat jam ramai (D2→K2).',
      check: (res) =>
        res.valid &&
        res.conclusions.length >= 2 &&
        res.conclusions.some((c) => c.code === 'K2') &&
        res.conclusions.some((c) => c.code === 'K1')
    },
    {
      no: 8,
      category: 'Skenario Utama',
      title: 'Gejala bertentangan (G01 dan G02)',
      input: { G01: 0.8, G02: 0.8 },
      expected: 'Valid tetapi menampilkan peringatan kontradiksi G01 & G02',
      analysis:
        'G01 (semua perangkat) dan G02 (hanya satu perangkat) tidak mungkin terjadi bersamaan dalam arti harfiah sehingga mesin memberi peringatan kepada pengguna.',
      check: (res) => res.valid && res.warnings.length > 0
    },
    {
      no: 9,
      category: 'Skenario Utama',
      title: 'Tanpa gejala',
      input: {},
      expected: 'Ditolak oleh validasi dengan pesan error yang jelas',
      analysis:
        'Mesin inferensi wajib menolak konsultasi kosong agar tidak menghasilkan diagnosis tanpa bukti.',
      check: (res) => !res.valid && res.errors.length > 0
    },
    {
      no: 10,
      category: 'Skenario Utama',
      title: 'Semua gejala "Tidak yakin" (0,2)',
      input: buildAllSymptomsInput(0.2, defaultKnowledge),
      expected: 'Valid, seluruh kesimpulan ber-CF rendah (< 0,4) + peringatan G01/G02',
      analysis:
        'Keyakinan pengguna 0,2 di semua gejala tetap menghasilkan urutan kesimpulan dengan CF kecil (< 0,4 / Kecil kemungkinan) serta peringatan konflik G01 dan G02.',
      check: (res) =>
        res.valid &&
        res.warnings.length > 0 &&
        res.conclusions.length > 0 &&
        res.conclusions.every((c) => c.cf > 0 && c.cf < 0.4)
    },
    {
      no: 11,
      category: 'Kasus Tambahan (Non-Aturan)',
      title: 'Video call tersendat di kamar jauh dengan banyak WiFi sekitar',
      input: { G04: 1.0, G03: 0.6, G08: 0.6 },
      expected: 'K5 (Jangkauan) teratas, K2 (Interferensi) muncul sebagai faktor sekunder',
      analysis:
        'Masuk akal secara teknis: jarak/penghalang (G04=1,0) paling dominan menyebabkan sinyal melemah di ruangan jauh (K5), sementara banyaknya jaringan sekitar dan putus-nyambung memberi peluang kecil interferensi (K2).',
      check: (res) =>
        res.valid && res.conclusions.length >= 2 && res.conclusions[0].code === 'K5'
    },
    {
      no: 12,
      category: 'Kasus Tambahan (Non-Aturan)',
      title: 'Streaming malam hari lambat di semua HP dan Smart TV',
      input: { G01: 0.8, G07: 1.0 },
      expected: 'K1 muncul dengan CF rendah karena belum ada gejala lampu modem',
      analysis:
        'Masuk akal: gejala lambat massal saat jam sibuk (G01+G07) mengindikasikan dugaan sisi ISP (D1→K1), tetapi tanpa indikator fisik modem/putus koneksi kepastiannya tetap rendah (0,28).',
      check: (res) =>
        res.valid &&
        res.conclusions.length === 1 &&
        res.conclusions[0].code === 'K1' &&
        res.conclusions[0].cf < 0.4
    },
    {
      no: 13,
      category: 'Kasus Tambahan (Non-Aturan)',
      title: 'Situs/game tertentu gagal dibuka pada satu laptop',
      input: { G09: 0.8, G02: 0.4, G10: 0.6 },
      expected: 'K6 dan K3 muncul bersamaan karena gangguan spesifik aplikasi + 1 perangkat',
      analysis:
        'Masuk akal: gejala pada satu laptop via WiFi (G02+G10) mendorong dugaan sisi perangkat (K6), sementara gagal membuka situs tertentu (G09) memunculkan kemungkinan masalah DNS/pengaturan lokal (K3).',
      check: (res) =>
        res.valid &&
        res.conclusions.some((c) => c.code === 'K6') &&
        res.conclusions.some((c) => c.code === 'K3')
    },
    {
      no: 14,
      category: 'Kasus Tambahan (Non-Aturan)',
      title: 'Hanya tahu LAN lancar dan WiFi lambat tanpa info tambahan',
      input: { G10: 0.8 },
      expected: 'D2 terbentuk tetapi kesimpulan akhir belum dapat dipastikan',
      analysis:
        'Masuk akal dan jujur: G10 saja hanya menyaring masalah ke sisi radio WiFi (D2=0,64), belum cukup membedakan interferensi (K2), jarak (K5), atau perangkat (K6) sehingga aplikasi meminta gejala tambahan.',
      check: (res) =>
        res.valid &&
        res.derivedFacts.length === 1 &&
        res.derivedFacts[0].code === 'D2' &&
        res.conclusions.length === 0
    }
  ];

  /**
   * Memformat pasangan input gejala menjadi teks ringkas untuk tabel pengujian.
   * @param {Record<string, number>} input
   * @returns {string}
   */
  function formatInputSummary(input) {
    const entries = Object.entries(input || {});
    if (entries.length === 0) {
      return '(kosong)';
    }
    if (entries.length === 12 && entries.every(([, v]) => Math.abs(v - entries[0][1]) < 1e-9)) {
      return `Semua 12 gejala = ${String(entries[0][1]).replace('.', ',')}`;
    }
    return entries.map(([k, v]) => `${k}=${String(v).replace('.', ',')}`).join(', ');
  }

  /**
   * Memformat hasil eksekusi mesin inferensi menjadi ringkasan aktual yang terbaca.
   * @param {object} result
   * @returns {string}
   */
  function formatActualSummary(result) {
    if (!result.valid) {
      return `Error validasi: ${result.errors.join(' ')}`;
    }

    const parts = [];
    if (result.warnings.length > 0) {
      parts.push(`[Peringatan] ${result.warnings[0]}`);
    }

    if (result.conclusions.length === 0) {
      const derivedText =
        result.derivedFacts.length > 0
          ? `Fakta awal: ${result.derivedFacts.map((d) => `${d.code}=${d.cf.toFixed(2)}`).join(', ')}. `
          : '';
      parts.push(`${derivedText}Belum dapat disimpulkan`);
    } else {
      const topList = result.conclusions
        .map((c) => `${c.code} (${c.cf.toFixed(4)} / ${c.level})`)
        .join('; ');
      parts.push(topList);
    }

    return parts.join(' | ');
  }

  /**
   * Mengevaluasi satu skenario menggunakan mesin inferensi secara langsung.
   * @param {object} scenario
   * @param {object} [engine]
   * @returns {object}
   */
  function evaluateScenario(scenario, engine = defaultEngine) {
    const result = engine.infer(scenario.input);
    const passed = Boolean(scenario.check(result));
    return {
      no: scenario.no,
      category: scenario.category,
      title: scenario.title,
      input: scenario.input,
      inputSummary: formatInputSummary(scenario.input),
      expected: scenario.expected,
      actualSummary: formatActualSummary(result),
      passed,
      status: passed ? 'LOLOS' : 'GAGAL',
      analysis: scenario.analysis,
      result
    };
  }

  /**
   * Mengevaluasi seluruh daftar skenario.
   * @param {object} [engine]
   * @returns {Array}
   */
  function evaluateAllScenarios(engine = defaultEngine) {
    return SCENARIO_LIST.map((scenario) => evaluateScenario(scenario, engine));
  }

  const Scenarios = {
    list: SCENARIO_LIST,
    formatInputSummary,
    formatActualSummary,
    evaluateScenario,
    evaluateAllScenarios
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Scenarios;
  } else {
    root.Scenarios = Scenarios;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
