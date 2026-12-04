export function numberLabel(value) {
  return /^[1-9][0-9]*$/.test(value) ? value : '待核对';
}

export function studentPicker(roster, active, escape, chevron) {
  const selected = roster.find(item => item.id === active);
  const label = selected ? numberLabel(selected.number) + ' · ' + selected.name : '选择学生';
  const entries = roster.map(item => {
    const text = numberLabel(item.number) + ' · ' + item.name;
    return `<button type="button" class="picker-option" data-action="pick-student" data-id="${item.id}"
      data-student-option data-search="${escape(text)}" aria-pressed="${item.id === active}">${escape(text)}</button>`;
  }).join('');
  return `<details class="student-picker" id="student-picker">
    <summary title="${escape(label)}"><span>${escape(label)}</span>${chevron}</summary>
    <div class="picker-menu">
      <label class="visually-hidden" for="student-search">搜索本班学生</label>
      <input type="search" id="student-search" placeholder="搜索姓名或学号" autocomplete="off">
      <p class="picker-count" id="student-picker-count">${roster.length} 名学生</p>
      <div class="picker-options" aria-label="学生列表">${entries}</div>
    </div>
  </details>`;
}

export function filterStudents(input) {
  const picker = input.closest('#student-picker');
  const query = input.value.trim().toLowerCase();
  let visible = 0;
  for (const row of picker.querySelectorAll('[data-student-option]')) {
    row.hidden = !row.dataset.search.toLowerCase().includes(query);
    if (!row.hidden) visible += 1;
  }
  picker.querySelector('#student-picker-count').textContent = visible ? `${visible} 名学生` : '没有匹配的学生';
}
