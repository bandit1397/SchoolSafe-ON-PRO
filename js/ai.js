/* 학교안심ON PRO — 근무일지 자동 정리
 * 1) 기본: 기기 안에서 동작하는 규칙 기반 정리 (인터넷·비용 불필요, 개인정보 외부 전송 없음)
 * 2) 선택: 본인 Claude API 키를 설정하면 Claude 로 더 정확하게 정리 */
'use strict';

const AI = App.AI = {};

/* ---------- 한국어 수 읽기 ---------- */
const NATIVE_H = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10, 열한: 11, 열두: 12 };
const SINO = { 일: 1, 이: 2, 삼: 3, 사: 4, 오: 5, 육: 6, 칠: 7, 팔: 8, 구: 9 };
function sinoToNum(s) {
  s = s.replace(/\s/g, '');
  if (/^\d+$/.test(s)) return +s;
  let n = 0, cur = 0;
  for (const ch of s) {
    if (SINO[ch]) cur = SINO[ch];
    else if (ch === '십') { n += (cur || 1) * 10; cur = 0; }
    else return NaN;
  }
  return n + cur;
}
const COUNT = { 한: 1, 두: 2, 세: 3, 네: 4, 다섯: 5, 여섯: 6, 일곱: 7, 여덟: 8, 아홉: 9, 열: 10 };

