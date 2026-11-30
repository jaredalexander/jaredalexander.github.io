/* Highlight Shuffle — Jared Alexander basketball highlights.
 * How it works:
 *  - highlights.json lists individual clip files in `clips[]`.
 *  - The player shuffles that list into a deck (Fisher-Yates), plays one
 *    clip file at a time in a single <video> element, and advances to the
 *    next card when a clip ends. No clips are ever stitched together into
 *    one file — the browser just swaps the video src per highlight.
 *  - A clip is never repeated until the whole deck has played; then the
 *    deck is reshuffled.
 *  - To omit a highlight later: remove its entry from highlights.json.
 *    (Deleting the .mp4 file too is optional.)
 */
(function () {
  var player = document.getElementById('highlight-player');
  var meta = document.getElementById('highlight-meta');
  var count = document.getElementById('highlight-count');
  var status = document.getElementById('highlight-status');
  var list = document.getElementById('highlight-list');
  var shuffleBtn = document.getElementById('highlight-shuffle-btn');
  var nextBtn = document.getElementById('highlight-next-btn');
  if (!player) return;

  var clips = [];
  var deck = [];   // shuffled indices into clips
  var position = 0; // position in deck
  var started = false;

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function newDeck() {
    deck = shuffle(clips.map(function (_, i) { return i; }));
    position = 0;
  }

  function showClip() {
    if (!clips.length) return;
    if (position >= deck.length) newDeck();
    var clip = clips[deck[position]];
    player.src = clip.file;
    player.poster = clip.poster || '';
    player.load();
    var label = clip.title || ('Highlight ' + (deck[position] + 1));
    var bits = [label];
    if (clip.date) bits.push(clip.date);
    if (clip.source_caption) bits.push(clip.source_caption);
    meta.textContent = bits.join(' — ');
    count.textContent = 'Highlight ' + (position + 1) + ' of ' + deck.length + ' in this shuffle';
    status.textContent = '';
    player.play().catch(function () {
      status.textContent = 'Tap play to start this highlight.';
    });
  }

  function next() {
    if (!clips.length) return;
    position += 1;
    if (position >= deck.length) {
      newDeck();
      status.textContent = 'Deck finished — reshuffled for another round.';
    }
    showClip();
  }

  player.addEventListener('ended', next);
  if (shuffleBtn) shuffleBtn.addEventListener('click', function () {
    if (!clips.length) return;
    newDeck();
    started = true;
    showClip();
  });
  if (nextBtn) nextBtn.addEventListener('click', function () {
    if (!started) { newDeck(); started = true; showClip(); return; }
    next();
  });
  document.addEventListener('keydown', function (e) {
    if (e.code === 'Space' && document.activeElement === document.body) {
      e.preventDefault();
      if (nextBtn) nextBtn.click();
    }
  });

  fetch('personal/basketball/highlights.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      clips = data.clips || [];
      if (list) {
        list.innerHTML = '';
        clips.forEach(function (clip, i) {
          var li = document.createElement('li');
          li.textContent = (clip.title || ('Highlight ' + (i + 1))) + (clip.date ? ' — ' + clip.date : '');
          li.style.cursor = 'pointer';
          li.addEventListener('click', function () {
            // Jump to this card: rebuild deck with it first, keep the rest shuffled.
            var rest = clips.map(function (_, k) { return k; }).filter(function (k) { return k !== i; });
            deck = [i].concat(shuffle(rest));
            position = 0;
            started = true;
            showClip();
          });
          list.appendChild(li);
        });
        if (!clips.length) {
          var li = document.createElement('li');
          var n = (data.sources || []).length;
          li.textContent = 'Highlights are being cut from ' + n + ' source reels — check back soon.';
          list.appendChild(li);
        }
      }
      if (!clips.length) {
        meta.textContent = 'Highlights coming soon.';
        count.textContent = '';
        status.textContent = 'I found ' + (data.sources || []).length +
          ' basketball reels on Instagram. Each one holds several highlights, so I\'m cutting them into individual clips first — then this player will shuffle them.';
        if (shuffleBtn) shuffleBtn.disabled = true;
        if (nextBtn) nextBtn.disabled = true;
        return;
      }
      newDeck();
      // Load the first card (paused) so there's a poster/frame ready; play starts on Shuffle.
      var first = clips[deck[0]];
      player.src = first.file;
      player.poster = first.poster || '';
      meta.textContent = 'Ready — ' + clips.length + ' highlights in the deck.';
      count.textContent = 'Press Shuffle & play for a random highlight.';
    })
    .catch(function () {
      status.textContent = 'Could not load the highlight list. Please try reloading the page.';
    });
})();
