/* 위험시설 개선관리 — 사진 신고 → 담당 배정 → 조치 완료 추적 */
'use strict';
const hazardForm = (h = {}) => `
  ${h.id ? '' : App.photoInput()}
  <label class="f">제목</label><input class="inp" id="hTitle" value="${esc(h.title || '')}" placeholder="예: 후문 펜스 하단 파손">
  <label class="f">위치</label>
  <input class="inp" id="hPlace" list="placeList" value="${esc(h.place || '')}" placeholder="예: 체육관 2층 비상구">
  <datalist id="placeList">${App.places().map(p => `<option value="${esc(p)}">`).join('')}</datalist>
  <label class="f">유형</label><div class="chips" id="hCat">${App.HAZARD_CATS.map((c, i) => `<span class="chip ${(h.category ? h.category === c : i === 0) ? 'on' : ''}">${c}</span>`).join('')}</div>
  <label class="f">위험도</label><div class="chips" id="hSev">${Object.keys(App.SEVERITY).map(c => `<span class="chip ${(h.severity || '중간') === c ? 'on' : ''}">${c}</span>`).join('')}</div>
  <label class="f">내용</label><textarea class="inp" id="hDesc" placeholder="상태, 위험한 이유, 임시 조치 내용">${esc(h.desc || '')}</textarea>
  <label class="f">조치 담당 (선택)</label>
  <input class="inp" id="hAs" list="asList" value="${esc(h.assignee || '')}" placeholder="예: 시설주무관">
  <datalist id="asList">${Store.state.contacts.map(c => `<option value="${esc(c.name)}">`).join('')}</datalist>`;
const readHazardForm = el => ({
  title: $('#hTitle', el).value.trim(), place: $('#hPlace', el).value.trim(), category: App.chipVal($('#hCat', el)),
  severity: App.chipVal($('#hSev', el)), desc: $('#hDesc', el).value.trim(), assignee: $('#hAs', el).value.trim()
});

App.newHazard = (preset = {}) => sheet('위험요소 신고', hazardForm(preset) + '<button class="btn b-navy block mt12" id="hSave">등록</button>', (el, close) => {
  const getPhoto = App.bindPhotoInput(el);
  $$('.chips', el).forEach(g => App.bindChips(g));
  $('#hSave', el).onclick = async () => {
    const v = readHazardForm(el);
    if (!v.title) { toast('제목을 입력하세요'); return; }
    const photoId = await getPhoto();
    const h = Object.assign({ id: uid(), createdAt: Date.now(), status: v.assignee ? '조치중' : '접수', photoId, history: [{ at: Date.now(), status: '접수', note: '신고 등록' }] }, v);
    if (v.assignee) h.history.push({ at: Date.now(), status: '조치중', note: `${v.assignee} 배정` });
    Store.state.hazards.push(h);
    App.addLog({ type: 'hazard', category: v.category, title: `위험요소 신고: ${v.title}`, place: v.place, what: v.desc, action: `위험시설 등록(위험도 ${v.severity})${v.assignee ? ', ' + v.assignee + ' 조치 요청' : ''}`, source: 'hazard' });
    close(); toast('등록했습니다'); App.go('/hazard/' + h.id);
  };
});

App.pages.hazard = {
  id: 'hazard', tab: 'home', title: '위험시설 개선관리',
  filter: '미완료',
  render() {
    const all = [...Store.state.hazards].sort((a, b) => (a.status === '완료') - (b.status === '완료') || ({ 높음: 0, 중간: 1, 낮음: 2 }[a.severity] - { 높음: 0, 중간: 1, 낮음: 2 }[b.severity]) || b.createdAt - a.createdAt);
    const f = this.filter;
    const list = all.filter(h => f === '전체' || (f === '미완료' ? h.status !== '완료' : h.status === f));
    const cnt = k => all.filter(h => k === '미완료' ? h.status !== '완료' : h.status === k).length;
    return `
      <button class="btn b-navy block mb8" id="new">＋ 📷 위험요소 신고</button>
      <div class="chips" id="flt">${['미완료', '접수', '조치중', '완료', '전체'].map(k => `<span class="chip ${k === f ? 'on' : ''}" data-v="${k}">${k} ${k === '전체' ? all.length : cnt(k)}</span>`).join('')}</div>
      <div class="card">
        ${list.length ? list.map(h => {
          const late = h.status !== '완료' && daysSince(h.createdAt) >= (h.severity === '높음' ? 2 : 7);
          return `<a class="row click" href="#/hazard/${h.id}"><div class="photo">${h.photoId ? `<img data-photo="${h.photoId}" alt="">` : '⚠️'}</div><div class="m"><span class="ttl">${esc(h.title)}</span><small>${esc(h.place)} · ${fmtShort(h.createdAt)} · <span class="tag ${App.SEVERITY[h.severity]}">${h.severity}</span>${late ? ' <span class="tag t-red">지연 ' + daysSince(h.createdAt) + '일</span>' : ''}</small></div><span class="tag ${App.HAZARD_STATUS[h.status]}">${h.status}</span></a>`;
        }).join('') : '<div class="empty">해당하는 항목이 없습니다</div>'}
      </div>`;
  },
  mount(el) {
    $('#new', el).onclick = () => App.newHazard();
    App.bindChips($('#flt', el), v => { this.filter = v; App.rerender(); });
  }
};
App.route('/hazard', App.pages.hazard);

