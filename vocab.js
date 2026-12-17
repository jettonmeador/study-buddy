/* Study Buddy vocabulary: the bold words in the reading.
   Used by the page (tap a bold word to see its meaning) and by Demo mode
   ("Explain a word"). Each definition is written for grade 8 and matches how
   the reading uses the word. Works in the browser (window.StudyBuddyVocab)
   and in Node (module.exports). */
(function (root) {
  'use strict';

  var VOCAB = [
    { id: 'great-plains', term: 'Great Plains', para: 1, match: /great plains|\bplains\b/,
      def: 'A huge, flat, mostly treeless region in the middle of the United States. The Dust Bowl hit its southern part.' },
    { id: 'homestead-act', term: 'Homestead Act', para: 1, match: /homestead/,
      def: 'A law that gave families free land if they lived on it and farmed it for several years.' },
    { id: 'prairie', term: 'prairie', para: 1, match: /prairie/,
      def: 'A wide, flat area of land covered mostly in grass.' },
    { id: 'moisture', term: 'moisture', para: 1, match: /moisture/,
      def: 'A small amount of water, like the dampness in soil.' },
    { id: 'great-plow-up', term: 'Great Plow-Up', para: 2, match: /plow.?up|\bplow(ed|ing)?\b/,
      def: 'The name historians give to the years when farmers plowed up millions of acres of grassland to plant wheat.' },
    { id: 'tractor', term: 'tractors', para: 2, match: /tractor/,
      def: 'Farm machines with engines that pull plows. They let one farmer work much more land than a team of horses.' },
    { id: 'drought', term: 'drought', para: 3, match: /drought/,
      def: 'A long time with much less rain than usual.' },
    { id: 'topsoil', term: 'topsoil', para: 3, match: /topsoil/,
      def: 'The top layer of soil, where plants grow best. It takes a very long time to form.' },
    { id: 'black-blizzards', term: 'black blizzards', para: 3, match: /blizzard/,
      def: 'Huge, dark dust storms. People named them after snowstorms because the dust blew so thick.' },
    { id: 'dust-pneumonia', term: 'dust pneumonia', para: 3, match: /pneumonia/,
      def: 'A lung illness people got from breathing in so much dust.' },
    { id: 'black-sunday', term: 'Black Sunday', para: 4, match: /black sunday/,
      def: 'April 14, 1935, the day of the worst dust storm of the Dust Bowl.' },
    { id: 'dust-bowl', term: 'dust bowl', para: 4, match: /dust bowl/,
      def: 'The name a news reporter gave the dry, dusty region in 1935. It became the name for the whole disaster.' },
    { id: 'migrants', term: 'migrants', para: 5, match: /migra/,
      def: 'People who move from one place to another, often to find work.' },
    { id: 'okies', term: 'Okies', para: 5, match: /okie/,
      def: 'A name people in California gave to migrants from the Plains, even ones not from Oklahoma. It was often used in an unkind way.' },
    { id: 'federal', term: 'federal', para: 6, match: /federal/,
      def: 'Belonging to the national government in Washington, D.C., not a state or town.' },
    { id: 'soil-conservation-service', term: 'Soil Conservation Service', para: 6, match: /conserv/,
      def: 'A government agency started in 1935 to teach farmers how to protect the soil. Conservation means protecting something so it isn’t wasted.' },
    { id: 'contour-plowing', term: 'contour plowing', para: 6, match: /contour/,
      def: 'Plowing along the curves of the land instead of in straight lines, so soil doesn’t wash or blow away as easily.' },
    { id: 'rotating-crops', term: 'rotating crops', para: 6, match: /rotat/,
      def: 'Planting different crops in a field from year to year, which helps keep the soil healthy.' },
    { id: 'shelterbelts', term: 'shelterbelts', para: 6, match: /shelterbelt/,
      def: 'Long rows of trees planted to slow the wind and protect the soil.' }
  ];

  function find(text) {
    var t = String(text || '').toLowerCase();
    // The word itself first, so "contour plowing" doesn't land on "Great Plow-Up".
    for (var j = 0; j < VOCAB.length; j++) if (t.indexOf(VOCAB[j].term.toLowerCase().replace(/s$/, '')) !== -1) return VOCAB[j];
    for (var i = 0; i < VOCAB.length; i++) if (VOCAB[i].match.test(t)) return VOCAB[i];
    return null;
  }
  function byId(id) {
    for (var i = 0; i < VOCAB.length; i++) if (VOCAB[i].id === id) return VOCAB[i];
    return null;
  }

  var api = { VOCAB: VOCAB, find: find, byId: byId };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.StudyBuddyVocab = api;
})(this);
