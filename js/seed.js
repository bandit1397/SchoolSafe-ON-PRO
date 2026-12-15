/* 학교안심ON PRO — 시연용 가상 데이터 (가상의 학교·인물·연락처) */
'use strict';

App.seedDemo = () => {
  let seed = 20261215;
  const rnd = () => (seed = (seed * 1103515245 + 12345) % 2147483648) / 2147483648;
  const pick = a => a[Math.floor(rnd() * a.length)];
  const at = (daysAgo, h, m) => { const d = new Date(); d.setDate(d.getDate() - daysAgo); d.setHours(h, m, 0, 0); return d.getTime(); };

  const st = Object.assign(JSON.parse(JSON.stringify(Store.state)), {
    initialized: true,
    settings: Object.assign({}, Store.state.settings, {
      school: '가온초등학교(가상)', address: 'OO시 OO구 가온로 12', schoolPhone: '02-000-0000',
      guard: '김OO', guardPhone: '010-0000-0000', shift: '주간', retentionDays: 30
    }),
    contacts: [
      { id: uid(), name: '교장', role: '관리자', phone: '010-0000-0001' },
      { id: uid(), name: '교감(안전책임)', role: '관리자', phone: '010-0000-0002' },
      { id: uid(), name: '행정실장', role: '관리자', phone: '010-0000-0003' },
      { id: uid(), name: '보건교사', role: '교직원', phone: '010-0000-0004' },
      { id: uid(), name: '생활지도부장', role: '교직원', phone: '010-0000-0005' },
      { id: uid(), name: '시설주무관', role: '교직원', phone: '010-0000-0006' },
      { id: uid(), name: '야간 보안관', role: '교직원', phone: '010-0000-0007' },
      { id: uid(), name: '관할 지구대', role: '외부', phone: '02-000-0112' }
    ],
    checkpoints: [
      { id: 'cp1', name: '정문·경비실', desc: '출입 통제 상태, 차단기' },
      { id: 'cp2', name: '본관 중앙현관', desc: '출입문 잠금, 방문객 동선' },
      { id: 'cp3', name: '본관 뒤 화단', desc: '흡연·외부인 흔적' },
      { id: 'cp4', name: '체육관 뒤편', desc: '사각지대, 담장 상태' },
      { id: 'cp5', name: '후문·펜스', desc: '펜스 파손, 개폐 상태' },
      { id: 'cp6', name: '급식실 가스 차단기', desc: '가스 밸브·소화기' }
    ],
    aeds: [
      { id: uid(), place: '본관 1층 보건실 앞', checked: dayKey(at(14, 9, 0)) },
      { id: uid(), place: '체육관 입구', checked: dayKey(at(14, 9, 0)) }
    ],
    schedule: [
      { id: uid(), time: '08:00', task: '정문 등교 지도 · 차량 통제' },
      { id: uid(), time: '09:00', task: '정문 시정, 방문객 등록 체제 전환' },
      { id: uid(), time: '10:00', task: '1차 교내 순찰' },
      { id: uid(), time: '12:10', task: '점심시간 운동장·놀이터 안전 지도' },
      { id: uid(), time: '14:00', task: '2차 교내 순찰' },
      { id: uid(), time: '15:00', task: '하교 지도 · 후문 집중 관리' },
      { id: uid(), time: '16:30', task: '마감 순찰 · 인수인계 작성' }
    ],
    rounds: [], logs: [], hazards: [], visitors: [], handovers: [], responses: [], activeAlert: null, badgeSeq: 1
  });

  /* 지난 30일 근무일지 — 하교·등교 시간대, 후문·체육관 뒤에 사건이 몰리도록 */
  const samples = [
    { type: 'note', category: '흡연', title: '외부 청소년 흡연 적발', place: '체육관 뒤편', who: '외부 청소년 2명(중학생 추정)', what: '담장을 넘어와 흡연', action: '교외 퇴거, 교감 보고', hours: [15, 16] },
    { type: 'note', category: '무단출입', title: '외부인 무단 출입 제지', place: '후문·펜스', who: '성인 남성 1명', what: '파손된 펜스 틈으로 출입 시도', action: '출입 제지 후 정문 방문 등록 안내', hours: [8, 15, 16] },
    { type: 'note', category: '교통', title: '정문 앞 불법 정차 계도', place: '정문·경비실', who: '학부모 차량 3대', what: '등교 시간 정문 앞 정차로 학생 통행 방해', action: '계도 및 이동 요청', hours: [8] },
    { type: 'note', category: '안전사고', title: '학생 넘어짐 부상', place: '운동장', who: '3학년 학생 1명', what: '점심시간 달리다 넘어져 무릎 찰과상', action: '보건실 인계, 담임 통보', hours: [12] },
    { type: 'note', category: '분실물', title: '분실물 습득', place: '본관 중앙현관', who: '-', what: '파란 우산·실내화 가방 습득', action: '교무실 분실물함 인계', hours: [10, 14] },
    { type: 'note', category: '폭력', title: '학생 간 다툼 분리', place: '놀이터', who: '5학년 학생 2명', what: '놀이기구 순서로 몸싸움', action: '즉시 분리, 생활지도부장 인계', hours: [12, 15] },
    { type: 'note', category: '시설', title: '비상구 앞 적치물 발견', place: '체육관', who: '-', what: '체육관 2층 비상구 앞 매트 적치', action: '시설주무관에 정리 요청', hours: [10, 14] },
    { type: 'note', category: '무단출입', title: '배달원 교내 진입 제지', place: '정문·경비실', who: '배달 기사 1명', what: '교실까지 배달 시도', action: '정문에서 수령하도록 안내', hours: [11, 12] }
  ];
  for (let d = 29; d >= 1; d--) {
    const dow = new Date(at(d, 9, 0)).getDay();
    if (dow === 0 || dow === 6) continue;
    const n = 1 + Math.floor(rnd() * 3);
    for (let i = 0; i < n; i++) {
      const s = rnd() < 0.55 ? pick(samples.slice(0, 2)) : pick(samples);
      const h = pick(s.hours);
      st.logs.push({ id: uid(), at: at(d, h, Math.floor(rnd() * 59)), type: s.type, category: s.category, title: s.title, place: s.place, who: s.who, what: s.what, action: s.action, followup: '', raw: '', source: 'demo' });
    }
    /* 순찰 기록 */
    for (const [h, m] of [[10, 0], [14, 0]]) {
      const start = at(d, h, m);
      const checks = st.checkpoints.map((c, i) => ({
        cpId: c.id, at: start + i * 3 * 60000, method: rnd() < 0.9 ? 'qr' : 'manual',
        status: (c.id === 'cp4' || c.id === 'cp5') && rnd() < 0.3 ? 'issue' : 'ok', note: '', reason: ''
      })).filter(() => rnd() < 0.93);
      st.rounds.push({ id: uid(), startedAt: start, endedAt: start + 25 * 60000, checks });
    }
  }
  /* 오늘 */
  const t0 = at(0, 8, 5);
  st.logs.push({ id: uid(), at: t0, type: 'note', category: '교통', title: '정문 앞 불법 정차 계도', place: '정문·경비실', who: '학부모 차량 2대', what: '등교 시간 정문 앞 정차', action: '계도 및 이동 요청', followup: '', raw: '', source: 'demo' });

  /* 위험시설 */
  const hz = (daysAgo, title, place, cat, sev, status, desc, assignee) => {
    const created = at(daysAgo, 10, 20);
    const history = [{ at: created, status: '접수', note: '최초 신고' }];
    if (status !== '접수') history.push({ at: created + 86400000, status: '조치중', note: `${assignee} 배정` });
    if (status === '완료') history.push({ at: created + 3 * 86400000, status: '완료', note: '조치 완료 확인' });
    st.hazards.push({ id: uid(), createdAt: created, title, place, category: cat, severity: sev, status, desc, assignee, photoId: null, history });
  };
  hz(2, '후문 펜스 하단 파손', '후문·펜스', '출입 보안', '높음', '조치중', '펜스 하단이 30cm가량 벌어져 외부인 출입 흔적 있음. 임시 차단 테이프 설치.', '시설주무관');
  hz(1, '본관 서측 계단 미끄럼', '본관', '미끄럼·낙상', '중간', '접수', '계단 끝 미끄럼방지 패드 탈락, 겨울철 결빙 우려.', '');
  hz(0, '체육관 2층 비상구 앞 적치물', '체육관', '전기·화재', '높음', '접수', '비상구 앞 매트·장비 적치로 대피로 확보 안 됨.', '');
  hz(6, '통학로 가로등 고장', '통학로', '통학로·교통', '중간', '조치중', '후문 앞 통학로 가로등 2개 미점등. 구청 민원 접수.', '행정실장');
  hz(13, '놀이터 그네 체인 마모', '놀이터', '놀이·체육시설', '중간', '완료', '체인 연결부 마모로 교체 필요.', '시설주무관');
  hz(20, '급식실 뒤 배수구 덮개 들뜸', '급식실 가스 차단기', '시설 파손', '낮음', '완료', '배수구 덮개 들뜸으로 걸려 넘어질 위험.', '시설주무관');

  /* 방문객 */
  st.visitors.push(
    { id: uid(), inAt: at(0, 8, 10), outAt: null, name: '최OO', phone: '', type: '업체·납품', purpose: '급식 식자재 납품', dest: '급식실', car: '12가3456', badge: 1 },
    { id: uid(), inAt: at(0, 8, 20), outAt: at(0, 8, 25), name: '택배', phone: '', type: '택배·배달', purpose: '행정실 택배', dest: '행정실', car: '', badge: 2 },
    { id: uid(), inAt: at(0, 9, 30), outAt: null, name: '이OO', phone: '', type: '학부모', purpose: '3-2 담임 상담', dest: '3학년 2반', car: '', badge: 3 }
  );
  st.badgeSeq = 4;

  /* 인수인계 */
  st.handovers.push(
    { id: uid(), at: at(1, 16, 40), from: '김OO(주간)', priority: '중요', text: '후문 펜스 파손 — 임시 차단 테이프 설치. 야간 순찰 시 확인 바랍니다.', ack: null, done: false },
    { id: uid(), at: at(1, 16, 42), from: '김OO(주간)', priority: '공지', text: '내일 학부모 공개수업 — 09:00 정문 방문객 등록대 설치.', ack: null, done: false }
  );

  Store.replace(st);
};

