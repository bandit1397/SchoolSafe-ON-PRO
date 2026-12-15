/* 근무 인수인계 */
'use strict';
const HO_PRI = { 중요: 't-red', 주의: 't-org', 공지: 't-blu' };
App.addHandover = (priority, text) => {
  Store.state.handovers.push({ id: uid(), at: Date.now(), from: `${Store.state.settings.guard}(${Store.state.settings.shift})`, priority, text, ack: null, done: false });
  Store.save();
};

App.pages.handover = {
  id: 'handover', tab: 'home', title: '근무 인수인계',
  render() {
    const s = Store.state;
    const open = s.handovers.filter(h => !h.done).sort((a, b) => Object.keys(HO_PRI).indexOf(a.priority) - Object.keys(HO_PRI).indexOf(b.priority) || b.at - a.at);
    const done = s.handovers.filter(h => h.done).sort((a, b) => b.at - a.at).slice(0, 8);
    const openHz = s.hazards.filter(h => h.status !== '완료');
    const todayNotes = s.logs.filter(l => isToday(l.at) && l.type !== 'patrol');
    const row = h => `<div class="row"><span class="tag ${HO_PRI[h.priority]}">${h.priority}</span><div class="m">${esc(h.text)}<small>${fmtShort(h.at)} · ${esc(h.from)}${h.ack ? ` · ✔ ${esc(h.ack.by)} 확인 ${fmtShort(h.ack.at)}` : ''}</small></div>
      ${h.done ? '' : h.ack ? `<button class="btn b-line sm" data-done="${h.id}">완료</button>` : `<button class="btn b-navy sm" data-ack="${h.id}">확인</button>`}</div>`;
    return `
      <div class="card">
        <h3>📌 전달 사항 <small>${open.length}건</small></h3>
        ${open.length ? open.map(row).join('') : '<div class="empty">미처리 인수인계가 없습니다</div>'}
      </div>
      <div class="card">
        <h3>새 전달 사항</h3>
        <div class="chips" id="pri">${Object.keys(HO_PRI).map((k, i) => `<span class="chip ${i === 1 ? 'on' : ''}">${k}</span>`).join('')}</div>
        <textarea class="inp" id="hoText" placeholder="예: 후문 펜스 임시 차단 — 야간 순찰 시 확인 바랍니다"></textarea>
        <button class="btn b-navy block mt8" id="add">추가</button>
        <div class="btns mt8">
          <button class="btn b-line sm" id="impHz" ${openHz.length ? '' : 'disabled'}>⚠️ 미조치 위험 ${openHz.length}건 불러오기</button>
          <button class="btn b-line sm" id="impLog" ${todayNotes.length ? '' : 'disabled'}>📝 오늘 특이사항 ${todayNotes.length}건</button>
        </div>
      </div>
      <button class="btn b-line block" id="share">📤 인수인계 내용 메신저로 보내기</button>
      ${done.length ? `<div class="card mt12"><h3>완료된 항목</h3>${done.map(row).join('')}</div>` : ''}`;
  },
  mount(el) {
    const s = Store.state;
    App.bindChips($('#pri', el));
    $('#add', el).onclick = () => {
      const t = $('#hoText', el).value.trim(); if (!t) { toast('내용을 입력하세요'); return; }
      App.addHandover(App.chipVal($('#pri', el)), t); App.rerender();
    };
    $('#impHz', el).onclick = () => {
      s.hazards.filter(h => h.status !== '완료').forEach(h => {
        const text = `[위험시설] ${h.title} (${h.place}) — ${h.status}, ${daysSince(h.createdAt)}일 경과`;
        if (!s.handovers.some(x => !x.done && x.text === text)) App.addHandover(h.severity === '높음' ? '중요' : '주의', text);
      });
      App.rerender();
    };
    $('#impLog', el).onclick = () => {
      s.logs.filter(l => isToday(l.at) && l.type !== 'patrol').forEach(l => {
        const text = `[${fmtTime(l.at)}] ${l.title}${l.place ? ' (' + l.place + ')' : ''}${l.followup ? ' — ' + l.followup : ''}`;
        if (!s.handovers.some(x => x.text === text)) App.addHandover(l.type === 'alert' || l.type === 'firstaid' ? '중요' : '주의', text);
      });
      App.rerender();
    };
    $$('[data-ack]', el).forEach(b => b.onclick = () => sheet('인수인계 확인', '<label class="f">확인자</label><input class="inp" id="by" placeholder="예: 야간 보안관 박OO">' + '<button class="btn b-navy block mt12" id="ok">확인 완료</button>', (sel, close) => {
      $('#ok', sel).onclick = () => {
        const h = s.handovers.find(x => x.id === b.dataset.ack);
        h.ack = { at: Date.now(), by: $('#by', sel).value.trim() || '다음 근무자' }; Store.save(); close(); App.rerender();
      };
    }));
    $$('[data-done]', el).forEach(b => b.onclick = () => { s.handovers.find(x => x.id === b.dataset.done).done = true; Store.save(); App.rerender(); });
    $('#share', el).onclick = () => {
      const open = s.handovers.filter(h => !h.done);
      App.share('인수인계', `[인수인계] ${s.settings.school} ${fmtDT(Date.now())}\n${s.settings.guard}(${s.settings.shift}) → 다음 근무자\n\n${open.map(h => `■ [${h.priority}] ${h.text}`).join('\n') || '특이사항 없음'}`);
    };
  }
};
App.route('/handover', App.pages.handover);
