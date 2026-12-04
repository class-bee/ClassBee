import {questionLabel} from './question-figure.js';

function rate(count, total) {
  return total ? Math.round(count / total * 100) : 0;
}

function cohortReport(practice, retest) {
  const completed = new Set(retest.submitted.map(entry => entry.student_id));
  const cohort = new Set(practice.submitted.map(entry => entry.student_id).filter(id => completed.has(id)));
  const counts = q => q.student_ids.filter(id => cohort.has(id)).length;
  const comparison = practice.questions.flatMap(question => {
    const after = retest.questions.find(q => q.id === question.id);
    return after ? [{question, before: counts(question), after: counts(after)}] : [];
  }).sort((a, b) => b.before - a.before || b.after - a.after);
  return {
    comparison, size: cohort.size,
    before: comparison.reduce((sum, item) => sum + item.before, 0),
    after: comparison.reduce((sum, item) => sum + item.after, 0),
  };
}

function scorecard(report, escape) {
  return `<section class="panel delivery-panel" aria-labelledby="delivery-topics">
    <div class="panel-head"><div><h2 id="delivery-topics">班级错题变化</h2>
      <p class="panel-caption">每个知识点对应一道题，只统计两次都提交的 ${report.size} 人。</p></div>
      <div class="delivery-legend" aria-label="图例"><span>专项练习</span><span>订正复测</span></div></div>
    <div class="delivery-chart">${report.comparison.map(({question, before, after}) => `
      <div class="delivery-chart-row">
        <span>${escape(question.topic)}</span>
        <div aria-hidden="true"><div class="delivery-rail"><i style="width:${rate(before, report.size)}%"></i></div>
          <div class="delivery-rail follow-up"><i style="width:${rate(after, report.size)}%"></i></div></div>
        <p><span class="delivery-before" aria-label="专项练习 ${before} 人">${before}</span>
          <span aria-hidden="true">→</span>
          <strong aria-label="订正复测 ${after} 人">${after} 人</strong></p>
      </div>`).join('')}</div>
  </section>`;
}

function examples(doc, report, records, ui) {
  const {escape, button} = ui;
  const items = records.filter(record => record.document_id === doc.id).flatMap(record => record.items);
  const entries = report.comparison.filter(row => row.before > 0).slice(0, 3);
  return `<section class="panel delivery-panel" aria-labelledby="delivery-errors">
    <div class="panel-head"><div><h2 id="delivery-errors">典型错题</h2>
      <p class="panel-caption">同一批学生在专项练习中出错最多的 3 道题。</p></div></div>
    <div class="delivery-examples">${entries.map(({question: q}) => {
      const answer = items.find(item => item.template_question_id === q.id)?.student_answer;
      const selected = q.options.find(option => option.label === answer);
      return `<article><div class="delivery-example-head"><h3>${escape(q.topic)}</h3>
        ${button(escape(questionLabel(q)), 'paper-question', null, 'ghost',
          `data-id="${escape(doc.id)}" data-question="${escape(q.id)}"`)}
        </div><p>${escape(q.text)}</p>${answer ? `<small>典型作答 · ${escape(selected ? `${answer}. ${selected.text}` : answer)}</small>` : ''}</article>`;
    }).join('')}</div>
  </section>`;
}

function observations(students, records, feedback, practice, retest, ui) {
  const {escape, button} = ui;
  const byId = new Map(students.map(student => [student.id, student]));
  const prior = new Map(practice.submitted.map(entry => [entry.student_id, entry.wrong_count]));
  const later = new Map(retest.submitted.map(entry => [entry.student_id, entry.wrong_count]));
  return `<section class="panel delivery-panel" aria-labelledby="delivery-students">
    <div class="panel-head"><div><h2 id="delivery-students">学生情况</h2><p class="panel-caption">本期有课堂观察记录的学生。</p></div>
      ${button('查看班级名单', 'delivery-details', 'users', 'ghost', 'data-view="roster"')}</div>
    <div class="delivery-student-grid">${feedback.map(entry => {
      const student = byId.get(entry.student_id);
      const notes = records.filter(record => record.student_id === student.id);
      const lesson = notes.find(note => note.source === 'classroom');
      const family = notes.find(note => note.source === 'student')?.details.family_tags || [];
      return `<article><div class="delivery-example-head"><h3>${escape(student.name)}</h3>
        ${button('查看档案', 'delivery-details', null, 'ghost', `data-view="students" data-student="${student.id}"`)}</div>
        <p>${escape(lesson?.note)}</p><div class="delivery-card-meta">
          ${family.map(tag => `<span class="chip">${escape(tag)}</span>`).join('')}
          <small>错题 ${prior.get(student.id) ?? '待提交'} → ${later.get(student.id) ?? '待复测'}</small>
        </div></article>`;
    }).join('')}</div>
  </section>`;
}