/* 시각 추출 → timestamp */
AI.parseTime = (text, base = Date.now()) => {
  const d = new Date(base);
  const re = /(오전|오후|아침|점심|저녁|밤)?\s*(\d{1,2}|열한|열두|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*시\s*(반|(\d{1,2}|[일이삼사오육칠팔구십]+)\s*분)?/;
  const m = text.match(re);
  if (!m) {
    const approx = [[/등교/, 8, 20], [/점심/, 12, 30], [/하교/, 15, 0], [/방과\s?후/, 17, 0]].find(([re]) => re.test(text));
    if (!approx) return { ts: base, found: false };
    d.setHours(approx[1], approx[2], 0, 0);
    return { ts: Math.min(d.getTime(), base), found: true };
  }
  let h = /^\d+$/.test(m[2]) ? +m[2] : NATIVE_H[m[2]];
  let min = 0;
  if (m[3] === '반') min = 30;
  else if (m[4]) min = sinoToNum(m[4]) || 0;
  const ap = m[1];
  if ((ap === '오후' || ap === '저녁' || ap === '밤') && h < 12) h += 12;
  else if (!ap && h >= 1 && h <= 6) h += 12; // 학교 근무시간 기준: 1~6시는 오후로 해석
  d.setHours(h, Math.min(min, 59), 0, 0);
  if (d.getTime() > Date.now() + 10 * 60000) d.setDate(d.getDate() - 1);
  return { ts: d.getTime(), found: true };
};

const PLACE_WORDS = ['정문', '후문', '본관', '별관', '신관', '운동장', '체육관', '강당', '급식실', '식당', '주차장', '놀이터', '도서관', '보건실', '교무실', '행정실', '화장실', '계단', '복도', '옥상', '담장', '펜스', '화단', '통학로', '횡단보도', '스쿨존', '교실', '과학실', '음악실', '컴퓨터실', '돌봄교실', '현관', '비상구', '창고', '경비실', '분리수거장'];
const WHO_WORDS = ['고등학생', '중학생', '초등학생', '학생', '청소년', '외부인', '학부모', '보호자', '어린이', '아이', '남자', '여자', '남성', '여성', '할아버지', '할머니', '아저씨', '아주머니', '배달원', '배달 기사', '택배 기사', '기사', '업체', '공사 인부', '취객', '노숙인'];
const CATS = [
  ['흡연', /담배|흡연|전자담배/], ['폭력', /싸움|싸우|폭행|때리|때렸|몸싸움|밀쳤|괴롭/], ['무단출입', /침입|담\s?넘|무단|몰래 들어|넘어 들어|출입 시도|들어가려|들어오려|진입/],
  ['안전사고', /다쳤|다친|부상|넘어졌|넘어져|떨어졌|쓰러|피가|찰과상|골절/], ['시설', /파손|고장|깨진|깨져|부서|누수|망가|떨어져 있|벌어져|벌어진|구멍|휘어|들떠|미끄러/],
  ['분실물', /분실|습득|잃어버|주웠/], ['실종', /실종|안 보여|못 찾|사라졌/], ['화재', /화재|불이|연기|타는 냄새/],
  ['교통', /차량|정차|주차|교통|과속|오토바이|킥보드/], ['난동', /음주|술 취|난동|소리 지르|욕설|폭언/], ['위험물', /수상한|흉기|칼|위험물/]
];
const ACTION_RE = /(내보냈|내보내|퇴거|안내했|안내하|보고했|보고하|신고했|신고하|연락했|연락하|인계했|인계하|조치했|조치하|설치했|설치하|통제했|통제하|분리했|분리하|제지했|제지하|귀가|지도했|계도|요청했|요청하|확인했|확인하|정리했|치웠|돌려보|데려다|옮겼|차단했|차단하|막았|수거|보관|촬영했|접수했|대피시|진화|하차시|알렸|알리고|통보|전달했|적고|적었)/;
const FOLLOWUP = {
  흡연: '해당 장소 순찰 강화, 담장·사각지대 보완 검토', 폭력: '관련 학생 담임·생활지도부 후속 확인', 무단출입: '출입 경로 점검 및 시설 보완 요청',
  안전사고: '사고 장소 위험요소 점검, 보호자 연락 여부 확인', 시설: '위험시설로 등록해 조치 완료까지 추적', 분실물: '분실물 보관 및 주인 확인',
  실종: '발견 경위와 보호자 인계 시각 기록', 화재: '소방시설 점검 및 원인 확인', 교통: '등하교 시간 차량 계도 지속, 필요 시 지자체 협조 요청',
  난동: '재방문 시 대응 계획 공유, 필요 시 경찰 협조', 위험물: '경찰 처리 결과 확인'
};

/* 규칙 기반 정리 */
AI.localStructure = (raw) => {
  const text = raw.replace(/\s+/g, ' ').trim();
  const time = AI.parseTime(text);

  // 장소: 등록된 순찰지점 우선, 그다음 장소 단어 + 앞/뒤/옆
  let place = '';
  const cps = Store.state.checkpoints.map(c => c.name);
  for (const n of cps) {
    const key = n.split(/[·\s]/)[0];
    if (key && text.includes(key)) { place = n; break; }
  }
  if (!place) {
    for (const w of PLACE_WORDS) {
      const m = text.match(new RegExp(`([가-힣0-9]+\\s?)?${w}(\\s?(앞|뒤|옆|근처|안|쪽|뒤편|입구))?`));
      if (m) { place = (m[1] && /(에|에서|는|은|가|이|을|를|도|쯤)\s?$/.test(m[1]) ? m[0].slice(m[1].length) : m[0]).replace(/^(아까|방금|오늘|그|저)\s?/, '').trim(); break; }
    }
  }

  // 대상
  const whoSet = [];
  for (const w of WHO_WORDS) if (text.includes(w) && !whoSet.some(x => x.includes(w))) whoSet.push(w);
  const cnt = text.match(/(\d+|한|두|세|네|다섯|여섯|일곱|여덟|아홉|열)\s*명/);
  let who = whoSet.slice(0, 3).join(', ');
  if (cnt) who += `${who ? ' ' : ''}${/^\d+$/.test(cnt[1]) ? cnt[1] : COUNT[cnt[1]]}명`;
  if (/로 보이는|같은|추정/.test(text) && who) who += ' (추정)';

  // 분류
  const category = (CATS.find(([, re]) => re.test(text)) || ['기타'])[0];

  // 문장 → 경위/조치 분리
  const clauses = text.split(/(?:[.!?]\s*|,\s*|그리고\s*|그래서\s*|(?<=[했었였냈갔왔렸켰]고|해서|어서|아서)\s+(?!있))/).map(s => s.trim()).filter(s => s.length > 1);
  const actions = [], whats = [];
  for (const c of clauses) (ACTION_RE.test(c) ? actions : whats).push(c);
  /* 보고서체로 다듬기: ~했어요/했고 → ~함 */
  const formal = s => s
    .replace(/(했|하였)(어요|습니다|고|다|음|는데)?$/, '함').replace(/냈(어요|습니다|고|다)?$/, '냄')
    .replace(/줬(어요|습니다|고|다)?$/, '줌').replace(/렸(어요|습니다|고|다)?$/, '림').replace(/(있어서|있었고|있었어요|있습니다|있었다|있어요)$/, '있었음')
    .replace(/(다쳤어요|다쳤습니다|다쳤고)$/, '다침').replace(/려고 해서$/, '려고 함').replace(/(했어요|했습니다)$/, '함');
  const tidy = arr => arr.map(c => formal(c.replace(/[.\s]+$/, ''))).join(', ').replace(/(아까|방금|그냥|좀|막|약간)\s?/g, '').replace(/\s+/g, ' ').trim();

  const what = tidy(whats) || text;
  const action = tidy(actions);
  const title = `${place ? place + ' ' : ''}${category !== '기타' ? category + ' ' : ''}${category === '기타' ? '특이사항' : '관련'}`.trim();
  return {
    at: time.ts, timeFound: time.found, place, who, category, title,
    what, action, followup: FOLLOWUP[category] || '', engine: 'local'
  };
};

/* ---------- 선택: Claude API (사용자 본인 키) ----------
 * 키는 이 기기의 localStorage 에만 저장됩니다. 공용 기기에서는 사용하지 마세요. */
const AI_KEY = 'ssp.aiKey';
AI.getKey = () => localStorage.getItem(AI_KEY) || '';
AI.setKey = k => k ? localStorage.setItem(AI_KEY, k.trim()) : localStorage.removeItem(AI_KEY);
AI.enabled = () => Store.state.settings.aiProvider === 'claude' && !!AI.getKey();

const LOG_SCHEMA = {
  type: 'object',
  additionalProperties: false,
  required: ['time_hhmm', 'place', 'who', 'category', 'title', 'what', 'action', 'followup'],
  properties: {
    time_hhmm: { type: 'string', description: '발생 시각 HH:MM (24시간). 언급이 없으면 빈 문자열' },
    place: { type: 'string', description: '발생 장소' },
    who: { type: 'string', description: '관련 대상(인원·추정 신분). 개인 실명은 넣지 않음' },
    category: { type: 'string', enum: ['흡연', '폭력', '무단출입', '안전사고', '시설', '분실물', '실종', '화재', '교통', '난동', '위험물', '기타'] },
    title: { type: 'string', description: '15자 이내 제목' },
    what: { type: 'string', description: '발생 경위(사실만, 추측 배제)' },
    action: { type: 'string', description: '보안관이 한 조치' },
    followup: { type: 'string', description: '필요한 후속 조치 제안 1~2개' }
  }
};

AI.claudeStructure = async (raw) => {
  const { default: Anthropic } = await import('https://esm.sh/@anthropic-ai/sdk');
  const client = new Anthropic({ apiKey: AI.getKey(), dangerouslyAllowBrowser: true });
  const cps = Store.state.checkpoints.map(c => c.name).join(', ');
  const response = await client.beta.messages.create({
    model: 'claude-opus-5-5',
    max_tokens: 4000,
    betas: ['server-side-fallback-2026-07-01'],
    fallbacks: 'default',
    output_config: { effort: 'low', format: { type: 'json_schema', schema: LOG_SCHEMA } },
    system: '당신은 학교보안관의 근무일지 작성을 돕는 도우미입니다. 보안관이 말로 남긴 메모를 육하원칙에 맞는 공식 근무일지 항목으로 정리합니다. 들은 내용에 있는 사실만 쓰고, 없는 내용은 지어내지 않습니다. 학생·방문객의 실명이나 연락처는 적지 않습니다. 문체는 "~함", "~조치함" 같은 보고서체를 씁니다.',
    messages: [{ role: 'user', content: `학교 순찰 지점: ${cps}\n현재 시각: ${fmtTime(Date.now())}\n\n보안관 메모:\n${raw}` }]
  });
  if (response.stop_reason === 'refusal') throw new Error('AI가 이 요청을 처리하지 않았습니다.');
  const textBlock = response.content.find(b => b.type === 'text');
  if (!textBlock) throw new Error('AI 응답이 비어 있습니다.');
  const j = JSON.parse(textBlock.text);
  let at = Date.now();
  const tm = /^(\d{1,2}):(\d{2})$/.exec(j.time_hhmm || '');
  if (tm) { const d = new Date(); d.setHours(+tm[1], +tm[2], 0, 0); if (d.getTime() > Date.now() + 600000) d.setDate(d.getDate() - 1); at = d.getTime(); }
  return { at, timeFound: !!tm, place: j.place, who: j.who, category: j.category, title: j.title, what: j.what, action: j.action, followup: j.followup, engine: 'claude' };
};

AI.structure = async (raw) => {
  if (AI.enabled()) {
    try { return await AI.claudeStructure(raw); }
    catch (e) { console.error(e); toast('AI 연결 실패 — 기기 내 정리로 대신합니다'); }
  }
  return AI.localStructure(raw);
};

/* ---------- 음성 인식 (브라우저 내장) ---------- */
AI.speechSupported = () => !!(window.SpeechRecognition || window.webkitSpeechRecognition);
AI.listen = ({ onText, onEnd }) => {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  const r = new SR();
  r.lang = 'ko-KR'; r.continuous = true; r.interimResults = true;
  let finalText = '';
  r.onresult = e => {
    let interim = '';
    for (let i = e.resultIndex; i < e.results.length; i++) {
      const t = e.results[i][0].transcript;
      if (e.results[i].isFinal) finalText += t + ' ';
      else interim += t;
    }
    onText(finalText + interim, false);
  };
  r.onerror = e => { if (e.error !== 'no-speech' && e.error !== 'aborted') toast('음성 인식 오류: ' + e.error); };
  r.onend = () => onEnd(finalText.trim());
  r.start();
  return () => r.stop();
};
