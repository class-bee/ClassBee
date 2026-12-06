import {numberLabel, studentPicker, filterStudents} from './components/student-picker.js';
import {todayLocal, isPaperSource, familyForm, classroomForm, tagList} from './components/record-form.js';
import {MAX_ORIGINAL_BYTES, MAX_PAPER_PAGES, appendPhoto, emptyPaperPage, pagedDraft, pageTabs,
  preparePhoto, rotatePhoto, rotateBox} from './components/paper-preview.js';
import {openModelSettings} from './components/model-settings.js';
import {mathText, containsFormula} from './components/math.js';
import {showDiagnosisReport} from './components/diagnosis-report.js';
import {documentIndex, documentDetail, templateEditor, mistakeBank, exportBank} from './components/paper-documents.js';
import {figureData, questionLabel, questionPhoto, renderQuestionCrops} from './components/question-figure.js';
import {deliveryPreview} from './components/delivery-preview.js';
import {batchGroups, batchView, MAX_BATCH_PHOTOS, PAPER_HEADER, paperFormLink} from './components/batch-papers.js';

const paths = {
  book: '<path d="M4 5.5C7 4 9.5 4.7 12 6.5c2.5-1.8 5-2.5 8-1v13c-3-1.5-5.5-.8-8 1-2.5-1.8-5-2.5-8-1zM12 6.5v13M7 8.5l2 .5m6 0 2-.5"/>',
  grid: '<rect x="3.5" y="3.5" width="6.5" height="6.5" rx="1.3"/><rect x="14" y="3.5" width="6.5" height="6.5" rx="1.3"/><rect x="3.5" y="14" width="6.5" height="6.5" rx="1.3"/><rect x="14" y="14" width="6.5" height="6.5" rx="1.3"/>',
  upload: '<path d="M12 15V4m-4 4 4-4 4 4M4 15v3a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-3"/>',
  download: '<path d="M12 4v11m-4-4 4 4 4-4M4 16v2a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-2"/>',
  student: '<circle cx="12" cy="7.7" r="3.4"/><path d="M5.7 20v-2.5a4 4 0 0 1 4-4h4.6a4 4 0 0 1 4 4V20z"/>',
  users: '<circle cx="9" cy="8" r="3.2"/><path d="M3 19v-1.5a4 4 0 0 1 4-4h4a4 4 0 0 1 4 4V19M16 5a3.1 3.1 0 0 1 0 6.1m1 2.6a4 4 0 0 1 4 4V19"/>',
  camera: '<path d="M4 7h4l1.4-2h5.2L16 7h4a1.5 1.5 0 0 1 1.5 1.5v9A1.5 1.5 0 0 1 20 19H4a1.5 1.5 0 0 1-1.5-1.5v-9A1.5 1.5 0 0 1 4 7z"/><circle cx="12" cy="13" r="3.1"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  chevron: '<path d="m7 10 5 5 5-5"/>',
  next: '<path d="m9 6 6 6-6 6"/>',
  spark: '<path d="M11 3.5c.9 4.6 2.3 6 7 7-4.7 1-6.1 2.4-7 7-.9-4.6-2.3-6-7-7 4.7-1 6.1-2.4 7-7zM18.5 14.5v5m-2.5-2.5h5"/>',
  file: '<path d="M7 3.5h6.5L19 9v9.5a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-13a2 2 0 0 1 2-2zM13 4v5.5h5.5M8.5 13h7m-7 3.5h7"/>',
  flag: '<path d="M5 21V4m0 1c4-4 9 3 14 0v10c-5 3-10-4-14 0"/>',
  target: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.7"/><circle cx="12" cy="12" r="1"/>',
  clipboard: '<rect x="5" y="5.5" width="14" height="15" rx="2"/><path d="M9 5.5V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v1.5m-6 6h6m-6 4h6"/>',
  note: '<path d="M20 13.5a3 3 0 0 1-3 3H12l-5 4v-4H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2zM8 8.5h8m-8 4h5"/>',
  board: '<rect x="3" y="4" width="18" height="13" rx="1.5"/><path d="M12 17v4m-4 0h8M7 12l3-3 3 2 4-3"/>',
  scan: '<path d="M4 9V5a1 1 0 0 1 1-1h4m6 0h4a1 1 0 0 1 1 1v4m0 6v4a1 1 0 0 1-1 1h-4m-6 0H5a1 1 0 0 1-1-1v-4m3-3h10"/>',
  close: '<path d="m6 6 12 12M18 6 6 18"/>',
  check: '<path d="m5 12 4 4 10-10"/>',
  rotate: '<path d="M4 10a8 8 0 1 1 1 7m-1-7V4m0 6h6"/>',
};
const icon = name => `<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${paths[name] || paths.file}</svg>`;
const pages = {
  students: ['学生个人多态档案', 'student'], homework: ['课作栏', 'clipboard'],
  exam: ['考试栏', 'file'], 'student-ai': ['AI 分析', 'spark'],
  overview: ['班级总览', 'grid'], roster: ['班级名单', 'users'],
  'delivery-preview': ['交付预览', 'file'],
  capture: ['随手录', 'camera'],
  'paper-batch': ['批量上传批改卷', 'upload'],
  paper: ['试卷文档', 'file'], 'paper-new': ['新建文档', 'plus'], 'mistake-bank': ['共享错题集', 'book'],
  'admin-overview': ['班级状态', 'grid'], 'admin-exam': ['班级考试栏', 'file'],
  'admin-homework': ['班级作业栏', 'clipboard'], 'admin-ai': ['班级级 AI 学情分析', 'spark'],
};
const teacherViews = ['students', 'homework', 'exam', 'mistake-bank', 'student-ai', 'overview', 'roster', 'delivery-preview'];
const adminViews = ['admin-overview', 'admin-exam', 'admin-homework', 'admin-ai'];
const personalViews = ['students', 'homework', 'exam', 'student-ai'];
const sourceStyles = {
  homework: ['clipboard', ''], exam: ['file', 'blue'],
  student: ['note', 'amber'], classroom: ['board', 'purple'],
};
const markNames = {cross: '手写叉', slash: '斜线', deduction: '扣分', uncertain: '待核对标记'};
const PAGE = document.querySelector('#page');
const DIALOG = document.querySelector('#dialog');
const toastBox = document.querySelector('#toast');
let data, selectedClass, selectedStudent, draft, templateDraft, cameraStream, drag, toastTimer;
let recordFilter = 'all';
let loadingDelivery = false;
const viewedPaperPages = new Map();
const batchUploads = new Map();
const reports = new Map();

