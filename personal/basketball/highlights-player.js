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
 *  - Blurred backdrop: each deck video has a paired backdrop video
 *    (deck-a-bg / deck-b-bg) playing the same clip, blown up with
 *    object-fit: cover and a heavy blur. It fills the letterbox/pillarbox
 *    area the contained foreground clip leaves empty, so mixed aspect
 *    ratios (portrait, square, landscape) never show black bars. The
 *    backdrop is decorative: it never drives clip changes, and a few
 *    frames of drift from the foreground are invisible through the blur.
 *  - To omit a highlight later: remove its entry from highlights.json.
 *    (Deleting the .mp4 file too is optional.)
 */
(function () {
  var A = document.getElementById('deck-a');
  var B = document.getElementById('deck-b');
  var Abg = document.getElementById('deck-a-bg');
  var Bbg = document.getElementById('deck-b-bg');
  if (!A || !B) return;

  var front = A, back = B;
  var frontBg = Abg, backBg = Bbg;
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

  function loadInto(fg, bg, clip) {
    fg.src = clip.file;
    fg.load();
    if (bg) { bg.src = clip.file; bg.load(); }
  }

  function playFront() {
    var p = front.play();
    if (p && p.catch) p.catch(function () {});
    if (frontBg) {
      var q = frontBg.play();
      if (q && q.catch) q.catch(function () {});
    }
  }

  function swapIn() {
    back.classList.add('on');
    front.classList.remove('on');
    if (backBg) backBg.classList.add('on');
    if (frontBg) frontBg.classList.remove('on');
    var old = front; front = back; back = old;
    var oldBg = frontBg; frontBg = backBg; backBg = oldBg;
    playFront();
    var following = pos + 1 < deck.length ? clipAt(pos + 1) : null;
    if (following) loadInto(back, backBg, following);
  }

  function advance() {
    pos += 1;
    var reshuffled = false;
    if (pos >= deck.length) { newDeck(); reshuffled = true; }
    if (reshuffled) loadInto(back, backBg, clipAt(pos));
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
      loadInto(front, frontBg, clipAt(0));
      front.classList.add('on');
      if (front.readyState >= 2) {
        playFront();
      } else {
        front.addEventListener('canplay', function onCan() {
          front.removeEventListener('canplay', onCan);
          playFront();
        });
      }
      if (deck.length > 1) loadInto(back, backBg, clipAt(1));
    })
    .catch(function () {});
})();

/* Basketball eras nav + era videos.
 * - Dots jump to their era section; the active dot follows the scroll.
 * - Each era section plays its single era video on loop while visible
 *   (foreground + blurred backdrop kept in sync) and pauses it when
 *   scrolled away, so only one era ever plays at a time.
 * - The Old Man deck pauses when its section scrolls out of view and
 *   resumes when it comes back.
 */
(function () {
  var track = document.getElementById('track');
  if (!track) return;
  var sections = Array.prototype.slice.call(track.querySelectorAll('.era'));
  var dots = Array.prototype.slice.call(track.querySelectorAll('.dot'));
  var byId = {};
  sections.forEach(function (s) { byId[s.id] = s; });

  function setActive(id) {
    dots.forEach(function (d) {
      var on = d.getAttribute('data-target') === id;
      d.classList.toggle('active', on);
      if (on) d.setAttribute('aria-current', 'true');
      else d.removeAttribute('aria-current');
    });
  }

  dots.forEach(function (d) {
    d.addEventListener('click', function () {
      var s = byId[d.getAttribute('data-target')];
      if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  });

  function playPair(fg, bg) {
    if (!fg) return;
    if (bg) { try { bg.currentTime = fg.currentTime; } catch (e) {} }
    fg.classList.add('on');
    if (bg) bg.classList.add('on');
    var p = fg.play();
    if (p && p.catch) p.catch(function () {});
    if (bg) {
      var q = bg.play();
      if (q && q.catch) q.catch(function () {});
    }
  }

  function pausePair(fg, bg) {
    if (fg) { fg.pause(); fg.classList.remove('on'); }
    if (bg) { bg.pause(); bg.classList.remove('on'); }
  }

  var deckEls = ['deck-a', 'deck-b', 'deck-a-bg', 'deck-b-bg'].map(function (id) {
    return document.getElementById(id);
  });

  function deckPause() {
    deckEls.forEach(function (v) { if (v) v.pause(); });
  }

  function deckResume() {
    var front = document.querySelector('.deck-video.on') || deckEls[0];
    if (front) {
      var p = front.play();
      if (p && p.catch) p.catch(function () {});
    }
    var frontBg = document.querySelector('.deck-bg.on') || deckEls[2];
    if (frontBg) {
      var q = frontBg.play();
      if (q && q.catch) q.catch(function () {});
    }
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var sec = entry.target;
      var fg = sec.querySelector('.era-video');
      var bg = sec.querySelector('.era-bg');
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
        setActive(sec.id);
        if (fg) playPair(fg, bg);
        if (sec.id === 'era-old-man') deckResume();
      } else {
        if (fg) pausePair(fg, bg);
        if (sec.id === 'era-old-man') deckPause();
      }
    });
  }, { root: track, threshold: [0.5] });
  sections.forEach(function (s) { observer.observe(s); });

  // A tap anywhere guarantees playback starts if autoplay was held up.
  document.addEventListener('pointerdown', function () {
    sections.forEach(function (sec) {
      var r = sec.getBoundingClientRect();
      var tr = track.getBoundingClientRect();
      if (r.top >= tr.top - 1 && r.top < tr.bottom) {
        var fg = sec.querySelector('.era-video');
        var bg = sec.querySelector('.era-bg');
        if (fg && fg.paused) playPair(fg, bg);
      }
    });
  });
})();
