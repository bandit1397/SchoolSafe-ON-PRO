/* 설정 — 학교 정보, 비상연락망, 순찰 지점, AED, 근무 일정, AI, 백업 */
'use strict';
/* 간단한 목록 편집기 */
const listEditor = (key, title, fields, rowText) => `
  <div class="card" data-list="${key}">
    <h3>${title} <small>${Store.state[key].length}개</small></h3>
    ${Store.state[key].map(x => `<div class="row"><div class="m">${rowText(x)}</div><button class="btn b-ghost sm" data-del="${x.id}" style="color:var(--red)">삭제</button></div>`).join('') || '<div class="empty">없음</div>'}
    <div class="add-form mt8" style="display:grid;grid-template-columns:${fields.map(f => f.w || '1fr').join(' ')} auto;gap:6px">
      ${fields.map(f => f.type === 'select' ? `<select class="inp" data-k="${f.k}">${f.opts.map(o => `<option>${o}</option>`).join('')}</select>` : `<input class="inp" data-k="${f.k}" placeholder="${f.ph}" ${f.type ? `type="${f.type}"` : ''}>`).join('')}
      <button class="btn b-navy sm" data-add>추가</button>
    </div>
  </div>`;

App.pages.settings = {
  id: 'settings', tab: 'home', title: '설정',
  render() {
    const s = Store.state, st = s.settings;
    const f = (k, label, ph = '', type = 'text') => `<label class="f">${label}</label><input class="inp" data-set="${k}" type="${type}" value="${esc(st[k])}" placeholder="${ph}">`;
    return `
      <div class="card"><h3>학교 · 근무자 정보</h3>
        ${f('school', '학교명', '예: 가온초등학교')}${f('address', '주소 (119 신고 문구에 사용)', '예: OO시 OO구 가온로 12')}
        ${f('schoolPhone', '학교 대표전화', '', 'tel')}${f('guard', '보안관 이름', '예: 김OO')}${f('guardPhone', '보안관 연락처', '', 'tel')}
        <label class="f">근무 형태</label><select class="inp" data-set="shift">${['주간', '야간', '격일'].map(o => `<option ${st.shift === o ? 'selected' : ''}>${o}</option>`).join('')}</select>
        ${f('legacyAlertUrl', '학교안심ON 앱 주소 (위기 알림 화면에 연결 · 비우면 숨김)', 'https://...', 'url')}
        ${f('retentionDays', '방문객 기록 보관일', '30', 'number')}
      </div>
      ${listEditor('contacts', '📞 비상연락망', [{ k: 'name', ph: '이름/직책' }, { k: 'phone', ph: '전화', type: 'tel' }, { k: 'role', type: 'select', opts: ['관리자', '교직원', '외부'], w: '86px' }], x => `<span class="ttl">${esc(x.name)}</span><small>${esc(x.role)} · ${esc(x.phone)}</small>`)}
      ${listEditor('checkpoints', '📍 순찰 지점', [{ k: 'name', ph: '지점명' }, { k: 'desc', ph: '점검 포인트' }], x => `<span class="ttl">${esc(x.name)}</span><small>${esc(x.desc || '')}</small>`)}
      <a class="btn b-line block mb8" href="#/qr">🖨️ 순찰 지점 QR 인쇄</a>
      ${listEditor('aeds', '🫀 AED 위치', [{ k: 'place', ph: '설치 위치' }, { k: 'checked', ph: '점검일', type: 'date', w: '140px' }], x => `<span class="ttl">${esc(x.place)}</span><small>점검 ${esc(x.checked || '-')}</small>`)}
      ${listEditor('schedule', '🕘 근무 일정 (홈 "지금 할 일")', [{ k: 'time', ph: '시각', type: 'time', w: '110px' }, { k: 'task', ph: '할 일' }], x => `<span class="ttl">${esc(x.time)}</span> ${esc(x.task)}`)}
      <div class="card"><h3>🤖 근무일지 AI 정리</h3>
        <label class="check"><input type="radio" name="ai" value="local" ${st.aiProvider !== 'claude' ? 'checked' : ''}> 기기 내 자동 정리 <small class="muted">무료·오프라인·외부 전송 없음</small></label>
        <label class="check"><input type="radio" name="ai" value="claude" ${st.aiProvider === 'claude' ? 'checked' : ''}> Claude AI 정리 <small class="muted">본인 API 키 필요</small></label>
        <div id="keyBox" style="${st.aiProvider === 'claude' ? '' : 'display:none'}">
          <input class="inp" id="aiKey" type="password" placeholder="sk-ant-..." value="${App.AI.getKey() ? '••••••••' : ''}">
          <div class="warn mt8">키는 이 기기에만 저장됩니다. 공용 PC에서는 사용하지 마세요. 메모 내용은 정리를 위해 Anthropic 서버로 전송되므로 학생 실명 등 민감정보는 말하지 마세요.</div>
        </div>
      </div>
      <div class="card"><h3>💾 데이터</h3>
        <p class="muted mb8">모든 기록은 이 기기의 브라우저에만 저장됩니다. 정기적으로 백업하세요.</p>
        <div class="btns"><button class="btn b-line" id="exp">백업 파일 저장</button><label class="btn b-line" style="cursor:pointer">백업 불러오기<input type="file" id="imp" accept=".json" hidden></label></div>
        <button class="btn b-line block mt8" id="demo">🎬 시연용 가상 데이터 다시 불러오기</button>
        <button class="btn b-ghost block mt8" id="reset" style="color:var(--red)">모든 데이터 삭제</button>
      </div>
      <p class="muted center">학교안심ON PRO v1.0</p>`;
  },
  mount(el) {
    const s = Store.state;
    $$('[data-set]', el).forEach(i => i.onchange = () => {
      s.settings[i.dataset.set] = i.type === 'number' ? Math.max(1, +i.value || 30) : i.value.trim(); Store.save(); toast('저장됨');
    });
    $$('[data-list]', el).forEach(card => {
      const key = card.dataset.list;
      $$('[data-del]', card).forEach(b => b.onclick = () => { s[key] = s[key].filter(x => x.id !== b.dataset.del); Store.save(); App.rerender(); });
      $('[data-add]', card).onclick = () => {
        const item = { id: key === 'checkpoints' ? 'cp' + uid() : uid() };
        let ok = true;
        $$('[data-k]', card).forEach((i, n) => { item[i.dataset.k] = i.value.trim(); if (n === 0 && !item[i.dataset.k]) ok = false; });
        if (!ok) { toast('첫 칸을 입력하세요'); return; }
        s[key].push(item);
        if (key === 'schedule') s.schedule.sort((a, b) => a.time.localeCompare(b.time));
        Store.save(); App.rerender();
      };
    });
    $$('input[name=ai]', el).forEach(r => r.onchange = () => { s.settings.aiProvider = r.value; Store.save(); $('#keyBox', el).style.display = r.value === 'claude' ? '' : 'none'; });
    $('#aiKey', el).onchange = e => { const v = e.target.value.trim(); if (!v.startsWith('••')) { App.AI.setKey(v); toast(v ? 'API 키 저장됨' : 'API 키 삭제됨'); } };

    $('#exp', el).onclick = async () => {
      const photos = {};
      for (const k of await Photos.keys()) {
        const b = await Photos.get(k);
        photos[k] = await new Promise(r => { const fr = new FileReader(); fr.onload = () => r(fr.result); fr.readAsDataURL(b); });
      }
      const blob = new Blob([JSON.stringify({ app: 'SchoolSafeONPRO', exportedAt: Date.now(), state: s, photos })], { type: 'application/json' });
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `학교안심ON-PRO-백업-${todayKey()}.json`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000);
    };
    $('#imp', el).onchange = async e => {
      const file = e.target.files[0]; if (!file) return;
      try {
        const j = JSON.parse(await file.text());
        if (j.app !== 'SchoolSafeONPRO' || !j.state) throw new Error('형식 오류');
        if (!await App.confirm('현재 데이터를 백업 파일 내용으로 바꿀까요?', '불러오기', true)) return;
        await Photos.clear();
        for (const [k, d] of Object.entries(j.photos || {})) await Photos.put(k, await (await fetch(d)).blob());
        Store.replace(j.state); toast('백업을 불러왔습니다'); App.go('/');
      } catch (err) { toast('백업 파일을 읽을 수 없습니다'); }
    };
    $('#demo', el).onclick = async () => {
      if (!await App.confirm('현재 데이터를 지우고 시연용 가상 데이터를 불러올까요?', '불러오기', true)) return;
      await Photos.clear(); App.seedDemo(); toast('가상 데이터를 불러왔습니다'); App.go('/');
    };
    $('#reset', el).onclick = async () => {
      if (!await App.confirm('모든 기록과 사진을 삭제합니다. 되돌릴 수 없습니다.', '모두 삭제', true)) return;
      await Photos.clear(); Store.reset(); App.go('/');
    };
  }
};
App.route('/settings', App.pages.settings);
