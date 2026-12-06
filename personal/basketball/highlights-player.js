/* Basketball eras decks + nav.
 * How it works:
 *  - Five decks share one player. The Old Man Era deck reads
 *    highlights.json; the Young Adulthood Era deck reads
 *    young-adulthood.json (the Flint Tropics highlight clips plus the
 *    Chicken Express clips). Each of those two shuffles its list
 *    (Fisher-Yates), plays one clip file at a time, and never repeats a
 *    clip until the whole deck has played; then it reshuffles. Clips are
 *    never stitched together. Tapping the right half of the playing clip
 *    goes to the next one (back to the start from the last clip); tapping
 *    the left half goes back one (or restarts the clip if already on the
 *    first). Holding the playing clip fast-forwards it at 2x
 *    until release; if a clip ends mid-hold, the next clip keeps playing
 *    at 2x until the finger lifts. Pinch-zooming (two fingers) never
 *    fast-forwards or skips a clip.
 *  - The Little League, Middle School, and High School eras are ordered
 *    decks (little-league.json, middle-school.json, high-school.json):
 *    they play their clips in listed order and loop back to the start,
 *    never shuffled, because the order tells the story. Tap navigation
 *    works the same as the shuffled decks (right half next, left half
 *    back).
 *  - Clip labels: a deck clip may carry a `label` (e.g. "Varsity"). The
 *    label is a DOM overlay on the player, never burned into the video:
 *    it shows top-left for the first 5 seconds of that clip, fading
 *    out during the last second. A tap while the label is up dismisses
 *    it instead of skipping the clip.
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
  var fastForward = false;
  var pressTimer = null;
  var pressTarget = null;
  // Multi-touch tracking: a second finger (e.g. pinch-zoom) must never
  // start or stick fast-forward. activePointers holds the pointerIds
  // currently down; multiTouch is set when a press involved >1 pointer.
  var activePointers = {};
  var multiTouch = false;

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

  function applyRate(v) {
    if (v) v.playbackRate = fastForward ? 2 : 1;
  }

  function playFront() {
    applyRate(front);
    applyRate(frontBg);
    playVideo(front);
    playVideo(frontBg);
  }

  function swapIn() {
    endGuardTrips = 0;
    back.classList.add('on');
    front.classList.remove('on');
    if (backBg) backBg.classList.add('on');
    if (frontBg) frontBg.classList.remove('on');
    var old = front; front = back; back = old;
    var oldBg = frontBg; frontBg = backBg; backBg = oldBg;
    playFront();
    var following = pos + 1 < deck.length ? clipAt(pos + 1) : null;
    if (following) loadInto(back, backBg, following);
    labelDismissed = false;
    showLabel();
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

  // Jump to an absolute deck position (used for going back one clip):
  // loads that clip into the hidden buffer and swaps it in when ready.
  function showClipAt(targetPos) {
    if (swapPending) return;
    var now = Date.now();
    if (now - lastAdvanceAt < 500) return;
    lastAdvanceAt = now;
    pos = targetPos;
    loadInto(back, backBg, clipAt(pos));
    if (back.readyState >= 2) { swapIn(); return; }
    swapPending = true;
    back.addEventListener('canplay', function onReady() {
      back.removeEventListener('canplay', onReady);
      swapPending = false;
      swapIn();
    });
  }

  function restartCurrent() {
    endGuardTrips = 0;
    front.currentTime = 0;
    if (frontBg) { try { frontBg.currentTime = 0; } catch (e) {} }
    playFront();
    labelDismissed = false;
    showLabel();
  }

  // Left-half tap: back one clip; on the first clip, restart it instead.
  function retreat() {
    if (pos <= 0) {
      var now = Date.now();
      if (now - lastAdvanceAt < 500) return;
      lastAdvanceAt = now;
      restartCurrent();
      return;
    }
    showClipAt(pos - 1);
  }

  var endGuardTrips = 0;

  // The deck advances on the 'ended' event, so a spurious 'ended' skips
  // a clip mid-play. That can happen when the stream stalls and the
  // browser treats the buffered part as the whole clip: 'ended' fires
  // while currentTime is well short of duration. Only trust 'ended' when
  // the clip genuinely reached its end; otherwise rewind half a second
  // and resume from there (up to 3 tries, then move on rather than freeze).
  function onEnded() {
    if (this !== front) return;
    var dur = front.duration;
    if (isFinite(dur) && front.currentTime < dur - 1) {
      if (endGuardTrips < 3) {
        endGuardTrips += 1;
        front.currentTime = Math.max(0, front.currentTime - 0.5);
        playVideo(front);
        return;
      }
    }
    endGuardTrips = 0;
    advance(false);
  }

  front.addEventListener('ended', onEnded);
  back.addEventListener('ended', onEnded);

  // Clip label overlay: a deck clip may carry a `label` (e.g. "Varsity").
  // The label is a DOM overlay on the player, never burned into the
  // video. It shows top-left for the first 5 seconds of that clip,
  // fading out during the last second; a tap while it is up dismisses
  // it instead of skipping the clip. The fade is driven by video time
  // (timeupdate), not a wall clock, so pausing holds the label still.
  var labelEl = null;
  var labelShowing = false;
  var labelDismissed = false;
  var stage = A.closest('.stage');
  if (stage) {
    labelEl = document.createElement('div');
    labelEl.className = 'clip-label';
    labelEl.setAttribute('aria-hidden', 'true');
    stage.appendChild(labelEl);
  }

  function hideLabel() {
    labelShowing = false;
    if (labelEl) labelEl.classList.remove('on', 'fading');
  }

  function showLabel() {
    var clip = clips[deck[pos]];
    if (!labelEl || !clip || !clip.label || labelDismissed || (front.currentTime || 0) >= 5) {
      hideLabel();
      return;
    }
    labelEl.textContent = clip.label;
    labelEl.classList.remove('fading');
    labelEl.classList.add('on');
    labelShowing = true;
    updateLabelFade();
  }

  function dismissLabel() {
    labelDismissed = true;
    hideLabel();
  }

  function updateLabelFade() {
    if (!labelShowing || !labelEl) return;
    var t = front.currentTime || 0;
    if (t >= 5) { hideLabel(); return; }
    labelEl.classList.toggle('fading', t >= 4);
  }

  function onLabelTime() {
    if (this !== front) return;
    updateLabelFade();
  }
  A.addEventListener('timeupdate', onLabelTime);
  B.addEventListener('timeupdate', onLabelTime);

  // Tap vs long-press on the playing clip: a short tap navigates — right
  // half goes to the next clip (back to the start from the last one),
  // left half goes back one clip (or restarts the clip if already on the
  // first). Holding past 350ms fast-forwards at 2x until release. If a
  // clip ends mid-hold, the next clip keeps playing at 2x (playFront
  // applies the held rate) until the finger lifts.
  // Multi-touch (e.g. pinch-zoom) is not a tap or a hold: the second
  // finger cancels the hold timer and stops 2x, and a multi-touch
  // press never navigates. Previously the second finger's pointerdown
  // overwrote pressTimer, orphaning the first timer so it fired later
  // with no pointer event left to turn 2x off — that was the stuck
  // fast-forward after zooming.
  function startFastForward() {
    fastForward = true;
    applyRate(front);
    applyRate(frontBg);
  }

  function stopFastForward() {
    if (!fastForward) return;
    fastForward = false;
    applyRate(front);
    applyRate(frontBg);
  }

  function onPressStart(e) {
    if (!started || !sectionVisible()) return;
    if (this !== front || front.paused) return;
    var id = (e && e.pointerId != null) ? e.pointerId : 'mouse';
    if (activePointers[id]) return;
    activePointers[id] = true;
    if (Object.keys(activePointers).length > 1) {
      // Second finger: this is a pinch-zoom (or another multi-touch
      // gesture), not a long-press. Cancel any pending fast-forward
      // and stop it if it already started, so zooming never sticks
      // at 2x and never skips a clip.
      multiTouch = true;
      if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
      stopFastForward();
      return;
    }
    pressTarget = this;
    pressTimer = setTimeout(function () {
      pressTimer = null;
      startFastForward();
    }, 350);
  }

  function onPressEnd(e) {
    var id = (e && e.pointerId != null) ? e.pointerId : 'mouse';
    if (!activePointers[id]) return;
    delete activePointers[id];
    if (Object.keys(activePointers).length > 0) return;
    // Every finger is up: this press is over.
    if (pressTimer) {
      clearTimeout(pressTimer);
      pressTimer = null;
      if (!multiTouch && pressTarget === front && e.target === pressTarget && !front.paused) {
        if (labelShowing) {
          // A tap while the clip label is up just dismisses the label;
          // it does not skip the clip.
          dismissLabel();
        } else {
          var r = front.getBoundingClientRect();
          var x = (e.clientX != null) ? e.clientX : r.left + r.width;
          if (x < r.left + r.width / 2) {
            retreat();
          } else {
            advance(true);
          }
        }
      }
    } else if (fastForward) {
      stopFastForward();
    }
    multiTouch = false;
    pressTarget = null;
  }

  A.addEventListener('pointerdown', onPressStart);
  B.addEventListener('pointerdown', onPressStart);
  window.addEventListener('pointerup', onPressEnd);
  window.addEventListener('pointercancel', onPressEnd);
  A.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  B.addEventListener('contextmenu', function (e) { e.preventDefault(); });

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
      showLabel();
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
      if (pressTimer) { clearTimeout(pressTimer); pressTimer = null; }
      pressTarget = null;
      activePointers = {};
      multiTouch = false;
      stopFastForward();
      hideLabel();
      [A, B, Abg, Bbg].forEach(function (v) { if (v) v.pause(); });
    },
    resume: function () {
      if (started) { playFront(); showLabel(); }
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

  // Long-press fast-forward on the single-video eras (College): hold for
  // 2x, release for normal speed. No tap-to-advance there (one video).
  sections.forEach(function (sec) {
    var fg = sec.querySelector('.era-video');
    if (!fg) return;
    var bg = sec.querySelector('.era-bg');
    var timer = null, ff = false;
    var pointers = {};
    function setRate(rate) {
      fg.playbackRate = rate;
      if (bg) bg.playbackRate = rate;
    }
    fg.addEventListener('pointerdown', function (e) {
      if (fg.paused) return;
      var id = (e && e.pointerId != null) ? e.pointerId : 'mouse';
      if (pointers[id]) return;
      pointers[id] = true;
      if (Object.keys(pointers).length > 1) {
        // Second finger: pinch-zoom, not a long-press. Cancel the
        // hold timer and stop 2x so zooming never sticks at 2x.
        if (timer) { clearTimeout(timer); timer = null; }
        if (ff) { ff = false; setRate(1); }
        return;
      }
      timer = setTimeout(function () {
        timer = null;
        ff = true;
        setRate(2);
      }, 350);
    });
    function endPress(e) {
      if (e && e.pointerId != null) {
        if (!pointers[e.pointerId]) return;
        delete pointers[e.pointerId];
        if (Object.keys(pointers).length > 0) return;
      }
      if (timer) { clearTimeout(timer); timer = null; }
      if (ff) {
        ff = false;
        setRate(1);
      }
    }
    fg.addEventListener('pointerup', endPress);
    fg.addEventListener('pointercancel', endPress);
    fg.addEventListener('pointerleave', endPress);
    fg.addEventListener('contextmenu', function (e) { e.preventDefault(); });
  });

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
