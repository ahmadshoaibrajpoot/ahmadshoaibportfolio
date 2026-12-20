(function () {
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  // Loader: a thin ring that fills once, then fades (timer-based so it never hangs)
  var loader = document.querySelector(".loader");
  if (loader) {
    if (reduce || sessionStorage.getItem("seen")) { loader.classList.add("done"); document.body.classList.add("ready"); }
    else {
      sessionStorage.setItem("seen", "1");
      var pct = loader.querySelector(".pct"), t0 = Date.now(), D = 900;
      setTimeout(function () { loader.classList.add("go"); }, 30);
      var iv = setInterval(function () {
        var p = Math.min(1, (Date.now() - t0) / D); p = 1 - Math.pow(1 - p, 2);
        pct.textContent = Math.round(p * 100) + "%";
        if (p >= 1) { clearInterval(iv); setTimeout(function () { loader.classList.add("done"); document.body.classList.add("ready"); }, 150); }
      }, 30);
    }
  }

  // Reveal on scroll
  var els = document.querySelectorAll('.rv');
  if ('IntersectionObserver' in window && !reduce) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
    els.forEach(function (el) { io.observe(el); });
  } else els.forEach(function (el) { el.classList.add('in'); });

  // Count-up stats
  var stats = document.querySelectorAll('.stat b[data-to]');
  var count = function (b) {
    var to = +b.dataset.to, plus = b.hasAttribute('data-plain') ? '' : '+', t0 = null;
    var step = function (t) { if (!t0) t0 = t; var p = Math.min(1, (t - t0) / 1400); p = 1 - Math.pow(1 - p, 3); b.textContent = Math.round(to * p) + plus; if (p < 1) requestAnimationFrame(step); };
    requestAnimationFrame(step);
  };
  if ('IntersectionObserver' in window && !reduce) {
    var so = new IntersectionObserver(function (es) { es.forEach(function (e) { if (e.isIntersecting) { count(e.target); so.unobserve(e.target); } }); }, { threshold: 0.5 });
    stats.forEach(function (b) { so.observe(b); });
  }

  // Case study videos play on hover (desktop only)
  if (window.matchMedia('(hover: hover)').matches && !reduce) {
    document.querySelectorAll('.case').forEach(function (c) {
      var v = c.querySelector('video'); if (!v) return;
      c.addEventListener('mouseenter', function () { if (!v.src) v.src = v.dataset.src; var p = v.play(); if (p) p.then(function () { c.classList.add('playing'); }).catch(function () {}); });
      c.addEventListener('mouseleave', function () { c.classList.remove('playing'); v.pause(); });
    });
  }

  // Mobile menu sheet
  var sheet = document.getElementById('sheet'), mb = document.querySelector('.menu-btn');
  if (sheet && mb) {
    var setOpen = function (o) { sheet.classList.toggle('open', o); mb.setAttribute('aria-expanded', o); document.body.style.overflow = o ? 'hidden' : ''; if (o) sheet.querySelector('a').focus(); else mb.focus(); };
    mb.addEventListener('click', function () { setOpen(true); });
    sheet.querySelector('.close').addEventListener('click', function () { setOpen(false); });
    sheet.querySelectorAll('a').forEach(function (a) { a.addEventListener('click', function () { sheet.classList.remove('open'); mb.setAttribute('aria-expanded', false); document.body.style.overflow = ''; }); });
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && sheet.classList.contains('open')) setOpen(false); });
  }

  // Copy email
  var cp = document.querySelector('.copy');
  if (cp) cp.addEventListener('click', function () {
    var done = function () { cp.textContent = 'Copied ✓'; setTimeout(function () { cp.textContent = 'Copy email'; }, 2000); };
    if (navigator.clipboard) navigator.clipboard.writeText(cp.dataset.mail).then(done, function () {});
  });
})();
