/**
 * Mesin inferensi Forward Chaining + Certainty Factor (CF).
 * Modul murni tanpa ketergantungan DOM agar dapat diuji langsung di Node.js dan dipakai di browser.
 */
(function initEngineModule(root) {
  'use strict';

  const defaultKnowledge =
    typeof Knowledge !== 'undefined'
      ? Knowledge
      : typeof require !== 'undefined'
        ? require('./knowledge.js')
        : null;

  const CONFIDENCE_SCALE = [
    { value: 0, label: 'Tidak' },
    { value: 0.2, label: 'Tidak yakin' },
    { value: 0.4, label: 'Sedikit yakin' },
    { value: 0.6, label: 'Cukup yakin' },
    { value: 0.8, label: 'Yakin' },
    { value: 1.0, label: 'Sangat yakin' }
  ];

  const VALID_SCALE_VALUES = CONFIDENCE_SCALE.map((item) => item.value);

  /**
   * Memeriksa apakah angka keyakinan pengguna termasuk dalam skala CF_user yang sah.
   * @param {unknown} value
   * @returns {boolean}
   */
  function isValidScaleValue(value) {
    if (typeof value !== 'number' || !Number.isFinite(value)) {
      return false;
    }
    return VALID_SCALE_VALUES.some((allowed) => Math.abs(value - allowed) < 1e-9);
  }

  /**
   * Menggabungkan dua Certainty Factor positif untuk hipotesis yang sama.
   * Rumus MYCIN: CF = CF1 + CF2 * (1 - CF1).
   * @param {number} cf1
   * @param {number} cf2
   * @returns {number}
   */
  function combineCF(cf1, cf2) {
    const raw = cf1 + cf2 * (1 - cf1);
    return Math.min(1, Math.max(0, raw));
  }

  /**
   * Menggabungkan daftar nilai CF positif secara berurutan.
   * @param {number[]} cfList
   * @returns {number}
   */
  function combineCFList(cfList) {
    let accumulated = 0;
    for (const cf of cfList) {
      accumulated = combineCF(accumulated, cf);
    }
    return accumulated;
  }

  /**
   * Menghitung CF premis gabungan (konjungsi AND) sebagai nilai minimum.
   * @param {number[]} premiseCFs
   * @returns {number}
   */
  function calculatePremiseCF(premiseCFs) {
    if (!Array.isArray(premiseCFs) || premiseCFs.length === 0) {
      return 0;
    }
    return Math.min(...premiseCFs);
  }

  /**
   * Mengonversi nilai CF menjadi label tingkat keyakinan sesuai spesifikasi.
   * @param {number} cf
   * @returns {string}
   */
  function getConfidenceLevel(cf) {
    if (cf <= 0) return 'Belum dapat disimpulkan';
    if (cf >= 0.8) return 'Sangat mungkin';
    if (cf >= 0.6) return 'Mungkin';
    if (cf >= 0.4) return 'Cukup mungkin';
    return 'Kecil kemungkinan';
  }

  /**
   * Memformat angka desimal dengan koma (format Indonesia) secara rapi.
   * @param {number} value
   * @param {number} minDecimals
   * @param {number} maxDecimals
   * @returns {string}
   */
  function formatDecimalId(value, minDecimals = 2, maxDecimals = 4) {
    const fixed = Number(value.toFixed(maxDecimals));
    let str = fixed.toString();
    const parts = str.split('.');
    const intPart = parts[0];
    let decPart = parts[1] || '';
    while (decPart.length < minDecimals) {
      decPart += '0';
    }
    return decPart.length > 0 ? `${intPart},${decPart}` : intPart;
  }

  /**
   * Menghitung lapisan topologis tiap aturan agar seluruh aturan penghasil
   * fakta turunan selesai sebelum aturan pemakai fakta tersebut dipicu.
   * @param {Array} rules
   * @returns {Map<string, number>}
   */
  function computeRuleStrata(rules) {
    const nodeLayer = new Map();
    const ruleLayer = new Map();

    for (let pass = 0; pass <= rules.length; pass += 1) {
      let changed = false;
      for (const rule of rules) {
        let maxPremLayer = 0;
        for (const prem of rule.if) {
          const pLayer = nodeLayer.get(prem) || 0;
          if (pLayer > maxPremLayer) {
            maxPremLayer = pLayer;
          }
        }
        const computedRuleLayer = maxPremLayer + 1;
        if (ruleLayer.get(rule.id) !== computedRuleLayer) {
          ruleLayer.set(rule.id, computedRuleLayer);
          changed = true;
        }
        const currentTargetLayer = nodeLayer.get(rule.then) || 0;
        if (computedRuleLayer > currentTargetLayer) {
          nodeLayer.set(rule.then, computedRuleLayer);
          changed = true;
        }
      }
      if (!changed) break;
    }

    return ruleLayer;
  }

  /**
   * Memvalidasi masukan gejala dan keyakinan pengguna.
   * @param {Record<string, number>} input
   * @param {object} knowledge
   * @returns {{ valid: boolean, errors: string[], warnings: string[], activeSymptoms: Record<string, number> }}
   */
  function validateInput(input, knowledge) {
    const errors = [];
    const warnings = [];
    const activeSymptoms = {};

    if (!input || typeof input !== 'object' || Array.isArray(input)) {
      errors.push('Input gejala harus berupa objek pasangan kode gejala dan nilai keyakinan.');
      return { valid: false, errors, warnings, activeSymptoms };
    }

    const validCodes = new Set(knowledge.symptoms.map((s) => s.code));

    for (const [code, rawVal] of Object.entries(input)) {
      if (!validCodes.has(code)) {
        errors.push(`Kode gejala tidak dikenal: ${code}.`);
        continue;
      }
      if (!isValidScaleValue(rawVal)) {
        errors.push(
          `Nilai keyakinan untuk ${code} tidak valid (${String(rawVal)}). Gunakan skala: 0; 0,2; 0,4; 0,6; 0,8; atau 1,0.`
        );
        continue;
      }
      if (rawVal > 0) {
        activeSymptoms[code] = rawVal;
      }
    }

    if (errors.length === 0 && Object.keys(activeSymptoms).length === 0) {
      errors.push('Pilih minimal 1 gejala dengan tingkat keyakinan lebih dari 0 (Tidak).');
    }

    if (errors.length === 0 && activeSymptoms.G01 > 0 && activeSymptoms.G02 > 0) {
      warnings.push(
        'Peringatan: G01 (internet lambat di semua perangkat) dan G02 (internet lambat hanya di satu perangkat) dipilih bersamaan dan saling bertentangan. Periksa ulang cakupan perangkat yang bermasalah.'
      );
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      activeSymptoms
    };
  }

  /**
   * Menjalankan inferensi Forward Chaining dengan perhitungan Certainty Factor.
   * @param {Record<string, number>} input
   * @param {object} [knowledge]
   * @returns {object}
   */
  function infer(input, knowledge = defaultKnowledge) {
    if (!knowledge || !Array.isArray(knowledge.symptoms) || !Array.isArray(knowledge.rules)) {
      throw new Error('Basis pengetahuan tidak valid atau belum dimuat.');
    }

    const validation = validateInput(input, knowledge);
    if (!validation.valid) {
      return {
        valid: false,
        errors: validation.errors,
        warnings: [],
        steps: [],
        firedRules: [],
        derivedFacts: [],
        conclusions: [],
        summaryMessage: validation.errors[0]
      };
    }

    const derivedMap = new Map(knowledge.derived.map((d) => [d.code, d]));
    const conclusionMap = new Map(knowledge.conclusions.map((c) => [c.code, c]));
    const ruleStrata = computeRuleStrata(knowledge.rules);

    const workingMemory = new Map();
    for (const [code, cf] of Object.entries(validation.activeSymptoms)) {
      workingMemory.set(code, cf);
    }

    const firedRuleIds = new Set();
    const firedRules = [];
    const steps = [];
    const targetRuleContributions = new Map();

    // Forward chaining agenda: proses lapisan demi lapisan agar fakta turunan terkombinasi utuh
    while (true) {
      const eligible = knowledge.rules.filter(
        (rule) =>
          !firedRuleIds.has(rule.id) &&
          rule.if.every((prem) => workingMemory.has(prem) && workingMemory.get(prem) > 0)
      );

      if (eligible.length === 0) {
        break;
      }

      const minStratum = Math.min(...eligible.map((rule) => ruleStrata.get(rule.id) || 1));
      const readyBatch = eligible
        .filter((rule) => (ruleStrata.get(rule.id) || 1) === minStratum)
        .sort((a, b) => a.id.localeCompare(b.id));

      for (const rule of readyBatch) {
        firedRuleIds.add(rule.id);

        const premiseEntries = rule.if.map((code) => ({
          code,
          cf: workingMemory.get(code)
        }));
        const premiseCF = calculatePremiseCF(premiseEntries.map((entry) => entry.cf));
        const ruleCF = premiseCF * rule.cf;

        if (!targetRuleContributions.has(rule.then)) {
          targetRuleContributions.set(rule.then, []);
        }
        targetRuleContributions.get(rule.then).push({
          ruleId: rule.id,
          ruleCF,
          expertCF: rule.cf,
          premiseCF,
          premises: premiseEntries
        });

        const combinedTargetCF = combineCFList(
          targetRuleContributions.get(rule.then).map((item) => item.ruleCF)
        );
        workingMemory.set(rule.then, combinedTargetCF);

        const premiseText = premiseEntries
          .map((entry) => `${entry.code} (${formatDecimalId(entry.cf, 2, 4)})`)
          .join(' DAN ');
        const expertCFText = String(rule.cf).replace('.', ',');
        const stepNumber = steps.length + 1;
        const stepText = `${rule.id}: JIKA ${premiseText} → min = ${formatDecimalId(premiseCF, 2, 4)} × CF pakar ${expertCFText} = ${formatDecimalId(ruleCF, 2, 4)} (menghasilkan ${rule.then}, gabungan = ${formatDecimalId(combinedTargetCF, 2, 4)})`;

        const targetType = derivedMap.has(rule.then) ? 'derived' : 'conclusion';
        const firedEntry = {
          stepNumber,
          ruleId: rule.id,
          layer: minStratum,
          premises: premiseEntries,
          premiseCF,
          expertCF: rule.cf,
          ruleCF,
          target: rule.then,
          targetType,
          combinedTargetCF,
          text: stepText
        };

        firedRules.push(firedEntry);
        steps.push({
          stepNumber,
          ruleId: rule.id,
          target: rule.then,
          targetType,
          text: stepText
        });
      }
    }

    const derivedFacts = [];
    for (const derivedItem of knowledge.derived) {
      const contributions = targetRuleContributions.get(derivedItem.code);
      if (contributions && contributions.length > 0) {
        derivedFacts.push({
          code: derivedItem.code,
          name: derivedItem.name,
          cf: workingMemory.get(derivedItem.code),
          rules: contributions.map((c) => c.ruleId)
        });
      }
    }

    const conclusions = [];
    for (const conclusionItem of knowledge.conclusions) {
      const contributions = targetRuleContributions.get(conclusionItem.code);
      if (contributions && contributions.length > 0) {
        const cf = workingMemory.get(conclusionItem.code);
        conclusions.push({
          code: conclusionItem.code,
          name: conclusionItem.name,
          cf,
          percentage: Number((cf * 100).toFixed(2)),
          level: getConfidenceLevel(cf),
          advice: conclusionItem.advice.slice(),
          rules: contributions.map((c) => c.ruleId)
        });
      }
    }

    conclusions.sort((a, b) => {
      if (Math.abs(b.cf - a.cf) > 1e-12) {
        return b.cf - a.cf;
      }
      return a.code.localeCompare(b.code);
    });

    let summaryMessage;
    if (conclusions.length === 0) {
      summaryMessage =
        'Belum dapat disimpulkan. Tambahkan gejala lain yang Anda alami agar diagnosis lebih spesifik.';
    } else {
      const top = conclusions[0];
      summaryMessage = `Kemungkinan utama: ${top.code} — ${top.name} (${formatDecimalId(top.percentage, 2, 2)}%, ${top.level}).`;
    }

    return {
      valid: true,
      errors: [],
      warnings: validation.warnings,
      activeSymptoms: validation.activeSymptoms,
      steps,
      firedRules,
      derivedFacts,
      conclusions,
      summaryMessage
    };
  }

  const Engine = {
    CONFIDENCE_SCALE,
    isValidScaleValue,
    combineCF,
    combineCFList,
    calculatePremiseCF,
    getConfidenceLevel,
    formatDecimalId,
    validateInput,
    infer
  };

  if (typeof module !== 'undefined' && module.exports) {
    module.exports = Engine;
  } else {
    root.Engine = Engine;
  }
})(typeof globalThis !== 'undefined' ? globalThis : this);
