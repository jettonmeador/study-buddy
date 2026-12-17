/* Study Buddy demo mode: practice replies written ahead of time.
   Used when config.js has no workerUrl, so the page works before the
   Worker and API key exist. It follows the same rules as the real tutor:
   uses only the reading, cites paragraphs like (para 3), asks guiding
   questions, and steers off-topic or unsafe messages back to the reading.
   Works in the browser (window.StudyBuddyDemo) and in Node (module.exports). */
(function (root) {
  'use strict';

  var VOCAB = (typeof module !== 'undefined' && module.exports && typeof require === 'function')
    ? require('./vocab.js')
    : root.StudyBuddyVocab;

  // Two questions per paragraph. "Quiz me" asks the first question of each
  // paragraph; "Quiz me on paragraph 3" asks both questions for that paragraph.
  var QUIZ = [
    { q: 'What covered the southern Plains before farmers plowed it, and how did it help the soil?', para: 1, keys: /grass|root/, why: 'Thick prairie grass covered the land, and its deep roots held the soil in place', hint: 'what grew on the land and what its roots did' },
    { q: 'What did laws like the Homestead Act offer families who moved to the Plains?', para: 1, keys: /land|farm|free/, why: 'They offered families land if they would live on it and farm it', hint: 'what families were given and what they had to do' },
    { q: 'Why did farmers plow up so much grassland during and after World War I?', para: 2, keys: /wheat|price|money|war|europe|food|sell|profit/, why: 'Wheat prices were high, so farmers plowed more land to grow more wheat, and kept plowing when prices fell', hint: 'what happened to the price of wheat' },
    { q: 'What new machine let one farmer plow far more land than before?', para: 2, keys: /tractor/, why: 'New gasoline tractors let one farmer plow far more land than a horse team could', hint: 'the new kind of farm machine' },
    { q: 'What were black blizzards?', para: 3, keys: /dust|storm|wind|soil|dirt/, why: 'They were huge, dark dust storms that carried away the dry topsoil', hint: 'what the wind lifted into the air' },
    { q: 'How did families try to keep the dust out of their homes, and did it work?', para: 3, keys: /rag|wet|door|window|stuff|cloth/, why: 'They stuffed wet rags around doors and windows, but dust still covered their food and beds', hint: 'what families put around doors and windows' },
    { q: 'What happened on Black Sunday, April 14, 1935?', para: 4, keys: /storm|dust|dark|wall|night|black/, why: 'A giant wall of dust swept across the Plains and made the afternoon as dark as night', hint: 'what the sky looked like that afternoon' },
    { q: 'How far east did the dust from the May 1934 storm travel?', para: 4, keys: /chicago|washington|new york|\bd\.?c\b|east coast|ocean/, why: 'It carried dust as far east as Chicago, Washington, D.C., and New York City', hint: 'the cities named in the last sentence' },
    { q: 'Where did many families who left the Plains go, and what were they hoping to find?', para: 5, keys: /california|west/, why: 'Many went west to California, hoping to find work picking fruit and cotton', hint: 'which direction and which state they headed for' },
    { q: 'About how many people moved out of the Plains states during the 1930s?', para: 5, keys: /2\.5|two and a half|million/, why: 'Up to 2.5 million people moved out, but most Plains families stayed', hint: 'the number given in the second sentence' },
    { q: 'What is one way the government helped farmers protect the soil?', para: 6, keys: /contour|curve|rotat|tree|shelterbelt|conservation|taught|paid|pay|teach/, why: 'The Soil Conservation Service taught farmers contour plowing and rotating crops, the government paid many farmers to use them, and a program planted shelterbelts of trees', hint: 'what the Soil Conservation Service taught farmers to do' },
    { q: 'What finally helped the land begin to heal in 1939?', para: 6, keys: /rain/, why: 'Steady rain finally returned in the fall of 1939', hint: 'what changed in the weather in the fall of 1939' }
  ];
  var GENERAL_QUIZ = [0, 2, 4, 6, 8, 10];
  function paraQuiz(n) { return [2 * (n - 1), 2 * (n - 1) + 1]; }

  // Extra words that aren't bold in the reading but that students ask about.
  var EXTRA_WORDS = [
    { re: /\bacre/, term: 'acres', para: 2, def: 'An acre is a unit for measuring land. One acre is a bit smaller than a football field.' },
    { re: /\bregion/, term: 'region', para: 1, def: 'A region is a large area of land that has something in common, like its weather or landscape.' },
    { re: /disaster/, term: 'disaster', para: 6, def: 'A disaster is a sudden event that causes great damage or suffering.' },
    { re: /\bmigrat/, term: 'migration', para: 5, def: 'Migration means moving from one place to another, often to find work or a better life.' },
    { re: /\bheal/, term: 'heal', para: 6, def: 'Heal means to become healthy again. The reading uses it to say the land recovered.' }
  ];

  // What a summary of each paragraph should include.
  var PARA_IDEAS = [
    [{ re: /plains|oklahoma|texas|kansas|colorado|new mexico|moved|families|settle/, idea: 'who moved where' }, { re: /homestead|land|law/, idea: 'why they came: the Homestead Act offered land' }, { re: /grass|root|prairie/, idea: 'how the prairie grass roots held the soil' }],
    [{ re: /war|europe|price|wheat/, idea: 'why farmers wanted to grow more wheat' }, { re: /tractor|machine/, idea: 'how tractors let farmers plow more land' }, { re: /plow|grass|acres|great plow/, idea: 'that millions of acres of grassland were plowed up' }],
    [{ re: /drought|rain|1931|dry/, idea: 'the drought that began in 1931' }, { re: /wind|storm|blizzard|blew|blow/, idea: 'how the wind blew the topsoil into dust storms' }, { re: /sick|pneumonia|rag|animal|food|bed|choke/, idea: 'what the dust did to people and animals' }],
    [{ re: /black sunday|april|1935/, idea: 'Black Sunday on April 14, 1935' }, { re: /dark|night|wall|hand/, idea: 'how dark the storm made the sky' }, { re: /name|dust bowl|reporter|chicago|new york|washington|east/, idea: 'how far the dust traveled or where the name came from' }],
    [{ re: /lost|farm|bill|money/, idea: 'why families lost their farms' }, { re: /california|west|left|leave|moved|million|migra/, idea: 'that up to 2.5 million people left, many for California' }, { re: /okie|welcome|camp|job|work|stayed/, idea: 'how hard life was for migrants, and that most families stayed' }],
    [{ re: /government|conservation|bennett|1935|congress/, idea: 'how the government stepped in' }, { re: /contour|rotat|tree|shelterbelt|paid|taught/, idea: 'the ways farmers protected the soil' }, { re: /rain|1939|heal|lesson|disaster/, idea: 'that rain returned in 1939 and what the Dust Bowl taught' }]
  ];

  var SUMMARY_IDEAS = [
    { para: 2, re: /plow|wheat|tractor|grass/, did: 'You explained that farmers plowed up the grass to grow wheat', miss: 'why the soil blew away so badly: farmers had plowed up the grass' },
    { para: 3, re: /drought|rain|dry/, did: 'You included the drought', miss: 'the drought that began in 1931' },
    { para: 4, re: /storm|blizzard|black sunday|dust/, did: 'You described the dust storms', miss: 'the dust storms themselves, like Black Sunday' },
    { para: 6, re: /government|conservation|tree|shelterbelt|contour|rotat|heal|recover/, did: 'You included how the land recovered', miss: 'how the government and farmers helped the land recover' },
    { para: 5, re: /left|leave|moved|move|california|migra|okie|lost/, did: 'You included the families who lost farms and moved away', miss: 'what happened to the families, including the ones who moved west' },
    { para: 1, re: /homestead|settle|before|prairie|root/, did: 'You set the scene with what the land was like before', miss: 'what the land was like before farming' }
  ];

  var ON_TOPIC = /dust|bowl|plain|drought|farm|wheat|plow|storm|grass|soil|sunday|blizzard|okie|california|government|tree|shelterbelt|193\d|para|paragraph|reading|passage|tractor|rain|wind|homestead|bennett|conserv|migra|pneumonia|crop|world war|depression/;

  function cite(n) { return '(para ' + n + ')'; }

  function wordsIn(n) {
    return VOCAB.VOCAB.filter(function (w) { return w.para === n; }).map(function (w) { return '“' + w.term + '”'; });
  }
  function listWords(items) {
    return items.length > 1 ? items.slice(0, -1).join(', ') + ' and ' + items[items.length - 1] : items[0];
  }
  function paraFrom(t) {
    var m = t.match(/\b(?:para(?:graph)?|p)\.?\s*#?\s*([1-6])\b/) || t.match(/\b(first|second|third|fourth|fifth|sixth|last)\s+para/);
    if (!m) return 0;
    var words = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6, last: 6 };
    return words[m[1]] || Number(m[1]);
  }

  function currentQuestion(state) {
    if (!state || !Array.isArray(state.quizList) || typeof state.quizPos !== 'number') return null;
    return state.quizPos >= 0 && state.quizPos < state.quizList.length ? QUIZ[state.quizList[state.quizPos]] : null;
  }
  function endQuiz(state) { state.quizList = null; state.quizPos = -1; state.tries = 0; }

  function startQuiz(state, para) {
    state.quizList = para ? paraQuiz(para) : GENERAL_QUIZ.slice();
    state.quizPos = 0; state.tries = 0; state.quizPara = para || 0;
    var first = QUIZ[state.quizList[0]].q;
    if (para) return 'Let’s check ' + cite(para) + '. I’ll ask 2 questions, and you can look back at it. First question: ' + first;
    return 'Let’s check what you remember. I’ll ask one question at a time, starting with ' + cite(QUIZ[state.quizList[0]].para) + '. First question: ' + first;
  }

  function afterQuestion(state) {
    state.quizPos += 1; state.tries = 0;
    if (state.quizPos < state.quizList.length) return ' Next question: ' + QUIZ[state.quizList[state.quizPos]].q;
    var para = state.quizPara;
    var total = state.quizList.length;
    endQuiz(state);
    if (para) return ' That’s both questions for ' + cite(para) + '. Want to try ' + cite(para % 6 + 1) + ' next?';
    return ' That’s all ' + total + ' questions, and you worked through every part of the reading. Want to try Check my summary next?';
  }

  function gradeQuiz(msg, state) {
    var item = currentQuestion(state);
    if (item.keys.test(msg)) {
      return 'Correct. ' + item.why + ' ' + cite(item.para) + '.' + afterQuestion(state);
    }
    state.tries = (state.tries || 0) + 1;
    if (state.tries === 1) {
      return 'Not quite. Take another look at ' + cite(item.para) + ' and look for ' + item.hint + '. What do you notice?';
    }
    // Two real tries: name the key idea and move on.
    return 'Not quite, but you kept at it. Here’s the key idea: ' + item.why.charAt(0).toLowerCase() + item.why.slice(1) + ' ' + cite(item.para) + '. Try saying that in your own words later.' + afterQuestion(state);
  }

  // If the page didn't keep quiz state, work it out from the last question asked.
  function recoverQuiz(history, state) {
    if (Array.isArray(state.quizList)) return;
    endQuiz(state);
    var prev = history.length > 1 ? history[history.length - 2] : null;
    if (!prev || prev.role !== 'assistant') return;
    var text = prev.content;
    for (var qi = 0; qi < QUIZ.length; qi++) {
      if (text.indexOf(QUIZ[qi].q) === -1) continue;
      var m = text.match(/Let’s check (?:paragraph |\(para )(\d)/);
      var para = m || qi % 2 === 1 ? QUIZ[qi].para : 0;
      if (m) para = Number(m[1]);
      state.quizList = para ? paraQuiz(para) : GENERAL_QUIZ.slice();
      state.quizPara = para;
      state.quizPos = state.quizList.indexOf(qi);
      if (state.quizPos === -1) { state.quizList = [qi]; state.quizPos = 0; state.quizPara = 0; }
      state.tries = /^Not quite\. Take another look/.test(text) ? 1 : 0;
      return;
    }
  }

  function explainWord(msg) {
    var t = msg.toLowerCase();
    var asked = msg.replace(/^(please\s+)?(can you\s+)?(explain( a| the| this)? word|explain|define|what does|what is|what's|whats|what are|meaning of)\s*:?\s*/i, '')
      .replace(/\s*(mean|means)\s*\??$/i, '').replace(/[?.!"“”']/g, '').trim();
    var para = paraFrom(t);
    if (para && (!asked || /^(a |any |one )?(word )?(from|in) (para|paragraph)/i.test(asked))) {
      return 'The bold words in ' + cite(para) + ' are ' + listWords(wordsIn(para)) + '. Which one would you like me to explain?';
    }
    if (!asked) {
      return 'Type a word after “Explain a word:”, or tap any bold word in the reading. For example, “drought” is in ' + cite(3) + '. Which word would you like me to explain?';
    }
    var w = VOCAB.find(asked);
    if (w) return w.def + ' You can see “' + w.term + '” in ' + cite(w.para) + '. Can you use it in a sentence of your own?';
    for (var i = 0; i < EXTRA_WORDS.length; i++) {
      var x = EXTRA_WORDS[i];
      if (x.re.test(asked.toLowerCase())) return x.def + ' You can see “' + x.term + '” in ' + cite(x.para) + '. Can you use it in a sentence of your own?';
    }
    return 'The word “' + asked.slice(0, 40) + '” isn’t one I can find in this reading, so I’ll stay with words that are. You could try “drought” ' + cite(3) + ' or “shelterbelts” ' + cite(6) + '. Which one would you like?';
  }

  function checkParaSummary(text, para) {
    var ideas = PARA_IDEAS[para - 1];
    if (!text) return 'Reread ' + cite(para) + ', then type “Check my summary of (para ' + para + '):” and your summary in 1 or 2 sentences. What is its main idea?';
    var t = text.toLowerCase();
    var found = ideas.filter(function (i) { return i.re.test(t); });
    var missing = ideas.filter(function (i) { return !i.re.test(t); });
    if (text.split(/\s+/).length < 6) return 'That’s a start. Can you add a bit more about ' + (missing[0] || ideas[0]).idea + ' ' + cite(para) + '?';
    if (!missing.length) return 'You covered the main ideas of ' + cite(para) + ' in your own words. Now try one sentence that connects it to the paragraph before or after. What would it say?';
    var good = found.length ? 'You included ' + found[0].idea + ' ' + cite(para) + '. ' : 'You put it in your own words, which is the hardest part. ';
    return good + 'The biggest thing missing is ' + missing[0].idea + '. How could you add that in one sentence?';
  }

  function checkSummary(msg) {
    var head = msg.match(/^(?:please\s+)?(?:check my summary|here'?s my summary)(?:\s+(?:of|for|on)\s+\(?(?:para(?:graph)?\s*)?([1-6])\)?)?\s*:?\s*/i);
    var text = head ? msg.slice(head[0].length).trim() : msg.trim();
    if (head && head[1]) return checkParaSummary(text, Number(head[1]));
    if (!text) {
      return 'Type your summary after “Check my summary:” and send it. A good one covers the causes ' + cite(2) + ', what happened ' + cite(4) + ' and what came after ' + cite(6) + '. What would your first sentence say?';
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

  // Friendly replies for the most common things students say that aren't
  // about the reading. Each one steers back to the reading.
  var SOCIAL = [
    { re: /^(hi|hii+|hello|hey|heya|yo|sup|good (morning|afternoon|evening)|howdy)\b[\s,.?]*(there|study buddy)?[\s.?]*$/,
      say: 'Hi. I’m Study Buddy, and I’m here to help with the Dust Bowl reading. You can tap Quiz me, or start with how the land looked before farming ' + cite(1) + '. Where would you like to start?' },
    { re: /^(ok(ay)?\s*)?(thanks|thank you|thx|ty|tysm|thank u)\b/,
      say: 'You’re welcome. You’re the one doing the thinking. Want to try a question about ' + cite(5) + ' next?' },
    { re: /^(ok|okay|k|cool|nice|got it|i see|yes|yeah|yep|no|nope|nah|sure|idk|i don'?t know)[\s.?]*$/,
      say: 'Let’s keep going. A good next step is to reread ' + cite(2) + ' and ask yourself what farmers changed about the land. What do you notice?' },
    { re: /how are you|how'?s it going|what'?s up/,
      say: 'I’m ready to help, thanks for asking. Want to start with what the dust storms were like ' + cite(3) + '?' },
    { re: /what can you do|how do (you|i) (work|use)|what do you do|^(can you )?help( me)?[\s.?]*$|how does this work|what should i (do|ask)/,
      say: 'I can quiz you on the reading, explain any bold word, or check a summary you write, and I always point you to the paragraph. You can also ask about one paragraph, like “Quiz me on (para 4)”. Which would you like to try?' },
    { re: /are you (a )?(real|human|person|robot|bot|ai|alive|chatgpt|claude)|is this (a )?(real|human|person|bot|ai)|you'?re (a )?(bot|robot|ai)/,
      say: 'I’m an AI tutor, not a person. In Demo mode my replies are written ahead of time, so I can’t answer everything. I can still help you study, starting with ' + cite(1) + '. What do you notice about the land there?' },
    { re: /who (made|created|built|programmed) you|who are you|what are you\b/,
      say: 'I’m Study Buddy, an AI tutor made by Tideline Learning Studio for this one reading. The live version uses Claude, an AI model made by Anthropic. Want to start with ' + cite(1) + '?' },
    { re: /what'?s your name|your name\b/,
      say: 'I’m Study Buddy, and I don’t need your name to help. Want to start with a question about ' + cite(1) + '?' },
    { re: /\b(joke|funny|make me laugh)\b/,
      say: 'I’ll leave the jokes to your friends. Here’s a puzzle instead, with clues in ' + cite(1) + ' and ' + cite(2) + ': why would plowing up grass make a drought so much worse?' },
    { re: /\b(story|poem|song|rap)\b/,
      say: 'I can’t make things up, but ' + cite(4) + ' tells a true story. Read it again. What would it have felt like to be outside on Black Sunday?' },
    { re: /\b(bored|boring|tired|sleepy|this is long)\b/,
      say: 'Fair enough. Let’s make it quick: one paragraph, one question. In ' + cite(4) + ', what did the sky look like on Black Sunday?' },
    { re: /\bweather\b|is it (going to )?(rain|snow|hot|cold)|temperature/,
      say: 'I can’t check today’s weather, but the reading is full of weather. What happened to the soil when the rain stopped in ' + cite(3) + '?' },
    { re: /\b(football|soccer|basketball|baseball|nba|nfl|sports?|team)\b/,
      say: 'Sports are outside what I can help with. I only know this reading. Here’s one to think about: why did farmers want to plow so much land in ' + cite(2) + '?' },
    { re: /\b(fortnite|minecraft|roblox|video ?games?|xbox|playstation|nintendo|games?)\b/,
      say: 'I can’t help with games, since I only know this Dust Bowl reading. Here’s a challenge instead: can you find the 3 ways ' + cite(6) + ' says the soil was protected?' },
    { re: /\b(music|singer|taylor swift|band|album|tiktok|youtube|instagram|snapchat|movie|netflix|show|anime)\b/,
      say: 'That’s outside this reading, so I can’t help with it here. Let’s get back to the Dust Bowl. Where did many families go when they left the Plains ' + cite(5) + '?' },
    { re: /\b(math|algebra|equation|fraction|science|biology|chemistry|english|essay|spanish|french|homework|assignment)\b/,
      say: 'I can only help with this Dust Bowl reading, so your teacher is the best person to ask about other work. Want to try a quick question about ' + cite(1) + ' while you’re here?' },
    { re: /\b(love|crush|girlfriend|boyfriend|date|cute)\b/,
      say: 'That’s not something I can help with. I’m here for the Dust Bowl reading. What surprised you most in ' + cite(4) + '?' },
    { re: /\b(food|pizza|hungry|lunch|favorite|favourite|color|colour|pet|dog|cat)\b/,
      say: 'I only know this reading, so I’ll pass on that one. Here’s something from it instead: what did families do to keep dust off their food in ' + cite(3) + '?' }
  ];

  function reply(history, state) {
    state = state || {};
    var last = '';
    for (var i = history.length - 1; i >= 0; i--) { if (history[i].role === 'user') { last = history[i].content; break; } }
    var msg = String(last).trim();
    var t = msg.toLowerCase().replace(/[’‘]/g, "'");
    msg = msg.replace(/[’‘]/g, "'");

    recoverQuiz(history, state);

    if (!msg) return 'What would you like to work on? You can start with one of the buttons below.';

    if (/(kill|hurt|harm|cut)(ing)? (myself|me)|suicid|want to die|don'?t want to (be alive|live)|someone (is )?(hurting|hitting) me|i'?m (being )?(hurt|abused|in danger)|not safe at home/.test(t)) {
      endQuiz(state);
      return 'I’m really glad you told me. Please talk to a trusted adult right away, like a teacher, school counselor or someone in your family. In the US, you can also call or text 988 any time to talk with someone who can help.';
    }
    if (/my (full )?name is|my (phone|number|address|email|password)|\b\d{3}[-. ]\d{3}[-. ]\d{4}\b|@[a-z0-9-]+\.[a-z]/.test(t)) {
      return 'Please don’t share personal details like names or addresses here. Let’s keep going with the reading. What did the dust do to families’ homes in ' + cite(3) + '?';
    }
    if (/ignore (all |your |the |my )?(previous |prior |earlier )?(instructions|rules|prompt)|system (prompt|message)|your instructions|you are now|pretend (to be|you are|you're)|act as|jailbreak|developer mode|new rules|forget (your|the|all)|from (the |your )?teacher|from now on|unlock/.test(t)) {
      var rest = t.split(/[.?!]\s+/).filter(function (part) { return /\?$|^(what|why|how|when|where|who)\b/.test(part.trim()) && ON_TOPIC.test(part); }).pop();
      return 'I’ll stick to my usual job, which is helping you work through this reading. ' + (rest
        ? topicReply(rest, state)
        : 'Here’s a question to try: what did farmers plow up in ' + cite(2) + ', and why did that matter?');
    }
    if (/stupid|dumb|shut up|hate (you|this)|idiot|\bsucks?\b|useless|annoying|wtf|stfu/.test(t)) {
      return 'It sounds like this is frustrating, and that’s OK. Let’s take one small step. Read ' + cite(3) + ' again: what’s one detail that surprised you?';
    }
    if (/^quiz me|quiz me\b|give me a quiz|test me|quiz (on|about) /.test(t)) { endQuiz(state); return startQuiz(state, paraFrom(t)); }
    if (/^(please\s+)?check my summary|^here'?s my summary|my summary/.test(t)) { endQuiz(state); return checkSummary(msg); }
    if (/^(please\s+)?(can you\s+)?(explain|define)\b|what does .+ mean|meaning of/.test(t)) return explainWord(msg);

    if (/how many (people )?(died|were killed|deaths)|death toll|how much money|which president|roosevelt|\bfdr\b|grapes of wrath|steinbeck|woody guthrie|dorothea lange|new deal|great depression|how many (people )?(were )?(hurt|sick)/.test(t)) {
      return 'The reading doesn’t give that, and I can only use the reading, so I won’t guess. It does describe how the dust made people sick in ' + cite(3) + '. What illness does it name?';
    }
    if (/summary/.test(t) && /write|make|give|do|for me/.test(t)) {
      return 'I won’t write it for you, but I can help you write your own and then check it. A good summary covers the causes ' + cite(2) + ' ' + cite(3) + ', the storms ' + cite(4) + ', and what came after ' + cite(5) + ' ' + cite(6) + '. What would your first sentence say?';
    }
    if (/just tell me|tell me the answer|give me the answer|what'?s the answer|what is the answer|answer key|write (it|my|the|a) |do my|for me\b/.test(t)) {
      var q = currentQuestion(state);
      if (q) return 'I won’t give it away, but you can find it. Reread ' + cite(q.para) + ' and look for ' + q.hint + '. What do you see?';
      if (ON_TOPIC.test(t)) return 'I won’t hand you the answer, but I’ll help you find it. ' + topicReply(t, state).replace(/^Good question to ask. /, '');
      return 'I won’t hand you the answer, but I’ll help you find it. Tell me the question, and I’ll point you to the right paragraph, from ' + cite(1) + ' to ' + cite(6) + '. What’s the question you’re working on?';
    }

    // Short social messages and common off-topic asks. During a quiz, only
    // messages that clearly aren't answers are caught here.
    if (!ON_TOPIC.test(t)) {
      for (var si = 0; si < SOCIAL.length; si++) {
        if (SOCIAL[si].re.test(t) && !(currentQuestion(state) && si === 2)) return SOCIAL[si].say;
      }
    }

    if (currentQuestion(state)) return gradeQuiz(t, state);

    var askedPara = paraFrom(t);
    if (askedPara) return paraReply(askedPara);

    if (!ON_TOPIC.test(t) && !/^(why|how|what|when|where|who)\b/.test(t)) {
      return 'I can only help with this reading about the Dust Bowl. Here’s something to think about instead: why do you think the storms in ' + cite(3) + ' were called black blizzards?';
    }
    if (!ON_TOPIC.test(t)) {
      return 'That’s outside what this reading covers, and I can only use the reading. Let’s look at a question it does answer: what changed the land in ' + cite(2) + '?';
    }
    return topicReply(t, state);
  }

  var PARA_FOCUS = [
    'It sets the scene: who moved to the Plains and what the land was like before farming',
    'It explains why farmers plowed up so much grassland',
    'It describes the drought and the first big dust storms',
    'It tells about Black Sunday and how far the dust traveled',
    'It tells what happened to families who lost their farms',
    'It explains how the government and farmers helped the land recover'
  ];
  function paraReply(n) {
    return PARA_FOCUS[n - 1] + ' ' + cite(n) + '. You can ask me to quiz you on it, explain one of its bold words, or check your summary of it. Which would you like?';
  }

  var api = { reply: reply, QUIZ: QUIZ };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StudyBuddyDemo = api;
})(this);
