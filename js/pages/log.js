/* AI 음성 근무일지 — 말하기 → 육하원칙 정리 → 저장, 일일 보고서 출력 */
'use strict';
const logFields = (d) => `
  <label class="f">일시</label><input class="inp" type="datetime-local" id="lAt" value="${(() => { const t = new Date(d.at); return `${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(t.getDate())}T${pad(t.getHours())}:${pad(t.getMinutes())}`; })()}">
  <label class="f">제목</label><input class="inp" id="lTitle" value="${esc(d.title)}">
  <label class="f">장소</label><input class="inp" id="lPlace" list="lPlaces" value="${esc(d.place)}"><datalist id="lPlaces">${App.places().map(p => `<option value="${esc(p)}">`).join('')}</datalist>
  <label class="f">대상</label><input class="inp" id="lWho" value="${esc(d.who)}" placeholder="실명 대신 '3학년 학생 1명'처럼">
  <label class="f">분류</label><input class="inp" id="lCat" value="${esc(d.category)}">
  <label class="f">경위 (무엇을·어떻게)</label><textarea class="inp" id="lWhat">${esc(d.what)}</textarea>
  <label class="f">조치</label><textarea class="inp" id="lAction">${esc(d.action)}</textarea>
  <label class="f">후속 조치</label><input class="inp" id="lFollow" value="${esc(d.followup)}">`;
const readLogFields = el => ({
  at: new Date($('#lAt', el).value).getTime() || Date.now(), title: $('#lTitle', el).value.trim(), place: $('#lPlace', el).value.trim(),
  who: $('#lWho', el).value.trim(), category: $('#lCat', el).value.trim(), what: $('#lWhat', el).value.trim(),
  action: $('#lAction', el).value.trim(), followup: $('#lFollow', el).value.trim()
});

App.pages.log = {
  id: 'log', title: '근무일지',
  day: null,
  render() {
    const day = this.day || todayKey();
    const logs = Store.state.logs.filter(l => sameDay(l.at, day)).sort((a, b) => b.at - a.at);
    const speech = App.AI.speechSupported();
    return `
      <div class="card center">
        <button class="mic" id="mic" aria-label="말하기">🎙️</button>
        <p class="muted" id="micHint">${speech ? '누르고 특이사항을 말하세요 · 다시 누르면 종료' : '이 브라우저는 음성 입력을 지원하지 않습니다. 키보드의 🎤 받아쓰기를 이용하세요.'}</p>
        <textarea class="inp mt8" id="raw" placeholder="예) 아까 10시 5분쯤 체육관 뒤에서 중학생으로 보이는 남자 두 명이 담배 피우고 있어서 학교 밖으로 내보냈고 교감선생님께 보고했어요"></textarea>
        <button class="btn b-navy block mt8" id="structure">🤖 일지로 정리하기</button>
        <p class="muted mt8">${App.AI.enabled() ? '정리 방식: Claude AI' : '정리 방식: 기기 내 자동 정리 (인터넷 불필요)'}</p>
      </div>
      <div class="card">
        <h3><span><button class="btn b-ghost sm" id="prev">‹</button> ${fmtDate(keyToTs(day))} <button class="btn b-ghost sm" id="next" ${day === todayKey() ? 'disabled' : ''}>›</button></span><small>${logs.length}건</small></h3>
        ${logs.length ? logs.map(App.logRow).join('') : '<div class="empty">기록이 없습니다</div>'}
      </div>
      <div class="btns">
        <a class="btn b-line" href="#/report/${day}">🖨️ 일일 근무일지</a>
        <a class="btn b-line" href="#/handover">🔁 인수인계</a>
      </div>`;
  },
  mount(el) {
    const day = this.day || todayKey();
    const shift = n => { const d = new Date(keyToTs(day)); d.setDate(d.getDate() + n); this.day = dayKey(d); App.rerender(); };
    $('#prev', el).onclick = () => shift(-1);
    $('#next', el).onclick = () => shift(1);
    const raw = $('#raw', el), mic = $('#mic', el);
    let stopRec = null;
    mic.onclick = () => {
      if (!App.AI.speechSupported()) { raw.focus(); return; }
      if (stopRec) { stopRec(); return; }
      const before = raw.value ? raw.value + ' ' : '';
      mic.classList.add('rec'); mic.textContent = '⏹'; $('#micHint', el).textContent = '듣고 있습니다… 다 말했으면 다시 누르세요';
      stopRec = App.AI.listen({
        onText: t => raw.value = before + t,
        onEnd: () => { stopRec = null; mic.classList.remove('rec'); mic.textContent = '🎙️'; $('#micHint', el).textContent = '받아쓰기 완료 — 확인 후 정리하기를 누르세요'; }
      });
    };
    $('#structure', el).onclick = async () => {
      const text = raw.value.trim();
      if (!text) { toast('내용을 말하거나 입력하세요'); return; }
      const btn = $('#structure', el); btn.disabled = true; btn.textContent = '정리 중…';
      const d = await App.AI.structure(text);
      btn.disabled = false; btn.textContent = '🤖 일지로 정리하기';
      sheet('정리 결과 확인', `
        <div class="quote mb8">🗣️ ${esc(text)}</div>
        ${d.timeFound ? '' : '<div class="warn mb8">말씀에 시각이 없어 현재 시각으로 넣었습니다. 확인해 주세요.</div>'}
        ${logFields(d)}
        <label class="check"><input type="checkbox" id="toHo"> 인수인계 사항으로도 등록</label>
        <button class="btn b-navy block mt8" id="save">💾 근무일지 저장</button>`,
        (sel, close) => {
          $('#save', sel).onclick = () => {
            const v = readLogFields(sel);
            const e = App.addLog(Object.assign(v, { type: 'note', raw: text, source: d.engine }));
            if ($('#toHo', sel).checked) App.addHandover('주의', `${v.title} — ${v.what}${v.followup ? ' / ' + v.followup : ''}`);
            raw.value = ''; close(); toast('저장했습니다'); this.day = dayKey(e.at); App.rerender();
          };
        });
    };
    return () => stopRec && stopRec();
  }
};
App.route('/log', App.pages.log);

