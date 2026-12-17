/* Teacher page: "Check the live tutor" asks the Worker's /health address
   whether it's running and has its API key. It never calls the AI. */
(function () {
  'use strict';
  var btn = document.getElementById('check-live');
  var out = document.getElementById('check-result');
  if (!btn || !out) return;
  var chatUrl = String((window.STUDY_BUDDY_CONFIG || {}).workerUrl || '').trim();

  function show(kind, text) {
    out.className = 'sb-check__result sb-check__result--' + kind;
    out.textContent = text;
  }

  btn.addEventListener('click', function () {
    if (!chatUrl) {
      show('warn', 'Not connected: config.js has no Worker address, so students get Demo mode. See DEPLOY.md, step 6.');
      return;
    }
    var healthUrl = chatUrl.replace(/\/chat\/?$/, '') + '/health';
    btn.disabled = true;
    show('wait', 'Checking…');
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 10000);
    fetch(healthUrl, { cache: 'no-store', signal: controller.signal })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (data && data.ok && data.keySet) show('ok', 'Connected: the live tutor is running and has its API key. Checked at ' + new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit' }) + '.');
        else if (data && data.ok) show('warn', 'Not ready: the Worker is running but has no API key, so students get Demo mode. See DEPLOY.md, steps 3 and 4.');
        else show('warn', 'Not ready: the Worker answered, but not as expected. Students get Demo mode until it’s fixed.');
      }, function () {
        show('warn', 'Not reachable from this computer, so students here would get Demo mode. The Worker may be down, or a web filter may block workers.dev addresses. Ask your technology team to allow ' + healthUrl.split('/')[2] + '.');
      })
      .then(function () { clearTimeout(timer); btn.disabled = false; });
  });
})();
