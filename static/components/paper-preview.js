const MAX_EDGE = 2200;
export const MAX_ORIGINAL_BYTES = 35 * 1024 * 1024;
export const MAX_PAPER_PAGES = 12;

export function emptyPaperPage() {
  return {photo: null, name: '', questions: [], rows: [], message: '', scanned: false, showAll: false,
    templatePage: null, manualPage: null};
}

export function pagedDraft(fields) {
  const draft = {...fields, pages: [emptyPaperPage()], activePage: 0, drawing: false};
  Object.defineProperty(draft, 'page', {get: () => draft.pages[draft.activePage]});
  for (const field of ['photo', 'questions', 'rows', 'message', 'scanned', 'showAll']) {
    Object.defineProperty(draft, field, {get: () => draft.page[field], set: value => { draft.page[field] = value; }});
  }
  return draft;
}

export function pageTabs(count, selected, action, label, disabled = '') {
  if (count < 2) return '';
  return `<div class="paper-page-tabs" role="group" aria-label="${label}">${Array.from({length: count}, (_, index) =>
    `<button type="button" class="button secondary" data-action="${action}" data-index="${index}"
    aria-pressed="${index === selected}" ${disabled}>第 ${index + 1} 张</button>`).join('')}</div>`;
}

export function appendPhoto(draft, photo, name) {
  if (draft.photo) {
    draft.activePage = draft.pages.length;
    draft.pages.push(emptyPaperPage());
  }
  Object.assign(draft.page, {photo, name});
  return draft.page;
}

async function imageFrom(blob) {
  const url = URL.createObjectURL(blob);
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

function draw(image, turns = 0, mime = 'image/jpeg') {
  const scale = Math.min(1, MAX_EDGE / Math.max(image.naturalWidth, image.naturalHeight));
  const width = Math.max(1, Math.round(image.naturalWidth * scale));
  const height = Math.max(1, Math.round(image.naturalHeight * scale));
  const canvas = document.createElement('canvas');
  canvas.width = turns ? height : width;
  canvas.height = turns ? width : height;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.rotate(turns * Math.PI / 2);
  ctx.drawImage(image, -width / 2, -height / 2, width, height);
  const url = canvas.toDataURL(mime, .9);
  return {base64: url.split(',')[1], mime, previewReady: true};
}

export async function preparePhoto(file) {
  const image = await imageFrom(file);
  const usePng = file.type === 'image/png' && file.size < 2_000_000
    && Math.max(image.naturalWidth, image.naturalHeight) <= MAX_EDGE;
  return draw(image, 0, usePng ? 'image/png' : 'image/jpeg');
}

export async function rotatePhoto(photo, direction) {
  const response = await fetch(`data:${photo.mime};base64,${photo.base64}`);
  return draw(await imageFrom(await response.blob()), direction, photo.mime === 'image/png' ? photo.mime : 'image/jpeg');
}

export function rotateBox(box, direction) {
  if (!box) return null;
  const {x, y, w, h} = box;
  return direction === 1
    ? {x: Math.max(0, 1 - y - h), y: x, w: h, h: w}
    : {x: y, y: Math.max(0, 1 - x - w), w: h, h: w};
}
