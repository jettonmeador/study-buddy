/* Study Buddy: The Dust Bowl · page script
   - Live mode: sends the chat to the Cloudflare Worker in config.js.
   - Demo mode: replies come from demo-replies.js. Used when no Worker is
     set, when the address has ?demo, and automatically (for a while) when
     the Worker can't be reached or its budget or a limit is used up.
   The chat lives in sessionStorage only, so it clears when the tab closes.
   Nothing is sent anywhere except the Worker, and nothing personal is kept. */
(function () {
  'use strict';

  var config = window.STUDY_BUDDY_CONFIG || {};
  var params = new URLSearchParams(location.search);
  var workerUrl = params.has('demo') ? '' : String(config.workerUrl || '').trim();
  var FORCED_DEMO = !workerUrl; // no Worker set, or ?demo in the address
  var TOUCH = window.matchMedia('(pointer: coarse)').matches;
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
  if (TOUCH) {
    // Phone keyboards have no Shift key, so Enter adds a line and Send sends.
    hint.innerHTML = hint.innerHTML.replace(/Enter sends\. Shift and Enter add a new line\./, 'Tap Send when you’re ready.');
  }
  var defaultHint = hint.innerHTML;

  var WELCOME = 'Hi, I’m Study Buddy. I can help you understand this reading about the Dust Bowl. Pick a button below, or ask me a question about any paragraph.';

  // ---------- Session state (cleared when the tab closes) ----------
  function load() {
    try {
      var saved = JSON.parse(sessionStorage.getItem(STORE_KEY));
      if (saved && Array.isArray(saved.messages)) return saved;
    } catch (e) { /* start fresh */ }
    return { messages: [], demo: {}, words: [], easy: false, visitorId: newVisitorId() };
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

  // ---------- Live or Demo mode ----------
  function inDemo() { return FORCED_DEMO || Boolean(state.fallbackUntil && Date.now() < state.fallbackUntil); }
  var modeTag = document.getElementById('mode-tag');
  var demoNote = document.getElementById('demo-note');
  var demoNoteText = document.getElementById('demo-note-text');
  function minutesLeft() { return Math.max(1, Math.ceil((state.fallbackUntil - Date.now()) / 60000)); }
  function updateMode() {
    var demo = inDemo();
    modeTag.hidden = !demo;
    demoNote.hidden = !demo;
    if (!demo) return;
    if (FORCED_DEMO) {
      demoNoteText.textContent = 'Practice replies written ahead of time, not a live AI.';
    } else {
      var m = minutesLeft();
      demoNoteText.textContent = 'The live tutor isn’t available right now, so these are practice replies written ahead of time. ' +
        (m > 90 ? 'The live tutor will be back tomorrow.' : 'Study Buddy will try the live tutor again in about ' + m + (m === 1 ? ' minute.' : ' minutes.'));
    }
  }

  // ---------- Rendering ----------
  // "(para 3)" (the tutor's citation form), plus looser forms like "(paras 2 and 3)".
  // As a safety net, a bare "paragraph 3" or "para 3" in a reply is linked too.
  var CITE = /\((?:para(?:graph)?s?\.?)\s*([1-6])(?:\s*(?:,|and|&|to|-|–)\s*([1-6]))?\)|\b(paragraph|para)\s+([1-6])\b/gi;

  // Turn citations into links to the paragraph. Built with text nodes only,
  // so nothing in a reply can ever run as code.
  function renderText(el, text) {
    var last = 0;
    var m;
    CITE.lastIndex = 0;
    while ((m = CITE.exec(text))) {
      el.appendChild(document.createTextNode(text.slice(last, m.index)));
      if (m[4]) {
        el.appendChild(citeLink(m[4], m[3] + ' ' + m[4]));
        last = m.index + m[0].length;
        continue;
      }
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
  function citeLink(n, label) {
    var a = document.createElement('a');
    a.href = '#para-' + n;
    a.className = 'sb-cite';
    a.textContent = label || 'para ' + n;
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
    li.className = 'sb-msg sb-msg--' + kind + (opts.info ? ' sb-msg--info' : '');
    var who = document.createElement('span');
    who.className = 'sb-msg__who';
    who.textContent = kind === 'student' ? 'You' : kind === 'note' ? (opts.title || 'Note') : 'Study Buddy';
    if (kind === 'tutor' && opts.demo && !opts.welcome) {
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

  // Replies saved before this flag existed count as demo replies in Demo mode.
  function isDemoReply(m) { return m.role === 'assistant' && (m.demo === true || (m.demo === undefined && FORCED_DEMO)); }

  function renderAll() {
    log.innerHTML = '';
    addMessage('tutor', WELCOME, { welcome: true });
    state.messages.forEach(function (m) {
      addMessage(m.role === 'user' ? 'student' : 'tutor', m.content, { demo: isDemoReply(m) });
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
      setTimeout(function () { resolve({ reply: text, demo: true }); }, 700 + Math.min(900, text.length * 4));
    });
  }

  function askWorker() {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, 20000);
    var history = state.messages.slice(-12).map(function (m) { return { role: m.role, content: m.content }; });
    return fetch(workerUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ visitorId: state.visitorId, messages: history }),
      signal: controller.signal
    }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        clearTimeout(timer);
        if (res.ok && data.reply) return data;
        var err = new Error(data.message || 'Study Buddy couldn’t answer just now. Wait a moment and try again. Your chat is still here.');
        err.code = data.error || 'http_' + res.status;
        err.status = res.status;
        err.retryAfter = Number(data.retryAfter) || 0;
        throw err;
      });
    }, function () {
      clearTimeout(timer);
      var err = new Error('Study Buddy couldn’t connect. Check your internet connection and try again. Your chat is still here.');
      err.code = 'network';
      throw err;
    });
  }

  // ---------- Automatic Demo mode ----------
  // How long to use Demo mode after the live tutor fails, in seconds.
  // Problems with the message itself (too long, malformed) don't count.
  function fallbackSeconds(err) {
    if (err.code === 'budget') {
      if (err.retryAfter) return err.retryAfter;
      var now = new Date();
      return Math.ceil((Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1) - now.getTime()) / 1000);
    }
    if (err.code === 'rate_limit' || err.code === 'network_limit') return err.retryAfter || 15 * 60;
    if (err.code === 'network' || err.code === 'upstream' || err.code === 'origin' || err.status >= 500 || err.status === 403) return 3 * 60;
    return 0;
  }
  var FALLBACK_NOTES = {
    budget: 'The live tutor is resting for today, so Study Buddy has switched to Demo mode: practice replies written ahead of time. You can keep studying.',
    rate_limit: 'You’ve used your live messages for this hour, so Study Buddy has switched to Demo mode (practice replies written ahead of time) for about {m} minutes. It’s a good moment to reread the passage too.',
    network_limit: 'Your school is sending a lot of messages right now, so Study Buddy has switched to Demo mode (practice replies written ahead of time) for about {m} minutes.',
    other: 'Study Buddy couldn’t reach the live tutor, so it has switched to Demo mode: practice replies written ahead of time. It will try the live tutor again in a few minutes.'
  };
  function startFallback(err, seconds) {
    state.fallbackUntil = Date.now() + seconds * 1000;
    state.fallbackShown = true;
    save();
    updateMode();
    var note = (FALLBACK_NOTES[err.code] || FALLBACK_NOTES.other).replace('{m}', String(minutesLeft()));
    addMessage('note', note, { title: 'Switched to Demo mode', info: true });
    announce(note);
  }
  function endFallback() {
    if (!state.fallbackShown) return;
    state.fallbackUntil = 0;
    state.fallbackShown = false;
    save();
    updateMode();
    addMessage('note', 'The live tutor is back, so replies come from the AI again.', { title: 'Live tutor', info: true });
  }
  function noteRemaining(n) {
    if (typeof n === 'number' && n >= 0 && n <= 3) {
      setHint(n === 0
        ? 'That was your last live message this hour. After this, Study Buddy uses practice replies for a while.'
        : 'You have ' + n + ' live ' + (n === 1 ? 'message' : 'messages') + ' left this hour.');
    }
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

    var ask = inDemo() ? askDemo() : askWorker().then(function (data) {
      endFallback();
      return data;
    }, function (err) {
      var seconds = fallbackSeconds(err);
      if (!seconds) throw err;
      showThinking(false);
      startFallback(err, seconds);
      showThinking(true);
      return askDemo();
    });

    ask.then(function (data) {
      showThinking(false);
      var msg = { role: 'assistant', content: data.reply };
      if (data.demo) msg.demo = true;
      state.messages.push(msg);
      save();
      addMessage('tutor', data.reply, { demo: Boolean(data.demo) });
      announce('Study Buddy says: ' + data.reply);
      if (!data.demo) noteRemaining(data.remainingThisHour);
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
      addMessage('note', (limit ? '' : 'Error: ') + err.message, { title: limit ? 'Note' : 'Message not sent', info: limit });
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
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing && !TOUCH) {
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
      else if (kind === 'word') prefill('Explain a word: ', 'Type the word you want explained, then press Send. You can also tap any bold word in the reading.');
      else if (kind === 'summary') prefill('Check my summary: ', 'Write your summary in 3 to 5 sentences, then press Send.');
    });
  });

  clearBtn.addEventListener('click', function () {
    if (busy) return;
    if (state.messages.length && !window.confirm('Clear the chat? Your messages will be gone, and this can’t be undone.')) return;
    state.messages = [];
    state.demo = {};
    state.words = [];
    save();
    renderAll();
    input.value = '';
    updateCount();
    setHint(null);
    announce('The chat is cleared.');
    input.focus();
  });


  // ---------- Easier reading ----------
  var easyToggle = document.getElementById('easy-toggle');
  function setEasy(on, announceIt) {
    state.easy = on;
    save();
    easyToggle.setAttribute('aria-checked', on ? 'true' : 'false');
    document.querySelectorAll('.sb-para__std').forEach(function (p) { p.hidden = on; });
    document.querySelectorAll('.sb-para__easy').forEach(function (p) { p.hidden = !on; });
    closeDefinition(false);
    if (announceIt) announce(on ? 'Easier reading is on. Same facts and paragraph numbers.' : 'Easier reading is off. Showing the standard reading.');
  }
  easyToggle.addEventListener('click', function () { setEasy(easyToggle.getAttribute('aria-checked') !== 'true', true); });

  // ---------- Tap a bold word ----------
  // Each bold word becomes a button. Its definition opens in a small panel
  // placed right after the word, so Tab moves into it naturally.
  var vocab = window.StudyBuddyVocab;
  var defPop = document.getElementById('def-pop');
  var defTerm = document.getElementById('def-term');
  var defText = document.getElementById('def-text');
  var defAsk = document.getElementById('def-ask');
  var openTerm = null;

  document.querySelectorAll('strong.sb-term').forEach(function (strong) {
    var entry = vocab && vocab.byId(strong.getAttribute('data-term'));
    if (!entry) return;
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'sb-term';
    btn.setAttribute('aria-expanded', 'false');
    btn.setAttribute('aria-controls', 'def-pop');
    btn.setAttribute('data-term', entry.id);
    btn.innerHTML = '<strong>' + strong.innerHTML + '</strong><span class="sb-visually-hidden">, show meaning</span>';
    strong.replaceWith(btn);
    btn.addEventListener('click', function () {
      if (openTerm === btn) closeDefinition(true); else openDefinition(btn, entry);
    });
  });

  function openDefinition(btn, entry) {
    closeDefinition(false);
    openTerm = btn;
    btn.setAttribute('aria-expanded', 'true');
    defTerm.textContent = entry.term;
    defText.textContent = entry.def;
    defAsk.setAttribute('data-term', entry.term);
    btn.after(defPop);
    defPop.hidden = false;
    placeDefinition();
    announce(entry.term + ': ' + entry.def);
    if (state.words.indexOf(entry.id) === -1) { state.words.push(entry.id); save(); }
  }
  function placeDefinition() {
    if (!openTerm || defPop.hidden) return;
    // Sit under the word, but never past the edges of the screen.
    defPop.style.left = '0px';
    var line = openTerm.getBoundingClientRect();
    var box = defPop.offsetParent ? defPop.offsetParent.getBoundingClientRect() : { left: 0, top: 0 };
    var width = defPop.offsetWidth;
    var margin = 12;
    var left = Math.min(Math.max(line.left, margin), window.innerWidth - width - margin);
    defPop.style.left = (left - box.left) + 'px';
    defPop.style.top = (line.bottom - box.top + 6) + 'px';
  }
  function closeDefinition(returnFocus) {
    if (!openTerm) return;
    var btn = openTerm;
    openTerm = null;
    btn.setAttribute('aria-expanded', 'false');
    defPop.hidden = true;
    document.body.appendChild(defPop);
    if (returnFocus) btn.focus();
  }
  document.getElementById('def-close').addEventListener('click', function () { closeDefinition(true); });
  defAsk.addEventListener('click', function () {
    var term = defAsk.getAttribute('data-term');
    closeDefinition(false);
    if (!wideLayout.matches) chatPanel.scrollIntoView({ behavior: reduceMotion.matches ? 'auto' : 'smooth', block: 'end' });
    send('Explain a word: ' + term);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && openTerm) closeDefinition(true);
  });
  document.addEventListener('click', function (e) {
    if (openTerm && !defPop.contains(e.target) && !openTerm.contains(e.target)) closeDefinition(false);
  });
  window.addEventListener('resize', placeDefinition);

  // ---------- Save my study notes ----------
  // Builds a one-page study sheet and opens the browser's print window, where
  // students can print it or choose "Save as PDF". Nothing is uploaded.
  var sheet = document.getElementById('study-sheet');
  function el(tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }
  function buildSheet() {
    sheet.innerHTML = '';
    var head = el('header', 'sb-sheet__head');
    head.appendChild(el('p', 'sb-sheet__label', 'Study notes · Grade 8 social studies'));
    head.appendChild(el('h1', 'sb-sheet__title', 'The Dust Bowl: when the sky turned black'));
    head.appendChild(el('p', 'sb-sheet__meta', 'Saved ' + new Date().toLocaleDateString(undefined, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) +
      (state.messages.some(isDemoReply) ? ' · Replies marked “demo” are practice replies, not a live AI' : '') + (state.easy ? ' · Easier reading was on' : '')));
    sheet.appendChild(head);

    var cited = {};
    state.messages.forEach(function (m) {
      if (m.role !== 'assistant') return;
      var r = new RegExp(CITE.source, 'gi');
      var x;
      while ((x = r.exec(m.content))) { if (x[1]) cited[x[1]] = true; if (x[2]) cited[x[2]] = true; if (x[4]) cited[x[4]] = true; }
    });
    var paras = Object.keys(cited).sort();
    var grid = el('div', 'sb-sheet__grid');
    var left = el('section', 'sb-sheet__col');
    left.appendChild(el('h2', 'sb-sheet__h', 'Paragraphs to review'));
    left.appendChild(el('p', 'sb-sheet__p', paras.length ? 'Study Buddy pointed you to ' + (paras.length > 1 ? 'paragraphs ' + paras.slice(0, -1).join(', ') + ' and ' + paras[paras.length - 1] : 'paragraph ' + paras[0]) + '.' : 'No paragraphs yet. Ask Study Buddy a question to get started.'));
    left.appendChild(el('h2', 'sb-sheet__h', 'Words I looked up'));
    if (state.words.length) {
      // Up to 8 definitions fit on the page. Earlier words are listed by name.
      var shown = state.words.slice(-8);
      var earlier = state.words.slice(0, -8).map(function (id) { var w = vocab.byId(id); return w ? w.term : ''; }).filter(Boolean);
      var dl = el('dl', 'sb-sheet__words');
      shown.forEach(function (id) {
        var w = vocab.byId(id);
        if (!w) return;
        dl.appendChild(el('dt', null, w.term + ' (para ' + w.para + ')'));
        dl.appendChild(el('dd', null, w.def));
      });
      left.appendChild(dl);
      if (earlier.length) left.appendChild(el('p', 'sb-sheet__note', 'Also looked up: ' + earlier.join(', ') + '.'));
    } else {
      left.appendChild(el('p', 'sb-sheet__p', 'None yet. Tap a bold word in the reading to add it here.'));
    }
    left.appendChild(el('h2', 'sb-sheet__h', 'My own notes'));
    var lines = el('div', 'sb-sheet__lines');
    for (var i = 0; i < 4; i++) lines.appendChild(el('span'));
    left.appendChild(lines);

    var right = el('section', 'sb-sheet__col');
    right.appendChild(el('h2', 'sb-sheet__h', 'My conversation with Study Buddy'));
    // Keep the sheet to one page: the last 10 messages, long ones trimmed.
    var msgs = state.messages.slice(-10);
    if (state.messages.length > msgs.length) right.appendChild(el('p', 'sb-sheet__note', 'Showing the last ' + msgs.length + ' of ' + state.messages.length + ' messages.'));
    if (!msgs.length) right.appendChild(el('p', 'sb-sheet__p', 'No messages yet.'));
    msgs.forEach(function (m) {
      var p = el('p', 'sb-sheet__msg');
      p.appendChild(el('strong', null, m.role === 'user' ? 'You: ' : isDemoReply(m) ? 'Study Buddy (demo): ' : 'Study Buddy: '));
      p.appendChild(document.createTextNode(m.content.length > 320 ? m.content.slice(0, 300).replace(/\s+\S*$/, '') + ' …' : m.content));
      right.appendChild(p);
    });
    grid.appendChild(left);
    grid.appendChild(right);
    sheet.appendChild(grid);
    sheet.appendChild(el('p', 'sb-sheet__foot', 'Study Buddy is an AI tutor and can make mistakes. Check its answers against the reading.'));
  }
  document.getElementById('save-notes').addEventListener('click', function () {
    closeDefinition(false);
    buildSheet();
    window.print();
  });
  window.addEventListener('beforeprint', buildSheet);

  // ---------- Start ----------
  if (state.fallbackUntil && !inDemo()) { state.fallbackUntil = 0; save(); }
  updateMode();
  // Keep the "try again in about N minutes" note current.
  setInterval(function () { if (!FORCED_DEMO && state.fallbackUntil) updateMode(); }, 60000);
  if (!Array.isArray(state.words)) state.words = [];
  if (state.easy) setEasy(true, false);
  renderAll();
  updateCount();
})();
