/* Ludizy : scripts communs (mode confort). */
(function () {
  'use strict';
  var btn = document.getElementById('toggleConfort');
  if (!btn) return;
  var html = document.documentElement;
  var sync = function () { btn.setAttribute('aria-pressed', html.classList.contains('confort') ? 'true' : 'false'); };
  sync();
  btn.addEventListener('click', function () {
    var on = !html.classList.contains('confort');
    html.classList.toggle('confort', on);
    sync();
    try { localStorage.setItem('ludizy-confort', on ? '1' : '0'); } catch (e) {}
    var csrf = (document.querySelector('meta[name="csrf-token"]') || {}).content || '';
    var body = new URLSearchParams(); body.set('comfort', on ? '1' : '0');
    fetch('/api/preferences/', { method: 'POST', credentials: 'same-origin', headers: { 'X-CSRF-Token': csrf }, body: body }).catch(function () {});
    window.dispatchEvent(new Event('resize'));
  });
})();
