import {pageTabs} from './paper-preview.js';
import {paperFormLink} from './batch-papers.js';
import {figureData, figureEditor, questionLabel, questionPhoto} from './question-figure.js';

export function documentLabel(source) {
  return source === 'exam' ? '考试文档' : '作业文档';
}

export function documentIndex(source, classroom, documents, ui) {
  const {heading, escape, button, icon} = ui;
  const label = documentLabel(source);
  return `${heading(label, `${escape(classroom || '请先选择班级')} · 一份空白卷对应同一次作业或考试`,
    paperFormLink(icon) + button(`新建${label}`, 'new-paper', 'plus', 'primary', `data-source="${source}"`))}
    <section class="panel">${documents.length ? `<div class="paper-doc-list">${documents.map(doc => `
      <a class="paper-doc-row" href="#paper/${escape(doc.id)}"><span>${icon('file')}</span>
        <span><strong>${escape(doc.title)}</strong><small>${escape(doc.occurred_on)} · ${doc.page_count} 张空白卷 · ${doc.questions.length} 道原题</small></span>
        <span class="chip">${doc.submitted.length} 份批改卷</span>${icon('next')}</a>`).join('')}</div>` :
      `<div class="empty">当前班级还没有${label}。先上传空白卷照片，再收录这个班的批改卷。</div>`}</section>`;
}

export function templateEditor(draft, topics, ui) {
  const {heading, escape, button, boxStyle} = ui;
  const label = documentLabel(draft.source);
  const disabled = draft.busy ? 'disabled' : '';
  return `${heading(`新建${label}`, `${escape(draft.classroom)} · 第一步 上传并核对空白卷`)}
  <div class="capture-grid">
    <section class="panel" data-paper-drop="template">
      <div class="panel-head"><div><h2>空白试卷</h2><p class="panel-caption">逐页核对空白卷题干、选项和知识点</p></div></div>
      <div class="notice"><strong>作业与考试识别模板</strong>
        <p>下载后替换标题和示例题，保留每页的姓名、学号栏。打印后拍摄整页空白卷，在下方上传。</p>
        ${paperFormLink(ui.icon)}</div>
      <input id="template-file" type="file" accept="image/*,.png,.heic,.heif" multiple hidden>
      <div class="drop-area ${draft.photo ? 'compact-drop' : ''}"><h3>拖入空白卷照片</h3><p>支持 PNG · 可多选或分批添加 · 每份最多 12 张</p>
        ${button('选择空白卷照片', 'choose-template', 'upload', 'primary', disabled)}</div>
      ${pageTabs(draft.pages.length, draft.activePage, 'template-page', '空白卷照片', disabled)}
      ${draft.photo ? `<div class="paper-page-info">${escape(draft.page.name)} · 第 ${draft.activePage + 1} / ${draft.pages.length} 张</div>
      <div class="photo-frame"><div id="template-paper" class="paper ${draft.drawing ? 'drawing' : ''}">
        <img src="data:${escape(draft.photo.mime)};base64,${escape(draft.photo.base64)}" alt="空白试卷预览" draggable="false">
        ${draft.questions.map((q, index) => q.box ? `<span class="question-box template-outline" data-template-preview="${index}" style="${boxStyle(q.box)}">
          <span>${escape(q.number ? questionLabel(q) : '待填题号')}</span></span>` : '').join('')}
      </div></div>` : ''}
      <div class="tools-row">
        ${draft.photo ? button('移除此照片', 'remove-template-page', null, 'ghost', disabled) : ''}
        ${draft.photo?.previewReady ? button('向左旋转', 'rotate-template-left', 'rotate', 'secondary', disabled) : ''}
        ${draft.photo?.previewReady ? button('向右旋转', 'rotate-template-right', 'rotate', 'secondary', disabled) : ''}
        ${draft.photo ? button('重新提取原题', 'scan-template', 'scan', 'secondary', disabled) : ''}
        ${draft.photo?.previewReady ? button(draft.drawing ? '取消框选' : '框选原题', 'draw-template', 'scan', 'secondary', disabled) : ''}
        ${button('使用空白示例', 'template-sample', 'file', 'ghost', disabled)}
      </div>
      ${draft.busy || draft.message ? `<p class="notice" role="status">${escape(draft.busy || draft.message)}</p>` : ''}
      ${draft.drawing ? '<p class="notice">在试卷上拖动，框住完整题干和所有图形、方格及答题区。</p>' : ''}
    </section>
    <section class="panel">
      <div class="panel-head"><div><h2>文档信息和原题</h2><p class="panel-caption">这些题干、选项和知识点将供本班批改卷共用</p></div></div>
      <div class="field"><label class="panel-label" for="template-title">文档名称</label>
        <input id="template-title" maxlength="120" value="${escape(draft.title)}" placeholder="${draft.source === 'exam' ? '例如 2026 年 12 月数学月考' : '例如 第六单元数学作业'}"></div>
      <div class="field"><label class="panel-label" for="template-date">${draft.source === 'exam' ? '考试日期' : '作业日期'}</label>
        <input type="date" id="template-date" value="${escape(draft.date)}"></div>
      <div class="tools-row">
        ${button('添加原题', 'add-template-row', 'plus', 'secondary', draft.photo ? disabled : 'disabled')}
        ${ui.model && draft.pages.some(page => page.questions.length) ? button('AI 补全空白知识点', 'template-topics-consent', 'spark', 'secondary', disabled) : ''}
      </div>
      <datalist id="known-topics">${topics.map(topic => `<option value="${escape(topic)}"></option>`).join('')}</datalist>
      <div class="question-list">${draft.questions.map((q, index) => `<div class="question-row">
        <input class="number-input" aria-label="原题板块 ${index + 1}" placeholder="板块" maxlength="16"
          data-template-row="${index}" data-template-field="section" value="${escape(q.section)}">
        <input class="number-input" aria-label="原题号 ${index + 1}" placeholder="题号" maxlength="20"
          data-template-row="${index}" data-template-field="number" value="${escape(q.number)}">
        ${q.number_end ? `<input class="number-input" aria-label="并排末题号 ${index + 1}" placeholder="末题号" maxlength="3"
          data-template-row="${index}" data-template-field="number_end" value="${escape(q.number_end)}">` : ''}
        <input class="topic-input" aria-label="原题知识点 ${index + 1}" placeholder="知识点" list="known-topics" maxlength="80"
          data-template-row="${index}" data-template-field="topic" value="${escape(q.topic)}">
        ${button('移除', 'remove-template-row', null, 'ghost', `data-index="${index}" ${disabled}`)}
        ${q.boundary_review ? '<p class="notice">下一题的题号不连续，请核对本题的下边界。</p>' : ''}
        ${q.whitespace_review ? '<p class="notice">题框下边界靠近插图，请核对整题范围。</p>' : ''}
        <label class="question-field">题干<textarea class="question-text" maxlength="900" data-template-row="${index}" data-template-field="text">${escape(q.text)}</textarea></label>
        <label class="question-field">选项（每行一项）<textarea class="question-text" data-template-row="${index}" data-template-field="optionText"
          maxlength="6200">${escape(q.optionText ?? ui.optionLines(q.options))}</textarea></label>
        ${figureEditor(q, index, draft, ui)}
        ${q.box ? '' : '<span class="panel-caption">此题暂无位置，可在批改卷中手动关联。</span>'}
      </div>`).join('')}</div>
      ${draft.error ? `<p class="notice error" role="alert">${escape(draft.error)}</p>` : ''}
      ${button(`保存${label}`, 'save-template', 'check', 'primary', disabled)}
    </section>
  </div>`;
}

