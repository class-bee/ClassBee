function questionNumber(record, id) {
  const index = Number(id.slice(1));
  const number = record.items[index - 1]?.number;
  return number ? `第 ${number} 题` : `错题 ${index}`;
}

function reportCards(record, report, math, escape) {
  const list = steps => `<ol>${steps.map(step => `<li>${math(step)}</li>`).join('')}</ol>`;
  const cards = report.items.map(item => {
    const question = record.items[Number(item.question_id.slice(1)) - 1];
    return `<article class="diagnosis-card">
      <div class="diagnosis-card-head"><h3>${escape(questionNumber(record, item.question_id))}</h3>
        <div class="dialog-topics">${item.knowledge_points.map(point => `<span class="chip">${escape(point)}</span>`).join('')}</div></div>
      <p class="formula-copy">${math(question?.text)}</p>
      <h4>错因推测</h4>
      ${item.error_hypotheses.length ? `<ul>${item.error_hypotheses.map(reason => `<li>${math(reason.inference)}
        <small class="diagnosis-evidence">依据：${math(reason.evidence)}</small></li>`).join('')}</ul>`
        : '<p class="diagnosis-evidence">当前作答证据不足，无法判断错因。</p>'}
      <h4>解题步骤</h4>${list(item.solution_steps)}
      <div class="diagnosis-variant"><h4>同类变式题</h4><p>${math(item.variant.stem)}</p>
        <details><summary>展开参考答案与解法</summary><p>${math(item.variant.answer)}</p>${list(item.variant.solution_steps)}</details>
      </div>
    </article>`;
  }).join('');
  return `<div class="diagnosis-overview">
    <span class="chip">${escape(report.engine)}</span><p>${math(report.summary)}</p>
    ${report.notice ? `<div class="notice">${escape(report.notice)}</div>` : ''}
  </div>${cards}
  ${report.skipped.length ? `<section class="diagnosis-skipped"><h4>待补充的题目</h4><ul>${report.skipped.map(item =>
    `<li>${escape(questionNumber(record, item.question_id))}　${escape(item.reason)}</li>`).join('')}</ul></section>` : ''}`;
}

export async function showDiagnosisReport({record, model, dialog, showDialog, api, math, escape, goBack, autoLocal = false}) {
  let report;
  showDialog('逐题诊断报告', record.title, '<div id="diagnosis-body" role="region" aria-live="polite"><p class="notice">正在读取报告…</p></div>');
  const body = dialog.querySelector('#diagnosis-body');
  function active() { return dialog.open && dialog.contains(body); }
  function controls(message = '') {
    if (!active()) return;
    body.innerHTML = `${report ? reportCards(record, report, math, escape) :
      `<p class="notice">这条记录有 ${record.items.length} 道已确认错题。诊断会逐题给出考查知识点、解题步骤和变式题。</p>`}
      ${message ? `<p class="notice error" role="alert">${escape(message)}</p>` : ''}
      <div class="tools-row diagnosis-actions">
        ${model ? `<button type="button" class="button primary" id="diagnosis-online">${report ? '重新在线生成' : '在线生成诊断报告'}</button>` : ''}
        ${!report ? `<button type="button" class="button ${model ? 'secondary' : 'primary'}" id="diagnosis-local">本机生成诊断报告</button>` : ''}
        <button type="button" class="button secondary" id="diagnosis-record">查看原记录</button>
      </div>`;
    body.querySelector('#diagnosis-record').addEventListener('click', goBack);
    body.querySelector('#diagnosis-local')?.addEventListener('click', () => generate('local'));
    body.querySelector('#diagnosis-online')?.addEventListener('click', approve);
  }
  function approve() {
    body.innerHTML = `<p>将已确认错题的题干、选项、图形或方格文字、知识点和学生原答发送到 ${escape(model.label)}（${escape(model.host)}）。请先核对文字已脱敏。</p>
      <div class="tools-row"><button type="button" class="button primary" id="diagnosis-confirm">确认脱敏并生成</button>
        <button type="button" class="button secondary" id="diagnosis-cancel">返回</button></div>`;
    body.querySelector('#diagnosis-confirm').addEventListener('click', () => generate('model'));
    body.querySelector('#diagnosis-cancel').addEventListener('click', () => controls());
    body.querySelector('#diagnosis-confirm').focus();
  }
  async function generate(mode) {
    body.innerHTML = '<p class="notice" role="status">正在逐题生成诊断报告…</p>';
    try {
      report = await api('/api/diagnoses', {record_id: record.id, mode, regenerate: Boolean(report),
        target: mode === 'model' ? [model.provider, model.host, model.model] : undefined});
      controls();
    } catch (error) {
      controls(error.message);
    }
  }
  try {
    const result = await api(`/api/diagnoses/${encodeURIComponent(record.id)}`);
    if (!active()) return;
    report = result.report;
    if (autoLocal && !report && !model) await generate('local');
    else controls();
  } catch (error) {
    controls(error.message);
  }
}
