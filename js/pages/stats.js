/* 안전 통계 — 시간대·장소·유형 분석, 순찰 이행률, 위험시설 처리 기간 */
'use strict';
const SLOTS = [
  ['등교', 7, 9], ['오전', 9, 12], ['점심', 12, 13], ['오후', 13, 15], ['하교', 15, 17], ['방과후', 17, 20], ['야간', 20, 31]
];
const slotOf = t => { const h = new Date(t).getHours(); const hh = h < 7 ? h + 24 : h; return (SLOTS.find(([, a, b]) => hh >= a && hh < b) || SLOTS[6])[0]; };
const countBy = (arr, f) => arr.reduce((m, x) => { const k = f(x); if (k) m[k] = (m[k] || 0) + 1; return m; }, {});
const topN = (obj, n) => Object.entries(obj).sort((a, b) => b[1] - a[1]).slice(0, n);
const hbars = (pairs) => {
  const max = Math.max(1, ...pairs.map(p => p[1]));
  return pairs.map(([k, v]) => `<div class="hbar"><span class="lb">${esc(k)}</span><div class="tr"><div style="width:${v / max * 100}%"></div></div><b>${v}</b></div>`).join('') || '<div class="empty">데이터 없음</div>';
};

App.pages.stats = {
  id: 'stats', title: '안전 통계', days: 30,
  render() {
    const s = Store.state, days = this.days, since = Date.now() - days * 86400000;
    const ev = s.logs.filter(l => l.at >= since && l.type !== 'patrol');
    const bySlot = countBy(ev, l => slotOf(l.at));
    const slotMax = Math.max(1, ...Object.values(bySlot));
    const hotSlot = topN(bySlot, 1)[0];
    const byPlace = countBy(ev, l => l.place);
    const hotPlace = topN(byPlace, 1)[0];
    const byCat = countBy(ev, l => l.category);
    const rounds = s.rounds.filter(r => r.startedAt >= since && r.endedAt);
    const cpN = s.checkpoints.length || 1;
    const rate = rounds.length ? Math.round(rounds.reduce((n, r) => n + Math.min(r.checks.length, cpN), 0) / (rounds.length * cpN) * 100) : 0;
    const qrRate = rounds.length ? Math.round(rounds.reduce((n, r) => n + r.checks.filter(c => c.method === 'qr').length, 0) / Math.max(1, rounds.reduce((n, r) => n + r.checks.length, 0)) * 100) : 0;
    const issueByCp = {};
    rounds.forEach(r => r.checks.filter(c => c.status === 'issue').forEach(c => { const n = (s.checkpoints.find(x => x.id === c.cpId) || {}).name; if (n) issueByCp[n] = (issueByCp[n] || 0) + 1; }));
    const hz = s.hazards.filter(h => h.createdAt >= since || h.status !== '완료');
    const doneHz = s.hazards.filter(h => h.status === '완료' && h.createdAt >= since);
    const avgDays = doneHz.length ? (doneHz.reduce((n, h) => n + ((h.history.find(x => x.status === '완료') || {}).at - h.createdAt) / 86400000, 0) / doneHz.length).toFixed(1) : '-';

    const insights = [];
    if (hotSlot && hotSlot[1] >= 3) insights.push(`<b>${hotSlot[0]}</b> 시간대에 특이사항이 가장 많습니다(${hotSlot[1]}건, ${Math.round(hotSlot[1] / ev.length * 100)}%). 이 시간대 고정 배치를 권장합니다.`);
    if (hotPlace && hotPlace[1] >= 3) insights.push(`<b>${esc(hotPlace[0])}</b>에서 ${hotPlace[1]}건이 발생했습니다. 순찰 빈도 상향, CCTV·조명 보강 건의를 검토하세요.`);
    const hzLate = s.hazards.filter(h => h.status !== '완료' && h.severity === '높음' && daysSince(h.createdAt) >= 2);
    if (hzLate.length) insights.push(`위험도 높음 항목 <b>${hzLate.length}건</b>이 2일 이상 미조치 상태입니다. 행정실에 조치 일정 확인이 필요합니다.`);
    if (rounds.length && rate < 90) insights.push(`순찰 지점 확인율이 <b>${rate}%</b>입니다. 누락되는 지점을 확인하세요.`);

    return `
      <div class="chips" id="per">${[7, 30, 90].map(d => `<span class="chip ${d === days ? 'on' : ''}" data-v="${d}">최근 ${d}일</span>`).join('')}</div>
      <div class="card">
        <div class="kpis">
          <div class="kpi"><div class="n">${ev.length}</div><div class="l">특이사항</div></div>
          <div class="kpi"><div class="n">${rounds.length}</div><div class="l">순찰 (확인율 ${rate}%)</div></div>
          <div class="kpi"><div class="n">${avgDays}</div><div class="l">위험 조치 평균(일)</div></div>
        </div>
      </div>
      ${insights.length ? `<div class="card"><h3>💡 분석 결과</h3>${insights.map(t => `<div class="row"><div class="m" style="line-height:1.55">${t}</div></div>`).join('')}</div>` : ''}
      <div class="card"><h3>시간대별 특이사항</h3>
        <div class="bars">${SLOTS.map(([k]) => { const v = bySlot[k] || 0; return `<div class="b ${hotSlot && hotSlot[0] === k && v ? 'hot' : ''}" style="height:${v / slotMax * 100}%"><em>${v}</em><span>${k}</span></div>`; }).join('')}</div>
      </div>
      <div class="card"><h3>장소별 발생 TOP 6</h3>${hbars(topN(byPlace, 6))}</div>
      <div class="card"><h3>유형별</h3>${hbars(topN(byCat, 8))}</div>
      <div class="card"><h3>순찰 지점별 이상 발견</h3>${hbars(topN(issueByCp, 6))}<p class="muted mt8">QR 인증 비율 ${qrRate}% (수동 확인은 사유와 함께 기록됨)</p></div>
      <div class="card"><h3>위험시설 현황</h3>
        <div class="kpis">
          ${['접수', '조치중', '완료'].map(k => `<div class="kpi"><div class="n">${hz.filter(h => h.status === k).length}</div><div class="l">${k}</div></div>`).join('')}
        </div>
      </div>
      <p class="muted center">학교 보고·개선 건의 자료로 활용할 수 있습니다.</p>`;
  },
  mount(el) { App.bindChips($('#per', el), v => { this.days = +v; App.rerender(); }); }
};
App.route('/stats', App.pages.stats);