App.pages.hazardDetail = {
  id: 'hazardDetail', tab: 'home', title: '위험요소 상세',
  render(p) {
    const h = Store.state.hazards.find(x => x.id === p.id);
    if (!h) return '<div class="empty">항목을 찾을 수 없습니다</div>';
    const next = { 접수: '조치중', 조치중: '완료' }[h.status];
    return `
      ${h.photoId ? `<div class="card" style="padding:8px"><img class="photo-lg" data-photo="${h.photoId}" alt="현장 사진"></div>` : ''}
      <div class="card">
        <h3>${esc(h.title)} <span class="tag ${App.HAZARD_STATUS[h.status]}">${h.status}</span></h3>
        <table class="kv">
          <tr><td>위치</td><td>${esc(h.place)}</td></tr>
          <tr><td>유형</td><td>${esc(h.category)}</td></tr>
          <tr><td>위험도</td><td><span class="tag ${App.SEVERITY[h.severity]}">${h.severity}</span></td></tr>
          <tr><td>담당</td><td>${esc(h.assignee || '미배정')}</td></tr>
          <tr><td>내용</td><td style="white-space:pre-wrap">${esc(h.desc)}</td></tr>
          <tr><td>경과</td><td>${daysSince(h.createdAt)}일 (${fmtDT(h.createdAt)} 신고)</td></tr>
        </table>
      </div>
      <div class="card"><h3>처리 이력</h3>
        ${h.history.map(x => `<div class="row"><span class="tag ${App.HAZARD_STATUS[x.status]}">${x.status}</span><div class="m">${esc(x.note)}<small>${fmtDT(x.at)}</small></div></div>`).join('')}
      </div>
      ${next ? `
        <label class="f">${next === '조치중' ? '조치 담당자 / 메모' : '조치 결과'}</label>
        <input class="inp" id="note" placeholder="${next === '조치중' ? '예: 시설주무관 배정, 임시 차단' : '예: 펜스 보수 완료 확인'}">
        <button class="btn ${next === '완료' ? 'b-green' : 'b-navy'} block mt8" id="adv">${next === '완료' ? '✅ 조치 완료 처리' : '🔧 조치중으로 변경'}</button>` : ''}
      <div class="btns mt8">
        <button class="btn b-line" id="share">📤 조치 요청 공유</button>
        <button class="btn b-line" id="edit">✏️ 수정</button>
      </div>
      <button class="btn b-ghost block mt8" id="del" style="color:var(--red)">삭제</button>`;
  },
  mount(el, p) {
    const s = Store.state, h = s.hazards.find(x => x.id === p.id); if (!h) return;
    $('#adv', el) && ($('#adv', el).onclick = () => {
      const next = { 접수: '조치중', 조치중: '완료' }[h.status];
      const note = $('#note', el).value.trim() || (next === '완료' ? '조치 완료' : '조치 시작');
      h.status = next; h.history.push({ at: Date.now(), status: next, note });
      if (next === '조치중' && !h.assignee && note) h.assignee = note.split(/[,\s]/)[0];
      if (next === '완료') App.addLog({ type: 'hazard', category: h.category, title: `위험요소 조치 완료: ${h.title}`, place: h.place, what: h.desc, action: note, followup: `신고 후 ${daysSince(h.createdAt)}일 만에 조치`, source: 'hazard' });
      Store.save(); App.rerender();
    });
    $('#share', el).onclick = () => App.share('위험시설 조치 요청', `[위험시설 조치 요청] ${s.settings.school}\n■ ${h.title}\n■ 위치: ${h.place}\n■ 위험도: ${h.severity} / 상태: ${h.status}\n■ 내용: ${h.desc}\n■ 신고: ${fmtDT(h.createdAt)} (${daysSince(h.createdAt)}일 경과)\n- 보안관 ${s.settings.guard}`);
    $('#edit', el).onclick = () => sheet('수정', hazardForm(h) + '<button class="btn b-navy block mt12" id="hSave">저장</button>', (sel, close) => {
      $$('.chips', sel).forEach(g => App.bindChips(g));
      $('#hSave', sel).onclick = () => { Object.assign(h, readHazardForm(sel)); Store.save(); close(); App.rerender(); };
    });
    $('#del', el).onclick = async () => {
      if (!await App.confirm('이 항목을 삭제할까요?', '삭제', true)) return;
      if (h.photoId) Photos.del(h.photoId);
      s.hazards = s.hazards.filter(x => x !== h); Store.save(); App.go('/hazard');
    };
  }
};
App.route('/hazard/:id', App.pages.hazardDetail);
