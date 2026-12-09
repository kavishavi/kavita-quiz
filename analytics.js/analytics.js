// GoatCounter event tracking for Kavita Quiz: fires kavita/quiz-started and
// kavita/quiz-completed once per day, matching the pattern on the other quiz
// sites. Read-only: it watches the game's own localStorage state (key
// "quiz_set_<date>") and never touches game data. Past-day plays (?date=...)
// fire kavita/past-day-* instead so the daily counts stay clean; practice
// mode fires nothing.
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

  function fire(name) {
    var dt = currentDate();
    var path = prefix() + name + '/' + dt;
    var flag = 'gc_track_kavita_' + name + '_' + dt;
    try {
      if (localStorage.getItem(flag)) return;
      localStorage.setItem(flag, '1');
    } catch (e) {}
    var tries = 0;
    var attempt = function () {
      try {
        var gc = window.goatcounter;
        if (gc && typeof gc.count === 'function') {
          gc.count({ path: path, title: name + ' (' + dt + ')', event: true });
        } else if (++tries < 40) {
          setTimeout(attempt, 250);
        }
      } catch (e) {}
    };
    attempt();
  }

  function done(name) {
    try { return !!localStorage.getItem('gc_track_kavita_' + name + '_' + currentDate()); } catch (e) { return true; }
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
          if (!done('completed') && arr.length > 0 && answered === arr.length) fire('completed');
        }
      }
      if (done('started') && done('completed') && timer) {
        clearInterval(timer);
        timer = null;
      }
    } catch (e) {}
  }

  check();
  timer = setInterval(check, 3000);
})();