/* 첫 실행 화면 */
App.pages.welcome = {
  id: 'welcome', title: '시작하기',
  render: () => `
    <div class="welcome">
      <div class="logo">🛡️</div>
      <h2>학교안심ON PRO</h2>
      <p>학교보안관 통합 안전관리 앱<br>위기알림 · 순찰 · 대응매뉴얼 · 응급대응 · 위험시설<br>근무일지 · 방문객 · 인수인계 · 통계</p>
      <button class="btn b-navy block" id="demo">🎬 시연용 가상 데이터로 시작</button>
      <button class="btn b-line block mt8" id="blank">빈 상태로 시작 (우리 학교 직접 입력)</button>
      <p class="muted mt12">모든 데이터는 이 기기 안에만 저장됩니다. 서버로 전송되지 않습니다.</p>
    </div>`,
  mount: () => {
    $('#demo').onclick = () => { App.seedDemo(); toast('가상 학교 데이터를 불러왔습니다'); App.go('/'); };
    $('#blank').onclick = () => {
      Store.state.initialized = true;
      Store.state.checkpoints = [{ id: 'cp1', name: '정문' }, { id: 'cp2', name: '후문' }, { id: 'cp3', name: '운동장' }, { id: 'cp4', name: '체육관' }];
      Store.save(); App.go('/settings');
    };
  }
};
