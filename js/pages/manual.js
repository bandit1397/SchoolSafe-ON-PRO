/* 상황별 대응 매뉴얼 — 체크하며 진행, 시각 자동 기록 → 근무일지 */
'use strict';
const adminContact = () => {
  const c = Store.state.contacts;
  return c.find(x => /교감|안전/.test(x.name)) || c.find(x => x.role === '관리자') || null;
};
App.stepActions = (st, situation) => {
  const a = [];
  if (st.call === '112' || st.call === '119') a.push(`<a class="btn b-red sm" href="tel:${st.call}" data-callrec="${st.call}">📞 ${st.call}</a>`);
  if (st.call === 'admin') { const c = adminContact(); if (c) a.push(`<a class="btn b-line sm" href="${App.tel(c.phone)}" data-callrec="${esc(c.name)}">📞 ${esc(c.name)}</a>`); }
  if (st.alert) a.push(`<a class="btn b-line sm" href="#/alert/${encodeURIComponent(st.alert)}">🚨 위기알림</a>`);
  if (st.go) a.push(`<a class="btn b-line sm" href="#${st.go}">바로가기 ›</a>`);
  return a.length ? `<div class="acts">${a.join('')}</div>` : '';
};

App.pages.manual = {
  id: 'manual', title: '상황별 대응 매뉴얼',
  render() {
    const recent = Store.state.responses.filter(r => r.endedAt).sort((a, b) => b.startedAt - a.startedAt).slice(0, 5);
    const live = Store.state.responses.filter(r => !r.endedAt);
    return `
      ${live.map(r => { const m = App.MANUALS.find(x => x.id === r.manualId); return `<a class="card row click" href="#/manual/${r.manualId}" style="display:flex;padding:14px"><span class="tag t-red">진행중</span><div class="m"><span class="ttl">${m.icon} ${esc(m.title)}</span><small>${fmtTime(r.startedAt)} 시작 · ${Object.keys(r.steps).length}/${m.steps.length}단계</small></div>›</a>`; }).join('')}
      <div class="card">
        <h3>상황을 선택하세요</h3>
        ${App.MANUALS.map(m => `<a class="row click" href="#/manual/${m.id}"><span style="font-size:24px">${m.icon}</span><div class="m"><span class="ttl">${esc(m.title)}</span><small>${esc(m.summary)}</small></div>›</a>`).join('')}
      </div>
      <a class="card row click" href="#/firstaid" style="display:flex;padding:14px"><span style="font-size:24px">🚑</span><div class="m"><span class="ttl">응급환자 대응</span><small>심정지·기도폐쇄·경련·출혈·골절·알레르기</small></div>›</a>
      ${recent.length ? `<div class="card"><h3>최근 대응 기록</h3>${recent.map(r => { const m = App.MANUALS.find(x => x.id === r.manualId); return `<div class="row"><span class="tag t-gry">${fmtShort(r.startedAt)}</span><div class="m">${m ? esc(m.title) : ''}<small>${Object.keys(r.steps).length}단계 완료 · ${Math.round((r.endedAt - r.startedAt) / 60000)}분 소요</small></div></div>`; }).join('')}</div>` : ''}
      <p class="muted center">일반 지침을 정리한 초기대응 안내입니다. 소속 학교·교육청 지침을 우선하세요.</p>`;
  }
};
App.route('/manual', App.pages.manual);

App.pages.manualDetail = {
  id: 'manualDetail', tab: 'manual', title: p => (App.MANUALS.find(m => m.id === p.id) || {}).title || '대응 매뉴얼',
  render(p) {
    const m = App.MANUALS.find(x => x.id === p.id);
    if (!m) return '<div class="empty">매뉴얼을 찾을 수 없습니다</div>';
    const r = Store.state.responses.find(x => x.manualId === m.id && !x.endedAt);
    const n = r ? Object.keys(r.steps).length : 0;
    return `
      <div class="warn mb8">⚠️ ${esc(m.caution)}</div>
      <div class="card">
        <h3>${m.icon} ${esc(m.title)} ${r ? `<small>${fmtTime(r.startedAt)} 시작 · ${n}/${m.steps.length}</small>` : ''}</h3>
        ${r ? `<div class="progress"><div style="width:${n / m.steps.length * 100}%"></div></div>` : ''}
        ${m.steps.map((st, i) => {
          const at = r && r.steps[i];
          return `<div class="step ${at ? 'done' : ''}"><span class="no">${i + 1}</span><div class="tx">${at ? `<span class="when">✔ ${fmtTime(at)}</span>` : ''}${esc(st.t)}${App.stepActions(st)}</div>${r ? `<input type="checkbox" data-i="${i}" ${at ? 'checked' : ''} aria-label="${i + 1}단계 완료">` : ''}</div>`;
        }).join('')}
      </div>
      ${r ? `
        <label class="f">현장 메모 (선택)</label>
        <textarea class="inp" id="memo" placeholder="인상착의, 경찰 도착 시각, 특이사항 등">${esc(r.memo || '')}</textarea>
        <div class="btns mt12"><button class="btn b-line" id="cancel">취소</button><button class="btn b-navy" id="end">대응 종료 · 일지 저장</button></div>`
        : `<button class="btn b-red block" id="begin">▶ 대응 시작 (단계별 시각 기록)</button><p class="muted center mt8">시작하지 않고 읽기만 해도 됩니다</p>`}`;
  },
  mount(el, p) {
    const s = Store.state;
    const m = App.MANUALS.find(x => x.id === p.id); if (!m) return;
    const r = s.responses.find(x => x.manualId === m.id && !x.endedAt);
    $$('[data-callrec]', el).forEach(a => a.addEventListener('click', () => {
      if (r) { r.calls = r.calls || []; r.calls.push({ at: Date.now(), to: a.dataset.callrec }); Store.save(); }
    }));
    $('#begin', el) && ($('#begin', el).onclick = () => {
      s.responses.push({ id: uid(), manualId: m.id, startedAt: Date.now(), endedAt: null, steps: {}, memo: '', calls: [] });
      Store.save(); App.rerender();
    });
    if (!r) return;
    $$('input[data-i]', el).forEach(cb => cb.onchange = () => {
      if (cb.checked) r.steps[cb.dataset.i] = Date.now(); else delete r.steps[cb.dataset.i];
      Store.save(); App.rerender();
    });
    $('#memo', el).oninput = e => { r.memo = e.target.value; Store.save(); };
    $('#cancel', el).onclick = async () => {
      if (!await App.confirm('진행 중인 대응 기록을 삭제할까요?', '삭제', true)) return;
      s.responses = s.responses.filter(x => x !== r); Store.save(); App.rerender();
    };
    $('#end', el).onclick = () => {
      r.endedAt = Date.now();
      const timeline = Object.entries(r.steps).sort((a, b) => a[1] - b[1]).map(([i, t]) => `${fmtTime(t)} ${m.steps[i].t.replace(/\.$/, '')}`);
      const calls = (r.calls || []).map(c => `${fmtTime(c.at)} ${c.to} 전화`);
      App.addLog({
        type: 'response', category: m.title, title: `${m.title} 대응`, place: '',
        what: r.memo || `${m.title} 상황 발생`, action: [...timeline, ...calls].join('\n'),
        followup: `${Object.keys(r.steps).length}/${m.steps.length}단계 수행, ${Math.max(1, Math.round((r.endedAt - r.startedAt) / 60000))}분 소요`, source: 'manual'
      });
      Store.save(); toast('대응 기록을 근무일지에 저장했습니다'); App.go('/manual');
    };
  }
};
App.route('/manual/:id', App.pages.manualDetail);
