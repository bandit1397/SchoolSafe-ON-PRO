/* 홈 대시보드 */
'use strict';
App.pages.home = {
  id: 'home', title: () => Store.state.settings.school || '학교안심ON PRO',
  render() {
    const s = Store.state;
    const todayRounds = s.rounds.filter(r => isToday(r.startedAt));
    const active = s.rounds.find(r => !r.endedAt);
    const cpTotal = s.checkpoints.length;
    const openHaz = s.hazards.filter(h => h.status !== '완료');
    const onsite = s.visitors.filter(v => !v.outAt);
    const pendingHo = s.handovers.filter(h => !h.ack && !h.done);

    const now = new Date(); const nowMin = now.getHours() * 60 + now.getMinutes();
    const toMin = t => { const [h, m] = t.split(':').map(Number); return h * 60 + m; };
    const sched = [...s.schedule].sort((a, b) => toMin(a.time) - toMin(b.time));
    const upcoming = sched.filter(x => toMin(x.time) >= nowMin - 20).slice(0, 3);

    const todos = [];
    if (active) todos.push(`<a class="row click" href="#/patrol"><span class="tag t-blu">순찰중</span><div class="m"><span class="ttl">순찰 진행 중 ${active.checks.length}/${cpTotal}</span><small>${fmtTime(active.startedAt)} 시작</small></div>›</a>`);
    upcoming.forEach(x => todos.push(`<div class="row"><span class="tag ${toMin(x.time) <= nowMin ? 't-red' : 't-org'}">${esc(x.time)}</span><div class="m">${esc(x.task)}</div></div>`));
    openHaz.filter(h => h.severity === '높음').slice(0, 2).forEach(h => todos.push(`<a class="row click" href="#/hazard/${h.id}"><span class="tag t-red">위험</span><div class="m"><span class="ttl">${esc(h.title)}</span><small>${esc(h.status)} · ${daysSince(h.createdAt)}일 경과</small></div>›</a>`));
    onsite.filter(v => Date.now() - v.inAt > 2 * 3600000).forEach(v => todos.push(`<a class="row click" href="#/visit"><span class="tag t-org">방문</span><div class="m"><span class="ttl">${esc(v.type)} 장시간 체류</span><small>${fmtTime(v.inAt)} 입실 · ${elapsed(v.inAt)} 경과 · 방문증 #${v.badge}</small></div>›</a>`));
    if (pendingHo.length) todos.push(`<a class="row click" href="#/handover"><span class="tag t-blu">인계</span><div class="m"><span class="ttl">확인하지 않은 인수인계 ${pendingHo.length}건</span></div>›</a>`);

    const recent = [...s.logs].sort((a, b) => b.at - a.at).filter(l => isToday(l.at)).slice(0, 4);
    const roundDone = todayRounds.filter(r => r.endedAt).length;
    return `
      <button class="sos" onclick="App.go('/alert')">
        <div class="ic">🚨</div>
        <div><b>긴급 위기 알림</b><span>상황 선택 → 교직원 일괄 문자 · 112/119 연결</span></div>
      </button>
      <div class="card">
        <h3>오늘 근무 현황 <small>${fmtDate(Date.now())} · ${esc(s.settings.guard)} ${esc(s.settings.shift)}</small></h3>
        <div class="kpis">
          <a class="kpi" href="#/patrol"><div class="n">${roundDone}${active ? '+1' : ''}회</div><div class="l">순찰</div></a>
          <a class="kpi" href="#/hazard"><div class="n ${openHaz.length ? 'red' : ''}">${openHaz.length}</div><div class="l">미조치 위험</div></a>
          <a class="kpi" href="#/visit"><div class="n">${onsite.length}</div><div class="l">교내 방문객</div></a>
        </div>
      </div>
      <div class="card">
        <h3>업무 메뉴</h3>
        <div class="grid4">
          <a class="mod" href="#/patrol"><i>📍</i>스마트순찰</a>
          <a class="mod" href="#/manual"><i>📘</i>대응매뉴얼</a>
          <a class="mod" href="#/firstaid"><i>🚑</i>응급대응</a>
          <a class="mod" href="#/hazard"><i>⚠️</i>위험시설</a>
          <a class="mod" href="#/log"><i>🎙️</i>근무일지</a>
          <a class="mod" href="#/visit"><i>🪪</i>방문객</a>
          <a class="mod" href="#/handover"><i>🔁</i>인수인계</a>
          <a class="mod" href="#/stats"><i>📊</i>안전통계</a>
        </div>
      </div>
      <div class="card">
        <h3>지금 할 일 <small>근무 일정·현황 기반</small></h3>
        ${todos.length ? todos.join('') : '<div class="empty">지금 처리할 일이 없습니다 👍</div>'}
      </div>
      <div class="card">
        <h3>오늘 기록 <a class="b-ghost btn sm" href="#/log">전체 ›</a></h3>
        ${recent.length ? recent.map(App.logRow).join('') : '<div class="empty">오늘 기록이 아직 없습니다</div>'}
      </div>`;
  }
};
App.route('/', App.pages.home);

/* 근무일지 한 줄 (여러 화면에서 사용) */
App.logRow = l => {
  const [ic, name, cls] = App.LOG_TYPES[l.type] || App.LOG_TYPES.note;
  return `<a class="row click" href="#/log/${l.id}"><span class="tag ${cls}">${fmtTime(l.at)}</span><div class="m"><span class="ttl">${ic} ${esc(l.title || name)}</span><small>${esc([l.place, l.what].filter(Boolean).join(' · ')).slice(0, 80)}</small></div>›</a>`;
};