App.pages.logDetail = {
  id: 'logDetail', tab: 'log', title: '기록 상세',
  render(p) {
    const l = Store.state.logs.find(x => x.id === p.id);
    if (!l) return '<div class="empty">기록을 찾을 수 없습니다</div>';
    const [ic, name, cls] = App.LOG_TYPES[l.type] || App.LOG_TYPES.note;
    return `
      <div class="card">
        <h3>${ic} ${esc(l.title || name)} <span class="tag ${cls}">${name}</span></h3>
        <table class="kv">
          <tr><td>일시</td><td>${fmtDT(l.at)}</td></tr>
          ${l.place ? `<tr><td>장소</td><td>${esc(l.place)}</td></tr>` : ''}
          ${l.who ? `<tr><td>대상</td><td>${esc(l.who)}</td></tr>` : ''}
          ${l.category ? `<tr><td>분류</td><td>${esc(l.category)}</td></tr>` : ''}
          ${l.what ? `<tr><td>경위</td><td style="white-space:pre-wrap">${esc(l.what)}</td></tr>` : ''}
          ${l.action ? `<tr><td>조치</td><td style="white-space:pre-wrap">${esc(l.action)}</td></tr>` : ''}
          ${l.followup ? `<tr><td>후속</td><td>${esc(l.followup)}</td></tr>` : ''}
        </table>
        ${l.raw ? `<div class="quote mt8">🗣️ ${esc(l.raw)}</div>` : ''}
      </div>
      <div class="btns">
        <button class="btn b-line" id="edit">✏️ 수정</button>
        <button class="btn b-line" id="ho">🔁 인수인계로</button>
      </div>
      <button class="btn b-ghost block mt8" id="del" style="color:var(--red)">삭제</button>`;
  },
  mount(el, p) {
    const s = Store.state, l = s.logs.find(x => x.id === p.id); if (!l) return;
    $('#edit', el).onclick = () => sheet('기록 수정', logFields(l) + '<button class="btn b-navy block mt12" id="save">저장</button>', (sel, close) => {
      $('#save', sel).onclick = () => { Object.assign(l, readLogFields(sel)); Store.save(); close(); App.rerender(); };
    });
    $('#ho', el).onclick = () => { App.addHandover('주의', `${l.title} — ${l.what || ''}${l.followup ? ' / ' + l.followup : ''}`); toast('인수인계에 등록했습니다'); };
    $('#del', el).onclick = async () => {
      if (!await App.confirm('이 기록을 삭제할까요?', '삭제', true)) return;
      s.logs = s.logs.filter(x => x !== l); Store.save(); history.back();
    };
  }
};
App.route('/log/:id', App.pages.logDetail);

