/* 홈페이지(아임웹) 배너 → 마이택시플랜 계산기
 * 아임웹 코드 위젯에는 이 파일을 부르는 한 줄만 들어 있다. main에 푸시하면 홈페이지에 바로 반영된다.
 * - 같은 페이지에서 calculator.licen.co.kr 로 링크된 이미지(배너)를 찾아, 이미지 속 버튼 자리에 실제 버튼을 얹는다.
 * - 모바일(767px 이하)에서는 세로 배너(promo/banner_mobile.png, 원본 promo/홈페이지_모바일_배너.html)로 바꿔 보여준다.
 * - 버튼을 누르면 홈페이지 헤더 아래 전체에 계산기가 펼쳐진다. 되돌아가기는 브라우저 뒤로가기 또는 홈페이지 메뉴.
 * - 배너를 교체해 버튼 위치가 달라지면 .mtp-open 의 left/top/width/height(이미지 대비 %)를 고친다.
 */
(function () {
  var CALC = 'https://calculator.licen.co.kr/?start=1&utm_source=homepage&utm_medium=referral&utm_campaign=homepage_embed';
  var MOBILE_BANNER = 'https://calculator.licen.co.kr/promo/banner_mobile.png';
  var CSS = [
    '.mtp-spot{position:relative;z-index:3;display:inline-block;max-width:100%;vertical-align:middle}',
    /* 아임웹 이미지 위젯의 투명 효과층(hover_overlay)이 버튼 클릭을 가로채지 못하게 한다. */
    '.mtp-host>:not(.mtp-spot){pointer-events:none!important}',
    '.mtp-open{position:absolute;left:12.1%;top:73.6%;width:38.1%;height:12.8%;margin:0;padding:0;border:0;border-radius:999px;background:transparent;cursor:pointer;transition:background .15s;-webkit-tap-highlight-color:transparent}',
    '.mtp-open:hover,.mtp-open:active{background:rgba(255,255,255,.16)}',
    '.mtp-open:focus-visible{outline:3px solid #3B82F6;outline-offset:3px}',
    '.mtp-m{display:none}',
    /* 홈페이지 헤더(z-index 1000)와 펼침 메뉴가 계산기 위에 오도록 그보다 낮게 둔다. */
    '#mtp-layer{position:fixed;top:0;right:0;bottom:0;left:0;z-index:990;display:none;background:#E9EBF0}',
    '#mtp-layer.mtp-on{display:block}',
    '#mtp-layer iframe{display:block;width:100%;height:100%;border:0}',
    'html.mtp-lock,html.mtp-lock body{overflow:hidden!important}',
    '@media(max-width:767px){',
    '.mtp-spot{display:block;width:100%;max-width:440px;margin:0 auto}',
    '.mtp-spot>img:not(.mtp-m){display:none!important}',
    '.mtp-m{display:block;width:100%;height:auto}',
    '.mtp-open{left:7.78%;top:81.33%;width:84.44%;height:12.44%}',
    /* 하단 상담 바가 계산기 입력창의 저장 버튼을 가리지 않게 한다. */
    'html.mtp-lock #kola-fixed-actions{display:none!important}',
    '}'
  ].join('\n');

  /* 아임웹 편집 화면에서는 배너를 그대로 편집할 수 있도록 아무것도 하지 않는다. */
  if (window.top !== window.self || location.pathname.indexOf('/admin') === 0) return;
  var root = document.documentElement;
  var spot, openBtn, layer, frame, isOpen = false, backY = 0;

  function jump(y) { window.scrollTo({ top: y, left: 0, behavior: 'instant' }); }

  function place() {
    if (!isOpen) return;
    var header = document.getElementById('doz_header_wrap');
    layer.style.top = (header ? Math.max(0, header.getBoundingClientRect().bottom) : 0) + 'px';
  }

  function open() {
    if (isOpen) return;
    var from = spot.getBoundingClientRect();
    isOpen = true;
    backY = window.pageYOffset;
    if (!frame.getAttribute('src')) frame.src = CALC;
    /* 뒤로가기로 배너 화면에 돌아오게 한다. 브라우저가 보던 위치를 기억하도록 스크롤을 옮기기 전에 기록한다. */
    history.pushState({ mtp: 1 }, '');
    /* 페이지 스크롤을 잠가 스크롤바가 두 줄로 보이지 않게 하고, 맨 위로 올려 홈페이지 헤더를 온전히 보이게 한다. */
    root.classList.add('mtp-lock');
    jump(0);
    layer.classList.add('mtp-on');
    place();
    if (layer.animate && !window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      var box = layer.getBoundingClientRect(), px = function (n) { return Math.max(0, n) + 'px '; };
      layer.animate([
        { clipPath: 'inset(' + px(from.top - box.top) + px(box.right - from.right) + px(box.bottom - from.bottom) + px(from.left - box.left) + 'round 12px)', opacity: .4 },
        { clipPath: 'inset(0px 0px 0px 0px round 0px)', opacity: 1 }
      ], { duration: 380, easing: 'cubic-bezier(.16,1,.3,1)' });
    }
    frame.focus({ preventScroll: true });
  }

  function close() {
    if (!isOpen) return;
    isOpen = false;
    layer.classList.remove('mtp-on');
    root.classList.remove('mtp-lock');
    jump(backY);
    openBtn.focus({ preventScroll: true });
  }

  function init() {
    var img = document.querySelector('a[href*="calculator.licen.co.kr"] img');
    if (openBtn || !img) return;

    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);

    var link = img.closest('a');
    link.removeAttribute('href');
    link.removeAttribute('target');
    link.classList.remove('_fade_link');

    spot = document.createElement('span');
    spot.className = 'mtp-spot';
    img.parentNode.classList.add('mtp-host');
    img.parentNode.insertBefore(spot, img);
    spot.appendChild(img);

    /* 아임웹이 원본 이미지 크기를 인라인으로 고정하므로, 세로 배너는 별도 이미지로 둔다. PC에서는 숨겨져 있어 내려받지 않는다. */
    var mobile = document.createElement('img');
    mobile.className = 'mtp-m';
    mobile.loading = 'lazy';
    mobile.width = 1080;
    mobile.height = 1350;
    mobile.alt = '개인택시, 대체 얼마가 있어야 시작할 수 있을까? 3분만에 확인해 보세요';
    mobile.src = MOBILE_BANNER;
    spot.appendChild(mobile);

    openBtn = document.createElement('button');
    openBtn.type = 'button';
    openBtn.className = 'mtp-open';
    openBtn.setAttribute('aria-label', '개인택시 준비자금 계산하기');
    openBtn.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); open(); });
    spot.appendChild(openBtn);

    layer = document.createElement('div');
    layer.id = 'mtp-layer';
    frame = document.createElement('iframe');
    frame.title = '마이택시플랜 개인택시 준비자금 계산기';
    layer.appendChild(frame);
    /* 아임웹 위젯의 등장 애니메이션(transform) 안에서는 position:fixed가 화면 기준으로 잡히지 않으므로 body에 둔다. */
    document.body.appendChild(layer);

    window.addEventListener('popstate', close);
    window.addEventListener('resize', place);
    /* overflow:hidden은 키보드 포커스 이동에 따른 자동 스크롤까지는 막지 못한다. */
    window.addEventListener('scroll', function () { if (isOpen && window.pageYOffset) { jump(0); place(); } });
  }

  init();
  document.addEventListener('DOMContentLoaded', init);
  window.addEventListener('load', init);
})();
