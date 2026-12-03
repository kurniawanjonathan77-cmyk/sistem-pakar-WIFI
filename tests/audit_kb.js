/**
 * Skrip audit struktur dan konsistensi basis pengetahuan sistem pakar.
 * Mengimplementasikan seluruh pemeriksaan pada skill expert-system-audit.
 */
const path = require('node:path');

/**
 * Menjalankan audit struktur pada objek basis pengetahuan.
 * @param {object} knowledge
 * @returns {{ errors: string[], warnings: string[], stats: object }}
 */
function auditKnowledgeBase(knowledge) {
  const errors = [];
  const warnings = [];

  if (!knowledge || typeof knowledge !== 'object') {
    errors.push('Objek Knowledge tidak valid.');
    return { errors, warnings, stats: {} };
  }

  const symptoms = Array.isArray(knowledge.symptoms) ? knowledge.symptoms : [];
  const derived = Array.isArray(knowledge.derived) ? knowledge.derived : [];
  const conclusions = Array.isArray(knowledge.conclusions) ? knowledge.conclusions : [];
  const rules = Array.isArray(knowledge.rules) ? knowledge.rules : [];

  // 1. Minimum Kategori A
  if (symptoms.length < 10) {
    errors.push(`Jumlah gejala kurang dari minimum kategori A (ada ${symptoms.length}, minimal 10).`);
  }
  if (rules.length < 10) {
    errors.push(`Jumlah aturan kurang dari minimum kategori A (ada ${rules.length}, minimal 10).`);
  }
  if (conclusions.length < 5) {
    errors.push(`Jumlah kesimpulan kurang dari minimum kategori A (ada ${conclusions.length}, minimal 5).`);
  }

  // 2. Keunikan kode entitas
  const allCodes = new Set();
  const symptomSet = new Set();
  const derivedSet = new Set();
  const conclusionSet = new Set();

  for (const item of symptoms) {
    if (!item.code || !item.text) {
      errors.push(`Gejala tidak lengkap: ${JSON.stringify(item)}`);
      continue;
    }
    if (allCodes.has(item.code)) {
      errors.push(`Kode ganda terdeteksi: ${item.code}`);
    }
    allCodes.add(item.code);
    symptomSet.add(item.code);
  }

  for (const item of derived) {
    if (!item.code || !item.name) {
      errors.push(`Fakta turunan tidak lengkap: ${JSON.stringify(item)}`);
      continue;
    }
    if (allCodes.has(item.code)) {
      errors.push(`Kode ganda terdeteksi: ${item.code}`);
    }
    allCodes.add(item.code);
    derivedSet.add(item.code);
  }

  for (const item of conclusions) {
    if (!item.code || !item.name || !Array.isArray(item.advice) || item.advice.length === 0) {
      errors.push(`Kesimpulan atau saran tidak lengkap: ${JSON.stringify(item)}`);
      continue;
    }
    if (allCodes.has(item.code)) {
      errors.push(`Kode ganda terdeteksi: ${item.code}`);
    }
    allCodes.add(item.code);
    conclusionSet.add(item.code);
  }

  // 3. Pemeriksaan aturan
  const ruleIds = new Set();
  const ruleSignatures = new Map();
  const targetedDerived = new Set();
  const usedDerived = new Set();
  const targetedConclusions = new Set();
  const rulesByTarget = new Map();
  const derivedSources = new Map();

  for (const rule of rules) {
    if (!rule.id || !Array.isArray(rule.if) || rule.if.length === 0 || !rule.then) {
      errors.push(`Struktur aturan tidak valid: ${JSON.stringify(rule)}`);
      continue;
    }

    if (ruleIds.has(rule.id)) {
      errors.push(`ID aturan ganda: ${rule.id}`);
    }
    ruleIds.add(rule.id);

    if (typeof rule.cf !== 'number' || Number.isNaN(rule.cf) || rule.cf <= 0 || rule.cf > 1) {
      errors.push(`Nilai CF aturan ${rule.id} berada di luar rentang (0, 1]: ${rule.cf}`);
    }

    const premiseSeen = new Set();
    for (const prem of rule.if) {
      if (!symptomSet.has(prem) && !derivedSet.has(prem)) {
        errors.push(`Aturan ${rule.id} merujuk kode premis yang tidak dikenal: ${prem}`);
      }
      if (premiseSeen.has(prem)) {
        errors.push(`Aturan ${rule.id} memuat premis ganda: ${prem}`);
      }
      premiseSeen.add(prem);

      if (derivedSet.has(prem)) {
        usedDerived.add(prem);
      }
    }

    if (!derivedSet.has(rule.then) && !conclusionSet.has(rule.then)) {
      errors.push(`Aturan ${rule.id} merujuk kode target (then) yang tidak dikenal: ${rule.then}`);
    }

    // Lapisan 1 hanya boleh berpremis gejala (mencegah siklus antar fakta turunan)
    if (derivedSet.has(rule.then)) {
      targetedDerived.add(rule.then);
      for (const prem of rule.if) {
        if (!symptomSet.has(prem)) {
          errors.push(`Aturan lapisan 1 (${rule.id} -> ${rule.then}) harus hanya berpremis gejala, ditemukan ${prem}.`);
        }
      }
      if (!derivedSources.has(rule.then)) {
        derivedSources.set(rule.then, new Set());
      }
      for (const prem of rule.if) {
        derivedSources.get(rule.then).add(prem);
      }
    }

    if (conclusionSet.has(rule.then)) {
      targetedConclusions.add(rule.then);
    }

    // Duplikat aturan (premis sama dan target sama)
    const signature = `${rule.if.slice().sort().join('&')}=>${rule.then}`;
    if (ruleSignatures.has(signature)) {
      errors.push(`Aturan duplikat: ${rule.id} sama dengan ${ruleSignatures.get(signature)} (${signature}).`);
    } else {
      ruleSignatures.set(signature, rule.id);
    }

    if (!rulesByTarget.has(rule.then)) {
      rulesByTarget.set(rule.then, []);
    }
    rulesByTarget.get(rule.then).push(rule);
  }

  // 4. Pastikan tiap kesimpulan & fakta turunan terhubung
  for (const code of conclusionSet) {
    if (!targetedConclusions.has(code)) {
      errors.push(`Kesimpulan ${code} tidak memiliki aturan yang mengarah kepadanya.`);
    }
  }
  for (const code of derivedSet) {
    if (!targetedDerived.has(code)) {
      errors.push(`Fakta turunan ${code} tidak pernah dihasilkan oleh aturan mana pun.`);
    }
    if (!usedDerived.has(code)) {
      warnings.push(`Fakta turunan ${code} dihasilkan tetapi tidak pernah dipakai di aturan lapisan 2.`);
    }
  }

  // 5. Deteksi pemakaian ulang bukti (langsung dan via fakta turunan)
  for (const [targetCode, targetRules] of rulesByTarget.entries()) {
    if (!conclusionSet.has(targetCode)) continue;

    const directSymptoms = new Set();
    const viaDerivedSymptoms = new Map();

    for (const rule of targetRules) {
      for (const prem of rule.if) {
        if (symptomSet.has(prem)) {
          directSymptoms.add(prem);
        } else if (derivedSet.has(prem)) {
          const origins = derivedSources.get(prem) || new Set();
          for (const origin of origins) {
            if (!viaDerivedSymptoms.has(origin)) {
              viaDerivedSymptoms.set(origin, new Set());
            }
            viaDerivedSymptoms.get(origin).add(`${rule.id}:${prem}`);
          }
        }
      }
    }

    for (const sym of directSymptoms) {
      if (viaDerivedSymptoms.has(sym)) {
        const viaList = Array.from(viaDerivedSymptoms.get(sym)).join(', ');
        warnings.push(
          `Gejala ${sym} dipakai dua kali pada kesimpulan ${targetCode}: secara langsung dan lewat fakta turunan (${viaList}).`
        );
      }
    }

    // Cek juga jika premis yang sama muncul di beberapa aturan untuk kesimpulan yang sama
    const premiseCount = new Map();
    for (const rule of targetRules) {
      for (const prem of rule.if) {
        if (!premiseCount.has(prem)) premiseCount.set(prem, []);
        premiseCount.get(prem).push(rule.id);
      }
    }
    for (const [prem, rIds] of premiseCount.entries()) {
      if (rIds.length > 1) {
        warnings.push(
          `Premis ${prem} dipakai oleh lebih dari satu aturan untuk kesimpulan ${targetCode} (${rIds.join(', ')}) — pola penguatan aturan dasar + penguat.`
        );
      }
    }
  }

  return {
    errors,
    warnings,
    stats: {
      symptoms: symptoms.length,
      derived: derived.length,
      conclusions: conclusions.length,
      rules: rules.length
    }
  };
}

if (require.main === module) {
  const targetArg = process.argv[2] || 'js/knowledge.js';
  const targetPath = path.resolve(process.cwd(), targetArg);
  const knowledge = require(targetPath);
  const report = auditKnowledgeBase(knowledge);

  console.log('=== AUDIT BASIS PENGETAHUAN ===');
  console.log(`Berkas   : ${targetArg}`);
  console.log(
    `Statistik: ${report.stats.symptoms} gejala, ${report.stats.derived} fakta turunan, ${report.stats.conclusions} kesimpulan, ${report.stats.rules} aturan`
  );
  console.log(`Error    : ${report.errors.length}`);
  for (const err of report.errors) {
    console.log(`  [ERROR] ${err}`);
  }
  console.log(`Peringatan: ${report.warnings.length}`);
  for (const warn of report.warnings) {
    console.log(`  [PERINGATAN] ${warn}`);
  }

  if (report.errors.length > 0) {
    console.log('HASIL: GAGAL');
    process.exit(1);
  }
  console.log('HASIL: LOLOS');
}

module.exports = { auditKnowledgeBase };