function escape(value) {
  return String(value ?? '').replace(/[&<>"']/g, ch => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  })[ch]);
}

function math(value) {
  return mathText(value, escape);
}

function mathPreview(value, hidden = !containsFormula(value)) {
  return `<div class="formula-preview" ${hidden ? 'hidden' : ''}>${hidden ? '' : math(value)}</div>`;
}

function tile(name, tone = '') {
  return `<span class="icon-tile ${tone}">${icon(name)}</span>`;
}

function button(label, action, name, kind = 'secondary', attributes = '') {
  return `<button type="button" class="button ${kind}" data-action="${action}" ${attributes}>${name ? icon(name) : ''}<span>${label}</span></button>`;
}

function select(id, label, options) {
  return `<span class="select-wrap"><select class="select" id="${id}" aria-label="${label}">${options}</select>${icon('chevron')}</span>`;
}

function option(value, label, selected) {
  return `<option value="${escape(value)}" ${selected ? 'selected' : ''}>${escape(label)}</option>`;
}

function currentView() {
  const [view] = location.hash.slice(1).split('/');
  return Object.hasOwn(pages, view) ? view : 'students';
}

function routeValue() { return location.hash.slice(1).split('/')[1]; }
function lookupDocument(id) { return (data.documents || []).find(doc => doc.id === id); }

function room() { return data.classes.find(item => item.name === selectedClass); }
function students() { return data.students.filter(item => item.classroom === selectedClass); }
function studentName(id) { return data.students.find(item => item.id === id)?.name || '学生'; }
function currentStudent() { return students().find(item => item.id === selectedStudent) || students()[0]; }
function classRecords(classroom = selectedClass) {
  const ids = new Set(data.students.filter(item => item.classroom === classroom).map(item => item.id));
  return data.records.filter(item => ids.has(item.student_id));
}

function studentRecords(student = currentStudent()) {
  return data.records.filter(item => item.student_id === student?.id);
}

function sourceRanks(records, rosterSize) {
  const topics = new Map();
  for (const record of records) {
    for (const item of record.items) {
      const rank = topics.get(item.topic) || {topic: item.topic, count: 0, ids: new Set()};
      rank.count += 1;
      rank.ids.add(record.student_id);
      topics.set(item.topic, rank);
    }
  }
  return [...topics.values()].map(rank => ({
    topic: rank.topic, count: rank.count, students: rank.ids.size,
    share: Math.round(100 * rank.ids.size / Math.max(1, rosterSize)),
  })).sort((a, b) => b.students - a.students || b.count - a.count || a.topic.localeCompare(b.topic, 'zh-CN'));
}

async function api(url, payload) {
  const res = await fetch(url, payload === undefined ? {} : {
    method: 'POST', headers: {'Content-Type': 'application/json'}, body: JSON.stringify(payload),
  });
  const body = await res.json();
  if (!res.ok) throw new Error(body.error || '操作未完成，请重试。');
  return body;
}

async function load() {
  data = await api('/api/state');
  if (!room()) {
    const stored = localStorage.getItem('bxm-class');
    selectedClass = data.classes.find(item => item.name === stored)?.name ?? data.classes[0]?.name;
  }
}

async function installDelivery() {
  if (loadingDelivery) return;
  loadingDelivery = true;
  render();
  try {
    await api('/api/delivery-demo', {});
    await load();
  } catch (error) {
    toast(error.message);
  } finally {
    loadingDelivery = false;
    render();
  }
}

function showDeliveryDetails(view, student) {
  if (!data.delivery_demo) return;
  changeClass(data.delivery_demo.classroom);
  if (student) selectedStudent = Number(student);
  go(view);
}

function newDraft(student = '', document = null) {
  return pagedDraft({
    id: crypto.randomUUID(), source: document?.source || 'student', documentId: document?.id, student, title: '', note: '',
    error: '', processing: '', saving: false, noErrors: false,
    familyInput: '', familyText: '', familyTags: [], familyMessage: '', extracting: false,
    lessonDate: todayLocal(), subject: '', teacher: '', observation: '',
  });
}

function go(view) {
  if (location.hash.slice(1) !== view) location.hash = view;
  render();
  window.scrollTo({top: 0});
}

function toast(message) {
  clearTimeout(toastTimer);
  toastBox.textContent = message;
  toastTimer = setTimeout(() => { toastBox.textContent = ''; }, 3900);
}

function heading(title, caption, actions = '') {
  return `<div class="page-heading"><div><h1>${title}</h1><p>${caption}</p></div>${actions ? `<div class="heading-button">${actions}</div>` : ''}</div>`;
}

function metric(value, label, caption, name, tone) {
  return `<article class="metric"><div class="metric-head">${tile(name, tone)}<span>${label}</span></div><strong>${value}</strong><small>${caption}</small></article>`;
}

function chart(ranks, scope, drilldown = false) {
  if (!ranks.length) return '<div class="empty">暂无已确认的错题知识点。</div>';
  const max = Math.max(...ranks.map(item => item.count));
  return `<div class="chart">${ranks.map(item => {
    const width = scope === 'class' ? item.share : Math.round(100 * item.count / max);
    const value = scope === 'class' ? `${item.students} 人` : `${item.count} 道`;
    const contents = `<span class="chart-label">${escape(item.topic)}</span><span class="chart-rail" aria-hidden="true"><span style="width:${width}%"></span></span><strong class="chart-value">${value}</strong>`;
    return drilldown
      ? `<button type="button" class="chart-row" data-action="topic" data-topic="${escape(item.topic)}" title="${item.share}% 的班级学生有相关错题记录">${contents}</button>`
      : `<div class="chart-row">${contents}</div>`;
  }).join('')}</div>`;
}

function recordList(records, withNames = true) {
  if (!records.length) return '<div class="empty">当前没有相关记录。</div>';
  return `<div class="record-list">${records.map(rec => {
    const [name, tone] = sourceStyles[rec.source];
    const date = recordDate(rec);
    return `<button type="button" class="record-row" data-action="record" data-id="${escape(rec.id)}">
      ${tile(name, tone)}<span><strong>${escape(rec.title)}</strong>
      <small>${withNames ? escape(studentName(rec.student_id)) + ' · ' : ''}${escape(date)}${rec.items.length ? ' · ' + rec.items.length + ' 道错题' : ''}</small></span>
      <span class="chip ${tone}">${escape(data.sources[rec.source])}</span>${icon('next')}</button>`;
  }).join('')}</div>`;
}

function formatDate(value) {
  return new Intl.DateTimeFormat('zh-CN', {month:'long', day:'numeric', hour:'2-digit', minute:'2-digit'}).format(new Date(value));
}

function recordDate(record) {
  const lesson = record.details || {};
  return lesson.occurred_on ? `${lesson.occurred_on} · ${lesson.subject}` : formatDate(record.date);
}

function reportKey(scope) {
  return scope === 'class' ? `class:${selectedClass}` : `student:${currentStudent()?.id}`;
}

function reportControl(scope) {
  const current = reports.get(reportKey(scope));
  return button(current?.pending ? '正在分析…' : '生成 AI 分析', 'report', 'spark', 'secondary',
    `data-scope="${scope}" ${current?.pending ? 'disabled' : ''} title="${data.model_api ?
      escape(`使用 ${data.model_api.label} 分析已确认知识点和统计数量`) : '使用本机分析'}"`);
}

function reportOutput(scope) {
  const result = reports.get(reportKey(scope));
  if (!result || result.pending) return '';
  if (result.error) return `<p class="notice error" role="alert">${escape(result.error)}</p>`;
  return `<div class="analysis" aria-live="polite">${result.notice ? `<p class="notice">${escape(result.notice)}</p>` : ''}
    <span class="chip">${escape(result.engine)}</span><p>${escape(result.text)}</p></div>`;
}

function overview(admin = false) {
  const current = room();
  const roster = students();
  const records = classRecords();
  const ranks = current?.ranks ?? [];
  const repeated = roster.filter(student => student.ranks.some(rank => rank.record_count > 1)).length;
  return `${heading(admin ? '班级状态' : '班级总览', `${escape(selectedClass || '请选择班级')}${current?.demo ? ' · 示例数据' : ''}`,
    admin ? '' : button('试用示例试卷', 'sample', 'file'))}
  <section class="metrics" aria-label="班级指标">
    ${metric(roster.length, '班级学生', '当前班级名单', 'users', '')}
    ${metric(records.length, '已归档记录', '作业、考试与日常观察', 'file', 'blue')}
    ${metric(ranks.length, '涉及知识点', '老师已确认的错题标签', 'target', 'purple')}
    ${metric(repeated, '出现重复错题', '同一知识点见于多条记录', 'flag', 'amber')}
  </section>
  <div class="dashboard-grid">
    <section class="panel"><div class="panel-head"><div><h2>班级薄弱知识点</h2><p class="panel-caption">按涉及学生人数排序，条形为班级占比</p></div>${reportControl('class')}</div>
      ${chart(ranks, 'class', !admin)}${reportOutput('class')}</section>
    ${admin ? classTable() : `<section class="panel"><div class="panel-head"><div><h2>最近记录</h2><p class="panel-caption">本班最近归档的学习记录</p></div></div>${recordList(records.slice(0, 5))}</section>`}
  </div>`;
}

function classTable() {
  return `<section class="panel"><div class="panel-head"><div><h2>各班记录概览</h2><p class="panel-caption">可在当前班级范围内切换查看</p></div></div>
    <div class="table-wrap"><table><thead><tr><th scope="col">班级</th><th scope="col">学生</th><th scope="col">记录</th></tr></thead>
    <tbody>${data.classes.map(item => {
      const count = data.students.filter(student => student.classroom === item.name).length;
      return `<tr><td>${button(escape(item.name), 'choose-class', null, 'ghost', `data-name="${escape(item.name)}"`)}</td><td>${count}</td><td>${classRecords(item.name).length}</td></tr>`;
    }).join('')}</tbody></table></div></section>`;
}

function boxStyle(box) {
  return `left:${box.x * 100}%;top:${box.y * 100}%;width:${box.w * 100}%;height:${box.h * 100}%`;
}

function visibleRow(row) {
  return draft.showAll || row.manual || row.marked || row.status !== 'context';
}

function photoView(url, rows, interactive = false) {
  return `<div class="photo-frame"><div class="paper ${interactive && draft.drawing ? 'drawing' : ''}" ${interactive ? 'id="paper"' : ''}>
    <img src="${escape(url)}" alt="试卷或学习记录原图" draggable="false">
    ${rows.map((row, idx) => {
      if (!row.number || !row.box || (interactive && !visibleRow(row))) return '';
      const label = questionLabel(row);
      const checked = row.marked || !interactive ? 'checked' : '';
      const uncertain = ['uncertain', 'unmatched'].includes(row.status) ? 'needs-review' : '';
      const content = `class="question-box ${checked} ${uncertain}" style="${boxStyle(row.box)}" title="${escape(label)}"`;
      return (interactive
        ? `<button type="button" ${content} aria-label="${escape(label)}" aria-pressed="${Boolean(row.marked)}" data-action="toggle-row" data-index="${idx}"><span>${escape(label)}</span></button>`
        : `<span ${content} aria-label="${escape(label)}"><span>${escape(label)}</span></span>`);
    }).join('')}</div></div>`;
}

function optionLines(options) {
  return (options || []).map(item => `${item.label}. ${item.text}`).join('\n');
}

function rowEditor(row, idx) {
  const flags = [...new Set((row.marks || []).map(mark => markNames[mark.kind] || markNames.uncertain))];
  if (row.status === 'unmatched') flags.unshift('待关联题号');
  else if (row.manual) flags.unshift('手动录入');
  if (row.marked && !row.topic.trim()) flags.push('待补知识点');
  return `<div class="question-row ${row.marked ? 'selected' : ''}">
    ${flags.length ? `<div class="row-flags">${flags.map(flag => `<span class="chip ${row.status === 'unmatched' ? 'amber' : ''}">${flag}</span>`).join('')}</div>` : ''}
    <input type="checkbox" data-row="${idx}" data-field="marked" aria-label="选中错题 ${idx + 1}" ${row.marked ? 'checked' : ''}>
    <input class="number-input" data-row="${idx}" data-field="number" maxlength="20" value="${escape(row.number)}" placeholder="题号" aria-label="题号 ${idx + 1}">
    <input class="topic-input" data-row="${idx}" data-field="topic" maxlength="80" value="${escape(row.topic)}" placeholder="填写知识点" list="known-topics" aria-label="知识点 ${idx + 1}">
    ${row.manual ? `<button type="button" class="icon-button" data-action="remove-row" data-index="${idx}" aria-label="移除题目 ${idx + 1}">${icon('close')}</button>` : ''}
    <label class="question-field">题干<textarea class="question-text" data-row="${idx}" data-field="text" maxlength="900"
      placeholder="填写或校正题干" aria-label="题干 ${idx + 1}">${escape(row.text)}</textarea></label>
    ${mathPreview(row.text)}
    <label class="question-field">选项<textarea class="question-text" data-row="${idx}" data-field="optionText" maxlength="6200"
      placeholder="选择题可填，每行一项，例如 A. 42" aria-label="选项 ${idx + 1}">${escape(row.optionText ?? optionLines(row.options))}</textarea></label>
    ${mathPreview(row.optionText ?? optionLines(row.options))}
    <label class="question-field">学生原答<textarea class="question-text" data-row="${idx}" data-field="student_answer" maxlength="900"
      placeholder="按试卷填写可见作答" aria-label="学生原答 ${idx + 1}">${escape(row.student_answer)}</textarea></label>
    ${mathPreview(row.student_answer)}
  </div>`;
}

function matchedRowEditor(row, idx, originals) {
  const question = originals.find(q => q.id === row.template_question_id);
  const marks = [...new Set((row.marks || []).map(mark => markNames[mark.kind] || markNames.uncertain))];
  return `<div class="question-row ${row.marked ? 'selected' : ''}">
    <div class="row-flags"><span class="chip ${question ? '' : 'amber'}">${question ? '原题来自空白卷' : '标记待关联'}</span>
      ${marks.map(mark => `<span class="chip">${mark}</span>`).join('')}</div>
    <input type="checkbox" data-row="${idx}" data-field="marked" aria-label="选中错题 ${idx + 1}" ${row.marked ? 'checked' : ''} ${question ? '' : 'disabled'}>
    ${select(`blank-question-${idx}`, `选择对应原题 ${idx + 1}`,
      option('', '选择空白卷原题', !question) + originals.map(q =>
        option(q.id, `${questionLabel(q)} · ${q.text.slice(0, 24)}`, q.id === question?.id)).join(''))}
    ${question ? `<div class="saved-question-text"><strong>${escape(question.topic)}</strong><p>${math(question.text)}</p>
      ${question.visual_type && question.visual_type !== 'text' ? questionPhoto(draft.documentId, question, escape) : ''}
      ${figureData(question, escape)}
      ${question.options.length ? `<p>${math(optionLines(question.options))}</p>` : ''}</div>` : ''}
    <label class="question-field">学生原答（选填）<textarea class="question-text" data-row="${idx}" data-field="student_answer" maxlength="900"
      aria-label="学生原答 ${idx + 1}">${escape(row.student_answer)}</textarea></label>
  </div>`;
}

function paperPanel() {
  const has = Boolean(draft.photo);
  const ready = draft.photo?.previewReady;
  const disabled = draft.processing || draft.saving ? 'disabled' : '';
  const doc = lookupDocument(draft.documentId);
  const total = doc?.page_count || 1;
  return `<section class="panel" ${draft.batch ? '' : 'data-paper-drop="graded"'}>
      <div class="panel-head"><div><h2>学生试卷或作业照片</h2><p class="panel-caption">逐张识别批改痕迹并匹配空白卷页</p></div></div>
      ${doc && !draft.batch && !has ? `<div class="notice">${paperFormLink(icon)}
        <p>要按卷首自动识别学生，请进入<a href="#paper-batch/${escape(doc.id)}">按姓名和学号上传</a>，可一次上传一张或多张照片。</p></div>` : ''}
      <input id="photo-file" type="file" multiple hidden accept="image/*,.png,.heic,.heif"><input id="photo-camera" type="file" hidden accept="image/*" capture="environment">
      ${draft.batch ? '' : `<div class="drop-area ${has ? 'compact-drop' : ''}"><h3>拖入批改卷照片</h3><p>支持 PNG · 可多选或分批添加 · 每份最多 12 张</p>
         <div class="tools-row">${button('选择批改卷照片', 'choose-photo', 'upload', 'primary', disabled)}${button('现在拍照', 'camera', 'camera', 'secondary', disabled)}</div></div>`}
      ${pageTabs(draft.pages.length, draft.activePage, 'graded-page', '批改卷照片', disabled)}
      ${has ? `<div class="paper-page-info"><span>${escape(draft.page.name)} · 第 ${draft.activePage + 1} / ${draft.pages.length} 张</span>
        ${draft.page.templatePage ? `<a href="/api/paper-template/${encodeURIComponent(doc.id)}/${draft.page.templatePage}" target="_blank" rel="noopener">查看空白卷第 ${draft.page.templatePage} 页</a>` : ''}</div>
        ${total > 1 ? `<div class="field"><label class="panel-label" for="original-page">对应空白卷页</label>
        <select id="original-page" class="select" ${disabled}>${option('', '请选择对应空白卷页', !draft.page.templatePage)}
          ${Array.from({length: total}, (_, index) => option(index + 1, `空白卷第 ${index + 1} 页`, index + 1 === draft.page.templatePage)).join('')}</select></div>` : ''}
        ${photoView(`data:${draft.photo.mime};base64,${draft.photo.base64}`, draft.rows, true)}` : ''}
      <div class="tools-row">${has && !draft.batch ? button('移除此照片', 'remove-graded-page', null, 'ghost', disabled) : ''}
        ${ready ? button('向左旋转', 'rotate-left', 'rotate', 'secondary', disabled) : ''}
        ${ready ? button('向右旋转', 'rotate-right', 'rotate', 'secondary', disabled) : ''}
        ${has ? button(draft.scanned ? '重新识别' : '识别错题', 'retry-photo', 'scan', 'primary', disabled) : ''}
        ${ready ? button(draft.drawing ? '取消框选' : '手动框选', 'draw', 'scan', 'secondary', `aria-pressed="${draft.drawing}" ${disabled}`) : ''}
        ${lookupDocument(draft.documentId)?.example && !draft.batch ? button('使用批改卷示例', 'review-sample', 'file', 'ghost', disabled) : ''}
        ${has ? button('视觉复核', 'review-vision', 'spark', 'secondary', !data.vision_available ? 'disabled title="尚未配置视觉模型"' : disabled) : ''}</div>
      ${has && !data.vision_available ? '<p class="panel-caption">当前使用本机识别。在「API 设置」启用支持图片的模型后可复核漏题。</p>' : ''}
      ${draft.processing ? `<p class="notice" role="status">${draft.processing}</p>` : ''}
      ${draft.message ? `<p class="notice" role="status">${escape(draft.message)}</p>` : ''}
      ${draft.drawing ? '<p class="notice">按住并拖动，在图片上框出一道错题。</p>' : ''}
      <div id="photo-error" hidden class="notice error" role="alert">当前浏览器无法预览这张照片。可试本机识别，或换用 JPG、PNG。</div>
    </section>`;
}

function paperFields() {
  const doc = lookupDocument(draft.documentId);
  const originals = doc?.questions.filter(q => (q.page || 1) === draft.page.templatePage) || [];
  const shown = draft.rows.map((row, index) => ({row, index})).filter(item => visibleRow(item.row));
  const selected = draft.rows.filter(row => row.marked).length;
  const total = new Set(draft.pages.flatMap(page => page.rows.filter(row => row.marked)
    .map(row => row.template_question_id))).size;
  const unmatched = draft.rows.filter(row => row.status === 'unmatched' && !row.number).length;
  const hasContext = draft.rows.some(row => row.status === 'context');
  return `${doc ? `<div class="notice">对应空白卷 · ${escape(doc.title)} <a href="#paper/${escape(doc.id)}">查看文档</a></div>` : ''}
    <div class="field"><label class="panel-label" for="capture-note">老师备注（选填）</label><textarea id="capture-note" maxlength="1600" placeholder="记录学生的作答过程或订正情况">${escape(draft.note)}</textarea></div>
    <div class="field"><div class="panel-head"><div><h3>错题知识点</h3><p class="panel-caption">当前照片已选 ${selected} 道 · 全卷 ${total} 道${unmatched ? ` · ${unmatched} 处待关联` : ''}</p></div>
    <div class="tools-row review-controls">
      ${hasContext ? button(draft.showAll ? '仅看疑似错题' : '显示全部题目', 'show-context', null) : ''}
      ${button('添加错题', 'add-row', 'plus', 'secondary', draft.processing ? 'disabled' : '')}</div></div>
    <datalist id="known-topics">${data.topics.map(topic => `<option value="${escape(topic)}"></option>`).join('')}</datalist>
    ${shown.length ? `<div class="question-list">${shown.map(item => doc ? matchedRowEditor(item.row, item.index, originals) : rowEditor(item.row, item.index)).join('')}</div>`
      : `<div class="empty">${hasContext ? '未定位到疑似批改标记，可查看全部题目或手动框选。' : '添加试卷照片后识别，或手动填写一道错题。'}</div>`}</div>`;
}

function capture() {
  draft ||= newDraft();
  const paper = isPaperSource(draft.source);
  const family = draft.source === 'student';
  const canDiagnose = paper && draft.pages.some(page => page.rows.some(row => row.marked));
  const blocked = draft.saving || draft.processing || (family && draft.extracting) ? 'disabled' : '';
  const student = students().find(item => item.id === draft.student);
  const captions = {student: '只归档已确认的家庭情况主题词。', classroom: '记录这一天由任课老师观察到的具体表现。'};
  const document = lookupDocument(draft.documentId);
  return `${heading(draft.batch ? '核对批改卷' : document ? '上传学生批改卷' : '伴学 · 随手录',
    document ? `核对学生和红叉对应的空白卷原题 · ${escape(document.title)}` : '在顶部选择学生，再选择记录场景。',
    draft.batch ? `<a class="button secondary" href="#paper-batch/${escape(document.id)}">返回批量上传</a>` : '')}
  ${document ? '' : `<section class="picker-grid" aria-label="记录场景">${Object.entries(data.sources).map(([key, label]) => {
    const [name, tone] = sourceStyles[key];
    return `<button type="button" class="source-card ${draft.source === key ? 'active' : ''}" data-action="source" data-source="${key}" aria-pressed="${draft.source === key}" ${draft.saving ? 'disabled' : ''}>${tile(name, tone)}<strong>${escape(label)}</strong></button>`;
  }).join('')}</section>`}
  <div class="${paper ? 'capture-grid' : 'record-form-layout'}">
    ${paper ? paperPanel() : ''}
    <section class="panel">
      <div class="panel-head"><div><h2>${family ? '家庭情况' : paper ? '核对并归档' : '任课老师评价'}</h2>
        <p class="panel-caption">${captions[draft.source] || '只有勾选且补全知识点的错题会计入学情。'}</p></div></div>
      <div class="capture-student"><span>关联学生</span><strong>${student ? escape(numberLabel(student.number) + ' · ' + student.name) : '请在顶部选择学生'}</strong></div>
      ${!students().length ? `<div class="tools-row">${button('先导入学生名单', 'open-roster', 'users')}</div>` : ''}
      ${paper ? paperFields() : family ? familyForm(draft, escape, button) : classroomForm(draft, data.subjects, {escape, select, option})}
      ${document && draft.photo && !canDiagnose ? `<label class="model-checkbox"><input type="checkbox" id="graded-no-errors"
        ${draft.noErrors ? 'checked' : ''}>我已核对，这份试卷没有需要归档的错题</label>` : ''}
      <div class="archive-footer">${draft.error ? `<p class="notice error" role="alert">${escape(draft.error)}</p>` : ''}
      <div class="tools-row">
        ${button(draft.saving ? '正在归档…' : '确认归档', 'archive', 'check', canDiagnose ? 'secondary' : 'primary', blocked)}
        ${canDiagnose ? button('确认并生成诊断报告', 'archive-diagnose', 'spark', 'primary', blocked) : ''}
      </div></div>
    </section>
  </div>`;
}

function avatar(name) { return `<span class="student-avatar" aria-hidden="true">${escape(name.slice(0, 1))}</span>`; }

function noStudents(title, caption) {
  return `${heading(title, caption)}<div class="panel"><div class="empty">当前班级没有可选学生。</div>
    <div class="tools-row">${button('导入名单', 'import', 'upload')}</div></div>`;
}

function profileCard(current, records) {
  return `<section class="panel">
    <div class="profile-id">${avatar(current.name)}<div><h2>${escape(current.name)}</h2><small>${escape(numberLabel(current.number))} · ${escape(current.classroom)}</small></div></div>
    <div class="source-summary">
      <div>已归档记录<strong>${records.length} 条</strong></div>
      <div>已确认错题<strong>${records.reduce((acc, item) => acc + (isPaperSource(item.source) ? item.items.length : 0), 0)} 道</strong></div>
    </div>
    <h3 class="topic-label">常见错题知识点</h3>${chart(current.ranks.slice(0, 4), 'student')}
    <div class="tools-row">${button('查看个人 AI 分析', 'open-student-ai', 'spark')}</div>
  </section>`;
}

function studentsView() {
  const current = currentStudent();
  const title = '学生个人多态档案';
  const caption = '按学生回看错题、课堂表现与学习观察。';
  if (!current) return noStudents(title, caption);
  const records = studentRecords(current);
  const filtered = recordFilter === 'all' ? records : records.filter(item => item.source === recordFilter);
  return `${heading(title, caption)}
  <div class="profile-layout">
    ${profileCard(current, records)}
    <section class="panel"><div class="panel-head"><div><h2>多模态成长流</h2><p class="panel-caption">${filtered.length} 条记录</p></div>
      ${select('record-filter', '筛选记录场景', option('all', '全部来源', recordFilter === 'all') + Object.entries(data.sources).map(([key,label]) => option(key, label, recordFilter === key)).join(''))}</div>
      ${recordList(filtered, false)}</section>
  </div>`;
}

function sourceView(source, admin = false) {
  const homework = source === 'homework';
  const view = admin ? `admin-${source}` : source;
  const title = pages[view][0];
  const name = homework ? '作业' : '考试';
  const caption = admin ? `查看 ${escape(selectedClass)} 的${name}记录和共性错题。` : `查阅当前学生的${name}记录和已确认错题。`;
  const current = currentStudent();
  if (!admin && !current) return noStudents(title, caption);
  const records = (admin ? classRecords() : studentRecords(current)).filter(item => item.source === source);
  const ranks = sourceRanks(records, admin ? students().length : 1);
  const action = admin ? '' : button(`录入${name}`, 'new', 'plus', 'primary', `data-source="${source}"`);
  return `${heading(title, caption, action)}
    <div class="dashboard-grid">
      <section class="panel"><div class="panel-head"><div><h2>${name}错题知识点</h2><p class="panel-caption">${admin ? '按涉及学生人数排序' : '按已确认错题次数排序'}</p></div></div>
        ${chart(ranks, admin ? 'class' : 'student')}</section>
      <section class="panel"><div class="panel-head"><div><h2>${name}记录</h2><p class="panel-caption">${records.length} 条已归档</p></div></div>
        ${admin ? `<div class="source-summary"><div>涉及学生<strong>${new Set(records.map(item => item.student_id)).size} 人</strong></div>
          <div>累计错题<strong>${ranks.reduce((sum, item) => sum + item.count, 0)} 道</strong></div></div>` : recordList(records, false)}
      </section>
    </div>`;
}

function analysisView(admin = false) {
  const current = currentStudent();
  const title = admin ? '班级级 AI 学情分析' : 'AI 分析';
  const caption = admin ? `按已确认记录查看 ${escape(selectedClass)} 的共性薄弱点。` : '基于已确认错题查看薄弱点，并生成复习建议。';
  if (!admin && !current) return noStudents(title, caption);
  const scope = admin ? 'class' : 'student';
  const ranks = admin ? room()?.ranks ?? [] : current.ranks;
  return `${heading(title, caption)}
    <section class="panel"><div class="panel-head"><div><h2>${admin ? '班级薄弱知识点' : `${escape(current.name)}的知识点`}</h2>
      <p class="panel-caption">${ranks.length} 个已记录知识点</p></div>${reportControl(scope)}</div>
      ${chart(ranks, scope)}${reportOutput(scope)}</section>`;
}

function rosterView() {
  const roster = students();
  return `${heading('班级名单', '学号填写 1、2、3 等正整数，同班学号唯一。',
  `<a class="button secondary" href="/api/template" download>${icon('download')}下载 Excel 模板</a>${button('导入 Excel', 'import', 'upload', 'primary')}`)}
  <section class="panel"><div class="panel-head"><div><h2>${escape(selectedClass || '班级')}</h2><p class="panel-caption">${roster.length} 名学生</p></div></div>
  ${(!room()?.demo && roster.some(item => item.number_updated || numberLabel(item.number) === '待核对')) ?
    '<p class="notice">已有名单含旧学号，请核对当前班内编号。重新导入数字学号名单时会保留学生档案。</p>' : ''}
  ${roster.length ? `<div class="table-wrap"><table><thead><tr><th scope="col">学生姓名</th><th scope="col">学号</th><th scope="col">记录</th><th scope="col">操作</th></tr></thead><tbody>
    ${roster.map(item => `<tr><td>${avatar(item.name)}${escape(item.name)}</td><td>${escape(numberLabel(item.number))}</td><td>${data.records.filter(rec => rec.student_id === item.id).length} 条</td><td>${button('查看档案', 'student', 'student', 'ghost', `data-id="${item.id}"`)}</td></tr>`).join('')}
    </tbody></table></div>` : '<div class="empty">导入名单后即可选择学生并归档。</div>'}</section>`;
}

function render() {
  if (!data) return;
  const view = currentView();
  const routed = ['paper', 'capture', 'paper-batch'].includes(view) ? lookupDocument(routeValue()) : null;
  if (routed && selectedClass !== routed.classroom) {
    selectedClass = routed.classroom;
    selectedStudent = undefined;
  }
  if (view === 'capture' && (!draft || draft.documentId !== routed?.id)) draft = newDraft('', routed);
  if (view === 'paper-new' && (!templateDraft || templateDraft.source !== (routeValue() === 'exam' ? 'exam' : 'homework'))) {
    templateDraft = newTemplateDraft(routeValue() === 'exam' ? 'exam' : 'homework');
  }
  const admin = adminViews.includes(view);
  document.body.dataset.portal = admin ? 'admin' : 'teacher';
  document.body.dataset.view = view;
  const brand = document.querySelector('#brand');
  brand.href = admin ? '#admin-overview' : '#students';
  brand.querySelector('.brand-logo').textContent = admin ? '管' : '伴';
  brand.querySelector('strong').textContent = admin ? '学小管 · 管理处' : '伴学 · 教师端';
  brand.querySelector('small').textContent = admin ? '班级作业、考试与学情汇总' : '学生档案与学习记录';
  document.querySelector('#portal-status').textContent = admin ? '班级汇总视图' : '教师录入 · 班级汇总';
  document.querySelector('#model-settings-entry').innerHTML = button('API 设置', 'model-settings', 'spark', 'secondary',
    `title="${escape(data.model_api ? `当前模型 ${data.model_api.label} · ${data.model_api.model}` : '当前使用本机识别与分析')}"`);
  document.querySelector('#portal-switcher').innerHTML = `
    <a href="#students" class="portal-link ${admin ? '' : 'active'}" ${admin ? '' : 'aria-current="true"'}>${icon('student')}伴学（教师端）</a>
    <a href="#admin-overview" class="portal-link ${admin ? 'active' : ''}" ${admin ? 'aria-current="true"' : ''}>${icon('board')}学小管（管理处）</a>`;
  const currentTab = routed?.source || (view === 'paper-new' ? templateDraft.source : view);
  document.querySelector('#navigation').innerHTML = (admin ? adminViews : teacherViews).map(key => {
    const [label, name] = pages[key];
    return `<a href="#${key}" class="nav-tab" ${key === currentTab ? 'aria-current="page"' : ''}>${icon(name)}${label}</a>`;
  }).join('');
  document.querySelector('#top-actions').innerHTML = view === 'delivery-preview' ? '' : select('class-select', '当前班级',
    data.classes.map(item => option(item.name, item.name, item.name === selectedClass)).join('')) +
    (admin || view === 'paper-batch' || (view === 'capture' && draft.batch) ? '' : studentPicker(students(), view === 'capture' ? draft.student : personalViews.includes(view) ? currentStudent()?.id : selectedStudent,
      escape, icon('chevron')) +
      button('随手录', 'new', 'plus', 'primary', 'aria-label="随手录"'));
  const views = {
    overview, capture: () => routeValue() && !routed ? '<div class="panel">找不到对应试卷文档。</div>' : capture(),
    students: studentsView, roster: rosterView,
    homework: () => paperIndex('homework'), exam: () => paperIndex('exam'),
    paper: () => routed ? documentDetail(routed, students(), paperUI(), viewedPaperPages.get(routed.id) || 0)
      : '<div class="panel">找不到对应试卷文档。</div>',
    'paper-batch': () => routed ? batchView(routed, batchUpload(routed.id), students(), paperUI())
      : '<div class="panel">找不到对应试卷文档。</div>',
    'paper-new': () => templateEditor(templateDraft, data.topics, paperUI()),
    'mistake-bank': () => mistakeBank(data.documents || [], paperUI()),
    'delivery-preview': () => deliveryPreview(data, {heading, escape, button, icon}, loadingDelivery),
    'student-ai': analysisView, 'admin-overview': () => overview(true),
    'admin-exam': () => sourceView('exam', true), 'admin-homework': () => sourceView('homework', true),
    'admin-ai': () => analysisView(true),
  };
  PAGE.innerHTML = views[view]();
  if (view === 'paper-new') renderQuestionCrops(PAGE, templateDraft.photo);
}

function paperUI() {
  return {heading, escape, button, icon, math, boxStyle, optionLines, model: data.model_api, vision: data.vision_available};
}

function paperIndex(source) {
  return documentIndex(source, selectedClass,
    (data.documents || []).filter(doc => doc.classroom === selectedClass && doc.source === source), paperUI());
}

function newTemplateDraft(source) {
  return pagedDraft({id: crypto.randomUUID(), source, classroom: selectedClass, title: '', date: todayLocal(),
    example: false, busy: '', error: ''});
}

async function preparePaperFile(file) {
  if (file.size > MAX_ORIGINAL_BYTES) throw new Error('单张照片最多 35 MB。');
  try {
    // Dragged files may lack a MIME type. Preserve small PNGs by checking their signature.
    if (file.size >= 8 && file.size < 2_000_000) {
      const header = new DataView(await file.slice(0, 8).arrayBuffer());
      if (header.getUint32(0) === 0x89504e47 && header.getUint32(4) === 0x0d0a1a0a) {
        return {base64: await fileAsBase64(file), mime: 'image/png', previewReady: true};
      }
    }
    return await preparePhoto(file);
  } catch (error) {
    if (file.size <= 10_000_000 && /hei[cf]/i.test(file.type + file.name)) {
      return {base64: await fileAsBase64(file), mime: 'image/heic', previewReady: false};
    }
    throw new Error('无法读取图片，请尝试 JPG、PNG 或较小的 HEIC 文件。');
  }
}

async function addPaperPhotos(files, blank, example = false) {
  const target = blank ? templateDraft : draft;
  const busy = blank ? 'busy' : 'processing';
  if (!files.length || !target || (!blank && (!target.documentId || target.batch))) return;
  if (target[busy] || target.saving) return toast('当前照片正在处理，请稍后再添加。');
  const active = () => blank ? target === templateDraft && currentView() === 'paper-new'
    : target === draft && currentView() === 'capture';
  if (files.length + target.pages.filter(page => page.photo).length > MAX_PAPER_PAGES) {
    return toast('每份试卷最多上传 12 张照片，可先移除不需要的照片。');
  }
  const initialPage = target.activePage;
  const errors = [];
  let firstAdded = null;
  target.error = '';
  target.drawing = false;
  for (const [index, file] of Array.from(files).entries()) {
    if (!active()) break;
    target[busy] = `正在处理第 ${index + 1} / ${files.length} 张照片…`;
    render();
    try {
      const photo = await preparePaperFile(file);
      if (!active()) break;
      const page = appendPhoto(target, photo, file.name);
      firstAdded ??= target.activePage;
      target.noErrors = false;
      if (blank) {
        if (example) {
          target.example = true;
          target.title ||= target.source === 'exam' ? '数学月考（演示）' : '数学作业（演示）';
        }
        await extractTemplatePage(page);
      } else {
        await recognizePhoto(target);
      }
    } catch (error) {
      errors.push(`${file.name}：${error.message}`);
    }
  }
  target.activePage = firstAdded ?? initialPage;
  target[busy] = '';
  target.error = errors.join(' ');
  if (active()) render();
}

async function loadTemplateSample() {
  const target = templateDraft;
  if (!target || target.busy) return;
  try {
    const result = await fetch('/template-paper.png');
    if (!result.ok) throw new Error('空白示例加载失败。');
    const image = await result.blob();
    if (target === templateDraft && currentView() === 'paper-new') {
      await addPaperPhotos([new File([image], '空白示例.png', {type: 'image/png'})], true, true);
    }
  } catch (error) {
    toast(error.message);
  }
}

async function extractTemplatePage(page) {
  const result = await api('/api/template-ocr', {photo: page.photo.base64});
  if (result.photo) page.photo = {base64: result.photo, mime: result.mime, previewReady: true};
  if (result.rows.length) {
    const sectionOrder = [...new Set(result.rows.map(row => row.section || ''))];
    page.questions = result.rows.sort((a,b) =>
      sectionOrder.indexOf(a.section || '') - sectionOrder.indexOf(b.section || '')
      || a.number.localeCompare(b.number, 'zh-CN', {numeric: true}));
  }
  page.message = result.message;
}

async function scanTemplate() {
  const target = templateDraft;
  if (!target?.photo || target.busy) return;
  target.busy = '正在提取空白卷原题…';
  target.error = '';
  target.drawing = false;
  render();
  try {
    await extractTemplatePage(target.page);
  } catch (error) {
    target.error = error.message;
  } finally {
    target.busy = '';
    if (target === templateDraft && currentView() === 'paper-new') render();
  }
}

async function rotateTemplate(direction) {
  const target = templateDraft;
  if (!target?.photo?.previewReady || target.busy) return;
  target.busy = '正在旋转空白卷…';
  target.drawing = false;
  render();
  try {
    target.photo = await rotatePhoto(target.photo, direction);
    target.questions = target.questions.map(row => ({...row, box: rotateBox(row.box, direction),
      anchor_box: rotateBox(row.anchor_box, direction)}));
    target.message = '空白卷已旋转。按需要重新提取，或保留当前原题。';
  } catch (error) {
    target.error = error.message;
  } finally {
    target.busy = '';
    if (target === templateDraft && currentView() === 'paper-new') render();
  }
}

function addTemplateQuestion(box = null) {
  const target = templateDraft;
  if (!target.photo || target.busy) return;
  if (target.pages.reduce((count, page) => count + page.questions.length, 0) >= 100) return toast('一份文档最多录入 100 道原题。');
  target.questions.push({number: '', text: '', topic: '', options: [], box});
  target.drawing = false;
  render();
  PAGE.querySelector(`[data-template-row="${target.questions.length - 1}"]`)?.focus();
}

function drawTemplateQuestion(index) {
  if (templateDraft.busy || !templateDraft.photo?.previewReady) return;
  templateDraft.drawingTarget = {index};
  templateDraft.drawing = true;
  render();
  PAGE.querySelector('#template-paper')?.scrollIntoView({block: 'nearest'});
}

function setTemplateBox(box) {
  const target = templateDraft;
  const draw = target.drawingTarget;
  target.drawingTarget = null;
  if (!draw) return addTemplateQuestion(box);
  const question = target.questions[draw.index];
  target.drawing = false;
  const anchor = question.anchor_box;
  if (anchor && (anchor.x < box.x || anchor.y < box.y || anchor.x + anchor.w > box.x + box.w
      || anchor.y + anchor.h > box.y + box.h)) {
    question.anchor_box = null;
  }
  question.box = box;
  question.boundary_review = false;
  question.whitespace_review = false;
  render();
  PAGE.querySelector(`[data-template-row="${draw.index}"]`)?.focus({preventScroll: true});
}

function askFigure(index) {
  const question = templateDraft.questions[index];
  const model = data.model_api;
  if (!data.vision_available || !model || !question?.box) return;
  showDialog('识别题图与知识点',
    `确认后，将这道空白卷原题的截图和题干发送至 ${model.label}（${model.host}）。请先确认题框内没有学生信息。`,
    `<div class="tools-row">${button('确认发送原题截图', 'inspect-figure-confirm', 'spark', 'primary', `data-index="${index}"`)}</div>`);
}

async function requestFigure(index) {
  DIALOG.close();
  const target = templateDraft;
  const model = data.model_api;
  const question = target.questions[index];
  if (target.busy || !question?.box || !model) return;
  target.busy = '正在识别原题中的图形和方格…';
  target.error = '';
  render();
  try {
    const result = await api('/api/question-figure', {photo: target.photo.base64, box: question.box, stem: question.text,
      target: [model.provider, model.host, model.model]});
    if (result.visual_type !== 'text' || !question.visual_type) question.visual_type = result.visual_type;
    if (result.topic) question.topic = result.topic;
    if (result.visual_description) question.visual_description = result.visual_description;
    target.message = '图形识别完成。请对照整题截图核对内容和知识点。';
  } catch (error) {
    target.error = error.message;
  } finally {
    target.busy = '';
    if (target === templateDraft && currentView() === 'paper-new') render();
  }
}

async function saveTemplate() {
  const target = templateDraft;
  if (target.busy) return;
  if (!target.photo || !target.pages.some(page => page.questions.length)) {
    target.error = '请上传空白卷，并确认至少一道原题。';
    render();
    return;
  }
  target.busy = '正在保存文档…';
  target.error = '';
  render();
  try {
    const questions = target.pages.flatMap((page, index) => page.questions.map(row =>
      ({...row, page: index + 1, options: parseOptions(row),
        ...(row.visual_type === 'text' ? {visual_description: ''} : {})})));
    const result = await api('/api/paper-documents', {id: target.id, source: target.source, classroom: target.classroom,
      title: target.title, occurred_on: target.date, example: target.example,
      photos: target.pages.map(page => page.photo.base64), questions});
    await load();
    if (target === templateDraft && currentView() === 'paper-new') {
      templateDraft = null;
      go(`paper/${result.id}`);
    } else render();
    toast('文档已保存，可以上传学生批改卷。');
  } catch (error) {
    target.error = error.message;
  } finally {
    target.busy = '';
    if (target === templateDraft && currentView() === 'paper-new') render();
  }
}

function askTemplateTopics() {
  const model = data.model_api;
  if (!model) return;
  if (!templateDraft.pages.some(page => page.questions.some(row => row.text.trim() && !row.topic.trim()))) {
    return toast('已填写题目的知识点均已补全。');
  }
  showDialog('补全知识点', `将未标注知识点的空白卷题干和选项发送至 ${model.label}（${model.host}）。`,
    `<div class="tools-row">${button('确认发送空白卷文字', 'template-topics-request', 'spark', 'primary')}</div>`);
}

async function requestTemplateTopics() {
  DIALOG.close();
  const target = templateDraft;
  const model = data.model_api;
  if (!target || target.busy || !model) return;
  const rows = target.pages.flatMap(page => page.questions);
  const questions = rows.flatMap((row, index) =>
    row.text.trim() && !row.topic.trim() ? [{row: index, text: row.text, options: parseOptions(row)}] : []);
  target.busy = '正在补全知识点…';
  target.error = '';
  render();
  try {
    const suggestion = await api('/api/template-topics', {questions, target: [model.provider, model.host, model.model]});
    for (const {row, topic} of suggestion.items) if (!rows[row].topic.trim()) rows[row].topic = topic;
    target.message = '已补全建议知识点，请核对后保存。';
  } catch (error) {
    target.error = error.message;
  } finally {
    target.busy = '';
    if (target === templateDraft && currentView() === 'paper-new') render();
  }
}

function openTemplate(source) {
  if (!room()) return toast('请先选择班级。');
  templateDraft = newTemplateDraft(source);
  go(`paper-new/${source}`);
}

function uploadGraded(documentId, studentId) {
  const doc = lookupDocument(documentId);
  if (!doc) return;
  const student = Number(studentId || selectedStudent) || '';
  const ready = data.students.some(item => item.id === student && item.classroom === doc.classroom)
    && !doc.submitted.some(item => item.student_id === student);
  selectedClass = doc.classroom;
  draft = newDraft(ready ? student : '', doc);
  if (DIALOG.open) DIALOG.close();
  go(`capture/${doc.id}`);
}

function batchUpload(documentId) {
  if (!batchUploads.has(documentId)) batchUploads.set(documentId, {entries: [], processing: ''});
  return batchUploads.get(documentId);
}

async function addBatchPhotos(files) {
  const doc = lookupDocument(routeValue());
  if (!files.length || currentView() !== 'paper-batch' || !doc || !students().length) return;
  const batch = batchUpload(doc.id);
  if (batch.processing) return;
  if (batch.entries.length + files.length > MAX_BATCH_PHOTOS) {
    toast(`一次最多保留 ${MAX_BATCH_PHOTOS} 张待处理照片，请先归档部分再继续添加。`);
    return;
  }
  const active = () => currentView() === 'paper-batch' && routeValue() === doc.id;
  for (const [index, file] of Array.from(files).entries()) {
    if (!active()) break;
    batch.processing = `正在识别第 ${index + 1} / ${files.length} 张照片…`;
    render();
    const entry = Object.assign(emptyPaperPage(), {id: crypto.randomUUID(), name: file.name,
      templatePage: doc.page_count === 1 ? 1 : null});
    try {
      entry.photo = await preparePaperFile(file);
      entry.identity = await recognizePaperPage(entry, doc.id, {identifyStudent: true});
      entry.studentId = entry.identity?.student_id;
    } catch (error) {
      entry.error = error.message;
    }
    batch.entries.push(entry);
  }
  batch.processing = '';
  if (active()) render();
}

function updateBatchEntry(id, update) {
  if (currentView() !== 'paper-batch') return;
  const batch = batchUpload(routeValue());
  const entry = batch.entries.find(item => item.id === id);
  if (!entry || batch.processing) return;
  update(entry, batch);
  render();
}

function reviewBatchStudent(studentId) {
  const doc = lookupDocument(routeValue());
  if (!doc || currentView() !== 'paper-batch') return;
  const batch = batchUpload(doc.id);
  const group = batchGroups(batch, students()).groups.find(({student}) => student.id === studentId);
  if (batch.processing || !group || group.entries.length > MAX_PAPER_PAGES ||
      doc.submitted.some(entry => entry.student_id === studentId)) return;
  draft = newDraft(studentId, doc);
  draft.pages = [...group.entries].sort((a, b) => (a.templatePage || 0) - (b.templatePage || 0));
  draft.batch = batch;
  go(`capture/${doc.id}`);
}

function showPaperQuestion(docId, questionId) {
  const doc = lookupDocument(docId);
  const question = doc?.questions.find(item => item.id === questionId);
  if (!question) return;
  const pupilRows = question.student_ids.map(student_id => {
    const submission = doc.submitted.find(item => item.student_id === student_id);
    return button(escape(studentName(student_id)), 'record', 'student', 'secondary', `data-id="${escape(submission.record_id)}"`);
  }).join('');
  showDialog(`${questionLabel(question)} · ${question.topic}`, `${question.student_ids.length} 人出错 · 已收录 ${doc.submitted.length} 份`,
    `<p class="formula-copy">${math(question.text)}</p>
     ${questionPhoto(doc.id, question, escape)}${figureData(question, escape)}
     ${question.options.length ? `<p class="formula-copy">${math(optionLines(question.options))}</p>` : ''}
     <div class="tools-row">${pupilRows || '<span class="panel-caption">已收录的批改卷中暂无这道题的错题记录。</span>'}</div>`);
}

function showDialog(title, description, contents) {
  if (DIALOG.open) DIALOG.close();
  DIALOG.setAttribute('aria-label', title);
  DIALOG.innerHTML = `<div class="dialog-head"><div><h2>${escape(title)}</h2>${description ? `<p>${escape(description)}</p>` : ''}</div>
    <button class="icon-button" type="button" data-action="close" aria-label="关闭">${icon('close')}</button></div>${contents}`;
  DIALOG.showModal();
}

function showRecord(id) {
  const rec = data.records.find(item => item.id === id);
  if (!rec) return;
  const doc = lookupDocument(rec.document_id);
  const rows = rec.items.map((item, index) => {
    const original = doc?.questions.find(q => q.id === item.template_question_id);
    return `<div class="question-row"><b>${item.number ? escape(questionLabel(item)) : `错题 ${index + 1}`}</b>
    ${rec.details?.paper_pages?.length > 1 ? `<span class="chip">批改卷第 ${item.photo_page || 1} 张</span>` : ''}
    <span class="chip">${escape(item.topic)}</span>
    ${item.text ? `<span class="saved-question-text">${math(item.text)}</span>` : ''}
    ${original && original.visual_type && original.visual_type !== 'text' ? `<div class="saved-question-text">${questionPhoto(doc.id, original, escape)}
      ${figureData(item, escape)}</div>` : ''}
    ${item.options?.length ? `<p class="saved-question-text">${math(optionLines(item.options))}</p>` : ''}
    ${item.student_answer ? `<p class="saved-question-text">学生原答 · ${math(item.student_answer)}</p>` : ''}</div>`;
  }).join('');
  const details = rec.details || {};
  const pages = details.paper_pages || [null];
  const photos = rec.has_photo ? pages.map((original, index) => {
    const photo = photoView(`/api/photo/${encodeURIComponent(rec.id)}/${index + 1}`,
      rec.items.filter(item => (item.photo_page || 1) === index + 1));
    if (pages.length === 1) return `<div class="detail-photo">${photo}</div>`;
    return `<details class="detail-photo" ${index === 0 ? 'open' : ''}>
      <summary>批改卷第 ${index + 1} 张 · 空白卷第 ${original} 页</summary>${photo}</details>`;
  }).join('') : '';
  const teacher = details.teacher_name ? ` · ${details.teacher_name}` : '';
  showDialog(rec.title, `${studentName(rec.student_id)} · ${data.sources[rec.source]} · ${recordDate(rec)}${teacher}`,
    `${isPaperSource(rec.source) && rec.items.length ? `<div class="tools-row">${button('逐题诊断报告', 'diagnosis-report', 'spark', 'secondary', `data-id="${escape(rec.id)}"`)}</div>` : ''}
     ${tagList(details.family_tags, escape)}${rec.note ? `<p class="record-note">${escape(rec.note)}</p>` : ''}${photos}<div class="question-list">${rows}</div>`);
}

function openDiagnosis(recordId, autoLocal = false) {
  const record = data.records.find(item => item.id === recordId);
  if (record) return showDiagnosisReport({record, model: data.model_api, dialog: DIALOG,
    showDialog, api, math, escape, goBack: () => showRecord(recordId), autoLocal});
}

function showTopic(topic) {
  const rank = room()?.ranks.find(item => item.topic === topic);
  if (!rank) return;
  showDialog(topic, `${rank.students} 名学生 · ${rank.count} 道已确认错题 · ${rank.share}% 班级学生`,
    `<p class="notice">${escape(rank.advice)}</p><div class="student-list">${students().filter(item => rank.student_ids.includes(item.id)).map(item =>
      `<button type="button" class="student-button" data-action="student" data-id="${item.id}">${avatar(item.name)}<span>${escape(item.name)}<small>${escape(numberLabel(item.number))}</small></span>${icon('next')}</button>`).join('')}</div>`);
}

function showImport() {
  showDialog('导入班级名单', '支持 .xlsx 和 .csv。第一行填写姓名、学号、班级，学号用 1、2、3 等正整数。', `<div class="tools-row">
    <a class="button secondary" href="/api/template" download>${icon('download')}下载模板</a>
    ${button('选择 Excel 名单', 'choose-roster', 'upload', 'primary')}</div>
    <input type="file" id="roster-file" accept=".xlsx,.csv" hidden><p class="notice" id="import-result" role="status" hidden></p>`);
}

function fileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error('无法读取文件。'));
    reader.onload = () => resolve(reader.result.split(',')[1]);
    reader.readAsDataURL(file);
  });
}

