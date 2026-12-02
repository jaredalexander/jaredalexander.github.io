/* Basketball eras decks + nav.
 * How it works:
 *  - Five decks share one player. The Old Man Era deck reads
 *    highlights.json; the Young Adulthood Era deck reads
 *    young-adulthood.json (the Flint Tropics highlight clips plus the
 *    Chicken Express clips). Each of those two shuffles its list
 *    (Fisher-Yates), plays one clip file at a time, and never repeats a
 *    clip until the whole deck has played; then it reshuffles. Clips are
 *    never stitched together. Tapping the playing clip skips to the next
 *    one in the deck.
 *  - The Little League, Middle School, and High School eras are ordered
 *    decks (little-league.json, middle-school.json, high-school.json):
 *    they play their clips in listed order and loop back to the start,
 *    never shuffled, because the order tells the story. Tapping the
 *    playing clip skips to the next one, same as the shuffled decks.
 *  - Double-buffered: two <video> elements per deck. The next clip
 *    preloads in the hidden one and swaps in instantly, so there is no
 *    black gap between clips. Videos have no audio tracks; the elements
 *    are muted regardless.
 *  - Blurred backdrop: each deck video has a paired backdrop video
 *    playing the same clip, blown up with object-fit: cover and a heavy
 *    blur. It fills the letterbox/pillarbox area the contained foreground
 *    clip leaves empty, so mixed aspect ratios (portrait, square,
 *    landscape) never show black bars. The backdrop is decorative: it
 *    never drives clip changes, and a few frames of drift from the
 *    foreground are invisible through the blur.
 *  - The other era sections each play one looping era video while
 *    visible (foreground + blurred backdrop kept in sync).
 *  - Dots jump to their era section; the active dot follows the scroll.
 *    Only the visible section's videos play; everything else pauses.
 *  - To omit a clip later: remove its entry from the deck's json.
 *    (Deleting the .mp4 file too is optional.)
 */
function shuffle(arr) {
  for (var i = arr.length - 1; i > 0; i--) {
    var j = Math.floor(Math.random() * (i + 1));
    var t = arr[i]; arr[i] = arr[j]; arr[j] = t;
  }
  return arr;
}

function playVideo(v) {
  if (!v) return;
  var p = v.play();
  if (p && p.catch) p.catch(function () {});
}

