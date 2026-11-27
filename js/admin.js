/* Админка владельца: сводка, клиенты, «Книга жалоб и предложений», покупки и возвраты. */
(function () {
  'use strict';
  const { api, fmt, esc, when, toast, modal, store } = Staff;
  const $ = s => document.querySelector(s);
  const app = $('#app');
  let tab = store.get('club:admintab') || 'stats';

  if (!Staff.key() || store.get('club:staffrole') !== 'owner') { app.innerHTML = Staff.loginView('Админка клуба', 'owner'); return; }

  const TABS = [['stats', '📊', 'Сводка'], ['customers', '👥', 'Клиенты'], ['chats', '💬', 'Сообщения'], ['purchases', '🧾', 'Покупки']];

  function shell(body) {
    app.className = 'app with-nav';
    app.innerHTML = `
      <div class="bar"><h1 style="padding-left:6px">${TABS.find(t => t[0] === tab)[2]}</h1>
        <button class="icon-btn" onclick="Adm.open('${tab}')" title="Обновить">↻</button>
        <button class="icon-btn" onclick="Staff.logout()" title="Выйти">⎋</button></div>
      <div class="pad" id="body">${body}</div>
      <nav class="tabbar">${TABS.map(([k, i, t]) => `<button class="${k === tab ? 'on' : ''}" onclick="Adm.open('${k}')"><span class="i">${i}</span>${t}</button>`).join('')}</nav>`;
  }
  const loading = () => shell('<div class="empty"><div>⏳</div>Загружаем…</div>');
  const fail = e => shell(`<div class="empty"><div>⚠️</div>${esc(e.message)}</div>`);

  async function stats() {
    const s = await api('/admin/stats');
    const tile = (label, value, note) => `<div class="card"><div class="muted small">${label}</div>
      <div style="font-size:28px;font-weight:900;margin-top:4px">${value}</div>${note ? `<div class="muted small" style="margin-top:4px">${note}</div>` : ''}</div>`;
    shell(`<div style="display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-top:6px">
      ${tile('Клиентов в клубе', fmt(s.customers))}
      ${tile('Покупок', fmt(s.purchases))}
      ${tile('Оборот участников', fmt(s.turnover) + ' ₸')}
      ${tile('Средний чек', s.purchases ? fmt(s.turnover / s.purchases) + ' ₸' : '—')}
      ${tile('Начислено бонусов', fmt(s.bonus_issued))}
      ${tile('Списано бонусами', fmt(s.bonus_redeemed) + ' ₸')}</div>
      <div class="card" style="margin-top:10px;background:#FFF6DA"><div class="muted small">Неиспользованные бонусы клиентов</div>
        <div style="font-size:30px;font-weight:900;margin-top:4px">${fmt(s.bonus_liability)} ₸</div>
        <div class="muted small" style="margin-top:4px">Это обязательство бизнеса: столько клиенты могут потратить бонусами.</div></div>`);
  }

  async function customers(q = '') {
    const rows = await api('/admin/customers?q=' + encodeURIComponent(q));
    shell(`<div class="search"><span>🔍</span><input id="q" placeholder="Имя или телефон" value="${esc(q)}" onkeydown="if(event.key==='Enter')Adm.search()"></div>
      <div class="card list" style="margin-top:12px">${rows.length ? rows.map(c => `
        <div class="r tappable" onclick="Adm.customer('${c.phone}')"><div class="grow">${esc(c.name || 'Без имени')} ${c.telegram ? '✈️' : ''}
          <div class="w">+7 ${c.phone} · уровень ${c.level} · покупок на ${fmt(c.spent)} ₸</div></div>
          <div style="text-align:right"><b>${fmt(c.balance)}</b><div class="w">бонусов</div></div></div>`).join('')
        : '<div class="empty">Клиентов не найдено</div>'}</div>`);
  }

  async function customer(phone) {
    const [c, buys] = await Promise.all([api('/admin/customers/' + phone), api('/admin/purchases?limit=50&client=' + phone)]);
    modal(`<div class="next"><div class="chest" style="background:#E3F5F2;font-size:32px">${c.level.e}</div>
        <div><b style="font-size:18px">${esc(c.name || 'Без имени')}</b><p>+7 ${c.phone}${c.telegram ? ' · Telegram ✓' : ''}</p></div></div>
      <div class="card list" style="margin-top:12px">
        <div class="r"><div class="grow">Баланс</div><b>${fmt(c.balance)} бонусов</b></div>
        <div class="r"><div class="grow">Уровень / кэшбэк</div><b>${c.level.n} · ${c.cashback}%</b></div>
        <div class="r"><div class="grow">Покупок на сумму</div><b>${fmt(c.spent)} ₸</b></div>
        <div class="r"><div class="grow">День рождения</div><b>${c.birthday ? c.birthday.split('-').reverse().join('.') : '—'}</b></div>
        <div class="r"><div class="grow">Активных подарков</div><b>${c.active_gifts}</b></div></div>
      <h2>Покупки</h2><div class="list">${buys.length ? buys.map(purchaseRow).join('') : '<div class="empty">Покупок пока нет</div>'}</div>
      <button class="btn ghost" style="margin-top:12px" onclick="Staff.close();Adm.chat(${c.id},'${encodeURIComponent(c.name || '+7' + c.phone)}')">💬 Написать клиенту</button>`);
  }

  function purchaseRow(p) {
    return `<div class="r"><div class="grow"><span class="brand-dot" style="background:${p.brand === 'wd' ? 'var(--wd)' : 'var(--db)'}"></span>${esc(p.customer.name || '+7 ' + p.customer.phone)}
      <div class="w">${when(p.at)} · ${p.brand === 'wd' ? 'WeDrink' : 'DearBox'} · чек ${esc(p.check_no)} · ${fmt(p.total)} ₸${p.bonus_used ? ` · −${fmt(p.bonus_used)} б.` : ''} · +${fmt(p.cashback)} б.</div></div>
      ${p.refunded ? '<span class="badge gray">возврат</span>' : `<button class="link" style="color:var(--bad)" onclick="Adm.refund(${p.id},'${encodeURIComponent(p.check_no)}')">Возврат</button>`}</div>`;
  }

  async function purchases() {
    const rows = await api('/admin/purchases?limit=100');
    shell(`<div class="card list" style="margin-top:6px">${rows.length ? rows.map(purchaseRow).join('') : '<div class="empty">Покупок пока нет</div>'}</div>`);
  }

  async function chats() {
    const rows = await api('/admin/chats');
    shell(`<div class="card list" style="margin-top:6px">${rows.length ? rows.map(c => `
      <div class="r tappable" onclick="Adm.chat(${c.customer_id},'${encodeURIComponent(c.name || '+7' + c.phone)}')">
        <div class="ic">${c.last_author === 'client' ? '🔵' : '✓'}</div>
        <div class="grow">${esc(c.name || '+7 ' + c.phone)}<div class="w">${c.last_author === 'owner' ? 'Вы: ' : ''}${esc(c.last.slice(0, 80))}</div></div>
        <div class="w">${when(c.at)}</div></div>`).join('')
      : '<div class="empty"><div>💬</div>Сообщений пока нет.<br>Клиенты пишут из раздела «Книга жалоб и предложений».</div>'}</div>
      <p class="muted small" style="margin:10px 4px">🔵 — ждёт вашего ответа</p>`);
  }

  async function chat(id, name) {
    const msgs = await api('/admin/chats/' + id);
    modal(`<h3>${esc(name)}</h3><div class="chat" style="max-height:50vh;overflow-y:auto" id="thread">${msgs.map(m =>
        `<div class="msg ${m.author === 'owner' ? 'me' : 'them'}">${esc(m.text)}<div class="t">${when(m.at)}</div></div>`).join('') || '<div class="empty">Переписки ещё нет</div>'}</div>
      <div class="composer" style="position:static"><textarea id="reply" placeholder="Ответ клиенту"></textarea>
      <button onclick="Adm.reply(${id},'${encodeURIComponent(name)}')">➤</button></div>`);
    const t = $('#thread'); t.scrollTop = t.scrollHeight;
  }

  window.Adm = {
    async open(t) {
      tab = t; store.set('club:admintab', t); loading();
      try { await ({ stats, customers, chats, purchases })[t](); } catch (e) { if (e.status === 403) { Staff.store.set('club:staffkey', ''); location.reload(); } else fail(e); }
    },
    search() { customers($('#q').value).catch(fail); },
    customer: phone => customer(phone).catch(e => toast(e.message)),
    chat: (id, name) => chat(id, decodeURIComponent(name)).catch(e => toast(e.message)),
    async reply(id, name) {
      name = decodeURIComponent(name);
      const text = $('#reply').value.trim(); if (!text) return;
      try { await api('/admin/chats/' + id, { method: 'POST', body: { text } }); await chat(id, name); if (tab === 'chats') chats(); toast('Ответ отправлен'); }
      catch (e) { toast(e.message); }
    },
    async refund(id, check) {
      check = decodeURIComponent(check);
      if (!confirm(`Сделать возврат по чеку ${check}? Кэшбэк спишется, потраченные бонусы вернутся клиенту.`)) return;
      try { await api(`/admin/purchases/${id}/refund`, { method: 'POST' }); Staff.close(); toast('Возврат проведён'); Adm.open(tab); }
      catch (e) { toast(e.message); }
    },
  };
  Adm.open(tab);
})();
