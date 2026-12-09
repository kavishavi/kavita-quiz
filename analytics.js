// GoatCounter event tracking for Kavita Quiz: fires kavita/quiz-started and
// kavita/quiz-completed once per day, matching the pattern on the other quiz
// sites, plus aggregate scoreboard events (kavita/puzzle-win|puzzle-fail and
// kavita/total-tries/<n>) once per finished daily set. Read-only: it watches
// the game's own localStorage state (key "quiz_set_<date>") and never touches
// game data. Past-day plays (?date=...) fire kavita/past-day-* instead so the
// daily counts stay clean; practice mode fires nothing. Scoreboard events are
// current-day only and aggregate: keyed by date, no names, no player IDs, no
// answer text.
(function () {
  if (!window.localStorage) return;

  var params = new URLSearchParams(location.search);
  if (params.get('practice') === '1') return; // practice mode: no events

  function today() {
    return new Date().toLocaleDateString('en-CA'); // YYYY-MM-DD, local time (same key the game uses)
  }

  // Past-day play: the game honors ?date=YYYY-MM-DD (clamped to today if future).
  var viewDate = null;
  var d = params.get('date');
  if (d && /^\d{4}-\d{2}-\d{2}$/.test(d) && d <= today()) viewDate = d;

  function currentDate() { return viewDate || today(); }
  function prefix() { return viewDate ? 'kavita/past-day-' : 'kavita/quiz-'; }

  function count(path, title, flag) {
    try {
      if (localStorage.getItem(flag)) return;
      localStorage.setItem(flag, '1');
    } catch (e) {}
    var tries = 0;
    var attempt = function () {
      try {
        var gc = window.goatcounter;
        if (gc && typeof gc.count === 'function') {
          gc.count({ path: path, title: title, event: true });
        } else if (++tries < 40) {
          setTimeout(attempt, 250);
        }
      } catch (e) {}
    };
    attempt();
  }

  function fire(name) {
    var dt = currentDate();
    count(prefix() + name + '/' + dt, name + ' (' + dt + ')', 'gc_track_kavita_' + name + '_' + dt);
  }

  // Scoreboard events (current day only): the aggregate outcome of a finished set.
  function fireScore(name) {
    var dt = today();
    count('kavita/' + name + '/' + dt, name + ' (' + dt + ')', 'gc_track_kavita_score_' + name + '_' + dt);
  }

  function done(name) {
    try { return !!localStorage.getItem('gc_track_kavita_' + name + '_' + currentDate()); } catch (e) { return true; }
  }
  function doneScore(name) {
    try { return !!localStorage.getItem('gc_track_kavita_score_' + name + '_' + today()); } catch (e) { return true; }
  }

  var timer = null;
  function check() {
    try {
      var raw = localStorage.getItem('quiz_set_' + currentDate());
      if (raw) {
        var arr = JSON.parse(raw);
        if (arr && typeof arr.length === 'number') {
          var answered = 0;
          for (var i = 0; i < arr.length; i++) { if (arr[i] !== null) answered++; }
          if (!done('started') && answered > 0) fire('started');
          var finished = arr.length > 0 && answered === arr.length;
          if (!done('completed') && finished) fire('completed');
          if (!viewDate && arr.length === 6 && finished && !doneScore('puzzle-win') && !doneScore('puzzle-fail')) {
            var solved = 0, totalTries = 0;
            for (var j = 0; j < arr.length; j++) {
              if (arr[j] && arr[j].status === 'solved') solved++;
              totalTries += (arr[j] && arr[j].attempts) || 1;
            }
            fireScore(solved === arr.length ? 'puzzle-win' : 'puzzle-fail');
            fireScore('total-tries/' + totalTries);
          }
        }
      }
      if (done('started') && done('completed') &&
          (viewDate || doneScore('puzzle-win') || doneScore('puzzle-fail')) && timer) {
        clearInterval(timer);
        timer = null;
      }
    } catch (e) {}
  }

  check();
  timer = setInterval(check, 3000);
})();