async function importRoster(file) {
  const status = DIALOG.querySelector('#import-result');
  const choose = DIALOG.querySelector('[data-action="choose-roster"]');
  if (!file || !status || choose.disabled) return;
  choose.disabled = true;
  status.hidden = false;
  status.classList.remove('error');
  status.textContent = '正在导入名单…';
  try {
    if (file.size > 5_000_000) throw new Error('名单文件不能超过 5 MB。');
    const result = await api('/api/import', {filename: file.name, file: await fileAsBase64(file)});
    await load();
    selectedClass = result.classes[0];
    localStorage.setItem('bxm-class', selectedClass);
    selectedStudent = undefined;
    if (draft) draft.student = '';
    if (DIALOG.open && DIALOG.contains(status)) DIALOG.close();
    go('roster');
    toast(`已导入或更新 ${result.count} 名学生。`);
  } catch (error) {
    status.classList.add('error');
    status.textContent = error.message;
  } finally {
    choose.disabled = false;
  }
}

async function recognizePhoto(target, vision = false) {
  await recognizePaperPage(target.page, target.documentId, {vision});
  target.noErrors = false;
}

async function recognizePaperPage(page, documentId, {vision = false, identifyStudent = false} = {}) {
  const model = data.model_api;
  const visionTarget = vision && model ? [model.provider, model.host, model.model] : undefined;
  const result = await api('/api/ocr', {photo: page.photo.base64, document_id: documentId, template_page: page.manualPage,
    vision, vision_target: visionTarget, identify_student: identifyStudent});
  if (result.photo) page.photo = {base64: result.photo, mime: result.mime, previewReady: true};
  if (!vision || result.mode === 'hybrid' || !page.scanned) {
    const selected = result.template_page ?? page.manualPage;
    const samePage = selected === page.templatePage;
    const reviewed = new Map(samePage ? page.rows.filter(row => row.edits && row.detectedQuestion)
      .map(row => [row.detectedQuestion, row.edits]) : []);
    const auto = result.rows.map(row => {
      const edits = reviewed.get(row.template_question_id);
      return {...row, ...edits, edits, detectedQuestion: row.template_question_id};
    });
    const manual = samePage ? page.rows.filter(row => row.manual) : [];
    page.rows = [...manual, ...auto.filter(row => !row.template_question_id ||
      !manual.some(saved => saved.template_question_id === row.template_question_id))];
    page.templatePage = selected;
  }
  page.message = result.message;
  page.scanned = !result.retry;
  return result.identity;
}

