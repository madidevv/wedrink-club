/* Касса клуба: найти клиента по QR или телефону → начислить/списать по чеку, выдать подарок, сделать возврат. */
(function () {
  'use strict';
  const { api, fmt, esc, when, toast, modal, close, store } = Staff;
  const $ = s => document.querySelector(s);
  const app = $('#app');
  let brand = store.get('club:brand') || 'wd';
  let client = null;          // карточка найденного клиента

  if (!Staff.key()) { app.innerHTML = Staff.loginView('Касса клуба', 'cashier'); return; }

  function shell(body) {
    app.innerHTML = `
      <div class="bar"><h1 style="padding-left:6px">🧾 Касса клуба</h1>
        <button class="icon-btn" onclick="K.recent()" title="Последние покупки">🕘</button>
        <button class="icon-btn" onclick="Staff.logout()" title="Выйти">⎋</button></div>
      <div class="pad">
        <div class="tabs"><button class="wd ${brand === 'wd' ? 'on' : ''}" onclick="K.brand('wd')">WeDrink</button>
          <button class="db ${brand === 'db' ? 'on' : ''}" onclick="K.brand('db')">DearBox</button></div>
        ${body}
      </div>`;
  }

  function home() {
    client = null;
    shell(`
      <button class="btn brand" style="margin-top:16px;padding:22px;font-size:18px" onclick="K.scan()">📷 Сканировать QR клиента</button>
      <div class="field"><label>или код клиента / номер телефона</label>
        <div style="display:flex;gap:8px"><input class="input" id="who" placeholder="C12345678 или 701 234 56 78" onkeydown="if(event.key==='Enter')K.find()">
        <button class="btn main" style="width:auto;padding:0 18px" onclick="K.find()">Найти</button></div></div>
      <div class="error" id="err"></div>
      <div class="card" style="margin-top:16px">
        <b>Подарок клиента</b><p class="muted small" style="margin-top:4px">Клиент открывает «Мои подарки» и показывает QR подарка — сканируйте его той же кнопкой.</p>
        <div style="display:flex;gap:8px;margin-top:10px"><input class="input" id="giftCode" placeholder="GF123456" style="font-size:16px">
        <button class="btn ghost" style="width:auto;padding:0 16px" onclick="K.gift($('#giftCode').value)">Выдать</button></div>
      </div>`);
  }

  // Сканер QR печатает как клавиатура. Если на мониторе включена русская раскладка,
  // код C12345678 приходит как «С12345678», а GF123456 — как «ПА123456». Возвращаем латиницу.
  const RU = 'йцукенгшщзхъфывапролджэячсмитьбю', EN = "qwertyuiop[]asdfghjkl;'zxcvbnm,.";
  function latin(s) {
    if (!/[а-яё]/i.test(s)) return s;
    return [...s].map(ch => { const i = RU.indexOf(ch.toLowerCase()); return i < 0 ? ch : EN[i]; }).join('').toUpperCase();
  }

  async function find(who) {
    who = latin((who || '').trim());
    if (!who) return;
    if (/^GF/i.test(who)) return K.gift(who);                  // отсканировали подарок
    try { client = await api('/admin/customers/' + encodeURIComponent(who)); client.lookup = who; showClient(); }
    catch (e) { const err = $('#err'); if (err) err.textContent = e.message; else toast(e.message); }
  }

  function showClient() {
    const c = client;
    shell(`
      <div class="card next" style="margin-top:16px">
        <div class="chest pet-box"><img src="${esc(Staff.pet(c.level))}" alt=""></div>
        <div class="grow"><b>${esc(c.name || 'Клиент клуба')}</b><p>${esc(c.phone)} · уровень ${c.level.n} · кэшбэк <b style="color:var(--wd)">${c.cashback}%</b></p></div>
      </div>
      <div class="card" style="margin-top:10px;text-align:center"><div class="muted small">Бонусы на балансе</div>
        <div style="font-size:36px;font-weight:900;margin-top:4px">${fmt(c.balance)}</div></div>
      ${c.gifts && c.gifts.length ? `<div class="card" style="margin-top:10px"><b>🎁 Активные подарки</b>${c.gifts.map(g => `
        <div class="r" style="display:flex;align-items:center;gap:10px;margin-top:10px"><span style="font-size:26px">${esc(g.emoji)}</span>
          <div class="grow">${esc(g.title)}<div class="muted small">${esc(g.brand)} · до ${g.valid_until.split('-').reverse().join('.')}</div></div>
          ${g.code ? `<button class="btn ghost" style="width:auto;padding:8px 12px;font-size:14px" onclick="K.gift('${Staff.arg(g.code)}')">Выдать</button>` : ''}</div>`).join('')}
        ${c.by_qr ? '' : '<p class="muted small" style="margin-top:8px">Выдать подарок — по QR подарка из приложения клиента.</p>'}</div>` : ''}

      <h2>Покупка в ${brand === 'wd' ? 'WeDrink' : 'DearBox'}</h2>
      <div class="card">
        <div class="field" style="margin-top:0"><label>Номер чека</label><input class="input" id="check" placeholder="как на чеке кассы" autocomplete="off"></div>
        <div class="field"><label>Сумма чека, ₸</label><input class="input" id="total" inputmode="numeric" placeholder="0" oninput="K.preview()"></div>
        ${c.by_qr ? `<div class="field"><label>Списать бонусами</label>
          <div style="display:flex;gap:8px"><input class="input" id="bonus" inputmode="numeric" value="0" oninput="K.preview()">
          <button class="btn ghost" style="width:auto;padding:0 14px;font-size:14px" onclick="K.maxBonus()">Максимум</button></div></div>`
        : `<div class="bonus-note" style="background:#FFF6DA;margin-top:14px">Клиент найден по номеру: бонусы можно только начислить.
          Чтобы оплатить бонусами, отсканируйте QR из приложения клиента.</div>`}
        <div class="bonus-note" id="pv" style="background:#E3F5F2">Введите сумму чека</div>
        <div class="error" id="err"></div>
        <button class="btn main" style="margin-top:8px" onclick="K.submit()">Провести</button>
      </div>
      <button class="btn ghost" style="margin-top:12px" onclick="K.home()">Другой клиент</button>
      <div style="height:20px"></div>`);
  }

  const num = id => { const el = $(id); return el ? Math.max(0, parseInt((el.value || '').replace(/\D/g, ''), 10) || 0) : 0; };

  window.K = {
    home, find: () => find($('#who').value),
    brand(b) { brand = b; store.set('club:brand', b); client ? showClient() : home(); },
    scan() { Staff.scan(text => find(text)); },
    preview() {
      const total = num('#total'), bonus = num('#bonus'), pv = $('#pv');
      if (!total) { pv.textContent = 'Введите сумму чека'; return; }
      if (bonus > total) { pv.textContent = '⚠️ Бонусов больше, чем сумма чека'; return; }
      if (bonus > client.balance) { pv.textContent = `⚠️ На балансе только ${fmt(client.balance)} бонусов`; return; }
      const money = total - bonus;
      pv.innerHTML = `К оплате деньгами: <b>${fmt(money)} ₸</b><br>Начислится ≈ <b>${fmt(Math.floor(money * client.cashback / 100))}</b> бонусов (${client.cashback}%)`;
    },
    maxBonus() { $('#bonus').value = Math.min(client.balance, num('#total')); K.preview(); },
    async submit() {
      const check = $('#check').value.trim(), total = num('#total'), bonus = num('#bonus');
      const err = $('#err'); err.textContent = '';
      if (!check) { err.textContent = 'Введите номер чека — так один чек не начислится дважды'; return; }
      if (!total) { err.textContent = 'Введите сумму чека'; return; }
      try {
        // По QR — код клиента; по телефону — тот номер, что ввёл кассир (сервер не даст списать по нему бонусы)
        const who = client.by_qr ? client.client_code : client.lookup;
        const r = await api('/admin/purchases', { method: 'POST', body: { client: who, brand, check_no: check, total, bonus_used: client.by_qr ? bonus : 0 } });
        modal(`<div style="text-align:center"><div style="font-size:64px">✅</div><h3>Проведено</h3>
          <p>Чек ${esc(check)} · ${fmt(total)} ₸${bonus ? ` · списано ${fmt(bonus)} бонусов` : ''}</p>
          <div class="gift-box" style="background:#E3F5F2">Начислено <b>+${fmt(r.cashback)}</b> бонусов (${r.rate}%)<br>Баланс клиента: <b>${fmt(r.balance)}</b></div>
          <button class="btn main" style="margin-top:16px" onclick="Staff.close();K.home()">Следующий клиент</button></div>`);
      } catch (e) { err.textContent = e.message; }
    },
    async gift(code) {
      code = latin((code || '').trim()).toUpperCase();
      if (!code) { toast('Введите или отсканируйте код подарка'); return; }
      if (!confirm(`Выдать подарок ${code}?`)) return;
      try {
        const g = await api('/admin/gifts/redeem', { method: 'POST', body: { code } });
        modal(`<div style="text-align:center"><div style="font-size:64px">${esc(g.emoji)}</div><h3>Выдайте: ${esc(g.title)}</h3>
          <p>${esc(g.brand)} · подарок отмечен как полученный</p>
          <button class="btn main" style="margin-top:16px" onclick="Staff.close();${client ? 'K.find2()' : 'K.home()'}">Готово</button></div>`);
      } catch (e) { toast(e.message); }
    },
    find2() { find(client.client_code); },
    async recent() {
      let rows;
      try { rows = await api('/admin/purchases?limit=30'); } catch (e) { toast(e.message); return; }
      modal(`<h3>Последние покупки</h3><div class="list" style="margin-top:8px">${rows.length ? rows.map(p => `
        <div class="r"><div class="grow"><span class="brand-dot" style="background:${p.brand === 'wd' ? 'var(--wd)' : 'var(--db)'}"></span>${esc(p.customer.name || p.customer.phone)}
          <div class="w">${when(p.at)} · чек ${esc(p.check_no)} · ${fmt(p.total)} ₸${p.bonus_used ? ` · −${fmt(p.bonus_used)} б.` : ''} · +${fmt(p.cashback)} б.</div></div>
          ${p.refunded ? '<span class="badge gray">возврат</span>' : `<button class="link" style="color:var(--bad)" onclick="K.refund(${p.id},'${Staff.arg(p.check_no)}')">Возврат</button>`}</div>`).join('')
        : '<div class="empty">Покупок пока нет</div>'}</div>`);
    },
    async refund(id, check) {
      check = decodeURIComponent(check);
      if (!confirm(`Сделать возврат по чеку ${check}? Кэшбэк спишется, потраченные бонусы вернутся клиенту.`)) return;
      try { await api(`/admin/purchases/${id}/refund`, { method: 'POST' }); toast('Возврат проведён'); K.recent(); }
      catch (e) { toast(e.message); }
    },
  };
  window.$ = $;
  home();
})();
