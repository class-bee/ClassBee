const labels = {text: '文字题', picture: '图形题', sequence: '数列或方格题', mixed: '图文混合题'};
const images = new WeakMap();

function cropCanvas(box, label, escape) {
  if (!box) return '';
  return `<canvas class="question-crop" role="img" aria-label="${escape(label)}"
    data-crop="${[box.x, box.y, box.w, box.h].join(',')}"></canvas>`;
}

export async function renderQuestionCrops(root, photo) {
  if (!photo?.previewReady) return;
  const canvases = [...root.querySelectorAll('[data-crop]')];
  if (!canvases.length) return;
  if (!images.has(photo)) {
    const image = new Image();
    image.src = `data:${photo.mime};base64,${photo.base64}`;
    images.set(photo, image.decode().then(() => image));
  }
  try {
    const image = await images.get(photo);
    for (const canvas of canvases) {
      if (!canvas.isConnected) continue;
      const [x, y, w, h] = canvas.dataset.crop.split(',').map(Number);
      const width = image.naturalWidth, height = image.naturalHeight;
      const scale = Math.min(1, 850 / (width * w), 620 / (height * h));
      canvas.width = Math.max(1, Math.round(width * w * scale));
      canvas.height = Math.max(1, Math.round(height * h * scale));
      canvas.getContext('2d').drawImage(image, x * width, y * height, w * width, h * height,
        0, 0, canvas.width, canvas.height);
    }
  } catch {
    for (const canvas of canvases) canvas.hidden = true;
  }
}

export function questionLabel(question) {
  if (question.number === question.section) return question.number;
  const number = question.number_end ? `${question.number}–${question.number_end}` : question.number;
  return question.section ? `${question.section}-${number}` : question.number_end ? number : `第 ${number} 题`;
}

export function questionPhoto(docId, question, escape) {
  if (!docId || !question?.box) return '';
  return `<img class="question-crop" loading="lazy" alt="${escape(questionLabel(question))}原题截图"
    src="/api/question-photo/${encodeURIComponent(docId)}/${encodeURIComponent(question.id)}">`;
}

export function figureData(question, escape) {
  const description = question.visual_description;
  const parts = (question.parts || question.visual_parts || []).filter(part => part.content);
  if (!description && !parts.length) return '';
  return `<div class="figure-data">${description ? `<p>${escape(description)}</p>` : ''}
    ${parts.length ? `<ul>${parts.map(part => `<li>${escape(part.label)} · ${escape(part.content)}</li>`).join('')}</ul>` : ''}</div>`;
}

export function figureEditor(question, index, draft, ui) {
  const {escape, button} = ui;
  const kind = question.visual_type || 'text';
  const disabled = draft.busy ? 'disabled' : '';
  const canDraw = draft.photo?.previewReady ? disabled : 'disabled';
  const attributes = `data-index="${index}" ${canDraw}`;
  const id = `figure-${index}`;
  return `<div class="figure-editor">
    <label class="question-field">题型
      <select class="select" data-template-row="${index}" data-template-field="visual_type" ${disabled}>
        ${Object.entries(labels).map(([value, text]) => `<option value="${value}" ${value === kind ? 'selected' : ''}>${text}</option>`).join('')}
      </select></label>
    <div class="tools-row">
      ${button('重框整题', 'reframe-question', 'scan', 'secondary', attributes)}
      ${ui.vision && question.box ? button('识别题图与知识点', 'inspect-figure', 'spark', 'secondary', attributes) : ''}
    </div>
    ${question.box ? `<details class="figure-preview" ${kind === 'text' ? '' : 'open'}>
      <summary>原题截图</summary>${cropCanvas(question.box, `${questionLabel(question)}原题截图`, escape)}
      </details>` : ''}
    ${kind !== 'text' ? `<label class="question-field" for="${id}">图形或方格内容
      <textarea id="${id}" maxlength="1200" data-template-row="${index}" data-template-field="visual_description"
        placeholder="填写可见的图中条件。方格可用 □ 表示空格，用 ? 表示待核对的数字。">${escape(question.visual_description)}</textarea>
      </label>
      ${question.visual_description?.includes('?') ? '<p class="panel-caption">有数字待核对。请对照原图修正。</p>' : ''}
    ` : ''}
  </div>`;
}
