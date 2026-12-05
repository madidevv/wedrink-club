/* Общее для кассы и админки: адрес сервера, ключ доступа, запросы, уведомления. */
(function () {
  'use strict';
  const store = { get(k) { try { return localStorage.getItem(k) || ''; } catch (e) { return ''; } },
    set(k, v) { try { v ? localStorage.setItem(k, v) : localStorage.removeItem(k); } catch (e) {} } };

  const SOFT = 'fill="#BFEDE6"', TEAL = 'stroke="#12A89D"';
  const NAV = {
    chart: `<path d="M4 20h16"/><rect x="5" y="12" width="3.5" height="5" rx="1"/><rect x="10.25" y="8" width="3.5" height="9" rx="1"/><rect x="15.5" y="4" width="3.5" height="13" rx="1" ${SOFT}/>`,
    chat: `<path d="M20 15a2 2 0 0 1-2 2H8l-4 4V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2z"/><path d="M8.5 10.5h.01M12 10.5h.01M15.5 10.5h.01" ${TEAL} stroke-width="2.6"/>`,
    settings: `<path d="M4 6h8M18 6h2M4 12h2M12 12h8M4 18h10M20 18h0"/><circle cx="15" cy="6" r="2.2" ${SOFT}/><circle cx="9" cy="12" r="2.2" ${SOFT}/><circle cx="17" cy="18" r="2.2" ${SOFT}/>`,
    scan: `<path d="M3 8V6a3 3 0 0 1 3-3h2M16 3h2a3 3 0 0 1 3 3v2M21 16v2a3 3 0 0 1-3 3h-2M8 21H6a3 3 0 0 1-3-3v-2"/><path d="M7 12h10" ${TEAL}/>`,
    gift: `<rect x="3.5" y="8" width="17" height="4.5" rx="1" ${SOFT}/><path d="M12 8v13M19 12.5V19a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2v-6.5"/><path d="M7.5 8a2.5 2.5 0 0 1 0-5C10 3 12 8 12 8s2-5 4.5-5a2.5 2.5 0 0 1 0 5"/>`,
  };
  const ICONS = {
    refresh: '<path d="M3 12a9 9 0 0 1 9-9 9.75 9.75 0 0 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/><path d="M21 12a9 9 0 0 1-9 9 9.75 9.75 0 0 1-6.74-2.74L3 16"/><path d="M8 16H3v5"/>',
    logout: '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
    camera: '<path d="M14.5 4h-5L7 7H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2h-3l-2.5-3z"/><circle cx="12" cy="13" r="3"/>',
  };

  const Staff = window.Staff = {
    store,
    apiBase() { return (store.get('club:api') || window.CLUB_API || '').replace(/\/$/, ''); },
    key() { return store.get('club:staffkey'); },
    async api(path, opts = {}) {
      const base = Staff.apiBase();
      if (!base) throw new Error('Не указан адрес сервера клуба');
      let res;
      try {
        res = await fetch(base + path, { method: opts.method || 'GET',
          headers: { 'Content-Type': 'application/json', 'X-Admin-Key': Staff.key() },
          body: opts.body ? JSON.stringify(opts.body) : undefined });
      } catch (e) { throw new Error('Нет связи с сервером клуба'); }
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        // 422 — сервер не принял введённые данные (например, слишком большая сумма чека)
        const msg = res.status === 422 && data.fields ? 'Проверьте введённые данные: сумма чека — до 1 000 000 ₸, поля без лишних символов'
          : typeof data.detail === 'string' ? data.detail : 'Ошибка сервера (' + res.status + ')';
        const err = new Error(msg);
        err.status = res.status; throw err;
      }
      return data;
    },
    // Для аргументов в onclick: кодирует и кавычки, и скобки — данные клиента не превратятся в код
    arg: s => encodeURIComponent(String(s == null ? '' : s)).replace(/['()*!]/g, c => '%' + c.charCodeAt(0).toString(16).toUpperCase()),
    // Картинка: загруженная в админке (/media/… на сервере клуба) или встроенная в сайт
    media: u => u && u.startsWith('/media/') ? Staff.apiBase() + u : (u || ''),
    // Картинка уровня: загруженная владельцем или встроенный значок img/levels/1..5.webp (как в js/app.js)
    pet: l => l && l.image ? Staff.media(l.image) : 'img/levels/' + (l ? l.n : 1) + '.webp',
    fmt: n => Math.round(n || 0).toLocaleString('ru-RU').replace(/ /g, ' '),
    // Нижнее меню как в приложении клиента: картинки img/nav/*.png или рисунок того же стиля (тёмный контур, бирюзовая деталь)
    tabbar(tabs, active, fn) {
      return `<nav class="tabbar">${tabs.map(([k, icon, t]) => `<button class="${k === active ? 'on' : ''}" onclick="${fn}('${k}')">${
        icon.endsWith('.png') ? `<img class="i" src="img/nav/${icon}" alt="">`
          : `<svg class="i" viewBox="0 0 24 24" fill="none" stroke="#1C2333" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${NAV[icon]}</svg>`
      }${t}</button>`).join('')}</nav>`;
    },
    // Мелкие иконки кнопок — контуры lucide (lucide.dev, ISC), как в js/app.js
    ic: name => `<svg class="ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${ICONS[name]}</svg>`,
    esc: s => String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c])),
    when(iso) {
      if (!iso) return ''; const d = new Date(iso), p = n => String(n).padStart(2, '0');
      return `${p(d.getDate())}.${p(d.getMonth() + 1)} ${p(d.getHours())}:${p(d.getMinutes())}`;
    },
    toast(m) {
      const t = document.getElementById('toast'); t.textContent = m; t.classList.add('on');
      clearTimeout(Staff._t); Staff._t = setTimeout(() => t.classList.remove('on'), 2600);
    },
    modal(html) {
      Staff.close();
      const m = document.createElement('div'); m.className = 'modal'; m.id = 'modal';
      m.innerHTML = `<div class="sheet"><div class="grab"></div>${html}</div>`;
      m.addEventListener('click', e => { if (e.target === m) Staff.close(); });
      document.body.appendChild(m); return m;
    },
    close() { const m = document.getElementById('modal'); if (m) m.remove(); if (Staff._stopScan) Staff._stopScan(); },

    // Экран входа сотрудника: адрес сервера + ключ. role — 'cashier' (кассир или владелец) или 'owner'
    loginView(title, role) {
      return `<div class="auth">
        <img class="logo" src="icons/icon-512.png" alt="Bubble Club">
        <h1>${title}</h1>
        <p class="lead">Введите ключ доступа — его выдаёт владелец. Ключ сохранится на этом устройстве.</p>
        <div class="field"><label>Адрес сервера клуба</label><input class="input" id="apiUrl" placeholder="https://api.…" value="${Staff.esc(Staff.apiBase())}"></div>
        <div class="field"><label>Ключ доступа</label><input class="input" id="staffKey" type="password" autocomplete="off" placeholder="••••••••"></div>
        <div class="error" id="err"></div>
        <div class="spacer"></div>
        <button class="btn main" onclick="Staff.login('${role}')">Войти</button>
      </div>`;
    },
    async login(role) {
      const url = document.getElementById('apiUrl').value.trim().replace(/\/$/, ''), key = document.getElementById('staffKey').value.trim();
      const err = document.getElementById('err');
      if (!url || !key) { err.textContent = 'Заполните адрес сервера и ключ'; return; }
      if (url !== (window.CLUB_API || '').replace(/\/$/, '')) store.set('club:api', url);
      store.set('club:staffkey', key);
      try {
        const who = await Staff.api('/admin/whoami');
        if (role === 'owner' && who.role !== 'owner') throw new Error('Это ключ кассира — для админки нужен ключ владельца');
        store.set('club:staffrole', who.role); location.reload();
      } catch (e) { store.set('club:staffkey', ''); err.textContent = e.message; }
    },
    logout() { if (confirm('Выйти на этом устройстве?')) { store.set('club:staffkey', ''); store.set('club:staffrole', ''); location.reload(); } },

    // Сканер QR камерой (библиотека jsQR). onCode(text) вызывается один раз
    scan(onCode) {
      const m = Staff.modal(`<h3>Наведите камеру на QR-код</h3>
        <div style="position:relative;margin-top:12px;border-radius:20px;overflow:hidden;background:#000;aspect-ratio:1">
          <video id="cam" playsinline muted style="width:100%;height:100%;object-fit:cover"></video>
          <div style="position:absolute;inset:18%;border:3px solid #fff;border-radius:18px;box-shadow:0 0 0 999px rgba(0,0,0,.35)"></div></div>
        <p id="camMsg">Запрашиваем доступ к камере…</p>
        <button class="btn ghost" style="margin-top:10px" onclick="Staff.close()">Отмена</button>`);
      const video = m.querySelector('#cam'), msg = m.querySelector('#camMsg');
      const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d', { willReadFrequently: true });
      let stream = null, alive = true;
      Staff._stopScan = () => { alive = false; if (stream) stream.getTracks().forEach(t => t.stop()); Staff._stopScan = null; };
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) { msg.textContent = 'Камера недоступна в этом браузере — введите код вручную'; return; }
      navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } }).then(s => {
        stream = s; video.srcObject = s; video.play(); msg.textContent = 'Держите QR в рамке';
        const tick = () => {
          if (!alive) return;
          if (video.readyState >= 2) {
            canvas.width = video.videoWidth; canvas.height = video.videoHeight;
            ctx.drawImage(video, 0, 0);
            const found = jsQR(ctx.getImageData(0, 0, canvas.width, canvas.height).data, canvas.width, canvas.height, { inversionAttempts: 'dontInvert' });
            if (found && found.data) { if (navigator.vibrate) navigator.vibrate(80); Staff.close(); onCode(found.data.trim()); return; }
          }
          requestAnimationFrame(tick);
        };
        tick();
      }).catch(() => { msg.textContent = 'Нет доступа к камере. Разрешите камеру в настройках браузера или введите код вручную.'; });
    },
  };
})();
