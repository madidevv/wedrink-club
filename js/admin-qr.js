/* Админка: ссылки с меткой источника и плакат с QR для приглашения гостей (в стиле карты уровня).
   Метка попадает в отчёт «Сводка» → «Источники». Сервер принимает только латиницу, цифры, _ и - (до 40 знаков). */
(function () {
  'use strict';
  const { esc, toast, modal } = Staff;
  const $ = s => document.querySelector(s);
  // Готовые метки: каналы и точки (QR на кассе каждой точки)
  const PRESETS = [
    ['qr_wd_zhunusova', 'QR на кассе · WeDrink, ТРЦ «Рио»'],
    ['qr_db_zhunusova', 'QR на кассе · DearBox, ТРЦ «Рио»'],
    ['qr_rio', 'Общий плакат · ТРЦ «Рио» (между заведениями)'],
    ['instagram_wd', 'Instagram WeDrink'],
    ['instagram_db', 'Instagram DearBox'],
    ['table_wd', 'Наклейки на столах · WeDrink'],
    ['table_db', 'Наклейки на столах · DearBox'],
    ['flyer', 'Листовки'],
  ];
  let cfg = null, tag = PRESETS[0][0], target = 'tg', style = 'poster';

  const clean = v => String(v || '').trim().toLowerCase().replace(/[^a-z0-9_-]/g, '').slice(0, 40);
  const siteUrl = () => new URL('./', location.href).href;            // приложение клиента рядом с админкой
  function link() {
    const bot = cfg && cfg.bot_username;
    return target === 'tg' && bot ? `https://t.me/${bot}?start=src_${tag}` : `${siteUrl()}?src=${tag}`;
  }

  // ---------- Плакат: холст 1200×1600, как карта уровня (бирюза клуба, светлый центр, кромка, стекло) ----------
  const W = 1200, H = 1600, FONT = '"Onest","Segoe UI",system-ui,-apple-system,sans-serif';
  const rr = (c, x, y, w, h, r) => { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r);
    c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); };
  const loadImg = src => new Promise(ok => { const i = new Image(); i.onload = () => ok(i); i.onerror = () => ok(null); i.src = src; });

  // ---------- Плакат клуба (дизайн владельца, img/poster-invite.webp 1122×1402): подменяем только QR ----------
  // Место QR на картинке — тёмные модули внутри белой карточки (измерено по файлу); холст вдвое больше — QR чёткий для печати
  const TPL = { src: 'img/poster-invite.webp', w: 1122, h: 1402, qr: [284, 968, 333, 332] }, K = 2;
  async function drawPoster(canvas) {
    const c = canvas.getContext('2d'), img = await loadImg(TPL.src);
    canvas.width = TPL.w * K; canvas.height = TPL.h * K;
    if (!img) { c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height); c.fillStyle = '#1F1B16';
      c.font = `500 40px ${FONT}`; c.fillText('Не удалось загрузить плакат — выберите «Карта уровня»', 60, 120); return; }
    c.imageSmoothingQuality = 'high';
    c.drawImage(img, 0, 0, canvas.width, canvas.height);
    const [qx, qy, qw, qh] = TPL.qr.map(v => v * K), pad = 10 * K;
    c.fillStyle = '#fff'; c.fillRect(qx - pad, qy - pad, qw + pad * 2, qh + pad * 2);        // старый QR закрываем белым
    const qr = qrcode(0, 'M'); qr.addData(link()); qr.make();
    const N = qr.getModuleCount(), cell = Math.floor(Math.min(qw, qh) / N), size = cell * N;
    const ox = qx + Math.round((qw - size) / 2), oy = qy + Math.round((qh - size) / 2);
    c.fillStyle = '#111';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (qr.isDark(y, x)) c.fillRect(ox + x * cell, oy + y * cell, cell, cell);
    // метка мелко под кодом — чтобы сотрудники не перепутали плакаты разных точек
    c.font = `500 ${11 * K}px ${FONT}`; c.fillStyle = '#9A9A9A'; c.textAlign = 'center';
    c.fillText(tag, qx + qw / 2, qy + qh + 13 * K); c.textAlign = 'left';
  }

  async function draw(canvas) {
    if (style === 'poster') return drawPoster(canvas);
    const c = canvas.getContext('2d');
    canvas.width = W; canvas.height = H;
    c.fillStyle = '#F7F4EE'; c.fillRect(0, 0, W, H);
    const X = 60, Y = 60, CW = W - 120, CH = H - 120;
    // карта: насыщенная бирюза, светлый центр, тёмные края
    rr(c, X, Y, CW, CH, 72); c.save(); c.clip();
    const lin = c.createLinearGradient(X, Y, X + CW, Y + CH); lin.addColorStop(0, '#2BC2B4'); lin.addColorStop(1, '#0A4F4A');
    c.fillStyle = lin; c.fillRect(X, Y, CW, CH);
    const rad = c.createRadialGradient(X + CW * .38, Y + CH * .36, 0, X + CW * .38, Y + CH * .36, CW * .85);
    rad.addColorStop(0, 'rgba(160,240,232,.55)'); rad.addColorStop(1, 'rgba(160,240,232,0)');
    c.fillStyle = rad; c.fillRect(X, Y, CW, CH);
    const sheen = c.createLinearGradient(X, Y + CH * .2, X + CW, Y + CH * .8);
    sheen.addColorStop(.36, 'rgba(255,255,255,0)'); sheen.addColorStop(.48, 'rgba(255,255,255,.14)'); sheen.addColorStop(.6, 'rgba(255,255,255,0)');
    c.fillStyle = sheen; c.fillRect(X, Y, CW, CH);
    c.restore();
    rr(c, X + 3, Y + 3, CW - 6, CH - 6, 69); c.lineWidth = 5; c.strokeStyle = 'rgba(255,255,255,.4)'; c.stroke();

    // логотип и название
    const logo = await loadImg('icons/icon-512.png?v=2');
    if (logo) { c.save(); rr(c, X + 70, Y + 70, 150, 150, 36); c.clip(); c.drawImage(logo, X + 70, Y + 70, 150, 150); c.restore(); }
    c.fillStyle = '#fff'; c.textBaseline = 'alphabetic';
    c.font = `700 84px ${FONT}`; c.fillText('Bubble Club', X + 250, Y + 160);
    c.font = `500 40px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.85)'; c.fillText('WeDrink · DearBox', X + 254, Y + 212);
    // адрес обеих точек — внизу плаката
    c.font = `500 30px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.8)'; c.textAlign = 'right'; c.fillText('ТРЦ «Рио», ул. Сакена Жунусова 7/1, 2 этаж', X + CW - 70, Y + CH - 50); c.textAlign = 'left';

    // выгода (из настроек сервера)
    const lv = (cfg && cfg.levels) || [], top = lv.length ? lv[lv.length - 1].cb : 8, wb = cfg && cfg.welcome_bonus != null ? cfg.welcome_bonus : 200;
    c.fillStyle = '#fff'; c.font = `700 66px ${FONT}`; c.fillText(`Кэшбэк до ${top}% бонусами`, X + 70, Y + 340);
    if (wb) { c.font = `500 42px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.92)'; c.fillText(`${wb} бонусов на первый напиток в DearBox`, X + 70, Y + 404); }

    // QR в белой карточке
    const qr = qrcode(0, 'M'); qr.addData(link()); qr.make();
    const N = qr.getModuleCount(), box = 640, bx = (W - box) / 2, by = Y + 470;
    c.save(); c.shadowColor = 'rgba(0,0,0,.25)'; c.shadowBlur = 40; c.shadowOffsetY = 16;
    rr(c, bx, by, box, box, 48); c.fillStyle = '#fff'; c.fill(); c.restore();
    const pad = 56, cell = Math.floor((box - pad * 2) / N), off = (box - cell * N) / 2;
    c.fillStyle = '#1F1B16';
    for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) if (qr.isDark(y, x)) c.fillRect(bx + off + x * cell, by + off + y * cell, cell, cell);

    // подпись и стеклянная плашка
    c.textAlign = 'center'; c.fillStyle = '#fff'; c.font = `700 52px ${FONT}`;
    c.fillText('Наведите камеру телефона', W / 2, by + box + 100);
    const gy = by + box + 150, gw = CW - 140, gx = (W - gw) / 2;
    rr(c, gx, gy, gw, 120, 36); c.fillStyle = 'rgba(255,255,255,.16)'; c.fill(); c.lineWidth = 3; c.strokeStyle = 'rgba(255,255,255,.35)'; c.stroke();
    c.font = `500 36px ${FONT}`; c.fillStyle = '#fff';
    c.fillText(target === 'tg' ? 'Откроется Telegram — нажмите «Открыть клуб»' : 'Откроется приложение клуба — войдите по номеру', W / 2, gy + 74);
    c.textAlign = 'left';
    // метка мелко внизу — чтобы сотрудники не перепутали плакаты разных точек
    c.font = `400 26px ${FONT}`; c.fillStyle = 'rgba(255,255,255,.55)'; c.fillText(tag, X + 70, Y + CH - 50);
  }

  async function render() {
    $('#qrLink').value = link();
    $('#qrNote').textContent = style === 'poster' && target !== 'tg' ? 'На плакате написано «откройте клуб в Telegram» — для ссылки на сайт лучше «Карта в цвет клуба».' : '';
    await draw($('#qrCanvas'));
    $('#qrImg').src = $('#qrCanvas').toDataURL('image/png');
  }

  window.AdmQR = {
    async open() {
      if (!cfg) cfg = await Staff.api('/config').catch(() => ({}));
      modal(`<h3>Ссылки и QR для приглашений</h3>
        <p>Метка показывает, откуда пришёл гость: отчёт «Сводка» → «Источники». Для каждой точки и канала — своя метка.</p>
        <label class="lbl">Источник</label><select class="mini" id="qrPreset" onchange="AdmQR.preset(this.value)">
          ${PRESETS.map(([k, t]) => `<option value="${k}" ${k === tag ? 'selected' : ''}>${esc(t)}</option>`).join('')}<option value="">Своя метка…</option></select>
        <label class="lbl">Метка (латиница, цифры, _ и -)</label><input class="mini" id="qrTag" value="${esc(tag)}" maxlength="40" oninput="AdmQR.tag(this.value)">
        <label class="lbl">Куда ведёт</label><select class="mini" id="qrTarget" onchange="AdmQR.target(this.value)">
          <option value="tg" ${target === 'tg' ? 'selected' : ''}>Бот в Telegram (вход в один шаг) — рекомендуется</option>
          <option value="site" ${target === 'site' ? 'selected' : ''}>Сайт приложения</option></select>
        <label class="lbl">Оформление</label><select class="mini" id="qrStyle" onchange="AdmQR.style(this.value)">
          <option value="poster" ${style === 'poster' ? 'selected' : ''}>Плакат клуба (ваш дизайн)</option>
          <option value="card" ${style === 'card' ? 'selected' : ''}>Карта в цвет клуба</option></select>
        <p class="muted small" id="qrNote" style="margin:4px 0 0"></p>
        <label class="lbl">Ссылка</label><div style="display:flex;gap:8px"><input class="mini" id="qrLink" readonly>
          <button class="chipbtn" onclick="AdmQR.copy()">Копировать</button></div>
        <canvas id="qrCanvas" style="display:none"></canvas>
        <img id="qrImg" alt="Плакат с QR" style="width:100%;margin-top:12px;border-radius:16px;display:block">
        <p class="muted small" style="margin-top:6px">На телефоне: долгое нажатие на картинку → «Сохранить». Готовая картинка — для печати A6/A5 и для сторис.</p>
        <button class="btn main" style="margin-top:8px" onclick="AdmQR.download()">Скачать плакат</button>`);
      await render();
    },
    preset(v) { if (!v) { $('#qrTag').focus(); return; } tag = v; $('#qrTag').value = v; render(); },
    tag(v) { const t = clean(v); if ($('#qrTag').value !== t) $('#qrTag').value = t; if (t) { tag = t; render(); } },
    target(v) { target = v; render(); },
    style(v) { style = v; render(); },
    copy() { navigator.clipboard ? navigator.clipboard.writeText(link()).then(() => toast('Ссылка скопирована'), () => toast(link())) : toast(link()); },
    download() {
      const a = document.createElement('a'); a.href = $('#qrCanvas').toDataURL('image/png'); a.download = `bubble-club-${tag}.png`;
      document.body.appendChild(a); a.click(); a.remove();
    },
  };
})();
