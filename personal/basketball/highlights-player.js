/* Basketball eras deck — Old Man Era.
 * How it works:
 *  - highlights.json lists individual clip files in `clips[]`. Each clip's
 *    `file` is its path from the site root (personal/basketball/highlights/).
 *  - The player shuffles that list into a deck (Fisher-Yates), plays one
 *    clip file at a time, and never repeats a clip until the whole deck has
 *    played; then it reshuffles. Clips are never stitched together.
 *  - Double-buffered: two <video> elements. The next clip preloads in the
 *    hidden one and swaps in instantly, so there is no black gap between
 *    clips. Videos have no audio tracks; the elements are muted regardless.
 *  - To omit a highlight later: remove its entry from highlights.json.
 *    (Deleting the .mp4 file too is optional.)
 */
(function () {
  var A = document.getElementById('deck-a');
  var B = document.getElementById('deck-b');
  if (!A || !B) return;

  var front = A, back = B;
  var clips = [], deck = [], pos = 0;

  function shuffle(arr) {
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
    }
    return arr;
  }

  function newDeck() {
    deck = shuffle(clips.map(function (_, i) { return i; }));
    pos = 0;
  }

  function clipAt(i) { return clips[deck[i]]; }

  function loadInto(video, clip) {
    video.src = clip.file;
    video.load();
  }

  function playFront() {
    var p = front.play();
    if (p && p.catch) p.catch(function () {});
  }

  function swapIn() {
    back.classList.add('on');
    front.classList.remove('on');
    var old = front; front = back; back = old;
    playFront();
    var following = pos + 1 < deck.length ? clipAt(pos + 1) : null;
    if (following) loadInto(back, following);
  }

  function advance() {
    pos += 1;
    var reshuffled = false;
    if (pos >= deck.length) { newDeck(); reshuffled = true; }
    if (reshuffled) loadInto(back, clipAt(pos));
    if (back.readyState >= 2) { swapIn(); return; }
    back.addEventListener('canplay', function onReady() {
      back.removeEventListener('canplay', onReady);
      swapIn();
    });
  }

  front.addEventListener('ended', advance);
  back.addEventListener('ended', advance);

  // A tap anywhere guarantees playback starts if autoplay was held up.
  document.addEventListener('pointerdown', function once() {
    if (front.paused) playFront();
    document.removeEventListener('pointerdown', once);
  });

  fetch('personal/basketball/highlights.json')
    .then(function (r) { return r.json(); })
    .then(function (data) {
      clips = data.clips || [];
      if (!clips.length) return;
      newDeck();
      loadInto(front, clipAt(0));
      front.classList.add('on');
      if (front.readyState >= 2) {
        playFront();
      } else {
        front.addEventListener('canplay', function onCan() {
          front.removeEventListener('canplay', onCan);
          playFront();
        });
      }
      if (deck.length > 1) loadInto(back, clipAt(1));
    })
    .catch(function () {});
})();
