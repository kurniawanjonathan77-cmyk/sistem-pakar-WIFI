/**
 * Pengendali antarmuka (UI) ringkas satu halaman untuk Sistem Pakar Diagnosis WiFi.
 * Menggunakan textContent dan konstruksi DOM langsung tanpa innerHTML untuk teks dinamis.
 */
(function initApp() {
  'use strict';

  const consultationForm = document.getElementById('consultation-form');
  const symptomListEl = document.getElementById('symptom-list');
  const consultationErrorEl = document.getElementById('consultation-error');
  const consultationInfoEl = document.getElementById('consultation-info');

  const resultsStatusMetaEl = document.getElementById('results-status-meta');
  const resultsEmptyEl = document.getElementById('results-empty');
  const resultsContentEl = document.getElementById('results-content');
  const resultsWarningsEl = document.getElementById('results-warnings');
  const resultsSummaryEl = document.getElementById('results-summary');
  const resultsConclusionsEl = document.getElementById('results-conclusions');
  const resultsDerivedEl = document.getElementById('results-derived');
  const resultsRulesBodyEl = document.getElementById('results-rules-body');
  const resultsStepsEl = document.getElementById('results-steps');

  const scenariosBodyEl = document.getElementById('scenarios-body');
  const scenariosSummaryEl = document.getElementById('scenarios-summary');

  const kbSymptomsBodyEl = document.getElementById('kb-symptoms-body');
  const kbDerivedBodyEl = document.getElementById('kb-derived-body');
  const kbRulesBodyEl = document.getElementById('kb-rules-body');
  const kbConclusionsBodyEl = document.getElementById('kb-conclusions-body');

  const symptomSelects = new Map();

  function createElement(tag, className, text) {
    const el = document.createElement(tag);
    if (className) el.className = className;
    if (text !== undefined) el.textContent = text;
    return el;
  }

  function clearMessage(el) {
    el.hidden = true;
    el.textContent = '';
  }

  function showMessage(el, text) {
    el.textContent = text;
    el.hidden = false;
  }

  function renderConsultationForm() {
    symptomListEl.replaceChildren();
    symptomSelects.clear();

    for (const symptom of Knowledge.symptoms) {
      const row = createElement('div', 'symptom-row');
      const selectId = `symptom-select-${symptom.code}`;

      const label = createElement('label', 'symptom-label');
      label.setAttribute('for', selectId);
      label.appendChild(createElement('span', 'sym-code', symptom.code));
      label.appendChild(createElement('span', '', symptom.text));

      const select = createElement('select', 'select-input');
      select.id = selectId;
      select.name = symptom.code;

      for (const optionDef of Engine.CONFIDENCE_SCALE) {
        const optionText =
          optionDef.value === 0
            ? optionDef.label
            : `${optionDef.label} (${String(optionDef.value).replace('.', ',')})`;
        const option = createElement('option', '', optionText);
        option.value = String(optionDef.value);
        if (optionDef.value === 0) {
          option.selected = true;
        }
        select.appendChild(option);
      }

      symptomSelects.set(symptom.code, select);
      row.appendChild(label);
      row.appendChild(select);
      symptomListEl.appendChild(row);
    }
  }

  function readFormInput() {
    const input = {};
    for (const [code, select] of symptomSelects.entries()) {
      input[code] = Number(select.value);
    }
    return input;
  }

  function resetConsultationForm() {
    for (const select of symptomSelects.values()) {
      select.value = '0';
    }
    clearMessage(consultationErrorEl);
    clearMessage(consultationInfoEl);
    resultsEmptyEl.hidden = false;
    resultsContentEl.hidden = true;
    resultsStatusMetaEl.textContent = 'Menunggu input';
  }

  function loadScenarioIntoForm(scenario) {
    resetConsultationForm();
    for (const [code, val] of Object.entries(scenario.input || {})) {
      const select = symptomSelects.get(code);
      if (select) {
        select.value = String(val);
      }
    }
    showMessage(
      consultationInfoEl,
      `Skenario #${scenario.no} (${scenario.title}) dimuat. Tekan Diagnosis untuk melihat hasil.`
    );
    consultationForm.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function renderDiagnosisResults(result) {
    resultsEmptyEl.hidden = true;
    resultsContentEl.hidden = false;

    const activeCount = Object.keys(result.activeSymptoms || {}).length;
    resultsStatusMetaEl.textContent = `${activeCount} gejala aktif · ${result.firedRules.length} aturan terpicu`;

    resultsWarningsEl.replaceChildren();
    for (const warningText of result.warnings) {
      resultsWarningsEl.appendChild(createElement('div', 'msg msg-warn', warningText));
    }

    resultsSummaryEl.textContent = result.summaryMessage;

    resultsConclusionsEl.replaceChildren();
    if (result.conclusions.length === 0) {
      resultsConclusionsEl.appendChild(
        createElement(
          'p',
          'muted',
          'Belum ada kesimpulan akhir yang terpicu. Tambahkan gejala pendukung lainnya pada daftar di sebelah kiri.'
        )
      );
    } else {
      result.conclusions.forEach((conclusion, idx) => {
        const item = createElement('div', 'result-item');

        const topRow = createElement('div', 'result-top-row');
        topRow.appendChild(
          createElement('div', 'result-name', `#${idx + 1} ${conclusion.code} — ${conclusion.name}`)
        );
        topRow.appendChild(
          createElement(
            'div',
            'result-score',
            `${Engine.formatDecimalId(conclusion.percentage, 2, 2)}% · ${conclusion.level}`
          )
        );
        item.appendChild(topRow);

        item.appendChild(
          createElement(
            'div',
            'result-meta',
            `CF = ${Engine.formatDecimalId(conclusion.cf, 4, 4)} · Aturan: ${conclusion.rules.join(', ')}`
          )
        );

        const track = createElement('div', 'bar-track');
        const fill = createElement('div', 'bar-fill');
        fill.style.width = `${Math.min(100, Math.max(2, conclusion.percentage))}%`;
        track.appendChild(fill);
        item.appendChild(track);

        const adviceList = createElement('ul', 'advice-list');
        for (const line of conclusion.advice) {
          adviceList.appendChild(createElement('li', '', line));
        }
        item.appendChild(adviceList);

        resultsConclusionsEl.appendChild(item);
      });
    }

    resultsDerivedEl.replaceChildren();
    if (result.derivedFacts.length === 0) {
      resultsDerivedEl.appendChild(
        createElement('p', 'muted', 'Tidak ada fakta turunan yang terbentuk.')
      );
    } else {
      const ul = createElement('ul', 'advice-list');
      for (const df of result.derivedFacts) {
        ul.appendChild(
          createElement(
            'li',
            '',
            `${df.code} — ${df.name} (CF = ${Engine.formatDecimalId(df.cf, 4, 4)}, dari ${df.rules.join(', ')})`
          )
        );
      }
      resultsDerivedEl.appendChild(ul);
    }

    resultsRulesBodyEl.replaceChildren();
    if (result.firedRules.length === 0) {
      const tr = createElement('tr');
      const td = createElement('td', 'muted', 'Tidak ada aturan aktif.');
      td.colSpan = 4;
      tr.appendChild(td);
      resultsRulesBodyEl.appendChild(tr);
    } else {
      for (const fr of result.firedRules) {
        const tr = createElement('tr');
        tr.appendChild(createElement('td', 'mono', `${fr.ruleId} (L${fr.layer})`));
        const premDesc = fr.premises
          .map((p) => `${p.code}=${Engine.formatDecimalId(p.cf, 2, 4)}`)
          .join(' ∧ ');
        tr.appendChild(createElement('td', 'mono', premDesc));
        tr.appendChild(createElement('td', 'mono', fr.target));
        const calcDesc = `min(${Engine.formatDecimalId(fr.premiseCF, 2, 4)}) × ${String(fr.expertCF).replace('.', ',')} = ${Engine.formatDecimalId(fr.ruleCF, 3, 4)} → ${Engine.formatDecimalId(fr.combinedTargetCF, 4, 4)}`;
        tr.appendChild(createElement('td', 'mono', calcDesc));
        resultsRulesBodyEl.appendChild(tr);
      }
    }

    resultsStepsEl.replaceChildren();
    if (result.steps.length === 0) {
      resultsStepsEl.appendChild(createElement('li', 'muted', 'Tidak ada langkah inferensi.'));
    } else {
      for (const step of result.steps) {
        resultsStepsEl.appendChild(createElement('li', '', step.text));
      }
    }
  }

  function handleConsultationSubmit(event) {
    event.preventDefault();
    clearMessage(consultationErrorEl);
    clearMessage(consultationInfoEl);

    const input = readFormInput();
    const result = Engine.infer(input);

    if (!result.valid) {
      showMessage(consultationErrorEl, result.errors.join(' '));
      return;
    }

    renderDiagnosisResults(result);
  }

  function renderScenariosTable(evaluations = null) {
    scenariosBodyEl.replaceChildren();
    const rows =
      evaluations ||
      Scenarios.list.map((s) => ({
        no: s.no,
        title: s.title,
        inputSummary: Scenarios.formatInputSummary(s.input),
        expected: s.expected,
        actualSummary: 'Belum dijalankan',
        status: 'Menunggu',
        passed: null,
        rawScenario: s
      }));

    for (const item of rows) {
      const scenarioObj = item.rawScenario || Scenarios.list.find((s) => s.no === item.no);
      const tr = createElement('tr');

      tr.appendChild(createElement('td', 'mono', String(item.no)));
      tr.appendChild(createElement('td', '', item.title));
      tr.appendChild(createElement('td', 'mono', item.inputSummary));
      tr.appendChild(createElement('td', '', item.expected));
      tr.appendChild(createElement('td', '', item.actualSummary));

      const statusTd = createElement('td');
      if (item.passed === true) {
        statusTd.appendChild(createElement('span', 'tag tag-ok', item.status));
      } else if (item.passed === false) {
        statusTd.appendChild(createElement('span', 'tag tag-err', item.status));
      } else {
        statusTd.appendChild(createElement('span', 'tag tag-muted', item.status));
      }
      tr.appendChild(statusTd);

      const actionTd = createElement('td');
      const loadBtn = createElement('button', 'btn btn-sm', 'Muat');
      loadBtn.type = 'button';
      loadBtn.addEventListener('click', () => loadScenarioIntoForm(scenarioObj));
      actionTd.appendChild(loadBtn);
      tr.appendChild(actionTd);

      scenariosBodyEl.appendChild(tr);
    }
  }

  function runAllScenariosInUI() {
    const evaluations = Scenarios.evaluateAllScenarios(Engine);
    renderScenariosTable(evaluations);

    const passedCount = evaluations.filter((e) => e.passed).length;
    scenariosSummaryEl.className =
      passedCount === evaluations.length ? 'msg msg-ok' : 'msg msg-warn';
    scenariosSummaryEl.textContent = `${passedCount} dari ${evaluations.length} skenario lolos.`;
    scenariosSummaryEl.hidden = false;
  }

  function renderKnowledgeBaseTables() {
    kbSymptomsBodyEl.replaceChildren();
    for (const symptom of Knowledge.symptoms) {
      const tr = createElement('tr');
      tr.appendChild(createElement('td', 'mono', symptom.code));
      tr.appendChild(createElement('td', '', symptom.text));
      kbSymptomsBodyEl.appendChild(tr);
    }

    kbDerivedBodyEl.replaceChildren();
    for (const derived of Knowledge.derived) {
      const tr = createElement('tr');
      tr.appendChild(createElement('td', 'mono', derived.code));
      tr.appendChild(createElement('td', '', derived.name));
      kbDerivedBodyEl.appendChild(tr);
    }

    const derivedCodeSet = new Set(Knowledge.derived.map((d) => d.code));
    kbRulesBodyEl.replaceChildren();
    for (const rule of Knowledge.rules) {
      const tr = createElement('tr');
      const layerLabel = derivedCodeSet.has(rule.then) ? 'L1' : 'L2';
      tr.appendChild(createElement('td', 'mono', rule.id));
      tr.appendChild(createElement('td', 'mono', layerLabel));
      tr.appendChild(createElement('td', 'mono', rule.if.join(' ∧ ')));
      tr.appendChild(createElement('td', 'mono', rule.then));
      tr.appendChild(createElement('td', 'mono', String(rule.cf).replace('.', ',')));
      kbRulesBodyEl.appendChild(tr);
    }

    kbConclusionsBodyEl.replaceChildren();
    for (const conclusion of Knowledge.conclusions) {
      const tr = createElement('tr');
      tr.appendChild(createElement('td', 'mono', conclusion.code));
      tr.appendChild(createElement('td', '', conclusion.name));
      const adviceTd = createElement('td');
      const ul = createElement('ul', 'advice-list');
      for (const line of conclusion.advice) {
        ul.appendChild(createElement('li', '', line));
      }
      adviceTd.appendChild(ul);
      tr.appendChild(adviceTd);
      kbConclusionsBodyEl.appendChild(tr);
    }
  }

  function bindEvents() {
    consultationForm.addEventListener('submit', handleConsultationSubmit);
    document.getElementById('btn-reset').addEventListener('click', resetConsultationForm);
    document.getElementById('btn-run-all-scenarios').addEventListener('click', runAllScenariosInUI);
  }

  renderConsultationForm();
  renderScenariosTable();
  renderKnowledgeBaseTables();
  bindEvents();
})();