/* 일일 근무일지 (인쇄용) */
App.pages.report = {
  id: 'report', tab: 'log', title: '일일 근무일지',
  render(p) {
    const s = Store.state, day = p.day;
    const logs = s.logs.filter(l => sameDay(l.at, day)).sort((a, b) => a.at - b.at);
    const rounds = s.rounds.filter(r => sameDay(r.startedAt, day));
    const visitors = s.visitors.filter(v => sameDay(v.inAt, day));
    const hz = s.hazards.filter(h => h.status !== '완료');
    const ho = s.handovers.filter(h => sameDay(h.at, day));
    return `
      <div class="no-print btns mb8"><button class="btn b-navy" onclick="window.print()">🖨️ 인쇄 / PDF 저장</button></div>
      <div class="card report">
        <h2>학교보안관 근무일지</h2>
        <p class="center muted">${esc(s.settings.school)} · ${fmtDate(keyToTs(day))} · 근무자 ${esc(s.settings.guard)} (${esc(s.settings.shift)})</p>
        <h3 class="mt12">1. 근무 요약</h3>
        <table><tr><th>순찰</th><td>${rounds.length}회 (지점 확인 ${rounds.reduce((n, r) => n + r.checks.length, 0)}건, 이상 ${rounds.reduce((n, r) => n + r.checks.filter(c => c.status === 'issue').length, 0)}건)</td></tr>
        <tr><th>특이사항</th><td>${logs.filter(l => l.type !== 'patrol').length}건</td></tr>
        <tr><th>방문객</th><td>${visitors.length}명</td></tr>
        <tr><th>미조치 위험시설</th><td>${hz.length}건</td></tr></table>
        <h3 class="mt12">2. 시간대별 기록</h3>
        <table><tr><th style="width:52px">시각</th><th>내용</th><th>조치</th></tr>
        ${logs.map(l => `<tr><td>${fmtTime(l.at)}</td><td><b>${esc(l.title)}</b>${l.place ? '<br>장소: ' + esc(l.place) : ''}${l.who ? '<br>대상: ' + esc(l.who) : ''}${l.what ? '<br>' + esc(l.what) : ''}</td><td style="white-space:pre-wrap">${esc(l.action)}${l.followup ? '\n→ ' + esc(l.followup) : ''}</td></tr>`).join('') || '<tr><td colspan="3">기록 없음</td></tr>'}
        </table>
        <h3 class="mt12">3. 방문객 출입</h3>
        <table><tr><th>입실</th><th>퇴실</th><th>구분·목적</th><th>방문증</th></tr>
        ${visitors.map(v => `<tr><td>${fmtTime(v.inAt)}</td><td>${v.outAt ? fmtTime(v.outAt) : '체류'}</td><td>${esc(v.type)} · ${esc(v.purpose)}</td><td>#${v.badge}</td></tr>`).join('') || '<tr><td colspan="4">없음</td></tr>'}
        </table>
        <h3 class="mt12">4. 미조치 위험시설</h3>
        <table>${hz.map(h => `<tr><td>${esc(h.title)}</td><td>${esc(h.place)}</td><td>${h.severity}·${h.status}</td><td>${daysSince(h.createdAt)}일</td></tr>`).join('') || '<tr><td>없음</td></tr>'}</table>
        <h3 class="mt12">5. 인수인계</h3>
        <table>${ho.map(h => `<tr><td style="width:52px">${esc(h.priority)}</td><td>${esc(h.text)}</td></tr>`).join('') || '<tr><td>없음</td></tr>'}</table>
        <p style="text-align:right;margin-top:18px">작성자: ${esc(s.settings.guard)} (서명) ________</p>
      </div>`;
  }
};
App.route('/report/:day', App.pages.report);
