export function todayLocal() {
  const today = new Date();
  return [today.getFullYear(), today.getMonth() + 1, today.getDate()]
    .map(value => String(value).padStart(2, '0')).join('-');
}

export function isPaperSource(source) {
  return source === 'homework' || source === 'exam';
}

export function familyForm(draft, escape, button) {
  return `<div class="field">
    <label class="panel-label" for="family-input">家庭情况主题词</label>
    <div class="inline-field"><input id="family-input" maxlength="160" value="${escape(draft.familyInput)}"
      placeholder="例如 父母外出务工、单亲家庭">${button('添加主题词', 'add-tags', 'plus')}</div>
    ${tagList(draft.familyTags, escape, true)}
  </div>
  <div class="field"><label class="panel-label" for="family-description">从描述提取主题词（选填）</label>
    <textarea id="family-description" maxlength="240" placeholder="例如 爸爸在外地务工，平时由奶奶照顾">${escape(draft.familyText)}</textarea>
    <div class="tools-row">${button(draft.extracting ? '正在提取…' : '提取主题词', 'extract-tags', 'spark', 'secondary',
      draft.extracting ? 'disabled' : '')}</div>
    ${draft.familyMessage ? `<p class="notice" role="status">${escape(draft.familyMessage)}</p>` : ''}
  </div>`;
}

export function classroomForm(draft, subjects, ui) {
  const {escape, select, option} = ui;
  return `<div class="inline-field lesson-fields">
    <div class="field"><label class="panel-label" for="lesson-date">发生日期</label>
      <input type="date" id="lesson-date" max="${todayLocal()}" value="${escape(draft.lessonDate)}" required></div>
    <div class="field"><label class="panel-label" for="lesson-subject">课节</label>
      ${select('lesson-subject', '课节', option('', '请选择课节', !draft.subject) +
        subjects.map(value => option(value, value, value === draft.subject)).join(''))}</div>
  </div>
  <div class="field"><label class="panel-label" for="lesson-teacher">任课老师</label>
    <input id="lesson-teacher" maxlength="32" value="${escape(draft.teacher)}" placeholder="填写任课老师姓名"></div>
  <div class="field"><label class="panel-label" for="lesson-note">课堂评价或观察</label>
    <textarea id="lesson-note" maxlength="1600" placeholder="例如 主动举手回答两次；体育课跑步时摔倒，老师已协助处理。">${escape(draft.observation)}</textarea></div>`;
}

export function tagList(tags, escape, editable = false) {
  if (!tags?.length) return '';
  return `<div class="dialog-topics" aria-label="家庭情况主题词">${tags.map((tag, i) => `
    <span class="chip">${escape(tag)}${editable ? `<button class="tag-remove" type="button" data-action="remove-tag"
      data-index="${i}" aria-label="移除 ${escape(tag)}">×</button>` : ''}</span>`).join('')}</div>`;
}
