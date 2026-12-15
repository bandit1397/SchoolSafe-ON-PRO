/* 시작 */
'use strict';
App.route('/welcome', App.pages.welcome);
Store.load();
App.purgeVisitors();

$('#backBtn').onclick = () => { if (history.length > 1) history.back(); else App.go('/'); };
$('#settingsBtn').onclick = () => App.go('/settings');
window.addEventListener('hashchange', () => { App.closeSheets(); App.render(); });
setInterval(() => { if (!$('#sheetRoot').children.length) App.renderBanner(); }, 60000);
App.render();

if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').catch(e => console.warn('SW 등록 실패', e));
}
