/* Study Buddy: The Dust Bowl · page script
   - Live mode: sends the chat to the Cloudflare Worker in config.js.
   - Demo mode: no Worker set, so replies come from demo-replies.js.
   The chat lives in sessionStorage only, so it clears when the tab closes.
   Nothing is sent anywhere except the Worker, and nothing personal is kept. */
(function () {
  'use strict';

  var config = window.STUDY_BUDDY_CONFIG || {};
  var params = new URLSearchParams(location.search);
  var workerUrl = params.has('demo') ? '' : String(config.workerUrl || '').trim();
  var DEMO = !workerUrl;
  var MAX_CHARS = 600;
  var STORE_KEY = 'studyBuddy.chat.v1';
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  var log = document.getElementById('log');
  var form = document.getElementById('form');
  var input = document.getElementById('message');
  var sendBtn = document.getElementById('send');
  var count = document.getElementById('count');
  var hint = document.getElementById('message-hint');
  var announcer = document.getElementById('announcer');
  var clearBtn = document.getElementById('clear');
  var defaultHint = hint.innerHTML;

  var WELCOME = 'Hi, I’m Study Buddy. I can help you understand this reading about the Dust Bowl. Pick a button below, or ask me a question about any paragraph.';

  // ---------- Session state (cleared when the tab closes) ----------
  function load() {
    try {
      var saved = JSON.parse(sessionStorage.getItem(STORE_KEY));
      if (saved && Array.isArray(saved.messages)) return saved;
    } catch (e) { /* start fresh */ }
    return { messages: [], demo: {}, visitorId: newVisitorId() };
  }
  function save() {
    try { sessionStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) { /* private mode: keep in memory */ }
  }
  function newVisitorId() {
    // A random ID for this tab only, used by the Worker to count messages per
    // hour. It says nothing about who the student is.
    if (window.crypto && crypto.randomUUID) return crypto.randomUUID();
    return 'v-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 12) + Math.random().toString(36).slice(2, 12);
  }
  var state = load();
  if (!state.visitorId) state.visitorId = newVisitorId();

  // ---------- Rendering ----------
  var CITE = /\((?:para(?:graph)?s?\.?)\s*([1-6])(?:\s*(?:,|and|&|to|-|–)\s*([1-6]))?\)/gi;

  // Turn "(para 3)" into a link to paragraph 3. Built with text nodes only,
  // so nothing in a reply can ever run as code.
  function renderText(el, text) {
    var last = 0;
    var m;
    CITE.lastIndex = 0;
    while ((m = CITE.exec(text))) {
      el.appendChild(document.createTextNode(text.slice(last, m.index)));
      el.appendChild(document.createTextNode('('));
      el.appendChild(citeLink(m[1]));
      if (m[2]) {
        el.appendChild(document.createTextNode(', '));
        el.appendChild(citeLink(m[2]));
      }
      el.appendChild(document.createTextNode(')'));
      last = m.index + m[0].length;
    }
    el.appendChild(document.createTextNode(text.slice(last)));
  }
  function citeLink(n) {
    var a = document.createElement('a');
    a.href = '#para-' + n;
    a.className = 'sb-cite';
    a.textContent = 'para ' + n;
    a.setAttribute('aria-label', 'Go to paragraph ' + n);
    a.addEventListener('click', function (e) {
      e.preventDefault();
      showParagraph(n);
    });
    return a;
  }

  var citedTimer;
  function showParagraph(n) {
    var p = document.getElementById('para-' + n);
    if (!p) return;
    document.querySelectorAll('.sb-para.is-cited').forEach(function (el) { el.classList.remove('is-cited'); });
    p.classList.add('is-cited');
    p.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'center' });
    p.focus({ preventScroll: true });
    clearTimeout(citedTimer);
    citedTimer = setTimeout(function () { p.classList.remove('is-cited'); }, 6000);
    // On a phone the chat is below the reading, so offer a way back.
    if (!wideLayout.matches) backBtn.hidden = false;
  }

  // ---------- Back to the chat (phones) ----------
  var wideLayout = window.matchMedia('(min-width: 960px)');
  var backBtn = document.getElementById('back-to-chat');
  var chatPanel = document.getElementById('chat');
  backBtn.addEventListener('click', function (e) {
    e.preventDefault();
    backBtn.hidden = true;
    chatPanel.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'end' });
    input.focus({ preventScroll: true });
  });
  if ('IntersectionObserver' in window) {
    new IntersectionObserver(function (entries) {
      if (entries[0].isIntersecting) backBtn.hidden = true;
    }, { threshold: 0.35 }).observe(document.getElementById('form'));
  }

  function addMessage(kind, text, opts) {
    opts = opts || {};
    var li = document.createElement('li');
    li.className = 'sb-msg sb-msg--' + kind;
    var who = document.createElement('span');
    who.className = 'sb-msg__who';
    who.textContent = kind === 'student' ? 'You' : kind === 'note' ? (opts.title || 'Note') : 'Study Buddy';
    if (kind === 'tutor' && DEMO && !opts.welcome) {
      var tag = document.createElement('span');
      tag.className = 'sb-demo-tag';
      tag.textContent = 'Demo reply';
      who.appendChild(tag);
    }
    var body = document.createElement('p');
    body.className = 'sb-msg__text';
    if (kind === 'tutor') renderText(body, text); else body.textContent = text;
    li.appendChild(who);
    li.appendChild(body);
    log.appendChild(li);
    scrollLog();
    return li;
  }

  function scrollLog() {
    log.scrollTo({ top: log.scrollHeight, behavior: reduceMotion.matches ? 'auto' : 'smooth' });
  }

  function announce(text) {
    // Clear first so the same words are read again if repeated.
    announcer.textContent = '';
    setTimeout(function () { announcer.textContent = text; }, 50);
  }

  function renderAll() {
    log.innerHTML = '';
    addMessage('tutor', WELCOME, { welcome: true });
    state.messages.forEach(function (m) {
      addMessage(m.role === 'user' ? 'student' : 'tutor', m.content);
    });
  }

  var thinkingEl = null;
  function showThinking(on) {
    if (on) {
      thinkingEl = document.createElement('li');
      thinkingEl.className = 'sb-msg sb-msg--tutor sb-thinking';
      thinkingEl.innerHTML = '<span class="sb-msg__who">Study Buddy</span><p class="sb-msg__text">Thinking<span class="sb-dots" aria-hidden="true"><span></span><span></span><span></span></span></p>';
      log.appendChild(thinkingEl);
      scrollLog();
      announce('Study Buddy is thinking.');
    } else if (thinkingEl) {
      thinkingEl.remove();
      thinkingEl = null;
    }
  }

  // ---------- Sending ----------
  var busy = false;
  function setBusy(on) {
    busy = on;
    sendBtn.disabled = on;
    sendBtn.textContent = on ? 'Sending' : 'Send';
    document.querySelectorAll('.sb-starter').forEach(function (b) { b.disabled = on; });
    log.setAttribute('aria-busy', on ? 'true' : 'false');
  }

  function askDemo() {
    return new Promise(function (resolve) {
      var text = window.StudyBuddyDemo.reply(state.messages, state.demo);
      setTimeout(function () { resolve({ reply: text }); }, 700 + Math.min(900, text.length * 4));
    });
  }

  function askWorker() {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 30000);
    return fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: state.visitorId, messages: state.messages.slice(-12) }),
      signal: controller.signal
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        clearTimeout(timer);
        if (res.ok && data.reply) return data;
        var err = new Error(data.message || 'Study Buddy couldn’t answer just now. Wait a moment and try again. Your chat is still here.');
        err.code = data.error || 'http_' + res.status;
        throw err;
      });
    }, function () {
      clearTimeout(timer);
      var err = new Error('Study Buddy couldn’t connect. Check your internet connection and try again. Your chat is still here.');
      err.code = 'network';
      throw err;
    });
  }

  function send(text) {
    text = String(text || '').trim();
    if (busy) return;
    if (!text) {
      setHint('Type a message first, then press Send.');
      input.focus();
      return;
    }
    if (text.length > MAX_CHARS) {
      setHint('That message is a bit long. Try saying it in fewer words (up to 600 characters).');
      input.focus();
      return;
    }
    state.messages.push({ role: 'user', content: text });
    save();
    addMessage('student', text);
    input.value = '';
    updateCount();
    setHint(null);
    setBusy(true);
    showThinking(true);

    (DEMO ? askDemo() : askWorker()).then(function (data) {
      showThinking(false);
      state.messages.push({ role: 'assistant', content: data.reply });
      save();
      addMessage('tutor', data.reply);
      announce('Study Buddy says: ' + data.reply);
    }, function (err) {
      showThinking(false);
      // Take the unanswered message back out so the chat stays valid, and
      // put the words back in the box so nothing is lost.
      state.messages.pop();
      save();
      var studentItems = log.querySelectorAll('.sb-msg--student');
      if (studentItems.length) studentItems[studentItems.length - 1].remove();
      input.value = text;
      updateCount();
      var limit = /rate_limit|network_limit|budget/.test(err.code);
      addMessage('note', (limit ? '' : 'Error: ') + err.message, { title: limit ? 'Note' : 'Message not sent' });
      announce((limit ? '' : 'Error: ') + err.message);
    }).then(function () {
      setBusy(false);
      input.focus();
    });
  }

  // ---------- Form and buttons ----------
  function updateCount() { count.textContent = String(input.value.length); }
  function setHint(msg) {
    if (msg) hint.textContent = msg; else hint.innerHTML = defaultHint;
    count = document.getElementById('count') || count;
    if (!msg) updateCount();
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    send(input.value);
  });
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      send(input.value);
    }
  });
  input.addEventListener('input', updateCount);

  function prefill(prefix, help) {
    input.value = prefix;
    updateCount();
    setHint(help);
    input.focus();
    input.setSelectionRange(prefix.length, prefix.length);
  }

  document.querySelectorAll('.sb-starter').forEach(function (btn) {
    btn.addEventListener('click', function () {
      var kind = btn.getAttribute('data-starter');
      if (kind === 'quiz') send('Quiz me on the reading.');
      else if (kind === 'word') prefill('Explain a word: ', 'Type the word you want explained, then press Send.');
      else if (kind === 'summary') prefill('Check my summary: ', 'Write your summary in 3 to 5 sentences, then press Send.');
    });
  });

  clearBtn.addEventListener('click', function () {
    if (busy) return;
    state.messages = [];
    state.demo = {};
    save();
    renderAll();
    input.value = '';
    updateCount();
    setHint(null);
    announce('The chat is cleared.');
    input.focus();
  });

  // ---------- Start ----------
  if (DEMO) {
    document.getElementById('mode-tag').hidden = false;
    document.getElementById('demo-note').hidden = false;
  }
  renderAll();
  updateCount();
})();
