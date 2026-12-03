/**
 * Pengujian otomatis mesin inferensi dan basis pengetahuan menggunakan node:assert.
 * Jalankan dari root proyek: node tests/test_engine.js > results/hasil_uji.txt
 */
const assert = require('node:assert/strict');
const Knowledge = require('../js/knowledge.js');
const Engine = require('../js/engine.js');
const Scenarios = require('../js/scenarios.js');
const { auditKnowledgeBase } = require('./audit_kb.js');

const results = [];

function runTest(name, fn) {
  fn();
  results.push(`[LOLOS] ${name}`);
}

// 1. Audit integritas basis pengetahuan
runTest('Integritas basis pengetahuan (Minimum Kategori A & tanpa error)', () => {
  const report = auditKnowledgeBase(Knowledge);
  assert.equal(report.errors.length, 0, `Audit menemukan error: ${report.errors.join('; ')}`);
  assert.ok(Knowledge.symptoms.length >= 10, 'Minimal 10 gejala');
  assert.ok(Knowledge.rules.length >= 10, 'Minimal 10 aturan');
  assert.ok(Knowledge.conclusions.length >= 5, 'Minimal 5 kesimpulan');
});

// 2. Rumus dasar CF
runTest('Rumus AND (min) dan kombinasi dua CF positif', () => {
  assert.equal(Engine.calculatePremiseCF([0.8, 0.4, 0.6]), 0.4);
  const c = Engine.combineCF(0.648, 0.504);
  const expected = 0.648 + 0.504 * (1 - 0.648);
  assert.ok(Math.abs(c - expected) < 1e-12);
  assert.ok(Math.abs(c - 0.825408) < 1e-6);
});

// 3. Sifat komutatif dan asosiatif (tidak bergantung urutan)
runTest('Kombinasi CF tidak bergantung urutan penggabungan & urutan aturan', () => {
  const values = [0.35, 0.52, 0.78, 0.19];
  const permutations = [
    [0.35, 0.52, 0.78, 0.19],
    [0.19, 0.78, 0.52, 0.35],
    [0.78, 0.35, 0.19, 0.52],
    [0.52, 0.19, 0.35, 0.78]
  ];
  const baseline = Engine.combineCFList(values);
  for (const perm of permutations) {
    const combined = Engine.combineCFList(perm);
    assert.ok(Math.abs(combined - baseline) < 1e-12, `Perbedaan urutan CF: ${combined} vs ${baseline}`);
  }

  // Acak urutan aturan pada basis pengetahuan (misalnya terbalik)
  const reversedKnowledge = {
    symptoms: Knowledge.symptoms,
    derived: Knowledge.derived,
    conclusions: Knowledge.conclusions,
    rules: Knowledge.rules.slice().reverse()
  };
  const normalResult = Engine.infer({ G01: 0.8, G05: 0.8, G06: 0.8, G07: 0.8 }, Knowledge);
  const reversedResult = Engine.infer({ G01: 0.8, G05: 0.8, G06: 0.8, G07: 0.8 }, reversedKnowledge);
  assert.equal(normalResult.conclusions.length, reversedResult.conclusions.length);
  for (let i = 0; i < normalResult.conclusions.length; i += 1) {
    assert.equal(normalResult.conclusions[i].code, reversedResult.conclusions[i].code);
    assert.ok(
      Math.abs(normalResult.conclusions[i].cf - reversedResult.conclusions[i].cf) < 1e-12,
      'Hasil kesimpulan harus sama meski urutan aturan dibalik'
    );
  }
});

// 4. Golden Test (Bagian 8.1) dengan hitung ulang independen
runTest('Golden Test (G05 = 0,8 dan G06 = 0,8 -> K1 = 0,8254; K3 tidak terpicu)', () => {
  const out = Engine.infer({ G05: 0.8, G06: 0.8 });
  assert.equal(out.valid, true);
  assert.equal(out.warnings.length, 0);

  // Hitung ulang manual independen
  const cfD1 = 0.8 * 0.9; // R01: G05 (0.8) * 0.9 = 0.72
  const cfR07 = Math.min(cfD1, 0.8) * 0.9; // R07: min(0.72, 0.8) * 0.9 = 0.648
  const cfR08 = cfD1 * 0.7; // R08: 0.72 * 0.7 = 0.504
  const expectedK1 = cfR07 + cfR08 * (1 - cfR07); // 0.825408

  assert.equal(out.derivedFacts.length, 1);
  assert.equal(out.derivedFacts[0].code, 'D1');
  assert.ok(Math.abs(out.derivedFacts[0].cf - cfD1) < 1e-4);

  assert.equal(out.conclusions[0].code, 'K1');
  assert.ok(
    Math.abs(out.conclusions[0].cf - 0.8254) < 1e-4,
    `Expected ~0.8254, got ${out.conclusions[0].cf}`
  );
  assert.ok(Math.abs(out.conclusions[0].cf - expectedK1) < 1e-12);
  assert.equal(out.conclusions[0].level, 'Sangat mungkin');

  const k3 = out.conclusions.find((c) => c.code === 'K3');
  assert.equal(k3, undefined, 'K3 tidak boleh terpicu pada golden test');
});

