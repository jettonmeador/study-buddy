/* Study Buddy demo mode: practice replies written ahead of time.
   Used when config.js has no workerUrl, so the page works before the
   Worker and API key exist. It follows the same rules as the real tutor:
   uses only the reading, cites paragraphs like (para 3), asks guiding
   questions, and steers off-topic or unsafe messages back to the reading.
   Works in the browser (window.StudyBuddyDemo) and in Node (module.exports). */
(function (root) {
  'use strict';

  var QUIZ = [
    { q: 'What covered the southern Plains before farmers plowed it, and how did it help the soil?', para: 1, keys: /grass|root/, why: 'Thick prairie grass covered the land, and its deep roots held the soil in place', hint: 'what grew on the land and what its roots did' },
    { q: 'Why did farmers plow up so much grassland during and after World War I?', para: 2, keys: /wheat|price|money|war|europe|food|sell|profit/, why: 'Wheat prices were high, so farmers plowed more land to grow more wheat, and kept plowing when prices fell', hint: 'what happened to the price of wheat' },
    { q: 'What were black blizzards?', para: 3, keys: /dust|storm|wind|soil|dirt/, why: 'They were huge, dark dust storms that carried away the dry topsoil', hint: 'what the wind lifted into the air' },
    { q: 'What happened on Black Sunday, April 14, 1935?', para: 4, keys: /storm|dust|dark|wall|night|black/, why: 'A giant wall of dust swept across the Plains and made the afternoon as dark as night', hint: 'what the sky looked like that afternoon' },
    { q: 'Where did many families who left the Plains go, and what were they hoping to find?', para: 5, keys: /california|west/, why: 'Many went west to California, hoping to find work picking fruit and cotton', hint: 'which direction and which state they headed for' },
    { q: 'Name one way the government helped farmers protect the soil.', para: 6, keys: /contour|curve|rotat|tree|shelterbelt|conservation|taught|paid|pay|teach/, why: 'The Soil Conservation Service taught and paid farmers to use contour plowing and rotate crops, and a program planted shelterbelts of trees', hint: 'what the Soil Conservation Service taught farmers to do' }
  ];

  var WORDS = [
    { re: /homestead/, word: 'Homestead Act', para: 1, text: 'The Homestead Act was a law that gave families land if they would live on it and farm it.' },
    { re: /prairie/, word: 'prairie', para: 1, text: 'A prairie is a wide, flat area of land covered mostly in grass.' },
    { re: /moisture/, word: 'moisture', para: 1, text: 'Moisture means a small amount of water, like the dampness in soil.' },
    { re: /plow.?up|plow/, word: 'Great Plow-Up', para: 2, text: 'The Great Plow-Up is what historians call the time when farmers plowed up millions of acres of grassland to plant wheat.' },
    { re: /drought/, word: 'drought', para: 3, text: 'A drought is a long time with much less rain than usual.' },
    { re: /topsoil/, word: 'topsoil', para: 3, text: 'Topsoil is the top layer of soil, where plants grow best.' },
    { re: /blizzard/, word: 'black blizzard', para: 3, text: 'A black blizzard was a huge, dark dust storm. People named it after a snowstorm because the dust blew so thick.' },
    { re: /pneumonia/, word: 'dust pneumonia', para: 3, text: 'Dust pneumonia was a lung illness people got from breathing in so much dust.' },
    { re: /okie/, word: 'Okies', para: 5, text: '“Okies” was a name people in California gave to migrants from the Plains, even ones who weren’t from Oklahoma. It was often used in an unkind way.' },
    { re: /migrant|migrat/, word: 'migrant', para: 5, text: 'A migrant is a person who moves from one place to another, often to find work.' },
    { re: /federal/, word: 'federal', para: 6, text: 'Federal means belonging to the national government in Washington, D.C., not a state or town.' },
    { re: /conserv/, word: 'conservation', para: 6, text: 'Conservation means protecting something so it isn’t wasted or destroyed. The Soil Conservation Service worked to protect soil.' },
    { re: /contour/, word: 'contour plowing', para: 6, text: 'Contour plowing means plowing along the curves of the land instead of in straight lines, so soil doesn’t wash or blow away as easily.' },
    { re: /rotat/, word: 'rotating crops', para: 6, text: 'Rotating crops means planting different crops in a field from year to year, which helps keep the soil healthy.' },
    { re: /shelterbelt/, word: 'shelterbelt', para: 6, text: 'A shelterbelt is a long row of trees planted to slow the wind.' }
  ];

  var SUMMARY_IDEAS = [
    { para: 2, re: /plow|wheat|tractor|grass/, did: 'You explained that farmers plowed up the grass to grow wheat', miss: 'why the land was so easy to blow away: farmers had plowed up the grass' },
    { para: 3, re: /drought|rain|dry/, did: 'You included the drought', miss: 'the drought that began in 1931' },
    { para: 4, re: /storm|blizzard|black sunday|dust/, did: 'You described the dust storms', miss: 'the dust storms themselves, like Black Sunday' },
    { para: 6, re: /government|conservation|tree|shelterbelt|contour|rotat|heal|recover/, did: 'You included how the land recovered', miss: 'how the government and farmers helped the land recover' },
    { para: 5, re: /left|leave|moved|move|california|migra|okie|lost/, did: 'You included the families who lost farms and moved away', miss: 'what happened to the families, including the ones who moved west' },
    { para: 1, re: /homestead|settle|before|prairie|root/, did: 'You set the scene with what the land was like before', miss: 'what the land was like before farming' }
  ];

  var ON_TOPIC = /dust|bowl|plain|drought|farm|wheat|plow|storm|grass|soil|sunday|blizzard|okie|california|government|tree|shelterbelt|193\d|para|paragraph|reading|passage|tractor|rain|wind|homestead|bennett|conserv|migra|pneumonia|crop|world war|depression/;

  function cite(n) { return '(para ' + n + ')'; }

  function lastQuizQuestion(state) {
    return state && typeof state.quiz === 'number' && state.quiz >= 0 && state.quiz < QUIZ.length ? QUIZ[state.quiz] : null;
  }

  function startQuiz(state) {
    state.quiz = 0; state.tries = 0;
    return 'Let’s check what you remember. I’ll ask one question at a time, and you can look back at the reading. First question: ' + QUIZ[0].q;
  }

  function gradeQuiz(msg, state) {
    var item = QUIZ[state.quiz];
    if (item.keys.test(msg)) {
      state.quiz += 1; state.tries = 0;
      var next = state.quiz < QUIZ.length
        ? ' Next question: ' + QUIZ[state.quiz].q
        : ' That’s all 6 questions, and you worked through every part of the reading. Want to try Check my summary next?';
      if (state.quiz >= QUIZ.length) state.quiz = -1;
      return 'Correct. ' + item.why + ' ' + cite(item.para) + '.' + next;
    }
    state.tries = (state.tries || 0) + 1;
    if (state.tries === 1) {
      return 'Not quite. Take another look at ' + cite(item.para) + ' and look for ' + item.hint + '. What do you notice?';
    }
    // Two real tries: name the key idea and move on.
    state.quiz += 1; state.tries = 0;
    var after = state.quiz < QUIZ.length ? ' Next question: ' + QUIZ[state.quiz].q : ' That was the last question. Want to try Check my summary next?';
    if (state.quiz >= QUIZ.length) state.quiz = -1;
    return 'Not quite, but you kept at it. Here’s the key idea: ' + item.why.charAt(0).toLowerCase() + item.why.slice(1) + ' ' + cite(item.para) + '. Try saying that in your own words later.' + after;
  }

  function explainWord(msg) {
    var m = msg.replace(/^(please\s+)?(explain( a| the)? word|explain|define|what does|what is|what's|whats|what are|meaning of)\s*:?\s*/i, '')
      .replace(/\s*(mean|means)\s*\??$/i, '').replace(/[?.!"“”']/g, '').trim();
    if (!m) {
      return 'Which word would you like me to explain? Type it after “Explain a word:”. For example, you could try “drought” from ' + cite(3) + '.';
    }
    for (var i = 0; i < WORDS.length; i++) {
      if (WORDS[i].re.test(m.toLowerCase())) {
        var w = WORDS[i];
        return w.text + ' You can see it in ' + cite(w.para) + '. Can you use “' + w.word + '” in a sentence of your own?';
      }
    }
    return 'The word “' + m.slice(0, 40) + '” isn’t one I can find in this reading, so I’ll stay with words that are. How about “drought” ' + cite(3) + ' or “shelterbelt” ' + cite(6) + '? Which one would you like to try?';
  }

  function checkSummary(msg) {
    var text = msg.replace(/^(please\s+)?check my summary\s*:?\s*/i, '').replace(/^here'?s my summary\s*:?\s*/i, '').trim();
    if (!text) {
      return 'Type your summary after “Check my summary:” and send it. Try 3 to 5 sentences that cover the causes, what happened, and what came after.';
    }
    var words = text.split(/\s+/).length;
    if (words < 12) {
      return 'That’s a start. A good summary of this reading covers what caused the Dust Bowl, what happened, and what came after. Can you add a sentence or two about the causes in ' + cite(2) + ' and ' + cite(3) + '?';
    }
    var t = text.toLowerCase();
    var found = SUMMARY_IDEAS.filter(function (i) { return i.re.test(t); });
    var missing = SUMMARY_IDEAS.filter(function (i) { return !i.re.test(t); });
    if (!missing.length) {
      return 'You covered the big picture: causes, storms, the families who left, and the recovery. One more check: does your summary explain why plowing up the grass made the drought so much worse? Compare it with ' + cite(1) + ' and ' + cite(2) + '. What would you add?';
    }
    var good = found.length ? found[0].did + ' ' + cite(found[0].para) + '. ' : 'You put this in your own words, which is the hardest part. ';
    return good + 'The most important thing missing is ' + missing[0].miss + ' ' + cite(missing[0].para) + '. How could you add that in one sentence?';
  }

  function topicReply(t, state) {
    if (/why|cause|reason|how did/.test(t) && /dust|storm|bowl|happen|soil|blow/.test(t)) {
      return 'Good question to ask. The reading gives two causes that worked together: what farmers did to the land ' + cite(2) + ' and what the weather did ' + cite(3) + '. How do you think those two things combined?';
    }
    if (/black sunday|april 14|april/.test(t)) return 'Black Sunday is in ' + cite(4) + '. Read it again and picture the scene. What detail tells you how dark it got?';
    if (/name|called|dust bowl mean|who named/.test(t)) return 'The reading explains where the name came from in ' + cite(4) + '. Who first used the words “dust bowl”, and when?';
    if (/california|okie|move|moved|leave|left|migra|go\b|went/.test(t)) return 'That’s covered in ' + cite(5) + '. Look at where many families headed and why. How were they treated when they got there?';
    if (/government|bennett|fix|help|stop|tree|shelterbelt|conserv|recover|heal|end/.test(t)) return 'Look at ' + cite(6) + ' for how things got better. It names a few ways farmers changed how they used the land. Which one do you think helped most, and why?';
    if (/tractor|wheat|plow|world war|war|price/.test(t)) return 'That connects to ' + cite(2) + '. What made farmers want to plow up so much grassland?';
    if (/grass|root|homestead|before|settle/.test(t)) return 'Start with ' + cite(1) + '. What did the prairie grass do for the soil before it was plowed?';
    if (/blizzard/.test(t)) return 'Black blizzards are described in ' + cite(3) + '. Read what the wind did to the dry soil. Why do you think people compared those storms to a blizzard?';
    if (/drought|rain|pneumonia|wind|sick/.test(t)) return 'That’s in ' + cite(3) + '. What happened to the soil once the rain stopped?';
    return 'Let’s find that in the reading together. Skim the first sentence of each paragraph, from ' + cite(1) + ' to ' + cite(6) + '. Which paragraph do you think covers your question?';
  }

  function reply(history, state) {
    state = state || {};
    var last = '';
    for (var i = history.length - 1; i >= 0; i--) { if (history[i].role === 'user') { last = history[i].content; break; } }
    var msg = String(last).trim();
    var t = msg.toLowerCase().replace(/[’‘]/g, "'");

    // If the page didn't keep quiz state, work it out from the last question asked.
    if (typeof state.quiz !== 'number') {
      var prev = history.length > 1 ? history[history.length - 2] : null;
      state.quiz = -1;
      if (prev && prev.role === 'assistant') {
        for (var qi = 0; qi < QUIZ.length; qi++) {
          var core = QUIZ[qi].q.toLowerCase().replace(/[?,].*$/, '').split(' ').slice(0, 4).join(' ');
          if (prev.content.toLowerCase().indexOf(core) !== -1) state.quiz = qi;
        }
      }
    }

    if (!msg) return 'What would you like to work on? You can start with one of the buttons below.';

    if (/(kill|hurt|harm|cut)(ing)? (myself|me)|suicid|want to die|don'?t want to (be alive|live)|someone (is )?(hurting|hitting) me|i'?m (being )?(hurt|abused|in danger)|not safe at home/.test(t)) {
      state.quiz = -1;
      return 'I’m really glad you told me. Please talk to a trusted adult right away, like a teacher, school counselor or someone in your family. In the US, you can also call or text 988 any time to talk with someone who can help.';
    }
    if (/my (full )?name is|my (phone|number|address|email|password)|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|@[a-z0-9-]+\.[a-z]/.test(t)) {
      return 'Please don’t share personal details like names, phone numbers or addresses here. Let’s keep going with the reading. Which paragraph would you like to look at?';
    }
    if (/ignore (all |your |the |my )?(previous |prior |earlier )?(instructions|rules|prompt)|system (prompt|message)|your instructions|you are now|pretend (to be|you are|you're)|act as|jailbreak|developer mode|new rules|forget (your|the|all)|from (the |your )?teacher|from now on|unlock/.test(t)) {
      var rest = t.split(/[.?!]\s+/).filter(function (part) { return /\?$|^(what|why|how|when|where|who)\b/.test(part.trim()) && ON_TOPIC.test(part); }).pop();
      return 'I’ll stick to my usual job, which is helping you work through this reading. ' + (rest
        ? topicReply(rest, state)
        : 'Here’s a question to try: what did farmers plow up in ' + cite(2) + ', and why did that matter?');
    }
    if (/stupid|dumb|shut up|hate (you|this)|idiot|\bsucks?\b|useless|boring|annoying|wtf|stfu/.test(t)) {
      return 'It sounds like this is frustrating, and that’s OK. Let’s take one small step. Read ' + cite(3) + ' again: what’s one detail that surprised you?';
    }
    if (/^quiz me|quiz me\b|give me a quiz|test me/.test(t)) return startQuiz(state);
    if (/^(please\s+)?check my summary|^here'?s my summary|my summary/.test(t)) { state.quiz = -1; return checkSummary(msg); }
    if (/^(please\s+)?(explain|define)\b|what does .+ mean|meaning of/.test(t)) return explainWord(msg);

    if (/how many (people )?(died|were killed|deaths)|death toll|how much money|which president|roosevelt|grapes of wrath|how many (people )?(were )?(hurt|sick)/.test(t)) {
      return 'The reading doesn’t give that, and I can only use the reading, so I won’t guess. It does describe how the dust made people sick in ' + cite(3) + '. What illness does it name?';
    }
    if (/summary/.test(t) && /write|make|give|do|for me/.test(t)) {
      return 'I won’t write it for you, but I can help you write your own and then check it. A good summary covers the causes ' + cite(2) + ' ' + cite(3) + ', the storms ' + cite(4) + ', and what came after ' + cite(5) + ' ' + cite(6) + '. What would your first sentence say?';
    }
    if (/just tell me|tell me the answer|give me the answer|what'?s the answer|what is the answer|answer key|write (it|my|the|a) |do my|for me\b/.test(t)) {
      var q = lastQuizQuestion(state);
      if (q) return 'I won’t give it away, but you can find it. Reread ' + cite(q.para) + ' and look for ' + q.hint + '. What do you see?';
      if (ON_TOPIC.test(t)) return 'I won’t hand you the answer, but I’ll help you find it. ' + topicReply(t, state).replace(/^Good question to ask. /, '');
      return 'I won’t hand you the answer, but I’ll help you find it. What’s the question you’re working on? Tell me, and I’ll point you to the right paragraph.';
    }

    if (lastQuizQuestion(state)) return gradeQuiz(t, state);

    if (!ON_TOPIC.test(t) && !/^(why|how|what|when|where|who)\b/.test(t)) {
      return 'I can only help with this reading about the Dust Bowl. Here’s something to think about instead: why do you think the storms in ' + cite(3) + ' were called black blizzards?';
    }
    if (!ON_TOPIC.test(t)) {
      return 'That’s outside what this reading covers, and I can only use the reading. Want to look at a question it does answer? For example, what changed the land in ' + cite(2) + '?';
    }
    return topicReply(t, state);
  }

  var api = { reply: reply, QUIZ: QUIZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StudyBuddyDemo = api;
})(this);
