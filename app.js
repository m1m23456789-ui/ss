(function () {
  'use strict';

  var TRACKS = {
    general: { name: 'التعليم العام', sub: 'من الابتدائي إلى الثانوي', stages: ['الابتدائي', 'المتوسط', 'الثانوي'],
      subjects: ['الرياضيات', 'العلوم', 'لغتي', 'اللغة الإنجليزية', 'الفيزياء', 'الكيمياء', 'الأحياء', 'الدراسات الإسلامية', 'الاجتماعيات', 'الحاسب'] },
    qudrat: { name: 'القدرات العامة', sub: 'القسم الكمي والقسم اللفظي', stages: [], subjects: ['الكمي', 'اللفظي'] },
    tahsili: { name: 'التحصيلي', sub: 'المسار العلمي', stages: [], subjects: ['الرياضيات', 'الفيزياء', 'الكيمياء', 'الأحياء'] }
  };
  var TYPES = { video: 'فيديو', file: 'ملف', training: 'تدريب' };
  var ICO = { video: 'فيديو', file: 'ملف', training: 'تدريب' };
  var ACCEPT = '.mp4,.m4v,.webm,.mov,.pdf,.docx,.pptx,.xlsx,.png,.jpg,.jpeg';

  var ui = { user: null, ready: false, authMode: 'login', sTrack: null, sSubject: '', sStage: '', confirmDel: null,
    lessons: [], studentCount: 0, counts: [], busy: false };
  var routeToken = 0;

  /* ---------- الاتصال بالخادم ---------- */
  function call(method, url, body) {
    var opt = { method: method, credentials: 'same-origin', headers: { 'X-Requested-With': 'amer' } };
    if (body !== undefined) { opt.headers['Content-Type'] = 'application/json'; opt.body = JSON.stringify(body); }
    return fetch(url, opt).then(function (r) {
      return r.json().catch(function () { return {}; }).then(function (d) {
        if (!r.ok) { var e = new Error(d.error || 'تعذر إكمال الطلب.'); e.status = r.status; throw e; }
        return d;
      });
    });
  }

  function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
  function nf(n) { try { return new Intl.NumberFormat('ar-SA').format(n); } catch (e) { return String(n); } }
  function countBy(track, subject) {
    var n = 0;
    ui.counts.forEach(function (r) { if (r.track === track && (!subject || r.subject === subject)) n += r.n; });
    return n;
  }
  function $(id) { return document.getElementById(id); }
  function setErr(m) { var e = $('err'); if (e) e.textContent = m || ''; }

  /* ---------- الشريط العلوي ---------- */
  function renderNav(route) {
    var u = ui.user, h = '';
    function link(r, t) { return '<a href="#' + r + '"' + (route === r ? ' aria-current="page"' : '') + '>' + t + '</a>'; }
    h += link('home', 'الرئيسية') + link('tracks', 'المسارات');
    if (u) {
      h += link(u.role === 'teacher' ? 'teacher' : 'student', u.role === 'teacher' ? 'لوحة المعلم' : 'دروسي');
      h += '<button type="button" data-act="logout">خروج (' + esc(u.name.split(' ')[0]) + ')</button>';
    } else {
      h += '<a class="btn small" href="#enter">تسجيل الدخول</a>';
    }
    $('nav').innerHTML = h;
  }

  /* ---------- العروض ---------- */
  function trackCards() {
    return Object.keys(TRACKS).map(function (k) {
      var t = TRACKS[k];
      return '<article class="tcard"><h3>' + t.name + '</h3><p class="sub">' + t.sub + ' · ' + nf(countBy(k)) + ' مادة تعليمية</p>' +
        '<div class="chips">' + t.subjects.map(function (s) { return '<span class="chip">' + s + ' <i>' + nf(countBy(k, s)) + '</i></span>'; }).join('') + '</div>' +
        (k === 'general' ? '<p class="sub mt14 mb0">المراحل: ' + t.stages.join('، ') + '</p>' : '') + '</article>';
    }).join('');
  }

  function roles() {
    return '<section class="block"><div class="sec-head"><h2>حساب لكل شخص</h2><p>عند التسجيل يحدد المستخدم نوع حسابه، ويُربط كل شيء بحسابه.</p></div><div class="cols2">' +
      '<div class="role"><h3>الطالب</h3><ul><li>يختار مساره: تعليم عام أو قدرات أو تحصيلي</li><li>يتصفح المواد ويشغّل الفيديو ويفتح الملفات والتدريبات</li><li>يعلّم الدرس كمكتمل ويتابع نسبة إنجازه</li></ul></div>' +
      '<div class="role"><h3>المعلم</h3><ul><li>يرفع الفيديوهات والملفات أو يضيف رابطاً خارجياً</li><li>يحدد المسار والمادة والمرحلة لكل درس</li><li>يرى عدد الطلاب الذين أكملوا كل درس</li></ul></div></div></section>';
  }
  function footer() { return '<footer><span>أكاديمية عامر · AMER ACADEMY</span><span>جميع الحقوق محفوظة</span></footer>'; }

  function viewHome() {
    var u = ui.user;
    var panel = Object.keys(TRACKS).map(function (k) {
      return '<div class="trow"><span class="n">' + nf(countBy(k)) + '</span><div><b>' + TRACKS[k].name + '</b><span>' + TRACKS[k].subjects.length + ' مواد · ' + TRACKS[k].sub + '</span></div></div>';
    }).join('');
    return '<section class="hero"><div><div class="eyebrow">AMER ACADEMY</div>' +
      '<h1>كل المواد الدراسية في <em>أكاديمية واحدة</em></h1>' +
      '<p class="lead">دروس مصوّرة وملفات وتدريبات للتعليم العام والقدرات والتحصيلي. لكل طالب حسابه ولكل معلم لوحته، وكل واحد يرى ما يخصه.</p>' +
      '<div class="cta">' + (u ? '<a class="btn" href="#' + (u.role === 'teacher' ? 'teacher' : 'student') + '">' + (u.role === 'teacher' ? 'افتح لوحة المعلم' : 'تابع دروسي') + '</a>' :
        '<a class="btn" href="#enter" data-mode="register">أنشئ حسابك</a><a class="btn ghost" href="#enter" data-mode="login">لدي حساب</a>') +
      '<a class="btn ghost" href="#tracks">تصفح المسارات</a></div></div>' +
      '<aside class="panel" aria-label="محتوى الأكاديمية"><h3>المحتوى المتاح الآن</h3>' + panel + '</aside></section>' +
      '<section class="block"><div class="sec-head"><h2>ثلاثة مسارات، مواد واضحة</h2><p>اختر المسار ثم المادة. الأعداد بجانب كل مادة هي عدد الدروس المرفوعة فيها.</p></div><div class="cols3">' + trackCards() + '</div></section>' +
      roles() + footer();
  }

  function viewTracks() {
    return '<section class="block pt40"><div class="sec-head"><h1 class="h1-fluid">المسارات والمواد</h1><p>الأعداد بجانب كل مادة هي عدد الدروس المرفوعة فيها حتى الآن.</p></div><div class="cols3">' + trackCards() + '</div></section>' + footer();
  }

  function viewEnter() {
    var login = ui.authMode === 'login';
    var trackOpts = Object.keys(TRACKS).map(function (k) { return '<option value="' + k + '">' + TRACKS[k].name + '</option>'; }).join('');
    var h = '<div class="auth"><div class="tabs" role="tablist">' +
      '<button type="button" role="tab" data-mode="login" aria-selected="' + login + '">دخول</button>' +
      '<button type="button" role="tab" data-mode="register" aria-selected="' + !login + '">حساب جديد</button></div>';
    if (login) {
      h += '<form class="card" id="f-login" novalidate><h2 class="h-22">أهلاً بعودتك</h2>' +
        '<label for="l-email">البريد الإلكتروني<input id="l-email" type="email" autocomplete="email" dir="ltr" required></label>' +
        '<label for="l-pass">كلمة المرور<input id="l-pass" type="password" autocomplete="current-password" dir="ltr" required></label>' +
        '<div class="err" id="err" role="alert"></div><button class="btn" type="submit">دخول</button></form>';
    } else {
      h += '<form class="card" id="f-reg" novalidate><h2 class="h-22">أنشئ حسابك</h2>' +
        '<fieldset><legend>نوع الحساب</legend><div class="radios">' +
        '<label><input type="radio" name="role" value="student" checked> طالب</label>' +
        '<label><input type="radio" name="role" value="teacher"> معلم</label></div></fieldset>' +
        '<label for="r-name">الاسم الكامل<input id="r-name" type="text" autocomplete="name" required></label>' +
        '<label for="r-email">البريد الإلكتروني<input id="r-email" type="email" autocomplete="email" dir="ltr" required></label>' +
        '<label for="r-pass">كلمة المرور (8 أحرف على الأقل)<input id="r-pass" type="password" autocomplete="new-password" dir="ltr" required minlength="8"></label>' +
        '<label for="r-track" id="r-track-wrap">المسار الدراسي<select id="r-track">' + trackOpts + '</select></label>' +
        '<div class="err" id="err" role="alert"></div><button class="btn" type="submit">إنشاء الحساب</button></form>';
    }
    return h + '</div>';
  }

  function viewStudent(u) {
    if (!ui.sTrack) ui.sTrack = u.track || 'general';
    var t = TRACKS[ui.sTrack];
    var inTrack = ui.lessons.filter(function (l) { return l.track === ui.sTrack; });
    var doneIn = inTrack.filter(function (l) { return l.done; }).length;
    var pct = inTrack.length ? Math.round(doneIn / inTrack.length * 100) : 0;
    var list = inTrack.filter(function (l) { return (!ui.sSubject || l.subject === ui.sSubject) && (!ui.sStage || l.stage === ui.sStage); });
    function cnt(s) { return inTrack.filter(function (l) { return l.subject === s; }).length; }
    var h = '<div class="dash-head"><div><h1>مرحباً، ' + esc(u.name) + '</h1><p>حساب طالب · مسارك الأساسي: ' + TRACKS[u.track || 'general'].name + '</p></div></div>';
    h += '<div class="stats"><div class="stat"><b>' + nf(inTrack.length) + '</b><span>درس في ' + t.name + '</span></div>' +
      '<div class="stat"><b>' + nf(doneIn) + '</b><span>درس مكتمل</span></div>' +
      '<div class="stat"><b>' + nf(pct) + '٪</b><span>نسبة الإنجاز</span><div class="bar" role="progressbar" aria-valuenow="' + pct + '" aria-valuemin="0" aria-valuemax="100"><div data-w="' + pct + '"></div></div></div></div>';
    h += '<div class="filters"><div class="chips" role="group" aria-label="المسار">' +
      Object.keys(TRACKS).map(function (k) { return '<button type="button" class="chip" data-track="' + k + '" aria-pressed="' + (k === ui.sTrack) + '">' + TRACKS[k].name + '</button>'; }).join('') + '</div>';
    if (t.stages.length) {
      h += '<div class="chips" role="group" aria-label="المرحلة"><button type="button" class="chip" data-stage="" aria-pressed="' + (!ui.sStage) + '">كل المراحل</button>' +
        t.stages.map(function (s) { return '<button type="button" class="chip" data-stage="' + s + '" aria-pressed="' + (ui.sStage === s) + '">' + s + '</button>'; }).join('') + '</div>';
    }
    h += '<div class="chips" role="group" aria-label="المادة"><button type="button" class="chip" data-subject="" aria-pressed="' + (!ui.sSubject) + '">كل المواد</button>' +
      t.subjects.map(function (s) { return '<button type="button" class="chip" data-subject="' + s + '" aria-pressed="' + (ui.sSubject === s) + '">' + s + ' <i>' + nf(cnt(s)) + '</i></button>'; }).join('') + '</div></div>';
    if (!list.length) {
      h += '<div class="empty">لا توجد دروس في هذا الاختيار بعد. سيظهر هنا ما يرفعه المعلمون.</div>';
    } else {
      h += '<div class="lessons">' + list.map(function (l) {
        var open;
        if (l.hasFile && /^video\//.test(l.fileMime)) open = '<button type="button" class="btn small ghost" data-play="' + l.id + '">تشغيل</button>';
        else if (l.hasFile) open = '<a class="btn small ghost" href="/files/' + l.id + '" target="_blank" rel="noopener">فتح الملف</a>';
        else if (l.url) open = '<a class="btn small ghost" href="' + esc(l.url) + '" target="_blank" rel="noopener noreferrer">فتح الرابط</a>';
        else open = '<span class="btn small ghost" aria-disabled="true">لا يوجد محتوى</span>';
        return '<article class="lesson' + (l.done ? ' done' : '') + '"><div class="ico" aria-hidden="true">' + ICO[l.type] + '</div><div><h3>' + esc(l.title) + '</h3>' +
          '<div class="meta"><span>' + esc(l.subject) + '</span>' + (l.stage ? '<span>' + esc(l.stage) + '</span>' : '') + '<span>' + TYPES[l.type] + '</span><span>المعلم: ' + esc(l.teacherName) + '</span></div>' +
          (l.description ? '<p class="desc">' + esc(l.description) + '</p>' : '') + '</div>' +
          '<div class="acts">' + open + '<button type="button" class="btn small' + (l.done ? '' : ' ghost') + '" data-done="' + l.id + '" aria-pressed="' + l.done + '">' + (l.done ? 'مكتمل ✓' : 'علّم كمكتمل') + '</button></div></article>';
      }).join('') + '</div>';
    }
    return h + footer();
  }

  function viewTeacher(u) {
    var mine = ui.lessons;
    var gOpts = TRACKS.general.subjects.map(function (s) { return '<option>' + s + '</option>'; }).join('');
    var trackOpts = Object.keys(TRACKS).map(function (k) { return '<option value="' + k + '">' + TRACKS[k].name + '</option>'; }).join('');
    var stageOpts = TRACKS.general.stages.map(function (s) { return '<option>' + s + '</option>'; }).join('');
    var h = '<div class="dash-head"><div><h1>لوحة المعلم</h1><p>' + esc(u.name) + '</p></div></div>' +
      '<div class="stats"><div class="stat"><b>' + nf(mine.length) + '</b><span>دروسي</span></div><div class="stat"><b>' + nf(ui.studentCount) + '</b><span>طلاب مسجلون</span></div></div>' +
      '<div class="two"><form class="card" id="f-lesson" novalidate><h2 class="h-20">إضافة درس</h2><div class="formgrid">' +
      '<label class="full" for="n-title">عنوان الدرس<input id="n-title" type="text" maxlength="140" required></label>' +
      '<label for="n-track">المسار<select id="n-track">' + trackOpts + '</select></label>' +
      '<label for="n-subject">المادة<select id="n-subject">' + gOpts + '</select></label>' +
      '<label for="n-stage" id="n-stage-wrap">المرحلة<select id="n-stage">' + stageOpts + '</select></label>' +
      '<label for="n-type">نوع المحتوى<select id="n-type"><option value="video">فيديو</option><option value="file">ملف</option><option value="training">تدريب</option></select></label>' +
      '<label class="full" for="n-file">رفع ملف <span class="hint">(فيديو mp4 أو webm، أو pdf أو docx أو pptx أو xlsx أو صورة)</span><input id="n-file" type="file" accept="' + ACCEPT + '"></label>' +
      '<label class="full" for="n-url">أو رابط خارجي <span class="hint">(اختياري، يبدأ بـ https://)</span><input id="n-url" type="url" dir="ltr" placeholder="https://"></label>' +
      '<label class="full" for="n-desc">وصف مختصر<textarea id="n-desc" maxlength="1000"></textarea></label></div>' +
      '<div class="err" id="err" role="alert"></div><div class="up-prog" id="prog" aria-live="polite"></div><button class="btn" type="submit" id="n-submit">نشر الدرس</button></form>' +
      '<div><h2 class="h-20 mb12">دروسي</h2>';
    if (!mine.length) h += '<div class="empty">لم ترفع دروساً بعد. ما تنشره يظهر للطلاب في المسار والمادة التي تختارها.</div>';
    else h += '<div class="lessons">' + mine.map(function (l) {
      var conf = ui.confirmDel === l.id;
      return '<article class="lesson wide"><div><h3>' + esc(l.title) + '</h3><div class="meta"><span>' + TRACKS[l.track].name + '</span><span>' + esc(l.subject) + '</span>' + (l.stage ? '<span>' + esc(l.stage) + '</span>' : '') +
        '<span>' + TYPES[l.type] + '</span>' + (l.hasFile ? '<span>ملف: ' + esc(l.fileName) + '</span>' : (l.url ? '<span>رابط خارجي</span>' : '')) + '<span>أكمله ' + nf(l.doneCount) + ' طالب</span></div></div>' +
        '<div class="acts"><button type="button" class="btn small danger" data-del="' + l.id + '">' + (conf ? 'تأكيد الحذف' : 'حذف') + '</button></div></article>';
    }).join('') + '</div>';
    return h + '</div></div>' + footer();
  }

  /* ---------- التوجيه ---------- */
  function applyWidths() {
    var bars = document.querySelectorAll('[data-w]');
    for (var i = 0; i < bars.length; i++) bars[i].style.width = bars[i].getAttribute('data-w') + '%';
  }

  function afterRender() {
    applyWidths();
    var tr = $('n-track');
    if (tr) {
      var sub = $('n-subject'), st = $('n-stage-wrap');
      var fill = function () {
        var t = TRACKS[tr.value];
        sub.innerHTML = t.subjects.map(function (s) { return '<option>' + s + '</option>'; }).join('');
        st.hidden = !t.stages.length;
      };
      tr.addEventListener('change', fill); fill();
    }
    var f = $('f-reg');
    if (f) f.addEventListener('change', function () {
      $('r-track-wrap').hidden = f.querySelector('input[name=role]:checked').value === 'teacher';
    });
  }

  function dest(r) {
    var u = ui.user;
    if ((r === 'student' || r === 'teacher') && !u) return 'enter';
    if (r === 'student' && u.role !== 'student') return 'teacher';
    if (r === 'teacher' && u.role !== 'teacher') return 'student';
    if (r === 'enter' && u) return u.role === 'teacher' ? 'teacher' : 'student';
    if (['home', 'tracks', 'enter', 'student', 'teacher'].indexOf(r) < 0) return 'home';
    return r;
  }

  function route() {
    if (!ui.ready) return;
    var token = ++routeToken;
    var r = dest((location.hash || '#home').slice(1) || 'home');
    if (('#' + r) !== (location.hash || '#home') && location.hash) { history.replaceState(null, '', '#' + r); }
    renderNav(r);
    var needs = [];
    if (r === 'home' || r === 'tracks') needs.push(call('GET', '/api/overview').then(function (d) { ui.counts = d.counts; }));
    if (r === 'student') needs.push(call('GET', '/api/lessons').then(function (d) { ui.lessons = d.lessons; }));
    if (r === 'teacher') needs.push(call('GET', '/api/lessons?mine=1').then(function (d) { ui.lessons = d.lessons; ui.studentCount = d.studentCount; }));
    Promise.all(needs).then(function () {
      if (token !== routeToken) return;
      var html = r === 'home' ? viewHome() : r === 'tracks' ? viewTracks() : r === 'enter' ? viewEnter() : r === 'student' ? viewStudent(ui.user) : viewTeacher(ui.user);
      $('app').innerHTML = html;
      afterRender();
    }).catch(function (e) {
      if (e.status === 401) { ui.user = null; location.hash = '#enter'; route(); return; }
      $('app').innerHTML = '<div class="empty">تعذر تحميل الصفحة: ' + esc(e.message) + '</div>';
    });
  }

  /* ---------- الأحداث ---------- */
  document.addEventListener('click', function (e) {
    var b;
    if ((b = e.target.closest('[data-mode]'))) { ui.authMode = b.getAttribute('data-mode'); if (location.hash === '#enter') route(); return; }
    if ((b = e.target.closest('[data-act="logout"]'))) {
      call('POST', '/api/logout').catch(function () {}).then(function () { ui.user = null; ui.sTrack = null; ui.lessons = []; location.hash = '#home'; route(); });
      return;
    }
    if ((b = e.target.closest('[data-track]'))) { ui.sTrack = b.getAttribute('data-track'); ui.sSubject = ''; ui.sStage = ''; $('app').innerHTML = viewStudent(ui.user); afterRender(); return; }
    if ((b = e.target.closest('[data-subject]'))) { ui.sSubject = b.getAttribute('data-subject'); $('app').innerHTML = viewStudent(ui.user); afterRender(); return; }
    if ((b = e.target.closest('[data-stage]'))) { ui.sStage = b.getAttribute('data-stage'); $('app').innerHTML = viewStudent(ui.user); afterRender(); return; }
    if ((b = e.target.closest('[data-done]'))) {
      var id = Number(b.getAttribute('data-done'));
      call('POST', '/api/lessons/' + id + '/done').then(function (d) {
        ui.lessons.forEach(function (l) { if (l.id === id) l.done = d.done; });
        $('app').innerHTML = viewStudent(ui.user); afterRender();
      }).catch(function (er) { alert_(er.message); });
      return;
    }
    if ((b = e.target.closest('[data-play]'))) {
      var pid = Number(b.getAttribute('data-play'));
      var l = ui.lessons.filter(function (x) { return x.id === pid; })[0];
      if (!l) return;
      $('player-title').textContent = l.title;
      var v = $('player-video'); v.src = '/files/' + pid;
      var dlg = $('player');
      if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
      v.play().catch(function () {});
      return;
    }
    if ((b = e.target.closest('[data-del]'))) {
      var did = Number(b.getAttribute('data-del'));
      if (ui.confirmDel === did) {
        call('DELETE', '/api/lessons/' + did).then(function () { ui.confirmDel = null; route(); }).catch(function (er) { alert_(er.message); });
      } else { ui.confirmDel = did; $('app').innerHTML = viewTeacher(ui.user); afterRender(); }
      return;
    }
    if (e.target.id === 'player-close') closePlayer();
  });

  function closePlayer() {
    var v = $('player-video'); v.pause(); v.removeAttribute('src'); v.load();
    var dlg = $('player'); if (dlg.close) dlg.close(); else dlg.removeAttribute('open');
  }
  $('player').addEventListener('close', function () { var v = $('player-video'); v.pause(); v.removeAttribute('src'); });
  $('player').addEventListener('click', function (e) { if (e.target === $('player')) closePlayer(); });

  function alert_(m) { var el = $('err'); if (el) el.textContent = m; else { $('app').insertAdjacentHTML('afterbegin', '<div class="note" role="alert">' + esc(m) + '</div>'); } }

  function uploadFile(id, file, onProgress) {
    return new Promise(function (resolve, reject) {
      var x = new XMLHttpRequest();
      x.open('PUT', '/api/lessons/' + id + '/file?name=' + encodeURIComponent(file.name));
      x.setRequestHeader('X-Requested-With', 'amer');
      x.upload.onprogress = function (ev) { if (ev.lengthComputable) onProgress(Math.round(ev.loaded / ev.total * 100)); };
      x.onload = function () {
        var d = {}; try { d = JSON.parse(x.responseText); } catch (e) {}
        if (x.status >= 200 && x.status < 300) resolve(); else reject(new Error(d.error || 'فشل رفع الملف.'));
      };
      x.onerror = function () { reject(new Error('انقطع الاتصال أثناء رفع الملف.')); };
      x.send(file);
    });
  }

  document.addEventListener('submit', function (e) {
    e.preventDefault();
    var f = e.target;
    if (ui.busy) return;
    if (f.id === 'f-reg') {
      setErr('');
      ui.busy = true;
      call('POST', '/api/register', {
        name: f.querySelector('#r-name').value, email: f.querySelector('#r-email').value, password: f.querySelector('#r-pass').value,
        role: f.querySelector('input[name=role]:checked').value, track: f.querySelector('#r-track').value
      }).then(function (d) { ui.user = d.user; ui.sTrack = d.user.track || null; location.hash = d.user.role === 'teacher' ? '#teacher' : '#student'; route(); })
        .catch(function (er) { setErr(er.message); }).then(function () { ui.busy = false; });
    } else if (f.id === 'f-login') {
      setErr('');
      ui.busy = true;
      call('POST', '/api/login', { email: f.querySelector('#l-email').value, password: f.querySelector('#l-pass').value })
        .then(function (d) { ui.user = d.user; ui.sTrack = d.user.track || null; location.hash = d.user.role === 'teacher' ? '#teacher' : '#student'; route(); })
        .catch(function (er) { setErr(er.message); }).then(function () { ui.busy = false; });
    } else if (f.id === 'f-lesson') {
      setErr('');
      var file = $('n-file').files[0];
      var track = $('n-track').value;
      var payload = {
        title: $('n-title').value, track: track, subject: $('n-subject').value, type: $('n-type').value,
        stage: TRACKS[track].stages.length ? $('n-stage').value : '', url: $('n-url').value, description: $('n-desc').value
      };
      if (!file && !payload.url.trim()) return setErr('أرفق ملفاً أو ضع رابطاً للدرس.');
      ui.busy = true; $('n-submit').disabled = true;
      call('POST', '/api/lessons', payload).then(function (d) {
        if (!file) return;
        $('prog').textContent = 'جارٍ رفع الملف… 0٪';
        return uploadFile(d.id, file, function (p) { $('prog').textContent = 'جارٍ رفع الملف… ' + nf(p) + '٪'; })
          .catch(function (er) { return call('DELETE', '/api/lessons/' + d.id).catch(function () {}).then(function () { throw er; }); });
      }).then(function () { route(); })
        .catch(function (er) { setErr(er.message); var p = $('prog'); if (p) p.textContent = ''; var s = $('n-submit'); if (s) s.disabled = false; })
        .then(function () { ui.busy = false; });
    }
  });

  window.addEventListener('hashchange', function () { ui.confirmDel = null; route(); window.scrollTo(0, 0); });

  call('GET', '/api/me').then(function (d) { ui.user = d.user; }).catch(function () {}).then(function () { ui.ready = true; route(); });
})();
