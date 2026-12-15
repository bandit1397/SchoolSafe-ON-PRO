/* QR 스마트 순찰 */
'use strict';
const Patrol = App.Patrol = {
  active: () => Store.state.rounds.find(r => !r.endedAt),
  start() {
    const r = { id: uid(), startedAt: Date.now(), endedAt: null, checks: [] };
    Store.state.rounds.push(r); Store.save(); return r;
  },
  qrText: cpId => `${location.origin}${location.pathname}#/scan/${cpId}`,
  parseQr(text) {
    const m = String(text).match(/#\/scan\/([^/?#\s]+)/) || String(text).match(/^SSP:([\w-]+)$/);
    return m ? decodeURIComponent(m[1]) : null;
  },
  /* 지점 확인 시트 */
  checkSheet(cpId, method = 'manual') {
    const s = Store.state;
    const cp = s.checkpoints.find(c => c.id === cpId);
    if (!cp) { toast('등록되지 않은 순찰 지점 QR입니다'); return; }
    let r = Patrol.active() || Patrol.start();
    const prev = r.checks.find(c => c.cpId === cpId);
    sheet(`📍 ${cp.name}`, `
      ${method === 'qr' ? '<div class="info mb8">✅ QR 인증 완료 · ' + fmtTime(Date.now()) + '</div>' : '<div class="warn mb8">QR 없이 수동 확인합니다. 사유를 남겨 주세요.</div>'}
      ${cp.desc ? `<p class="muted mb8">점검 포인트: ${esc(cp.desc)}</p>` : ''}
      ${method === 'manual' ? '<label class="f">수동 확인 사유</label><div class="chips" id="rsn"><span class="chip on">QR 훼손·분실</span><span class="chip">카메라 문제</span><span class="chip">기타</span></div>' : ''}
      <label class="f">상태</label>
      <div class="chips" id="stt"><span class="chip on" data-v="ok">🟢 이상 없음</span><span class="chip red" data-v="issue">🔴 이상 있음</span></div>
      <div id="issueBox" style="display:none">
        <label class="f">이상 내용</label>
        <textarea class="inp" id="note" placeholder="예: 펜스 하단 벌어짐, 담배꽁초 다수"></textarea>
        <div class="mt8">${App.photoInput()}</div>
        <label class="check"><input type="checkbox" id="toHaz" checked> 위험시설 개선관리에 등록</label>
      </div>
      <button class="btn b-navy block mt12" id="ok">${prev ? '다시 기록' : '확인 기록'}</button>`,
      (el, close) => {
        const getPhoto = App.bindPhotoInput(el);
        App.bindChips($('#stt', el), v => $('#issueBox', el).style.display = v === 'issue' ? '' : 'none');
        if ($('#rsn', el)) App.bindChips($('#rsn', el));
        $('#ok', el).onclick = async () => {
          const status = App.chipVal($('#stt', el));
          const note = status === 'issue' ? $('#note', el).value.trim() : '';
          const photoId = status === 'issue' ? await getPhoto() : null;
          r.checks = r.checks.filter(c => c.cpId !== cpId);
          r.checks.push({ cpId, at: Date.now(), method, status, note, photoId, reason: $('#rsn', el) ? App.chipVal($('#rsn', el)) : '' });
          if (status === 'issue' && $('#toHaz', el).checked) {
            s.hazards.push({ id: uid(), createdAt: Date.now(), title: note.slice(0, 30) || `${cp.name} 이상`, place: cp.name, category: '시설 파손', severity: '중간', status: '접수', desc: note, assignee: '', photoId, history: [{ at: Date.now(), status: '접수', note: '순찰 중 발견' }] });
          }
          Store.save(); close();
          toast(status === 'ok' ? `✅ ${cp.name} 확인 (${r.checks.length}/${s.checkpoints.length})` : `🔴 ${cp.name} 이상 기록`);
          if (location.hash.startsWith('#/scan')) App.go('/patrol'); else App.rerender();
        };
      });
  },
  /* 카메라 QR 스캐너 */
  scanner() {
    let stream = null, stop = false, raf = 0;
    const end = () => { stop = true; cancelAnimationFrame(raf); stream && stream.getTracks().forEach(t => t.stop()); };
    sheet('QR 스캔', `<div class="scan-box"><video playsinline muted></video></div><p class="muted center mt8" id="scanMsg">순찰 지점의 QR코드를 비춰 주세요</p><canvas hidden></canvas>`,
      async (el, close) => {
        const video = $('video', el), canvas = $('canvas', el), ctx = canvas.getContext('2d', { willReadFrequently: true });
        try {
          stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' }, audio: false });
          video.srcObject = stream; await video.play();
        } catch (e) {
          $('#scanMsg', el).innerHTML = '카메라를 사용할 수 없습니다.<br>휴대폰 기본 카메라로 QR을 찍어도 기록됩니다.';
          return;
        }
        const detector = 'BarcodeDetector' in window ? new window.BarcodeDetector({ formats: ['qr_code'] }) : null;
        const found = text => {
          const id = Patrol.parseQr(text);
          if (!id) { $('#scanMsg', el).textContent = '학교안심 순찰 QR이 아닙니다'; return false; }
          if (navigator.vibrate) navigator.vibrate(80);
          end(); close(); Patrol.checkSheet(id, 'qr'); return true;
        };
        const tick = async () => {
          if (stop) return;
          if (video.readyState >= 2) {
            try {
              if (detector) {
                const codes = await detector.detect(video);
                if (codes[0] && found(codes[0].rawValue)) return;
              } else {
                canvas.width = video.videoWidth; canvas.height = video.videoHeight;
                ctx.drawImage(video, 0, 0);
                const img = ctx.getImageData(0, 0, canvas.width, canvas.height);
                const code = window.jsQR(img.data, img.width, img.height, { inversionAttempts: 'dontInvert' });
                if (code && found(code.data)) return;
              }
            } catch { /* 다음 프레임 재시도 */ }
          }
          raf = requestAnimationFrame(tick);
        };
        tick();
      }, { onClose: end });
  }
};

App.pages.patrol = {
  id: 'patrol', title: '스마트 순찰',
  render() {
    const s = Store.state;
    const r = Patrol.active();
    const today = s.rounds.filter(x => isToday(x.startedAt) && x.endedAt).sort((a, b) => b.startedAt - a.startedAt);
    const cpRow = cp => {
      const c = r && r.checks.find(x => x.cpId === cp.id);
      const tag = !c ? '<span class="tag t-gry">대기</span>' : c.status === 'ok' ? '<span class="tag t-grn">정상</span>' : '<span class="tag t-red">이상</span>';
      const sub = c ? `${fmtTime(c.at)} · ${c.method === 'qr' ? 'QR 인증' : '수동(' + esc(c.reason) + ')'}${c.note ? ' · ' + esc(c.note) : ''}` : esc(cp.desc || '');
      return `<div class="row click" data-cp="${cp.id}">${tag}<div class="m"><span class="ttl">${esc(cp.name)}</span><small>${sub}</small></div>›</div>`;
    };
    const done = r ? r.checks.length : 0, total = s.checkpoints.length;
    return `
      ${r ? `
      <div class="card">
        <h3>진행 중인 순찰 <small>${fmtTime(r.startedAt)} 시작 · ${elapsed(r.startedAt)}</small></h3>
        <div class="progress"><div style="width:${total ? done / total * 100 : 0}%"></div></div>
        <p class="muted">${done} / ${total} 지점 확인 ${r.checks.some(c => c.status === 'issue') ? ' · <b style="color:var(--red)">이상 ' + r.checks.filter(c => c.status === 'issue').length + '건</b>' : ''}</p>
        <button class="btn b-navy block mt12" id="scan">📷 QR 스캔</button>
      </div>
      <div class="card"><h3>순찰 지점 <small>눌러서 수동 확인</small></h3>${s.checkpoints.map(cpRow).join('') || '<div class="empty">설정에서 순찰 지점을 등록하세요</div>'}</div>
      <button class="btn ${done < total ? 'b-line' : 'b-green'} block" id="finish">순찰 종료 · 기록 저장</button>
      ` : `
      <div class="card center">
        <div style="font-size:52px">📍</div>
        <p class="mb8">순찰 지점 ${total}곳 · 오늘 완료 ${today.length}회</p>
        <button class="btn b-navy block" id="startScan">📷 QR 스캔으로 순찰 시작</button>
        <button class="btn b-line block mt8" id="start">QR 없이 순찰 시작</button>
      </div>`}
      <div class="card">
        <h3>오늘 순찰 기록</h3>
        ${today.length ? today.map(x => {
          const issues = x.checks.filter(c => c.status === 'issue').length;
          return `<div class="row"><span class="tag ${x.checks.length >= total ? 't-grn' : 't-org'}">${x.checks.length}/${total}</span><div class="m"><span class="ttl">${fmtTime(x.startedAt)} ~ ${fmtTime(x.endedAt)}</span><small>${issues ? '이상 ' + issues + '건 · ' : ''}QR ${x.checks.filter(c => c.method === 'qr').length}건</small></div></div>`;
        }).join('') : '<div class="empty">오늘 완료한 순찰이 없습니다</div>'}
      </div>
      <a class="btn b-line block" href="#/qr">🖨️ 순찰 지점 QR코드 인쇄</a>`;
  },
  mount(el) {
    $$('[data-cp]', el).forEach(r => r.onclick = () => Patrol.checkSheet(r.dataset.cp, 'manual'));
    const sc = $('#scan', el) || $('#startScan', el);
    sc && (sc.onclick = () => Patrol.scanner());
    $('#start', el) && ($('#start', el).onclick = () => { Patrol.start(); App.rerender(); });
    $('#finish', el) && ($('#finish', el).onclick = async () => {
      const s = Store.state, r = Patrol.active();
      const total = s.checkpoints.length;
      const missing = s.checkpoints.filter(c => !r.checks.some(x => x.cpId === c.id)).map(c => c.name);
      if (missing.length && !await App.confirm(`확인하지 않은 지점이 있습니다:<br><b>${missing.map(esc).join(', ')}</b><br>이대로 종료할까요?`, '종료')) return;
      r.endedAt = Date.now();
      const issues = r.checks.filter(c => c.status === 'issue');
      App.addLog({
        type: 'patrol', category: '순찰', title: `교내 순찰 ${r.checks.length}/${total}`,
        place: '교내 전역', what: issues.length ? issues.map(c => `${s.checkpoints.find(x => x.id === c.cpId)?.name}: ${c.note || '이상'}`).join(' / ') : '전 지점 이상 없음',
        action: `${fmtTime(r.startedAt)}~${fmtTime(r.endedAt)} 순찰 (QR ${r.checks.filter(c => c.method === 'qr').length}, 수동 ${r.checks.filter(c => c.method === 'manual').length})${missing.length ? ' · 미확인: ' + missing.join(', ') : ''}`,
        source: 'patrol'
      });
      toast('순찰 기록을 근무일지에 저장했습니다'); App.rerender();
    });
  }
};
App.route('/patrol', App.pages.patrol);

/* 휴대폰 기본 카메라로 QR 을 찍었을 때 열리는 주소 */
App.pages.scan = {
  id: 'scan', tab: 'patrol', title: '순찰 기록',
  render: () => '<div class="empty">순찰 지점을 확인하는 중…</div>',
  mount(el, p) { setTimeout(() => Patrol.checkSheet(p.cp, 'qr'), 50); }
};
App.route('/scan/:cp', App.pages.scan);

/* QR 인쇄 화면 */
App.pages.qr = {
  id: 'qr', tab: 'patrol', title: '순찰 QR 인쇄',
  render() {
    const s = Store.state;
    const cards = s.checkpoints.map(cp => {
      const q = window.qrcode(0, 'M'); q.addData(Patrol.qrText(cp.id)); q.make();
      return `<div class="qr-card">${q.createSvgTag({ cellSize: 4, margin: 2, scalable: true })}<b>${esc(cp.name)}</b><small>${esc(s.settings.school)} · 학교안심ON PRO 순찰지점</small></div>`;
    }).join('');
    const local = location.protocol === 'file:';
    return `
      <div class="no-print">
        ${local ? '<div class="warn mb8">지금은 PC 파일로 열려 있어 QR 주소가 휴대폰에서 열리지 않습니다. 웹 주소(GitHub Pages 등)로 접속한 뒤 인쇄하세요. 앱 안의 스캐너로는 그대로 인식됩니다.</div>' : ''}
        <div class="info mb8">각 지점에 붙여 두세요. 앱의 QR 스캔이나 <b>휴대폰 기본 카메라</b>로 찍으면 시각이 자동 기록됩니다.</div>
        <button class="btn b-navy block mb8" onclick="window.print()">🖨️ 인쇄 / PDF 저장</button>
      </div>
      <div class="qr-sheet">${cards || '<div class="empty">순찰 지점이 없습니다</div>'}</div>`;
  }
};
App.route('/qr', App.pages.qr);