export function documentDetail(doc, people, ui, page = 0) {
  const {heading, escape, button, math, boxStyle, icon} = ui;
  const submitted = new Map(doc.submitted.map(entry => [entry.student_id, entry]));
  const originals = doc.questions.filter(q => (q.page || 1) === page + 1);
  return `${heading(escape(doc.title), `${escape(doc.classroom)} · ${escape(doc.occurred_on)} · ${documentLabel(doc.source)}`,
    `<a class="button secondary" href="#${doc.source}">返回${documentLabel(doc.source)}</a>` +
      button('上传单个学生批改卷', 'upload-graded', 'camera', 'secondary', `data-id="${escape(doc.id)}"`) +
      `<a class="button primary" href="#paper-batch/${escape(doc.id)}">${icon('upload')}批量上传批改卷</a>`)}
    <div class="capture-grid">
      <section class="panel"><div class="panel-head"><div><h2>空白卷上的错题分布</h2>
        <p class="panel-caption">点击题框查看出错学生。已收录 ${doc.submitted.length} / ${people.length} 份。</p></div></div>
        ${pageTabs(doc.page_count, page, 'paper-view-page', '空白卷错题分布')}
        <div class="photo-frame"><div class="paper">
          <img alt="空白卷第 ${page + 1} 页错题分布" src="/api/paper-template/${encodeURIComponent(doc.id)}/${page + 1}" draggable="false">
          ${originals.map(q => q.box ? `<button type="button" class="question-box template-heat ${q.student_ids.length ? 'checked' : ''}"
            style="${boxStyle(q.box)}" data-action="paper-question" data-id="${escape(doc.id)}" data-question="${escape(q.id)}"
            aria-label="${escape(questionLabel(q))}，${q.student_ids.length} 人出错"><span>${escape(questionLabel(q))} · ${q.student_ids.length} 人</span></button>` : '').join('')}
        </div></div>
        <div class="paper-doc-list template-questions">${originals.map(q => `<button type="button" class="paper-doc-row"
          data-action="paper-question" data-id="${escape(doc.id)}" data-question="${escape(q.id)}">
          <span>${escape(questionLabel(q))}</span><span><strong>${escape(q.topic)}</strong><small>${math(q.text)}</small></span>
          <span class="chip">${q.student_ids.length} 人出错</span>${icon('next')}</button>`).join('')}</div>
      </section>
      <section class="panel"><div class="panel-head"><div><h2>学生提交情况</h2><p class="panel-caption">一名学生在同一文档下保留一份归档</p></div></div>
        ${people.length ? `<div class="submission-table"><table><thead><tr><th>学生</th><th>状态</th><th>操作</th></tr></thead>
          <tbody>${people.map(student => { const entry = submitted.get(student.id);
            return `<tr><td>${escape(student.number)} · ${escape(student.name)}</td><td>${entry ? `${entry.wrong_count} 道错题` : '待上传'}</td>
              <td>${entry ? button('查看', 'record', null, 'ghost', `data-id="${escape(entry.record_id)}"`)
                : button('上传', 'upload-graded', null, 'ghost', `data-id="${escape(doc.id)}" data-student="${student.id}"`)}</td></tr>`;
          }).join('')}</tbody></table></div>` : '<div class="empty">请先导入这个班级的学生名单。</div>'}
      </section>
    </div>`;
}

