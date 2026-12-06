import {MAX_PAPER_PAGES} from './paper-preview.js';

const identityLabels = {
  unreadable: '姓名或学号未读清',
  conflict: '姓名与学号有冲突',
  not_found: '学号不在本班名单',
};

export const PAPER_HEADER = '姓名：________________    学号：________';
export const MAX_BATCH_PHOTOS = 120;

export function paperFormLink(icon) {
  return `<a class="button secondary" href="/paper-form.docx" download="作业与考试识别模板.docx">${icon('download')}下载识别模板（Word）</a>`;
}

export function batchGroups(batch, roster) {
  const grouped = new Map(roster.map(student => [student.id, []]));
  const pending = [];
  for (const entry of batch.entries) {
    const group = entry.photo && grouped.get(entry.studentId);
    if (group) group.push(entry);
    else pending.push(entry);
  }
  return {pending, groups: roster.filter(student => grouped.get(student.id).length)
    .map(student => ({student, entries: grouped.get(student.id)}))};
}

export function batchView(doc, batch, roster, {heading, escape, button, icon}) {
  const {pending, groups} = batchGroups(batch, roster);
  const archived = new Set(doc.submitted.map(entry => entry.student_id));
  const disabled = batch.processing ? 'disabled' : '';
  const entryRow = entry => {
    const number = entry.identity?.number;
    const name = entry.identity?.name;
    const details = [name && `姓名 ${name}`, number && `学号 ${number}`].filter(Boolean).join(' · ');
    const reason = entry.error || (entry.manual ? '人工确认'
      : identityLabels[entry.identity?.status] || '已按姓名和学号匹配');
    const unavailable = !entry.photo || batch.processing ? 'disabled' : '';
    return `<div class="field batch-photo-row"><div class="panel-head">
      <div><strong>${escape(entry.name)}</strong>
      <p class="panel-caption">${escape(details ? `${details} · ${reason}` : reason)}${entry.templatePage ? ` · 空白卷第 ${entry.templatePage} 页` : ''}</p></div>
      <div class="tools-row">${button('看原图', 'batch-preview', 'file', 'ghost',
        `data-id="${entry.id}" ${entry.photo?.previewReady ? '' : 'disabled'}`)}
        ${button('移除此照片', 'batch-remove', 'close', 'ghost', `data-id="${entry.id}" ${disabled}`)}</div></div>
      <label class="panel-label" for="batch-student-${entry.id}">归属学生</label>
      <select id="batch-student-${entry.id}" class="select" data-batch-entry="${entry.id}" ${unavailable}>
        <option value="">待确认学生</option>
        ${roster.map(student => `<option value="${student.id}" ${student.id === entry.studentId ? 'selected' : ''}>
          ${escape(student.number)} · ${escape(student.name)}${archived.has(student.id) ? '（已归档）' : ''}</option>`).join('')}
      </select></div>`;
  };
  return `${heading('批量上传学生批改卷', `${escape(doc.classroom)} · ${escape(doc.title)}`,
    `<a class="button secondary" href="#paper/${escape(doc.id)}">返回试卷文档</a>`)}
    <div class="batch-paper-layout">
    <section class="panel" data-paper-drop="batch">
      <div class="panel-head"><div><h2>拖入全班批改卷照片</h2><p class="panel-caption">可多选、分批添加或打乱顺序。每张照片单独核对姓名与学号。</p></div></div>
      <div class="notice"><strong>作业与考试识别模板</strong><p>${PAPER_HEADER}</p>
        <p class="panel-caption">请学生在每页卷首填写本班名单中的姓名和数字学号。上传整页照片后，两项都匹配的照片会自动归组，其余照片可在下方确认。</p>
        <div class="tools-row">${paperFormLink(icon)}
          ${button('复制卷首格式', 'batch-copy-header', 'clipboard', 'ghost')}</div></div>
      <input id="batch-paper-file" type="file" multiple hidden accept="image/*,.png,.heic,.heif">
      <div class="drop-area"><div class="tools-row">
        ${button('选择批改卷照片', 'batch-choose', 'upload', 'primary', roster.length ? disabled : 'disabled')}
      </div></div>
      ${!roster.length ? '<p class="notice">请先到「班级名单」导入本班学生。</p>' : ''}
      ${batch.processing ? `<p class="notice" role="status">${escape(batch.processing)}</p>` : ''}
    </section>
    ${pending.length ? `<section class="panel"><div class="panel-head"><div><h2>待人工确认</h2>
      <p class="panel-caption">${pending.length} 张照片 · 可看原图后从本班名单选择学生</p></div></div>
      ${pending.map(entryRow).join('')}</section>` : ''}
    ${groups.length ? `<section class="panel"><div class="panel-head"><div><h2>已按学生归组</h2>
      <p class="panel-caption">${groups.length} 名学生 · 进入原有错题核对后归档</p></div></div>
      ${groups.map(({student, entries}) => {
        const saved = archived.has(student.id);
        const rule = entries.length > MAX_PAPER_PAGES ? `同一学生最多保留 ${MAX_PAPER_PAGES} 张照片` : '';
        const reportedPages = new Set(entries.map(entry => entry.templatePage).filter(Boolean));
        const missing = doc.page_count > 1 && reportedPages.size < doc.page_count;
        return `<details class="panel batch-group"><summary>${escape(student.number)} · ${escape(student.name)} · ${entries.length} 张
          ${saved ? ' · 已有归档' : missing ? ' · 请核对页数或配对' : ''}</summary>
          <div class="tools-row">${button('核对错题并归档', 'batch-review', 'check', 'primary',
            `data-student="${student.id}" ${saved || rule ? 'disabled' : disabled}`)}</div>
          ${rule ? `<p class="notice">${rule}</p>` : ''}
          ${saved ? '<p class="notice">这名学生已有归档，请检查新照片是否传重，或修正学生归属。</p>' : ''}
          ${entries.map(entryRow).join('')}</details>`;
      }).join('')}</section>` : ''}</div>`;
}