// 5. Validasi input & nilai di luar skala
runTest('Validasi input: tanpa gejala dan nilai di luar skala ditolak', () => {
  const emptyOut = Engine.infer({});
  assert.equal(emptyOut.valid, false);
  assert.ok(emptyOut.errors.length > 0);

  const allZeroOut = Engine.infer({ G01: 0, G05: 0 });
  assert.equal(allZeroOut.valid, false);

  for (const invalidVal of [0.5, 0.3, -0.2, 1.2, '0.8', NaN, null]) {
    const badScaleOut = Engine.infer({ G01: invalidVal });
    assert.equal(badScaleOut.valid, false, `Nilai ${String(invalidVal)} seharusnya ditolak`);
  }

  const unknownCodeOut = Engine.infer({ G99: 0.8 });
  assert.equal(unknownCodeOut.valid, false);
});

// 6. Kasus tepi: gejala bertentangan, semua 0.2, semua 1.0, dan hanya G10
runTest('Kasus tepi: gejala bertentangan G01+G02, semua 0,2, semua 1,0, dan hanya G10', () => {
  // G01 + G02 -> valid tapi ada peringatan
  const conflictOut = Engine.infer({ G01: 0.8, G02: 0.8 });
  assert.equal(conflictOut.valid, true);
  assert.equal(conflictOut.warnings.length, 1);

  // Semua gejala Tidak yakin (0,2)
  const lowInput = {};
  for (const s of Knowledge.symptoms) lowInput[s.code] = 0.2;
  const lowOut = Engine.infer(lowInput);
  assert.equal(lowOut.valid, true);
  assert.ok(lowOut.conclusions.length > 0);
  for (const c of lowOut.conclusions) {
    assert.ok(c.cf > 0 && c.cf < 0.4, `CF semua 0,2 harus rendah (<0,4), dapat ${c.cf}`);
  }

  // Semua gejala Sangat yakin (1,0) -> tidak boleh melebihi 1,0
  const maxInput = {};
  for (const s of Knowledge.symptoms) maxInput[s.code] = 1.0;
  const maxOut = Engine.infer(maxInput);
  assert.equal(maxOut.valid, true);
  for (const c of maxOut.conclusions) {
    assert.ok(c.cf > 0 && c.cf <= 1.0, `CF tidak boleh melebihi 1,0: ${c.cf}`);
  }

  // Hanya G10 -> memicu D2 (R03) tetapi belum ada kesimpulan spesifik L2
  const g10Only = Engine.infer({ G10: 0.8 });
  assert.equal(g10Only.valid, true);
  assert.equal(g10Only.derivedFacts.length, 1);
  assert.equal(g10Only.derivedFacts[0].code, 'D2');
  assert.equal(g10Only.conclusions.length, 0);
  assert.ok(g10Only.summaryMessage.includes('Belum dapat disimpulkan'));
});

// 7. Seluruh skenario pada scenarios.js lolos melalui eksekusi mesin
const scenarioEvaluations = Scenarios.evaluateAllScenarios(Engine);
for (const evalItem of scenarioEvaluations) {
  runTest(`Skenario ${evalItem.no}: ${evalItem.title}`, () => {
    assert.equal(
      evalItem.passed,
      true,
      `Skenario ${evalItem.no} gagal. Diharapkan: ${evalItem.expected}. Aktual: ${evalItem.actualSummary}`
    );
  });
}

console.log('=== HASIL PENGUJIAN SISTEM PAKAR WIFI ===');
for (const line of results) {
  console.log(line);
}

console.log('');
console.log('=== TABEL HASIL SKENARIO (EKSEKUSI NYATA) ===');
for (const evalItem of scenarioEvaluations) {
  console.log(
    `#${evalItem.no} [${evalItem.category}] ${evalItem.title}\n` +
      `  Input      : ${evalItem.inputSummary}\n` +
      `  Diharapkan : ${evalItem.expected}\n` +
      `  Aktual     : ${evalItem.actualSummary}\n` +
      `  Status     : ${evalItem.status}\n` +
      `  Analisis   : ${evalItem.analysis}`
  );
}

console.log('');
console.log('=== CONTOH JEJAK INFERENSI GOLDEN TEST (G05=0,8; G06=0,8) ===');
const goldenDetail = Engine.infer({ G05: 0.8, G06: 0.8 });
for (const df of goldenDetail.derivedFacts) {
  console.log(`Fakta turunan : ${df.code} (${df.name}) = ${df.cf.toFixed(4)}`);
}
for (const step of goldenDetail.steps) {
  console.log(`Langkah ${step.stepNumber}     : ${step.text}`);
}
for (const con of goldenDetail.conclusions) {
  console.log(`Kesimpulan    : ${con.code} — ${con.name} = ${con.cf.toFixed(4)} (${con.level})`);
}

const totalUnit = 6;
const totalScenarios = scenarioEvaluations.length;
const passedScenarios = scenarioEvaluations.filter((s) => s.passed).length;
console.log('');
console.log(
  `Ringkasan: ${totalUnit} pengujian unit lolos, ${passedScenarios}/${totalScenarios} skenario lolos (total ${results.length}/${results.length} lolos, 0 gagal).`
);
