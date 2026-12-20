// Vine 子站交互：截图灯箱（点击放大、键盘左右翻页、Esc 关闭）
(function () {
  var lightbox = document.getElementById('lightbox');
  if (!lightbox) return;

  var imgEl = lightbox.querySelector('.lightbox-img');
  var capEl = lightbox.querySelector('.lightbox-caption');
  var btnClose = lightbox.querySelector('.lightbox-close');
  var btnPrev = lightbox.querySelector('.lightbox-prev');
  var btnNext = lightbox.querySelector('.lightbox-next');

  var shots = Array.prototype.slice.call(document.querySelectorAll('.shot')).map(function (fig) {
    var img = fig.querySelector('img');
    var cap = fig.querySelector('figcaption');
    return { src: img ? img.currentSrc || img.src : '', alt: img ? img.alt : '', caption: cap ? cap.textContent.trim() : '' };
  });
  if (!shots.length) return;

  var current = 0;
  var lastFocus = null;

  function show(i) {
    current = (i + shots.length) % shots.length;
    var s = shots[current];
    imgEl.src = s.src;
    imgEl.alt = s.alt || s.caption || '';
    capEl.textContent = s.caption || '';
    var multi = shots.length > 1;
    btnPrev.hidden = !multi;
    btnNext.hidden = !multi;
    lightbox.setAttribute('aria-hidden', 'false');
  }

  function open(i) {
    lastFocus = document.activeElement;
    lightbox.hidden = false;
    show(i);
    btnClose.focus();
    document.body.style.overflow = 'hidden';
  }

  function close() {
    lightbox.hidden = true;
    lightbox.setAttribute('aria-hidden', 'true');
    document.body.style.overflow = '';
    imgEl.src = '';
    if (lastFocus && lastFocus.focus) lastFocus.focus();
  }

  document.addEventListener('click', function (e) {
    var btn = e.target.closest ? e.target.closest('.shot-btn') : null;
    if (!btn) return;
    var wrap = btn.closest('.gallery');
    var list = wrap ? Array.prototype.slice.call(wrap.querySelectorAll('.shot-btn')) : [btn];
    open(list.indexOf(btn));
  });
  btnClose.addEventListener('click', close);
  btnPrev.addEventListener('click', function () { show(current - 1); });
  btnNext.addEventListener('click', function () { show(current + 1); });
  lightbox.addEventListener('click', function (e) {
    if (e.target === lightbox) close();
  });
  document.addEventListener('keydown', function (e) {
    if (lightbox.hidden) return;
    if (e.key === 'Escape') close();
    else if (e.key === 'ArrowLeft') show(current - 1);
    else if (e.key === 'ArrowRight') show(current + 1);
  });
})();