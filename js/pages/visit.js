/* 방문객 출입관리 — 개인정보 최소 수집, 보관기간 경과 시 자동 파기 */
'use strict';
App.purgeVisitors = () => {
  const s = Store.state, days = +s.settings.retentionDays || 30;
  const before = s.visitors.length;
  s.visitors = s.visitors.filter(v => !v.outAt || daysSince(v.outAt) < days);
  if (s.visitors.length !== before) Store.save();
};

App.pages.visit = {
  id: 'visit', tab: 'home', title: '방문객 출입관리',
  render() {
    const s = Store.state;
    const on = s.visitors.filter(v => !v.outAt).sort((a, b) => a.inAt - b.inAt);
    const out = s.visitors.filter(v => v.outAt && isToday(v.inAt)).sort((a, b) => b.outAt - a.outAt);
    const row = v => {
      const long = !v.outAt && Date.now() - v.inAt > 2 * 3600000;
      return `<div class="row"><span class="tag ${v.outAt ? 't-gry' : 't-blu'}">#${v.badge}</span><div class="m"><span class="ttl">${esc(v.type)} · ${esc(v.purpose)}</span><small>${esc(v.name || '')}${v.dest ? ' → ' + esc(v.dest) : ''}${v.car ? ' · 🚗 ' + esc(v.car) : ''}<br>${fmtTime(v.inAt)} 입실${v.outAt ? ' ~ ' + fmtTime(v.outAt) + ' 퇴실' : ' · ' + elapsed(v.inAt) + ' 체류'}</small></div>${long ? '<span class="tag t-red">장시간</span>' : ''}${v.outAt ? '' : `<button class="btn b-line sm" data-out="${v.id}">퇴실</button>`}</div>`;
    };
    return `
      <button class="btn b-navy block mb8" id="add">＋ 방문객 입실 등록</button>
      <div class="card"><h3>현재 교내 방문객 <small>${on.length}명</small></h3>${on.length ? on.map(row).join('') : '<div class="empty">교내 체류 중인 방문객이 없습니다</div>'}</div>
      <div class="card"><h3>오늘 퇴실</h3>${out.length ? out.map(row).join('') : '<div class="empty">없음</div>'}</div>
      <p class="muted center">개인정보는 필요한 만큼만 기록하고, 퇴실 후 ${s.settings.retentionDays}일이 지나면 자동 삭제됩니다.</p>`;
  },
  mount(el) {
    const s = Store.state;
    $$('[data-out]', el).forEach(b => b.onclick = () => {
      const v = s.visitors.find(x => x.id === b.dataset.out);
      v.outAt = Date.now(); Store.save(); toast(`방문증 #${v.badge} 회수 · 퇴실 처리`); App.rerender();
    });
    $('#add', el).onclick = () => sheet('방문객 입실 등록', `
      <label class="f">구분</label><div class="chips" id="vType">${App.VISIT_TYPES.map((t, i) => `<span class="chip ${i === 0 ? 'on' : ''}">${t}</span>`).join('')}</div>
      <label class="f">방문 목적</label><input class="inp" id="vPurpose" placeholder="예: 담임 상담, 식자재 납품">
      <label class="f">방문처</label><input class="inp" id="vDest" placeholder="예: 3학년 2반, 행정실">
      <label class="f">성명 (선택)</label><input class="inp" id="vName" placeholder="예: 이OO">
      <label class="f">연락처 (선택)</label><input class="inp" id="vPhone" inputmode="tel">
      <label class="f">차량번호 (선택)</label><input class="inp" id="vCar">
      <div class="info mt8">방문증 번호 <b>#${s.badgeSeq}</b> 이 발급됩니다.</div>
      <button class="btn b-navy block mt12" id="vSave">입실 등록</button>`,
      (sel, close) => {
        App.bindChips($('#vType', sel));
        $('#vSave', sel).onclick = () => {
          const purpose = $('#vPurpose', sel).value.trim();
          if (!purpose) { toast('방문 목적을 입력하세요'); return; }
          s.visitors.push({ id: uid(), inAt: Date.now(), outAt: null, type: App.chipVal($('#vType', sel)), purpose, dest: $('#vDest', sel).value.trim(), name: $('#vName', sel).value.trim(), phone: $('#vPhone', sel).value.trim(), car: $('#vCar', sel).value.trim(), badge: s.badgeSeq++ });
          Store.save(); close(); toast('등록했습니다 · 방문증을 지급하세요'); App.rerender();
        };
      });
  }
};
App.route('/visit', App.pages.visit);