async function retryPhoto(vision = false) {
  const target = draft;
  if (!target?.photo || target.processing || target.saving) return;
  target.processing = vision ? '正在视觉复核题目与标记…' : '正在识别题目和批改痕迹…';
  target.drawing = false;
  render();
  try {
    await recognizePhoto(target, vision);
  } catch (error) {
    target.message = error.message;
  } finally {
    target.processing = '';
    if (target === draft && currentView() === 'capture') render();
  }
}

async function rotateDraft(direction) {
  const target = draft;
  if (!target?.photo?.previewReady || target.processing || target.saving) return;
  target.processing = '正在旋转照片…';
  target.drawing = false;
  render();
  try {
    target.photo = await rotatePhoto(target.photo, direction);
    target.rows = target.rows.map(row => ({...row, box: rotateBox(row.box, direction),
      marks: (row.marks || []).map(mark => ({...mark, box: rotateBox(mark.box, direction)}))}));
    target.message = target.scanned ? '照片与题框已一起旋转，可重新识别。' : '已旋转，可继续识别或手动框题。';
  } catch (error) {
    target.message = error.message;
  } finally {
    target.processing = '';
    if (target === draft && currentView() === 'capture') render();
  }
}

async function sample(review = false) {
  if (currentView() !== 'capture' || !draft?.documentId) {
    openTemplate('homework');
    return loadTemplateSample();
  }
  if (draft.processing) return;
  if (room()?.demo && !draft.student) draft.student = students().find(item => item.name === '林小宇')?.id || '';
  if (review || !draft.title) draft.title = review ? '数学批改标记示例' : '五年级数学随堂练习';
  const target = draft;
  try {
    const response = await fetch(review ? '/review-paper.png' : '/sample-paper.png');
    if (!response.ok) throw new Error('示例试卷读取失败。');
    if (target === draft && currentView() === 'capture') {
      await addPaperPhotos([new File([await response.blob()], '示例试卷.png', {type: 'image/png'})], false);
    }
  } catch (error) {
    target.message = error.message;
    if (target === draft && currentView() === 'capture') render();
  }
}

