/* 긴급 위기 알림 (기존 학교안심ON 기능 통합) */
'use strict';
App.pages.alert = {
  id: 'alert', tab: 'home', title: '긴급 위기 알림',
  render(params) {
    const s = Store.state;
    const pre = params.situation || App.ALERT_SITUATIONS[0].k;
    const places = App.places();
    const legacy = /^https?:\/\//i.test(s.settings.legacyAlertUrl || '') ? `<a class="btn b-navy block mb8" id="legacyBtn" href="${esc(s.settings.legacyAlertUrl)}" target="_blank" rel="noopener">📲 학교안심ON으로 위기 알림 보내기</a>` : '';
    return `
      ${legacy}
      <div class="card">
        <h3>① 상황</h3>
        <div class="chips" id="sit">${App.ALERT_SITUATIONS.map(a => `<span class="chip red ${a.k === pre ? 'on' : ''}" data-v="${esc(a.k)}">${a.icon} ${esc(a.k)}</span>`).join('')}</div>
        <h3>② 위치</h3>
        <div class="chips" id="plc">${places.map((p, i) => `<span class="chip ${i === 0 ? 'on' : ''}" data-v="${esc(p)}">${esc(p)}</span>`).join('')}<span class="chip" data-v="__custom">✏️ 직접 입력</span></div>
        <input class="inp" id="plcCustom" placeholder="예: 본관 3층 여자화장실 앞" style="display:none">
      </div>
      <div class="card">
        <h3>③ 받는 사람 <small><button class="btn b-ghost sm" id="allR">전체 선택</button></small></h3>
        <div id="rcpts">${s.contacts.length ? s.contacts.map(c => `<label class="check"><input type="checkbox" value="${esc(c.phone)}" ${c.role !== '외부' ? 'checked' : ''}><span class="m">${esc(c.name)} <small class="muted">${esc(c.role)} · ${esc(c.phone)}</small></span></label>`).join('') : '<div class="empty">설정에서 비상연락망을 등록하세요</div>'}</div>
      </div>
      <div class="card">
        <h3>④ 메시지 <small>수정 가능</small></h3>
        <textarea class="inp" id="msg" rows="5"></textarea>
      </div>
      <button class="btn b-red block" id="sendSms">📩 선택한 사람에게 문자 보내기</button>
      <div class="btns mt8">
        <button class="btn b-line" id="shareBtn">💬 메신저로 공유</button>
        <a class="btn b-line" id="callBtn" href="tel:112">📞 112</a>
      </div>
      <div class="info mt12">문자는 휴대폰 기본 문자앱이 열린 상태로 준비됩니다. <b>전송 버튼만 누르면</b> 됩니다. 보낸 시각은 근무일지에 자동 기록되고, 상단에 상황 배너가 표시됩니다.</div>`;
  },
  mount(el) {
    const s = Store.state;
    const sitEl = $('#sit', el), plcEl = $('#plc', el), msgEl = $('#msg', el), custom = $('#plcCustom', el);
    const place = () => App.chipVal(plcEl) === '__custom' ? (custom.value.trim() || '위치 확인 중') : App.chipVal(plcEl);
    const sit = () => App.ALERT_SITUATIONS.find(a => a.k === App.chipVal(sitEl));
    const build = () => {
      const a = sit();
      msgEl.value = `[학교안심 긴급] ${s.settings.school} ${place()} — ${a.k} (${fmtTime(Date.now())})\n${a.msg}\n보안관 ${s.settings.guard} ${s.settings.guardPhone}`;
      $('#callBtn', el).href = App.tel(a.call);
      $('#callBtn', el).textContent = `📞 ${a.call}`;
    };
    App.bindChips(sitEl, build);
    App.bindChips(plcEl, v => { custom.style.display = v === '__custom' ? '' : 'none'; build(); });
    custom.oninput = build;
    build();
    $('#allR', el).onclick = () => $$('#rcpts input', el).forEach(i => i.checked = true);

    const record = (how) => {
      const a = sit();
      if (!s.activeAlert) s.activeAlert = { at: Date.now(), situation: a.k, place: place() };
      App.addLog({ type: 'alert', category: a.k, title: `${a.k} 위기알림 전파`, place: place(), what: msgEl.value.split('\n')[1] || '', action: how, source: 'alert' });
      App.renderBanner();
    };
    $('#sendSms', el).onclick = () => {
      const nums = $$('#rcpts input:checked', el).map(i => i.value);
      if (!nums.length) { toast('받는 사람을 선택하세요'); return; }
      record(`문자 전파 ${nums.length}명`);
      location.href = App.smsLink(nums, msgEl.value);
    };
    $('#shareBtn', el).onclick = async () => { if (await App.share('긴급 알림', msgEl.value)) record('메신저 공유'); };
    $('#callBtn', el).addEventListener('click', () => record(`${sit().call} 신고 전화`));
    const lb = $('#legacyBtn', el);
    if (lb) lb.addEventListener('click', () => record('학교안심ON 앱으로 알림'));
  }
};
App.route('/alert', App.pages.alert);
App.route('/alert/:situation', App.pages.alert);