export function bankEntries(documents) {
  return documents.flatMap(doc => doc.questions.filter(q => q.student_ids.length).map(q => ({doc, q})))
    .sort((a, b) => b.doc.occurred_on.localeCompare(a.doc.occurred_on) || b.q.student_ids.length - a.q.student_ids.length);
}

export function mistakeBank(documents, ui) {
  const {heading, escape, button, math, optionLines} = ui;
  const entries = bankEntries(documents);
  return `${heading('教师共享错题集', '汇总本工作台所有作业和考试文档中已确认的原题。',
    entries.length ? button('导出错题集 CSV', 'export-bank', 'download', 'primary') : '')}
    ${entries.length ? `<div class="bank-list">${entries.map(({doc, q}) => `<article class="panel">
      <div class="panel-head"><div><h2>${escape(q.topic)}</h2><p class="panel-caption">${escape(doc.classroom)} · ${escape(doc.title)} · ${doc.page_count > 1 ? `空白卷第 ${q.page || 1} 页 · ` : ''}${escape(questionLabel(q))}</p></div>
      <span class="chip">${q.student_ids.length} 人出错</span></div>
      <p class="saved-question-text">${math(q.text)}</p>
      ${q.visual_type && q.visual_type !== 'text' ? questionPhoto(doc.id, q, escape) : ''}
      ${figureData(q, escape)}
      ${q.options.length ? `<p class="saved-question-text">${math(optionLines(q.options))}</p>` : ''}
      <a class="button ghost" href="#paper/${escape(doc.id)}">查看试卷文档</a>
    </article>`).join('')}</div>` : '<div class="panel"><div class="empty">学生错题确认归档后，空白卷原题会汇总到这里。</div></div>'}`;
}

export function exportBank(documents, optionLines) {
  const records = [['日期', '班级', '文档', '空白卷页码', '题号', '原题', '选项', '知识点', '出错人数', '已收录份数', '图形或方格内容'],
    ...bankEntries(documents).map(({doc, q}) => [doc.occurred_on, doc.classroom, doc.title, q.page || 1, q.section || q.number_end ? questionLabel(q) : q.number, q.text,
      optionLines(q.options), q.topic, q.student_ids.length, doc.submitted.length,
      [q.visual_description, ...(q.parts || []).filter(part => part.content).map(part => `${part.label} ${part.content}`)].filter(Boolean).join('\n')])];
  const quote = value => {
    const text = String(value);
    return '"' + (/^\s*[=+\-@]/.test(text) ? "'" : '') + text.replaceAll('"', '""') + '"';
  };
  const blob = new Blob(['\ufeff', records.map(row => row.map(quote).join(',')).join('\r\n')], {type: 'text/csv;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = '教师共享错题集.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