function startDeck(cfg) {
  var A = document.getElementById(cfg.front);
  var B = document.getElementById(cfg.back);
  var Abg = document.getElementById(cfg.frontBg);
  var Bbg = document.getElementById(cfg.backBg);
  if (!A || !B) return null;

  var front = A, back = B;
  var frontBg = Abg, backBg = Bbg;
  var clips = [], deck = [], pos = 0, started = false;

  function sectionVisible() {
    var sec = A.closest('.era');
    var track = document.getElementById('track');
    if (!sec || !track) return true;
    var r = sec.getBoundingClientRect();
    var tr = track.getBoundingClientRect();
    return r.top < tr.bottom && r.bottom > tr.top;
  }

  function newDeck() {
    deck = clips.map(function (_, i) { return i; });
    if (!cfg.ordered) deck = shuffle(deck);
    pos = 0;
  }

  function clipAt(i) { return clips[deck[i]]; }

  function loadInto(fg, bg, clip) {
    fg.src = clip.file;
    fg.load();
    if (bg) { bg.src = clip.file; bg.load(); }
  }

  function playFront() {
    playVideo(front);
    playVideo(frontBg);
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

  var lastAdvanceAt = 0;
  var swapPending = false;

  function advance(fromTap) {
    if (swapPending) return;
    var now = Date.now();
    if (fromTap && now - lastAdvanceAt < 500) return;
    lastAdvanceAt = now;
    pos += 1;
    var reshuffled = false;
    if (pos >= deck.length) { newDeck(); reshuffled = true; }
    if (reshuffled) loadInto(back, backBg, clipAt(pos));
    if (back.readyState >= 2) { swapIn(); return; }
    swapPending = true;
    back.addEventListener('canplay', function onReady() {
      back.removeEventListener('canplay', onReady);
      swapPending = false;
      swapIn();
    });
  }

  front.addEventListener('ended', function () { advance(false); });
  back.addEventListener('ended', function () { advance(false); });

  // Tapping the playing clip skips to the next one in the deck.
  // Only the visible (front) element while it is actually playing;
  // a tap on a paused clip just resumes it via the pointerdown handler.
  function onTap() {
    if (!started || !sectionVisible()) return;
    if (this !== front || front.paused) return;
    advance(true);
  }
  A.addEventListener('click', onTap);
  B.addEventListener('click', onTap);

  // A tap anywhere guarantees playback starts if autoplay was held up.
  document.addEventListener('pointerdown', function once() {
    if (front.paused && sectionVisible()) playFront();
    document.removeEventListener('pointerdown', once);
  });

  fetch(cfg.jsonUrl)
    .then(function (r) { return r.json(); })
    .then(function (data) {
      clips = data.clips || [];
      if (!clips.length) return;
      newDeck();
      loadInto(front, frontBg, clipAt(0));
      front.classList.add('on');
      if (frontBg) frontBg.classList.add('on');
      started = true;
      if (sectionVisible()) {
        if (front.readyState >= 2) {
          playFront();
        } else {
          front.addEventListener('canplay', function onCan() {
            front.removeEventListener('canplay', onCan);
            playFront();
          });
        }
      }
      if (deck.length > 1) loadInto(back, backBg, clipAt(1));
    })
    .catch(function () {});

  return {
    pause: function () {
      [A, B, Abg, Bbg].forEach(function (v) { if (v) v.pause(); });
    },
    resume: function () {
      if (started) playFront();
    }
  };
}

(function () {
  var decks = {
    'era-old-man': startDeck({
      front: 'deck-a', back: 'deck-b',
      frontBg: 'deck-a-bg', backBg: 'deck-b-bg',
      jsonUrl: 'personal/basketball/highlights.json'
    }),
    'era-young-adulting': startDeck({
      front: 'ya-a', back: 'ya-b',
      frontBg: 'ya-a-bg', backBg: 'ya-b-bg',
      jsonUrl: 'personal/basketball/young-adulthood.json'
    }),
    'era-little-league': startDeck({
      front: 'll-a', back: 'll-b',
      frontBg: 'll-a-bg', backBg: 'll-b-bg',
      jsonUrl: 'personal/basketball/little-league.json',
      ordered: true
    }),
    'era-middle-school': startDeck({
      front: 'ms-a', back: 'ms-b',
      frontBg: 'ms-a-bg', backBg: 'ms-b-bg',
      jsonUrl: 'personal/basketball/middle-school.json',
      ordered: true
    }),
    'era-high-school': startDeck({
      front: 'hs-a', back: 'hs-b',
      frontBg: 'hs-a-bg', backBg: 'hs-b-bg',
      jsonUrl: 'personal/basketball/high-school.json',
      ordered: true
    })
  };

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
    playVideo(fg);
    playVideo(bg);
  }

  function pausePair(fg, bg) {
    if (fg) { fg.pause(); fg.classList.remove('on'); }
    if (bg) { bg.pause(); bg.classList.remove('on'); }
  }

  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      var sec = entry.target;
      var fg = sec.querySelector('.era-video');
      var bg = sec.querySelector('.era-bg');
      var deck = decks[sec.id];
      if (entry.isIntersecting && entry.intersectionRatio >= 0.5) {
        setActive(sec.id);
        if (fg) playPair(fg, bg);
        if (deck) deck.resume();
      } else {
        if (fg) pausePair(fg, bg);
        if (deck) deck.pause();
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
        var deck = decks[sec.id];
        if (deck) deck.resume();
      }
    });
  });
})();
