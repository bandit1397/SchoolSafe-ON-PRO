/* 응급환자 대응 — 증상별 초기대응, CPR 박자, AED 위치, 119 신고 문구 */
'use strict';
App.pages.firstaid = {
  id: 'firstaid', tab: 'manual', title: '응급환자 대응',
  render() {
    const s = Store.state;
    return `
      <a class="btn b-red block mb8" href="tel:119">📞 119 바로 전화</a>
      <div class="card">
        <h3>증상 선택</h3>
        ${App.FIRSTAID.map(f => `<a class="row click" href="#/firstaid/${f.id}"><span style="font-size:24px">${f.icon}</span><div class="m"><span class="ttl">${esc(f.title)}</span></div>›</a>`).join('')}
      </div>
      <div class="card"><h3>🫀 AED 위치</h3>
        ${s.aeds.length ? s.aeds.map(a => `<div class="row"><div class="m"><span class="ttl">${esc(a.place)}</span><small>최근 점검 ${esc(a.checked || '-')}</small></div><span class="tag ${a.checked && daysSince(keyToTs(a.checked)) <= 31 ? 't-grn' : 't-org'}">${a.checked && daysSince(keyToTs(a.checked)) <= 31 ? '점검 양호' : '점검 필요'}</span></div>`).join('') : '<div class="empty">설정에서 AED 위치를 등록하세요</div>'}
      </div>
      <p class="muted center">공식 응급처치 지침에 따른 초기대응 안내이며, 진단·처방이 아닙니다.<br>119 상황요원의 안내를 우선 따르세요.</p>`;
  }
};
App.route('/firstaid', App.pages.firstaid);

App.pages.firstaidDetail = {
  id: 'firstaidDetail', tab: 'manual', title: p => (App.FIRSTAID.find(f => f.id === p.id) || {}).title || '응급대응',
  render(p) {
    const f = App.FIRSTAID.find(x => x.id === p.id);
    if (!f) return '<div class="empty">항목이 없습니다</div>';
    const s = Store.state;
    return `
      <a class="btn b-red block mb8" href="tel:119" id="call119">📞 119 전화</a>
      ${f.cpr ? `
      <div class="cpr mb8">
        <div class="muted" style="color:#c7d2fe">가슴압박 경과</div>
        <div class="big" id="cprTime">00:00</div>
        <div class="beat" id="beat"></div>
        <div id="cprHint" style="font-size:13px;opacity:.85">시작을 누르면 분당 110회 박자가 울립니다</div>
        <button class="btn b-red block mt12" id="cprBtn">▶ 가슴압박 박자 시작</button>
      </div>` : ''}
      <div class="card">
        <h3>${f.icon} 초기대응 순서</h3>
        ${f.steps.map((t, i) => `<div class="step"><span class="no">${i + 1}</span><div class="tx">${esc(t)}</div></div>`).join('')}
        ${f.warn ? `<div class="warn mt8">${esc(f.warn)}</div>` : ''}
      </div>
      <div class="card">
        <h3>📞 119에 이렇게 말하세요</h3>
        <label class="f">현재 위치</label>
        <div class="chips" id="fplc">${App.places().map((p, i) => `<span class="chip ${i === 0 ? 'on' : ''}">${esc(p)}</span>`).join('')}</div>
        <label class="f">환자</label>
        <div class="chips" id="fwho"><span class="chip on">학생</span><span class="chip">교직원</span><span class="chip">방문객</span></div>
        <div class="quote" id="script"></div>
      </div>
      ${s.aeds.length ? `<div class="card"><h3>🫀 가장 가까운 AED</h3>${s.aeds.map(a => `<div class="row"><div class="m">${esc(a.place)}</div></div>`).join('')}</div>` : ''}
      <button class="btn b-navy block" id="rec">📝 응급대응 근무일지에 기록</button>`;
  },
  mount(el, p) {
    const f = App.FIRSTAID.find(x => x.id === p.id); if (!f) return;
    const s = Store.state;
    const script = () => {
      const place = App.chipVal($('#fplc', el)), who = App.chipVal($('#fwho', el));
      $('#script', el).innerHTML = `"여기는 <b>${esc(s.settings.school)}</b>, 주소 <b>${esc(s.settings.address)}</b> <b>${esc(place)}</b>입니다.\n<b>${who} 1명</b>이 <b>${esc(f.symptom)}</b> 상태입니다.\n${f.cpr ? '지금 가슴압박 중이고 AED를 가져오고 있습니다.\n' : ''}정문에서 구급대를 안내하겠습니다. 연락처는 ${esc(s.settings.guardPhone)}입니다."`;
    };
    App.bindChips($('#fplc', el), script); App.bindChips($('#fwho', el), script); script();

    let started = 0, timer = 0, audio = null, beatN = 0;
    const stopCpr = () => { clearInterval(timer); timer = 0; if (audio) { audio.close(); audio = null; } };
    if (f.cpr) {
      $('#cprBtn', el).onclick = () => {
        if (timer) { stopCpr(); $('#cprBtn', el).textContent = '▶ 다시 시작'; return; }
        started = started || Date.now();
        audio = new (window.AudioContext || window.webkitAudioContext)();
        const beatEl = $('#beat', el);
        timer = setInterval(() => {
          beatN++;
          const o = audio.createOscillator(), g = audio.createGain();
          o.frequency.value = beatN % 30 === 0 ? 1200 : 880; g.gain.value = 0.25;
          o.connect(g).connect(audio.destination); o.start(); o.stop(audio.currentTime + 0.06);
          beatEl.classList.add('on'); setTimeout(() => beatEl.classList.remove('on'), 90);
          const sec = Math.floor((Date.now() - started) / 1000);
          $('#cprTime', el).textContent = `${pad(Math.floor(sec / 60))}:${pad(sec % 60)}`;
          $('#cprHint', el).textContent = sec > 0 && sec % 120 < 5 ? '🔄 2분 경과 — 교대하세요!' : `압박 ${beatN}회 · 세게, 빠르게, 끊김 없이`;
          if (sec > 0 && sec % 120 === 0 && navigator.vibrate) navigator.vibrate([200, 100, 200]);
        }, 60000 / 110);
        $('#cprBtn', el).textContent = '⏸ 멈춤';
      };
    }
    $('#rec', el).onclick = () => {
      App.addLog({ type: 'firstaid', category: f.title, title: `응급대응: ${f.title}`, place: App.chipVal($('#fplc', el)), who: App.chipVal($('#fwho', el)) + ' 1명', what: f.symptom, action: started ? `가슴압박 시행 (${$('#cprTime', el).textContent})` : '초기대응 실시', followup: '보건교사·보호자 인계 및 병원 이송 여부 확인', source: 'firstaid' });
      toast('근무일지에 기록했습니다. 세부 내용은 일지에서 수정하세요.');
    };
    return stopCpr;
  }
};
App.route('/firstaid/:id', App.pages.firstaidDetail);