async function useCamera() {
  if (matchMedia('(pointer: coarse)').matches || !navigator.mediaDevices?.getUserMedia) {
    document.querySelector('#photo-camera')?.click();
    return;
  }
  showDialog('拍摄试卷', '将整张试卷放入取景范围。', `<video class="camera-video" autoplay playsinline muted></video>
    <p class="notice" id="camera-status" role="status">正在等待相机权限…</p>
    <div class="tools-row">${button('拍摄并预览', 'take-photo', 'camera', 'primary', 'disabled')}
    ${button('改用已有图片', 'camera-file', 'upload')}</div>`);
  const video = DIALOG.querySelector('video');
  const status = DIALOG.querySelector('#camera-status');
  try {
    const stream = await navigator.mediaDevices.getUserMedia({video: {facingMode: {ideal: 'environment'}}, audio: false});
    if (!DIALOG.open || !DIALOG.contains(video)) {
      stream.getTracks().forEach(track => track.stop());
      return;
    }
    cameraStream = stream;
    video.srcObject = stream;
    await video.play();
    status.hidden = true;
    DIALOG.querySelector('[data-action="take-photo"]').disabled = false;
  } catch {
    status.textContent = '暂时无法访问相机，可以选择已有照片。';
  }
}

function takePhoto() {
  const video = DIALOG.querySelector('video');
  if (!video?.videoWidth) return;
  const canvas = document.createElement('canvas');
  const scale = Math.min(1, 1800 / Math.max(video.videoWidth, video.videoHeight));
  canvas.width = Math.round(video.videoWidth * scale);
  canvas.height = Math.round(video.videoHeight * scale);
  canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
  canvas.toBlob(blob => {
    if (!blob) return;
    DIALOG.close();
    addPaperPhotos([new File([blob], '相机照片.jpg', {type: 'image/jpeg'})], false);
  }, 'image/jpeg', .9);
}