function parentFeedback(students, feedback, escape) {
  const byId = new Map(students.map(student => [student.id, student]));
  return `<section class="panel delivery-panel" aria-labelledby="delivery-feedback">
    <div class="panel-head"><div><h2 id="delivery-feedback">家长反馈与跟进</h2>
      <p class="panel-caption">本期收到 ${feedback.length} 条反馈。</p></div></div>
    <div class="delivery-feedback">${feedback.map(entry => `<article>
      <div class="delivery-feedback-person"><strong>${escape(byId.get(entry.student_id)?.name)}</strong>
        <time datetime="${escape(entry.date)}">${escape(entry.date)}</time></div>
      <div><p>${escape(entry.message)}</p><p class="delivery-next"><strong>下一步</strong>${escape(entry.next_step)}</p></div>
      <span class="chip ${entry.status === '待复查' ? 'amber' : entry.status === '跟进中' ? 'blue' : ''}">${escape(entry.status)}</span>
    </article>`).join('')}</div>
  </section>`;
}

export function deliveryPreview(data, ui, loading = false) {
  const {heading, escape, button, icon} = ui;
  const meta = data.delivery_demo;
  if (!meta) return `${heading('班级学情交付预览', '查看一个演示班的错题、学生情况和家长反馈。')}
    <section class="panel">${button(loading ? '正在加载…' : '加载演示班', 'install-delivery', 'plus', 'primary', loading ? 'disabled' : '')}</section>`;
  const students = data.students.filter(student => student.classroom === meta.classroom);
  const studentIds = new Set(students.map(student => student.id));
  const records = data.records.filter(record => studentIds.has(record.student_id));
  const [practice, retest] = meta.practice_ids.map(id => data.documents.find(doc => doc.id === id));
  if (!practice || !retest) return `${heading('班级学情交付预览', escape(meta.classroom))}
    <div class="panel"><div class="empty">演示班的练习记录暂不可用。</div></div>`;
  const report = cohortReport(practice, retest);
  const metrics = [[students.length, '班级学生'], [report.size, '完成两次练习'],
    [`${report.before} → ${report.after}`, '专项练习 → 复测错题数'], [meta.feedback.length, '家长反馈']];
  const print = button('打印 / 保存 PDF', 'print-delivery', 'file', 'ghost');
  return `<div class="delivery-report">
    <header class="delivery-hero">
      <div><div class="delivery-context"><span>演示数据</span><span>${escape(meta.classroom)} · 数学</span></div>
        <h1>班级学情交付预览</h1>
        <p><time>${escape(practice.occurred_on)}</time> 至 <time>${escape(meta.as_of)}</time></p></div>
      <div class="delivery-actions">${print}${button('查看班级总览', 'delivery-details', 'grid', 'secondary', 'data-view="overview"')}</div>
    </header>
    <div class="delivery-metrics" aria-label="本期数据">${metrics.map(([value, label]) =>
      `<div><strong>${value}</strong><span>${label}</span></div>`).join('')}</div>
    <div class="delivery-documents">
      ${[practice, retest].map(doc => `<a href="#paper/${encodeURIComponent(doc.id)}">${icon('file')}
        <span><strong>${escape(doc.title)}</strong><small>${escape(doc.occurred_on)} · 已提交 ${doc.submitted.length}/${students.length}</small></span>
        ${icon('next')}</a>`).join('')}
    </div>
    <div class="delivery-analysis-grid">${scorecard(report, escape)}${examples(practice, report, records, ui)}</div>
    ${observations(students, records, meta.feedback, practice, retest, ui)}
    ${parentFeedback(students, meta.feedback, escape)}
  </div>`;
}
