/* Админка: «Настройки клуба» — уровни, бонусы, день рождения, челленджи, акции, меню, ручные бонусы.
   Всё сохраняется на сервере (/admin/settings, /admin/challenges) и сразу действует для всех клиентов. */
(function () {
  'use strict';
  const { api, fmt, esc, toast, modal } = Staff;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  let S = null, CH = [];                       // настройки и челленджи с сервера
  let shell = null;

  const KINDS = { visits: 'Количество покупок', spend: 'Сумма покупок, ₸', both_brands: 'Купить в обоих брендах' };
  const COLORS = ['linear-gradient(135deg,#12A89D,#0B7F77)', 'linear-gradient(135deg,#12A89D,#1E3FB4)',
    'linear-gradient(135deg,#F2A23A,#E8870E)', 'linear-gradient(135deg,#E5484D,#B4237A)', 'linear-gradient(135deg,#7B5CF5,#4A2FC1)'];
  const inp = (id, value, type = 'text', extra = '') =>
    `<input class="mini" id="${id}" type="${type}" value="${esc(value)}" ${extra}>`;
  const lbl = t => `<label class="lbl">${t}</label>`;
  const num = id => Number(($('#' + id) || {}).value);
  const val = id => (($('#' + id) || {}).value || '').trim();
  const day = iso => iso.split('-').reverse().join('.');
  const saveBtn = fn => `<button class="btn main" style="margin-top:16px" onclick="${fn}">Сохранить</button>
    <button class="btn ghost" onclick="Staff.close()">Отмена</button>`;
  const err = t => `<p id="setErr" style="color:var(--bad);font-weight:700;margin-top:10px">${t || ''}</p>`;
  const showErr = e => { const el = $('#setErr'); if (el) el.textContent = e.message; else toast(e.message); };

  async function load() { [S, CH] = await Promise.all([api('/admin/settings'), api('/admin/challenges')]); }

  function status(ch) {
    const t = new Date().toISOString().slice(0, 10);
    if (!ch.active) return ['выключен', 'var(--muted)'];
    if (ch.starts_on > t) return ['скоро', 'var(--hot)'];
    if (ch.ends_on < t) return ['закончился', 'var(--muted)'];
    return ['идёт', 'var(--ok)'];
  }

  function view() {
    const b = S.birthday;
    const card = (title, body, btn) => `<div class="card" style="margin-top:12px"><div style="display:flex;justify-content:space-between;align-items:center;gap:8px">
      <b style="font-size:17px">${title}</b>${btn}</div>${body}</div>`;
    const edit = fn => `<button class="chipbtn" onclick="${fn}">Изменить</button>`;
    shell(`
      <p class="muted small" style="margin:2px 4px 0">Изменения сразу действуют для всех клиентов: в приложении и при начислениях на кассе.</p>
      ${card('Уровни и кэшбэк', `<div class="list">${S.levels.map(l => `<div class="r"><img src="img/pets/${l.n}.webp" alt="" style="width:44px;height:44px;flex:none">
          <div class="grow">${l.n}. ${esc(l.name)}
          <div class="w">от ${fmt(l.from)} ₸ · подарок: ${l.gift.e} ${esc(l.gift.title)}</div></div><b>${l.cb}%</b></div>`).join('')}</div>`, edit('AdmSet.levels()'))}
      ${card('Бонусы', `<div class="list"><div class="r"><div class="grow">За заполненный профиль</div><b>${fmt(S.welcome_bonus)}</b></div>
          <div class="r"><div class="grow">За друга<div class="w">после его первой покупки</div></div><b>${fmt(S.referral_bonus)}</b></div></div>`, edit('AdmSet.bonuses()'))}
      ${card('Неделя дня рождения', `<p class="muted small" style="margin-top:8px">${b.enabled
          ? `Кэшбэк ${b.cashback}% за ${b.days} дн. до и после дня рождения клиента (если он выше кэшбэка уровня). Начисляется автоматически.`
          : 'Выключено.'}</p>`, edit('AdmSet.birthday()'))}
      ${card('Челленджи', `<div class="list">${CH.length ? CH.map(ch => { const [st, color] = status(ch); return `<div class="r tappable" onclick="AdmSet.challenge(${ch.id})">
          <div class="grow">${ch.emoji} ${esc(ch.title)}<div class="w">${day(ch.starts_on)} — ${day(ch.ends_on)} · выполнили ${fmt(ch.completed)} ·
          награда ${ch.reward_bonus ? '+' + fmt(ch.reward_bonus) : esc(ch.reward_text)}</div></div><b style="color:${color};font-size:13px">${st}</b></div>`; }).join('')
          : '<p class="muted small">Челленджей пока нет — клиенты не видят этот раздел.</p>'}</div>`, `<button class="chipbtn" onclick="AdmSet.challenge()">+ Новый</button>`)}
      ${card('Акции (объявления)', `<div class="list">${S.promos.length ? S.promos.map((p, i) => `<div class="r tappable" onclick="AdmSet.promo(${i})">
          <div class="grow">${p.emoji} ${esc(p.title)}<div class="w">${esc(p.text)}</div></div><div class="go">›</div></div>`).join('')
          : '<p class="muted small">Нет объявлений. Неделя дня рождения показывается клиентам автоматически.</p>'}</div>
          <p class="muted small" style="margin-top:6px">Только текст на главном экране — бонусы по нему не начисляются.</p>`, `<button class="chipbtn" onclick="AdmSet.promo(-1)">+ Новая</button>`)}
      ${card('Меню', `<p class="muted small" style="margin-top:8px">${S.menu ? 'Меню редактируется здесь.' : 'Сейчас показывается меню из приложения. После первого сохранения оно будет храниться здесь.'}</p>
          <div style="display:flex;gap:8px;margin-top:10px"><button class="btn ghost" style="margin:0" onclick="AdmSet.menu('wd')">WeDrink</button>
          <button class="btn ghost" style="margin:0" onclick="AdmSet.menu('db')">DearBox</button></div>`, '')}
      ${card('Журнал действий', '<p class="muted small" style="margin-top:8px">Кто и когда начислял, делал возвраты, выдавал подарки и менял настройки.</p>', `<button class="chipbtn" onclick="AdmSet.log()">Открыть</button>`)}
      <div style="height:10px"></div>`);
  }
  const ACTIONS = { purchase: '🧾 Покупка', refund: '↩️ Возврат', gift_redeem: '🎁 Выдан подарок', chat_reply: '💬 Ответ клиенту',
    settings: '⚙️ Настройки', challenge_create: '🏆 Новый челлендж', challenge_update: '🏆 Изменён челлендж',
    challenge_delete: '🏆 Удалён челлендж', manual_bonus: '✍️ Бонусы вручную' };
  function logLine(r) {
    const d = r.details || {}, who = r.role === 'owner' ? 'владелец' : 'касса';
    const what = r.action === 'purchase' ? `чек ${esc(d.check)} · ${fmt(d.total)} ₸${d.bonus_used ? ' · −' + fmt(d.bonus_used) + ' б.' : ''} · +${fmt(d.cashback)} б.`
      : r.action === 'refund' ? `чек ${esc(d.check)} · ${fmt(d.total)} ₸`
      : r.action === 'gift_redeem' ? esc(d.title)
      : r.action === 'manual_bonus' ? `${d.amount > 0 ? '+' : ''}${fmt(d.amount)} · ${esc(d.reason)}`
      : r.action === 'settings' ? esc((d.keys || []).join(', '))
      : esc(d.title || '');
    return `<div class="r"><div class="grow">${ACTIONS[r.action] || esc(r.action)}<div class="w">${Staff.when(r.at)} · ${who}${what ? ' · ' + what : ''}</div></div></div>`;
  }

  window.AdmSettings = {
    async render(sh) { shell = sh; await load(); view(); },
    // Ручное начисление/списание из карточки клиента
    bonus(phone, name) {
      modal(`<h3>Бонусы клиенту</h3><p>${esc(decodeURIComponent(name))}</p>
        ${lbl('Сколько бонусов (минус — списать)')}${inp('bAmt', '', 'number', 'placeholder="например, 300 или -200"')}
        ${lbl('Причина — клиент увидит её в истории и в Telegram')}${inp('bWhy', '', 'text', 'maxlength="200" placeholder="например, извинение за ожидание"')}
        ${err()}${saveBtn(`AdmSet.saveBonus('${phone}')`)}`);
    },
  };

  window.AdmSet = {
    levels() {
      modal(`<h3>Уровни и кэшбэк</h3><p>Ровно 5 уровней: под них нарисованы персонажи. Порог — сумма всех покупок клиента. Уровень не понижается.
        Картинки персонажей постоянные; значок-эмодзи нужен только для текстов — сообщений в Telegram и push.</p>
        ${S.levels.map((l, i) => `<div class="card" style="margin-top:10px;padding:12px">
          <div style="display:flex;align-items:center;gap:10px"><img src="img/pets/${l.n}.webp" alt="" style="width:64px;height:64px"><b>Уровень ${l.n}</b></div>
          <div class="grid2" style="grid-template-columns:1fr 110px">${'<div>' + lbl('Имя персонажа') + inp('lN' + i, l.name) + '</div><div>' + lbl('Значок в сообщениях') + inp('lE' + i, l.e) + '</div>'}
          ${'<div>' + lbl('Порог, ₸') + inp('lF' + i, l.from, 'number', i === 0 ? 'disabled' : '') + '</div><div>' + lbl('Кэшбэк, %') + inp('lC' + i, l.cb, 'number') + '</div>'}</div>
          ${lbl('Подарок в сундуке')}${inp('lG' + i, l.gift.title)}
          <div class="grid2"><div>${lbl('Где выдают')}${inp('lB' + i, l.gift.brand)}</div><div>${lbl('Эмодзи подарка')}${inp('lGE' + i, l.gift.e)}</div></div></div>`).join('')}
        ${err()}${saveBtn('AdmSet.saveLevels()')}`);
    },
    async saveLevels() {
      const levels = S.levels.map((l, i) => ({ n: i + 1, name: val('lN' + i), e: val('lE' + i), from: i === 0 ? 0 : num('lF' + i), cb: num('lC' + i),
        gift: { title: val('lG' + i), brand: val('lB' + i), e: val('lGE' + i) } }));
      await save({ levels });
    },
    bonuses() {
      modal(`<h3>Бонусы</h3>${lbl('За заполненный профиль (один раз)')}${inp('wB', S.welcome_bonus, 'number')}
        ${lbl('Пригласившему — после первой покупки друга')}${inp('rB', S.referral_bonus, 'number')}${err()}${saveBtn('AdmSet.saveBonuses()')}`);
    },
    async saveBonuses() { await save({ welcome_bonus: num('wB'), referral_bonus: num('rB') }); },
    birthday() {
      const b = S.birthday;
      modal(`<h3>Неделя дня рождения</h3><p>Клиенту с днём рождения в профиле кэшбэк повышается автоматически.</p>
        <div class="r" style="display:flex;justify-content:space-between;align-items:center;margin-top:14px"><b>Включено</b>
          <button class="switch ${b.enabled ? 'on' : ''}" id="bdOn" onclick="this.classList.toggle('on')"></button></div>
        <div class="grid2"><div>${lbl('Кэшбэк, %')}${inp('bdC', b.cashback, 'number')}</div><div>${lbl('Дней до и после')}${inp('bdD', b.days, 'number')}</div></div>
        ${err()}${saveBtn('AdmSet.saveBirthday()')}`);
    },
    async saveBirthday() { await save({ birthday: { enabled: $('#bdOn').classList.contains('on'), cashback: num('bdC'), days: num('bdD') } }); },

    promo(i) {
      const p = S.promos[i] || { emoji: '📣', title: '', text: '' };
      modal(`<h3>${i >= 0 ? 'Акция' : 'Новая акция'}</h3>
        <div class="grid2" style="grid-template-columns:80px 1fr"><div>${lbl('Эмодзи')}${inp('pE', p.emoji)}</div><div>${lbl('Название')}${inp('pT', p.title, 'text', 'maxlength="60"')}</div></div>
        ${lbl('Описание')}<textarea class="mini" id="pX" maxlength="240" rows="3">${esc(p.text)}</textarea>
        ${err()}${saveBtn(`AdmSet.savePromo(${i})`)}
        ${i >= 0 ? `<button class="btn ghost" style="color:var(--bad)" onclick="AdmSet.deletePromo(${i})">Удалить</button>` : ''}`);
    },
    async savePromo(i) {
      const promos = S.promos.slice(), item = { emoji: val('pE'), title: val('pT'), text: val('pX') };
      if (i >= 0) promos[i] = item; else promos.push(item);
      await save({ promos });
    },
    async deletePromo(i) { if (!confirm('Удалить акцию?')) return; const promos = S.promos.slice(); promos.splice(i, 1); await save({ promos }); },

    challenge(id) {
      const t = new Date(), iso = d => d.toISOString().slice(0, 10);
      const ch = CH.find(c => c.id === id) || { title: '', emoji: '🔥', description: '', kind: 'visits', brand: '', goal: 3, reward_bonus: 300,
        reward_text: '', starts_on: iso(t), ends_on: iso(new Date(t.getTime() + 7 * 864e5)), color: COLORS[0], active: true };
      modal(`<h3>${id ? 'Челлендж' : 'Новый челлендж'}</h3>
        <p>Сервер сам считает покупки клиента за время челленджа и один раз начисляет награду. Возвраты в прогресс не идут.</p>
        <div class="grid2" style="grid-template-columns:80px 1fr"><div>${lbl('Эмодзи')}${inp('cE', ch.emoji)}</div><div>${lbl('Название')}${inp('cT', ch.title, 'text', 'maxlength="80"')}</div></div>
        ${lbl('Описание для клиента')}<textarea class="mini" id="cD" maxlength="300" rows="2">${esc(ch.description)}</textarea>
        ${lbl('Что нужно сделать')}<select class="mini" id="cK" onchange="AdmSet.kindChanged()">${Object.entries(KINDS).map(([k, t]) => `<option value="${k}" ${k === ch.kind ? 'selected' : ''}>${t}</option>`).join('')}</select>
        <div class="grid2"><div>${lbl('Цель')}${inp('cG', ch.goal, 'number')}</div>
          <div>${lbl('Бренд')}<select class="mini" id="cB">${[['', 'Любой'], ['wd', 'WeDrink'], ['db', 'DearBox']].map(([k, t]) => `<option value="${k}" ${k === ch.brand ? 'selected' : ''}>${t}</option>`).join('')}</select></div></div>
        <div class="grid2"><div>${lbl('Начало')}${inp('cS', ch.starts_on, 'date')}</div><div>${lbl('Конец (включительно)')}${inp('cF', ch.ends_on, 'date')}</div></div>
        <div class="grid2"><div>${lbl('Награда, бонусов')}${inp('cR', ch.reward_bonus, 'number')}</div><div>${lbl('или текст награды')}${inp('cRT', ch.reward_text, 'text', 'placeholder="Топпинг в подарок"')}</div></div>
        <p class="muted small" style="margin-top:6px">Текстовую награду (подарок) выдаёт кассир — клиент покажет выполненный челлендж в приложении.</p>
        ${lbl('Цвет карточки')}<div style="display:flex;gap:8px">${COLORS.map(c => `<button class="colorbtn ${c === ch.color ? 'on' : ''}" style="background:${c}" onclick="AdmSet.pickColor(this)" data-c="${c}"></button>`).join('')}</div>
        <div class="r" style="display:flex;justify-content:space-between;align-items:center;margin-top:14px"><b>Включён</b>
          <button class="switch ${ch.active ? 'on' : ''}" id="cOn" onclick="this.classList.toggle('on')"></button></div>
        ${err()}${saveBtn(`AdmSet.saveChallenge(${id || 0})`)}
        ${id ? `<button class="btn ghost" style="color:var(--bad)" onclick="AdmSet.deleteChallenge(${id})">Удалить</button>` : ''}`);
      AdmSet.kindChanged(true);
    },
    kindChanged(initial) {
      const both = val('cK') === 'both_brands';
      $('#cB').disabled = $('#cG').disabled = both;
      if (both) { $('#cG').value = 2; $('#cB').value = ''; } else if (!initial && val('cK') === 'spend' && num('cG') < 100) $('#cG').value = 10000;
    },
    pickColor(el) { $$('.colorbtn').forEach(b => b.classList.remove('on')); el.classList.add('on'); },
    async saveChallenge(id) {
      const color = ($('.colorbtn.on') || {}).dataset ? $('.colorbtn.on').dataset.c : COLORS[0];
      const body = { title: val('cT'), emoji: val('cE') || '🔥', description: val('cD'), kind: val('cK'), brand: val('cB'), goal: num('cG'),
        reward_bonus: num('cR') || 0, reward_text: val('cRT'), starts_on: val('cS'), ends_on: val('cF'), color, active: $('#cOn').classList.contains('on') };
      try { await api(id ? '/admin/challenges/' + id : '/admin/challenges', { method: id ? 'PUT' : 'POST', body }); Staff.close(); toast('Челлендж сохранён'); await AdmSettings.render(shell); }
      catch (e) { showErr(e); }
    },
    async deleteChallenge(id) {
      if (!confirm('Удалить челлендж?')) return;
      try { await api('/admin/challenges/' + id, { method: 'DELETE' }); Staff.close(); toast('Удалено'); await AdmSettings.render(shell); }
      catch (e) { showErr(e); }
    },

    // ---------- Меню ----------
    menu(brand) {
      const menu = S.menu || window.MENU;
      const cats = JSON.parse(JSON.stringify(menu[brand]));
      AdmSet._menu = { brand, base: JSON.parse(JSON.stringify(menu)) };
      modal(`<h3>Меню ${brand === 'wd' ? 'WeDrink' : 'DearBox'}</h3>
        <p>Отметка — короткое слово на карточке: «хит», «новинка» или «нет в наличии» (позиция станет серой).</p>
        <div id="menuEd">${cats.map(catBlock).join('')}</div>
        <button class="btn ghost" style="margin-top:12px" onclick="AdmSet.addCat()">+ Категория</button>
        ${err()}${saveBtn('AdmSet.saveMenu()')}`);
    },
    addCat() { $('#menuEd').insertAdjacentHTML('beforeend', catBlock(['Новая категория', []])); },
    addItem(btn) { btn.insertAdjacentHTML('beforebegin', itemRow(['', '', 0, '🥤', '#F3E3D3', false])); },
    async saveMenu() {
      const cats = $$('#menuEd .mcat').map(c => [c.querySelector('.mcatname').value.trim(), [...c.querySelectorAll('.mitem')].map(r => {
        const f = r.querySelectorAll('input');
        // поля по порядку: 0 эмодзи, 1 название, 2 цена, 3 отметка, 4 «от»
        return [f[1].value.trim(), f[3].value.trim(), Number(f[2].value) || 0, f[0].value.trim() || '🥤', r.dataset.bg || '#F3E3D3', f[4].checked];
      }).filter(i => i[0])]).filter(c => c[0]);
      const menu = AdmSet._menu.base; menu[AdmSet._menu.brand] = cats;
      await save({ menu });
    },
    async log() {
      try {
        const rows = await api('/admin/log?limit=300');
        modal(`<h3>Журнал действий</h3><div class="list">${rows.length ? rows.map(logLine).join('') : '<p>Пока пусто.</p>'}</div>
          <button class="btn ghost" style="margin-top:12px" onclick="Staff.close()">Закрыть</button>`);
      } catch (e) { toast(e.message); }
    },
    async saveBonus(phone) {
      try {
        const r = await api(`/admin/customers/${phone}/bonus`, { method: 'POST', body: { amount: num('bAmt'), reason: val('bWhy') } });
        Staff.close(); toast('Готово. Баланс клиента: ' + fmt(r.balance));
      } catch (e) { showErr(e); }
    },
  };

  function catBlock([name, items]) {
    return `<div class="card mcat" style="margin-top:10px;padding:12px">
      <div style="display:flex;gap:8px"><input class="mini mcatname" value="${esc(name)}" style="font-weight:800">
        <button class="chipbtn" onclick="if(confirm('Удалить категорию со всеми позициями?'))this.closest('.mcat').remove()">✕</button></div>
      ${items.map(itemRow).join('')}<button class="chipbtn" style="margin-top:8px" onclick="AdmSet.addItem(this)">+ Позиция</button></div>`;
  }
  function itemRow(i) {
    return `<div class="mitem" data-bg="${esc(i[4])}" style="display:grid;grid-template-columns:44px 1fr 84px 30px;gap:6px;margin-top:8px;align-items:center">
      <input class="mini" value="${esc(i[3])}" style="text-align:center;padding:10px 4px" title="Эмодзи">
      <input class="mini" value="${esc(i[0])}" placeholder="Название">
      <input class="mini" type="number" value="${i[2]}" placeholder="Цена">
      <button class="chipbtn" style="padding:6px" onclick="this.closest('.mitem').remove()">✕</button>
      <span></span><input class="mini" value="${esc(i[1])}" placeholder="Отметка (хит, новинка…)" style="font-size:13px">
      <label class="small muted" style="display:flex;gap:4px;align-items:center;grid-column:span 2"><input type="checkbox" ${i[5] ? 'checked' : ''}> цена «от»</label></div>`;
  }
  // Порядок полей в itemRow: эмодзи, название, цена, (кнопка), отметка, «от» — saveMenu читает их по номерам
  async function save(changes) {
    try { S = await api('/admin/settings', { method: 'PUT', body: changes }); Staff.close(); toast('Сохранено'); view(); }
    catch (e) { showErr(e); }
  }
})();