function mergeTags(target, words) {
  const tags = [...new Set([...target.familyTags, ...words])];
  if (tags.length > 8) throw new Error('最多保存 8 个家庭情况主题词。');
  if (tags.some(tag => tag.length > 16 || /[。！？!?#：:0-9]/.test(tag))) {
    throw new Error('请填写 16 字以内的主题词，省略数字和完整句子。');
  }
  target.familyTags = tags;
}

function addFamilyInput() {
  const words = draft.familyInput.split(/[、，,；;\n]+/).map(word => word.trim()).filter(Boolean);
  mergeTags(draft, words);
  draft.familyInput = '';
}

async function extractFamily() {
  const target = draft;
  if (!target?.familyText.trim() || target.extracting) {
    document.querySelector('#family-description')?.focus();
    return;
  }
  target.extracting = true;
  target.familyMessage = '';
  target.error = '';
  render();
  try {
    const result = await api('/api/family-tags', {text: target.familyText});
    mergeTags(target, result.tags);
    target.familyMessage = result.tags.length ? `已用${result.engine}提取，请核对后归档。` : '未提取到已识别的主题词，可手动添加。';
    if (result.tags.length) target.familyText = '';
  } catch (error) {
    target.error = error.message;
  } finally {
    target.extracting = false;
    if (target === draft && currentView() === 'capture') render();
  }
}

function parseOptions(row) {
  if (row.optionText === undefined) return row.options || [];
  return row.optionText.split('\n').map(line => line.trim()).filter(Boolean).map((line, index) => {
    const match = line.match(/^([A-Ha-h])\s*[.、：:)）]\s*(.*)/);
    return match ? {label: match[1].toUpperCase(), text: match[2]} : {label: String.fromCharCode(65 + index), text: line};
  });
}

function editQuestion(row, field, value) {
  row[field] = value;
  row.edits = {...row.edits, [field]: value};
  if (row.status === 'unmatched' && field === 'number' && value.trim()) row.status = 'uncertain';
}

function startVisionReview() {
  if (!data.vision_available || !draft?.photo || draft.processing) return;
  const model = data.model_api;
  showDialog('视觉复核', `将裁剪后的试卷题区发送到 ${model.label}（${model.host}）的 ${model.model} 模型。`,
    `<p>请确认这张试卷已经脱敏。系统会尽量跳过页眉，题区仍可能出现身份信息。</p>
      <div class="tools-row">${button('确认发送脱敏题区', 'confirm-vision', 'spark', 'primary')}</div>`);
}

async function changeModelSettings() {
  try {
    await openModelSettings({api, dialog: DIALOG, showDialog, escape, select, option, onSave: async result => {
      await load();
      reports.clear();
      render();
      const label = {deepseek: 'DeepSeek', custom: '自定义接口', local: '本机'}[result.active];
      toast(`已启用${label}。`);
    }});
  } catch (error) {
    toast(error.message);
  }
}

async function archive(withDiagnosis = false) {
  if (draft.saving || draft.processing) return;
  const target = draft;
  if (!target.student) {
    target.error = '请在顶部选择关联学生。';
    render();
    document.querySelector('#student-picker summary')?.focus();
    return;
  }
  const paper = isPaperSource(target.source);
  const doc = lookupDocument(target.documentId);
  if (paper && !doc) {
    target.error = '请先新建作业或考试文档，并加入对应空白卷。';
    render();
    return;
  }
  const items = target.pages.flatMap((page, index) => page.rows.filter(row => row.marked).map(row =>
    ({...row, photo_page: index + 1, options: parseOptions(row)})));
  if (withDiagnosis && !items.some(row => row.text?.trim())) {
    target.error = '请先补充至少一道已选错题的题干。';
    render();
    return;
  }
  const payload = {id: target.id, student_id: target.student, source: target.source};
  if (paper) {
    const pending = target.pages.findIndex(page => !page.photo || !page.templatePage);
    if (pending !== -1) {
      target.activePage = pending;
      target.error = target.photo ? `请为第 ${pending + 1} 张批改卷照片确认对应的空白卷页。` : '请先添加批改卷照片。';
      render();
      return;
    }
    Object.assign(payload, {document_id: doc.id, note: target.note, photos: target.pages.map(page => page.photo.base64),
      template_pages: target.pages.map(page => page.templatePage), confirmed_no_errors: target.noErrors, items});
  } else if (target.source === 'student') {
    try {
      addFamilyInput();
    } catch (error) {
      target.error = error.message;
      render();
      return;
    }
    payload.family_tags = target.familyTags;
  } else {
    Object.assign(payload, {subject: target.subject, occurred_on: target.lessonDate,
      teacher_name: target.teacher, note: target.observation});
  }
  target.saving = true;
  target.error = '';
  render();
  try {
    const saved = await api('/api/records', payload);
    await load();
    if (target.batch) {
      const savedPages = new Set(target.pages);
      target.batch.entries = target.batch.entries.filter(entry => !savedPages.has(entry));
    }
    if (paper) reports.clear();
    if (target === draft && currentView() === 'capture') {
      selectedStudent = target.student;
      draft = null;
      recordFilter = 'all';
      go(doc ? `${target.batch ? 'paper-batch' : 'paper'}/${doc.id}` : 'students');
      if (withDiagnosis) openDiagnosis(saved.id, true);
    } else render();
    toast(paper ? '已归档，个人档案和班级统计已更新。' : '已归档到学生个人档案。');
  } catch (error) {
    target.error = error.message;
  } finally {
    target.saving = false;
    if (target === draft && currentView() === 'capture') render();
  }
}

async function analyze(scope) {
  const key = reportKey(scope);
  reports.set(key, {pending: true});
  render();
  try {
    const result = await api('/api/report', {scope, name: selectedClass, id: currentStudent()?.id});
    if (reports.get(key)?.pending) reports.set(key, result);
  } catch (error) {
    if (reports.get(key)?.pending) reports.set(key, {error: error.message});
  }
  if (['overview', 'student-ai', 'admin-overview', 'admin-ai'].includes(currentView())) render();
}

function addRow(box = null) {
  if (!draft.photo || draft.processing || draft.saving) return;
  if (draft.pages.reduce((count, page) => count + page.rows.filter(row => row.marked).length, 0) >= 40) {
    return toast('一条记录最多录入 40 道错题。');
  }
  draft.rows.push({number: '', text: '', topic: '', box, marked: !draft.documentId,
    status: 'unmatched', manual: true, options: [], marks: [], student_answer: ''});
  draft.noErrors = false;
  draft.drawing = false;
  render();
  const index = draft.rows.length - 1;
  PAGE.querySelector(draft.documentId ? `#blank-question-${index}` : `.topic-input[data-row="${index}"]`)?.focus();
}

function changePhotoPage(target, index) {
  if (target.processing || target.saving || target.busy || !target.pages[index]) return;
  target.activePage = index;
  target.drawing = false;
  target.drawingTarget = null;
  render();
}

function removePhotoPage(target) {
  if (target.processing || target.saving || target.busy) return;
  target.pages.splice(target.activePage, 1);
  if (!target.pages.length) target.pages.push(emptyPaperPage());
  target.activePage = Math.min(target.activePage, target.pages.length - 1);
  target.drawing = false;
  target.drawingTarget = null;
  target.noErrors = false;
  target.error = '';
  render();
}

function changeClass(name) {
  if (!data.classes.some(item => item.name === name)) return;
  selectedClass = name;
  localStorage.setItem('bxm-class', selectedClass);
  selectedStudent = undefined;
  recordFilter = 'all';
  if (draft && !draft.batch) draft.student = '';
  if (currentView() === 'paper-new') templateDraft.classroom = name;
  const doc = lookupDocument(routeValue());
  if (doc && ['paper', 'capture', 'paper-batch'].includes(currentView()) && doc.classroom !== name) {
    go(doc.source);
    return;
  }
  render();
}

document.addEventListener('click', event => {
  if (!event.target.closest('#student-picker')) {
    const picker = document.querySelector('#student-picker[open]');
    if (picker) picker.open = false;
  }
  const control = event.target.closest('[data-action]');
  if (!control) return;
  const {action, id, index, scope, topic, source, view, name, student, question} = control.dataset;
  const actions = {
    new: () => {
      const active = currentView();
      if (active === 'capture') return;
      draft = newDraft(selectedStudent ?? (personalViews.includes(active) ? currentStudent()?.id : ''));
      go('capture');
    },
    sample: () => sample(), 'review-sample': () => sample(true), archive, report: () => analyze(scope), record: () => showRecord(id),
    'archive-diagnose': () => archive(true),
    'diagnosis-report': () => openDiagnosis(id),
    'install-delivery': installDelivery,
    'delivery-details': () => showDeliveryDetails(view, student),
    'print-delivery': () => window.print(),
    'new-paper': () => openTemplate(source),
    'upload-graded': () => uploadGraded(id, student),
    'batch-choose': () => PAGE.querySelector('#batch-paper-file')?.click(),
    'batch-copy-header': async () => {
      try {
        await navigator.clipboard.writeText(PAPER_HEADER);
        toast('卷首格式已复制。');
      } catch {
        toast('请选中卷首示例文字复制。');
      }
    },
    'batch-remove': () => updateBatchEntry(id, (entry, batch) => {
      batch.entries = batch.entries.filter(item => item !== entry);
    }),
    'batch-preview': () => {
      const entry = batchUpload(routeValue()).entries.find(item => item.id === id);
      if (entry?.photo?.previewReady) showDialog('批改卷原图', entry.name,
        photoView(`data:${entry.photo.mime};base64,${entry.photo.base64}`, [], false));
    },
    'batch-review': () => reviewBatchStudent(Number(student)),
    'paper-question': () => showPaperQuestion(id, question),
    'paper-view-page': () => { viewedPaperPages.set(routeValue(), Number(index)); render(); },
    'template-page': () => changePhotoPage(templateDraft, Number(index)),
    'graded-page': () => changePhotoPage(draft, Number(index)),
    'remove-template-page': () => removePhotoPage(templateDraft),
    'remove-graded-page': () => removePhotoPage(draft),
    'export-bank': () => exportBank(data.documents || [], optionLines),
    'choose-template': () => document.querySelector('#template-file').click(),
    'template-sample': loadTemplateSample,
    'scan-template': scanTemplate,
    'save-template': saveTemplate,
    'rotate-template-left': () => rotateTemplate(-1),
    'rotate-template-right': () => rotateTemplate(1),
    'draw-template': () => { templateDraft.drawingTarget = null; templateDraft.drawing = !templateDraft.drawing; render(); },
    'reframe-question': () => drawTemplateQuestion(Number(index)),
    'inspect-figure': () => askFigure(Number(index)),
    'inspect-figure-confirm': () => requestFigure(Number(index)),
    'add-template-row': () => addTemplateQuestion(),
    'remove-template-row': () => { templateDraft.questions.splice(Number(index), 1); render(); },
    'template-topics-consent': askTemplateTopics,
    'template-topics-request': requestTemplateTopics,
    topic: () => showTopic(topic), import: showImport, close: () => DIALOG.close(),
    'model-settings': changeModelSettings,
    'pick-student': () => {
      if (draft?.saving && currentView() === 'capture') return;
      const doc = currentView() === 'capture' && lookupDocument(draft.documentId);
      if (doc && doc.submitted.some(entry => entry.student_id === Number(id))) {
        toast('该学生已归档，可从文档的提交名单打开已有记录。');
        return;
      }
      selectedStudent = Number(id);
      recordFilter = 'all';
      if (currentView() === 'capture') draft.student = selectedStudent;
      render();
      document.querySelector('#student-picker summary')?.focus({preventScroll: true});
    },
    'add-tags': () => {
      draft.error = '';
      try { addFamilyInput(); }
      catch (error) { draft.error = error.message; }
      render();
      document.querySelector('#family-input')?.focus();
    },
    'remove-tag': () => { draft.familyTags.splice(Number(index), 1); render(); },
    'extract-tags': extractFamily,
    'rotate-left': () => rotateDraft(-1),
    'rotate-right': () => rotateDraft(1),
    'open-roster': () => go('roster'),
    'open-student-ai': () => go('student-ai'),
    'choose-class': () => changeClass(name),
    'choose-roster': () => document.querySelector('#roster-file').click(),
    camera: useCamera, 'take-photo': takePhoto, 'retry-photo': () => retryPhoto(),
    'review-vision': startVisionReview,
    'confirm-vision': () => { DIALOG.close(); retryPhoto(true); },
    'show-context': () => { draft.showAll = !draft.showAll; render(); },
    'camera-file': () => { DIALOG.close(); document.querySelector('#photo-file').click(); },
    'choose-photo': () => document.querySelector('#photo-file').click(),
    source: () => {
      if (isPaperSource(source)) { go(source); return; }
      draft.source = source;
      draft.error = '';
      render();
    },
    draw: () => { draft.drawing = !draft.drawing; render(); },
    'add-row': () => addRow(),
    'remove-row': () => { draft.rows.splice(Number(index), 1); render(); },
    'toggle-row': () => {
      const row = draft.rows[index];
      if (draft.documentId && !row.template_question_id) {
        PAGE.querySelector(`#blank-question-${index}`)?.focus();
        return;
      }
      editQuestion(row, 'marked', !row.marked);
      draft.noErrors = false;
      render();
      PAGE.querySelector(`.question-box[data-index="${index}"]`)?.focus({preventScroll: true});
    },
    student: () => {
      selectedStudent = Number(id);
      recordFilter = 'all';
      if (DIALOG.open) DIALOG.close();
      go(personalViews.includes(view) ? view : 'students');
    },
  };
  actions[action]?.();
});

document.addEventListener('change', event => {
  const el = event.target;
  if (el.id === 'class-select') {
    changeClass(el.value);
  } else if (el.id === 'template-file') addPaperPhotos(el.files, true);
  else if (el.id === 'batch-paper-file') addBatchPhotos(el.files);
  else if (el.dataset.batchEntry) updateBatchEntry(el.dataset.batchEntry, entry => {
    const chosen = students().find(student => student.id === Number(el.value));
    entry.studentId = chosen?.id;
    entry.manual = Boolean(chosen);
  });
  else if (el.id === 'template-date') templateDraft.date = el.value;
  else if (el.id === 'graded-no-errors') draft.noErrors = el.checked;
  else if (el.dataset.templateField === 'visual_type') render();
  else if (el.id === 'original-page') {
    draft.page.manualPage = Number(el.value) || null;
    draft.error = '';
    retryPhoto();
  }
  else if (el.id.startsWith('blank-question-')) {
    const index = Number(el.id.slice('blank-question-'.length));
    const row = draft.rows[index];
    const doc = lookupDocument(draft.documentId);
    const question = doc.questions.find(item => item.id === el.value && (item.page || 1) === draft.page.templatePage);
    if (draft.rows.some(other => other !== row && other.template_question_id === el.value && el.value)) {
      toast('该原题已经关联到另一条错题。');
    } else {
      const changes = {template_question_id: question?.id || '', number: question?.number || '',
        section: question?.section || '', number_end: question?.number_end || '',
        text: question?.text || '', topic: question?.topic || '', options: question?.options || [],
        student_answer: '', status: question ? 'matched' : 'unmatched', marked: Boolean(question)};
      Object.assign(row, changes);
      row.edits = {...row.edits, ...changes};
      draft.noErrors = false;
    }
    render();
    PAGE.querySelector(`#blank-question-${index}`)?.focus({preventScroll: true});
  } else if (el.id === 'lesson-date') draft.lessonDate = el.value;
  else if (el.id === 'lesson-subject') draft.subject = el.value;
  else if (el.id === 'record-filter') { recordFilter = el.value; render(); }
  else if (el.id === 'roster-file') importRoster(el.files[0]);
  else if (el.id === 'photo-file' || el.id === 'photo-camera') addPaperPhotos(el.files, false);
  else if (el.dataset.field === 'marked') {
    const index = el.dataset.row;
    editQuestion(draft.rows[index], 'marked', el.checked);
    draft.noErrors = false;
    render();
    PAGE.querySelector(`[data-row="${index}"][data-field="marked"]`)?.focus({preventScroll: true});
  }
});

document.addEventListener('input', event => {
  const el = event.target;
  if (el.id === 'template-title') templateDraft.title = el.value;
  if (el.dataset.templateField) {
    const row = templateDraft.questions[el.dataset.templateRow];
    row[el.dataset.templateField] = el.value;
    if (['number', 'number_end', 'section'].includes(el.dataset.templateField)) {
      const label = PAGE.querySelector(`[data-template-preview="${el.dataset.templateRow}"] > span`);
      if (label) label.textContent = row.number ? questionLabel(row) : '待填题号';
    }
  }
  const fields = {'capture-title': 'title', 'capture-note': 'note', 'family-input': 'familyInput',
    'family-description': 'familyText', 'lesson-teacher': 'teacher', 'lesson-note': 'observation'};
  if (fields[el.id]) draft[fields[el.id]] = el.value;
  if (['topic', 'number', 'text', 'optionText', 'student_answer'].includes(el.dataset.field)) {
    editQuestion(draft.rows[el.dataset.row], el.dataset.field, el.value);
    const preview = el.closest('.question-field')?.nextElementSibling;
    if (preview?.classList.contains('formula-preview')) {
      preview.hidden = !containsFormula(el.value);
      preview.innerHTML = preview.hidden ? '' : math(el.value);
    }
  }
  if (el.id === 'student-search') filterStudents(el);
});

document.addEventListener('toggle', event => {
  if (event.target.id === 'student-picker' && event.target.open) {
    event.target.querySelector('#student-search').focus({preventScroll: true});
  }
}, true);

document.addEventListener('keydown', event => {
  const picker = event.target.closest('#student-picker');
  if (picker && event.key === 'Escape' && picker.open) {
    picker.open = false;
    picker.querySelector('summary').focus();
  }
  if (event.target.id === 'student-search' && event.key === 'ArrowDown') {
    event.preventDefault();
    picker.querySelector('[data-student-option]:not([hidden])')?.focus();
  }
  if (event.target.id === 'family-input' && event.key === 'Enter') {
    event.preventDefault();
    document.querySelector('[data-action="add-tags"]')?.click();
  }
});

PAGE.addEventListener('error', event => {
  if (event.target.tagName === 'IMG') {
    const warning = PAGE.querySelector('#photo-error');
    if (warning) warning.hidden = false;
  }
}, true);

function eventPoint(event, rect) {
  return [Math.min(1, Math.max(0, (event.clientX - rect.left) / rect.width)),
    Math.min(1, Math.max(0, (event.clientY - rect.top) / rect.height))];
}

PAGE.addEventListener('pointerdown', event => {
  const paper = event.target.closest('#paper.drawing, #template-paper.drawing');
  if (!paper || event.button > 0) return;
  const rect = paper.getBoundingClientRect();
  const indicator = document.createElement('span');
  indicator.className = 'question-box checked';
  paper.append(indicator);
  paper.setPointerCapture(event.pointerId);
  drag = {paper, rect, indicator, start: eventPoint(event, rect), pointer: event.pointerId};
});

function dragBox(event) {
  const [x, y] = eventPoint(event, drag.rect);
  const [startX, startY] = drag.start;
  return {x: Math.min(x, startX), y: Math.min(y, startY), w: Math.abs(x - startX), h: Math.abs(y - startY)};
}

PAGE.addEventListener('pointermove', event => {
  if (drag?.pointer === event.pointerId) drag.indicator.style.cssText = boxStyle(dragBox(event));
});
PAGE.addEventListener('pointerup', event => {
  if (drag?.pointer !== event.pointerId) return;
  const box = dragBox(event);
  const addQuestion = drag.paper.id === 'template-paper' ? setTemplateBox : addRow;
  drag.indicator.remove();
  drag = undefined;
  if (box.w >= .015 && box.h >= .015) addQuestion(box);
});
PAGE.addEventListener('pointercancel', () => { drag?.indicator.remove(); drag = undefined; });
PAGE.addEventListener('dragover', event => {
  const area = event.target.closest('[data-paper-drop]');
  const transfer = event.dataTransfer;
  if (!area || !transfer) return;
  const fileDrag = Array.from(transfer.types).includes('Files')
    || Array.from(transfer.items || []).some(item => item.kind === 'file');
  if (!fileDrag) return;
  event.preventDefault();
  transfer.dropEffect = 'copy';
  area.classList.add('dragover');
});
PAGE.addEventListener('dragleave', event => {
  const area = event.target.closest('[data-paper-drop]');
  if (area && !area.contains(event.relatedTarget)) area.classList.remove('dragover');
});
PAGE.addEventListener('drop', event => {
  const area = event.target.closest('[data-paper-drop]');
  const transfer = event.dataTransfer;
  if (!area || !transfer) return;
  event.preventDefault();
  area.classList.remove('dragover');
  const files = transfer.files.length ? Array.from(transfer.files)
    : Array.from(transfer.items || []).filter(item => item.kind === 'file').map(item => item.getAsFile()).filter(Boolean);
  if (!files.length) return toast('请拖入本地图片文件，例如 PNG 或 JPG。');
  if (area.dataset.paperDrop === 'batch') addBatchPhotos(files);
  else addPaperPhotos(files, area.dataset.paperDrop === 'template');
});
DIALOG.addEventListener('close', () => {
  cameraStream?.getTracks().forEach(track => track.stop());
  cameraStream = undefined;
});
window.addEventListener('hashchange', () => { render(); window.scrollTo({top: 0}); });

load().then(render).catch(error => {
  PAGE.innerHTML = `<p class="notice error" role="alert">无法加载工作台。${escape(error.message)}</p>`;
});
