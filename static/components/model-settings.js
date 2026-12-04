export async function openModelSettings({api, dialog, showDialog, escape, select, option, onSave}) {
  const saved = await api('/api/model-settings');
  let provider = saved.active === 'custom' ? 'custom' : 'deepseek';
  const draft = {
    deepseek: {model: saved.deepseek.model, api_key: ''},
    custom: {...saved.custom, api_key: '', clear_key: false},
  };
  showDialog('API 设置', '分别保存 DeepSeek 与自定义接口。启用后用于学情分析；支持图片的模型也可用于试卷视觉复核。',
    '<div id="model-settings-form"></div>');
  const panel = dialog.querySelector('#model-settings-form');
  const ready = () => dialog.open && dialog.contains(panel);

  function setStatus(message, error = false) {
    if (!ready()) return;
    const status = panel.querySelector('[role="status"]');
    status.textContent = message;
    status.hidden = !message;
    status.classList.toggle('error', error);
  }

  function render() {
    const item = draft[provider];
    const custom = provider === 'custom';
    const configured = saved[provider].has_key;
    const models = saved.deepseek_models.map(model => option(model,
      model === 'deepseek-flash' ? `${model}（文字和图片）` : `${model}（文字）`, item.model === model)).join('');
    panel.innerHTML = `<form id="model-config-form" class="model-config" autocomplete="off">
      <label class="panel-label" for="model-provider">接口类型</label>
      ${select('model-provider', '接口类型', option('deepseek', 'DeepSeek', !custom) + option('custom', '自定义接口', custom))}
      ${custom ? `<div class="field"><label class="panel-label" for="model-address">API 地址</label>
        <input id="model-address" name="address" type="text" inputmode="url" maxlength="500" value="${escape(item.address)}" placeholder="https://你的服务地址/v1 或完整接口地址" required></div>
        <div class="field"><label class="panel-label" for="model-protocol">接口协议</label>
          ${select('model-protocol', '接口协议', option('chat', 'Chat Completions', item.protocol === 'chat')
            + option('responses', 'Responses', item.protocol === 'responses'))}</div>`
        : '<p class="panel-caption">官方地址 https://api.deepseek.com</p>'}
      <div class="field"><label class="panel-label" for="model-name">模型名称</label>
        ${custom ? `<input id="model-name" name="model" maxlength="150" value="${escape(item.model)}" placeholder="填接口文档上的模型名" required>`
         : select('model-name', '模型名称', models)}</div>
      <div class="field"><label class="panel-label" for="model-key">API 密钥</label>
        <input id="model-key" name="api_key" type="password" maxlength="500"
          placeholder="${configured ? '已保存密钥，留空继续使用' : custom ? '免密接口可留空' : '填写 DeepSeek API 密钥'}">
      </div>
      ${custom ? `<label class="model-checkbox"><input type="checkbox" id="model-vision" ${item.vision ? 'checked' : ''}>
        此模型支持图片及 JSON Schema 结构化输出</label>
        ${configured ? `<label class="model-checkbox"><input type="checkbox" id="model-clear-key" ${item.clear_key ? 'checked' : ''}>清除已保存的自定义密钥</label>` : ''}` : ''}
      <p class="panel-caption model-state">当前启用 ${escape({deepseek:'DeepSeek',custom:'自定义接口',local:'本机'}[saved.active] || '本机')}</p>
      <div class="tools-row">
        <button type="button" class="button secondary" id="model-test">测试连接</button>
        <button type="submit" class="button primary">保存并启用</button>
        ${saved.active !== 'local' ? '<button type="button" class="button ghost" id="model-local">切回本机</button>' : ''}
      </div>
      <p class="notice" role="status" hidden></p>
    </form>`;
    const form = panel.querySelector('form');
    form.querySelector('#model-key').value = item.api_key;
    form.addEventListener('submit', event => { event.preventDefault(); send('save'); });
    form.addEventListener('input', event => {
      const {id, value, checked} = event.target;
      const fields = {'model-name': 'model', 'model-address': 'address', 'model-key': 'api_key',
        'model-protocol': 'protocol', 'model-vision': 'vision', 'model-clear-key': 'clear_key'};
      if (fields[id]) draft[provider][fields[id]] = event.target.type === 'checkbox' ? checked : value;
    });
    form.querySelector('#model-provider').addEventListener('change', event => {
      provider = event.target.value;
      render();
      panel.querySelector('#model-provider').focus();
    });
    form.querySelector('#model-test').addEventListener('click', () => {
      if (form.reportValidity()) send('test');
    });
    form.querySelector('#model-local')?.addEventListener('click', () => send('local'));
  }

  async function send(action) {
    for (const control of panel.querySelectorAll('button, input, select')) control.disabled = true;
    setStatus(action === 'test' ? '正在发送一条连接测试消息…' : '正在保存…');
    const payload = action === 'local' ? {provider: 'local'} : {provider, ...draft[provider]};
    try {
      if (action === 'test') {
        const result = await api('/api/model-settings/test', payload);
        setStatus(result.message);
      } else {
        const result = await api('/api/model-settings', payload);
        if (ready()) dialog.close();
        await onSave(result);
      }
    } catch (error) {
      setStatus(error.message, true);
    } finally {
      if (ready()) for (const control of panel.querySelectorAll('button, input, select')) control.disabled = false;
    }
  }

  dialog.addEventListener('close', () => {
    for (const item of Object.values(draft)) item.api_key = '';
    panel.replaceChildren();
  }, {once: true});
  render();
}
