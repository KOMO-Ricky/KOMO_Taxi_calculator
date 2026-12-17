/* 홈페이지(아임웹) 본문에 마이택시플랜 계산기를 이어 붙인다.
 * 두 가지 방식으로 쓸 수 있다.
 *   자체 방식  코드 작업/아임웹_빌드.js 가 이 파일과 계산기 전체를 묶어 아임웹 코드 위젯에 넣을 코드를 만든다. 원본 주소가 없어도 돌아간다.
 *              고친 뒤에는 다시 빌드해 위젯에 넣고 홈페이지를 게시해야 반영된다.
 *   불러오기   위젯이 이 파일을 주소로 부르면 원본 주소(calculator.licen.co.kr)의 계산기를 보여준다.
 *
 * 계산기(?embed=1)와 주고받는 메시지
 *   계산기 → 홈페이지  {mtp:{type:'height'|'modal'|'compare'|'scroll'|'top', ...}}
 *   홈페이지 → 계산기  {mtpView:{t·l·w:계산기의 화면상 위쪽·왼쪽·폭, h:화면 높이, c:홈페이지 헤더 아래쪽 끝, f:화면 전체로 키운 iframe 높이(아니면 0), k:확대 배율}}
 *
 * - 평소에는 iframe 높이를 계산기 내용에 맞춰 스크롤바가 하나만 생기고, 아래로 홈페이지 푸터가 이어진다.
 * - 입력창(modal)이 열린 동안에는 iframe을 화면 전체로 키워 일반 팝업처럼 보이게 한다. 계산기 배경은 투명이라 뒤의 홈페이지가 비친다.
 */
(function () {
  var HTML = window.MTP_HTML;   // 자체 방식일 때 빌드가 넣어 주는 계산기 전체
  var ORIGIN = HTML ? location.origin : 'https://calculator.licen.co.kr';
  /* --k: 확대 배율(배율은 여기서만 바꾸면 된다), --h: 계산기가 알려 준 내용 높이.
   * 확대는 계산기가 자기 화면에 zoom을 걸어 처리한다. iframe에 transform:scale을 쓰면 일부 영역이 흐려진다. */
  var CSS = [
    '#mytaxiplan{--k:1;--h:calc(1400px*var(--k));max-width:calc(480px*var(--k));height:var(--h);margin:0 auto 72px;border-radius:calc(24px*var(--k));overflow:hidden;background:#E9EAEE}',
    '#mytaxiplan iframe{display:block;width:100%;height:var(--h);border:0;color-scheme:normal}',
    /* 홈페이지 헤더와 상담 버튼(z-index 99990)까지 덮어야 입력창의 저장 버튼이 가려지지 않는다. */
    '#mytaxiplan.mtp-modal iframe{position:fixed;top:0;left:0;height:100%;z-index:100000}',
    'html.mtp-lock{overflow:hidden}',
    /* 세로가 짧은 노트북에서는 입력창이 답답해지지 않게 덜 키운다. */
    '@media(min-width:768px){#mytaxiplan{--k:1.2}}',
    '@media(min-width:768px) and (min-height:750px){#mytaxiplan{--k:1.35}}',
    /* 모바일은 안내 문구와의 간격을 92px → 69px로 줄인다(사용자 요청 25%). */
    '@media(max-width:767px){#mytaxiplan{margin-top:-23px;margin-bottom:40px}}',
    /* 홈페이지 좌우 여백 15px 안에 놓되, 화면 폭이 360px보다 좁으면 여백을 줄여 계산기 폭 330px을 확보한다(화면 확대 설정 고객). */
    '@media(max-width:359px){#mytaxiplan{margin-left:max(-15px,calc(50vw - 180px));margin-right:max(-15px,calc(50vw - 180px))}}'
  ].join('\n');

  /* 아임웹 편집 화면에서는 편집을 방해하지 않도록 아무것도 하지 않는다. */
  if (window.top !== window.self || location.pathname.indexOf('/admin') === 0) return;
  var root = document.documentElement, host, frame, ticking = false, backY = 0, headBottom = 0;

  function jump(y, smooth) { window.scrollTo({ top: Math.max(0, y), left: 0, behavior: smooth ? 'smooth' : 'instant' }); }

  function zoom() { return parseFloat(getComputedStyle(host).getPropertyValue('--k')) || 1; }

  /* 홈페이지가 태블릿 폭(768~1023px)에서 body에 zoom:.85를 걸어 좌표가 어긋난다. 계산기 자리에서는 이를 상쇄한다. */
  function resetZoom() {
    host.style.zoom = 1 / (parseFloat(getComputedStyle(document.body).zoom) || 1);
    queueView();
  }

  /* 계산기 안쪽 좌표는 확대 전 기준이므로 배율로 나눠 보낸다. */
  function sendView() {
    ticking = false;
    /* 휴대폰 키보드가 올라오면 innerHeight가 달라지므로, 전체 화면 전환 여부는 iframe의 실제 높이(f)로 알린다. */
    var k = zoom(), at = host.getBoundingClientRect(), full = host.classList.contains('mtp-modal') ? frame.getBoundingClientRect().height : 0;
    frame.contentWindow.postMessage({ mtpView: { k: k, f: full, t: at.top / k, l: at.left / k, w: at.width / k, h: window.innerHeight / k, c: headBottom / k } }, ORIGIN);
  }
  function queueView() { if (!ticking) { ticking = true; requestAnimationFrame(sendView); } }

  /* 스크롤하면 화면 위에 고정되는 홈페이지 헤더만큼 비워 둔다. */
  function headerHeight() {
    var header = document.getElementById('doz_header_wrap');
    return header ? header.getBoundingClientRect().height : 0;
  }
  /* 지금 화면에 보이는 헤더의 아래쪽 끝. 스크롤하면 아임웹이 별도의 고정 헤더로 바꾸므로 화면 맨 위에 겹친 요소들에서 찾는다. */
  function visibleHeaderBottom() {
    var header = document.getElementById('doz_header_wrap'), bottom = header ? header.getBoundingClientRect().bottom : 0;
    document.elementsFromPoint(window.innerWidth / 2, 4).forEach(function (e) {
      for (; e && e !== document.body; e = e.parentElement) {
        var r = e.getBoundingClientRect();
        /* 화면을 덮는 공지 팝업 등은 헤더가 아니므로 제외한다. */
        if (getComputedStyle(e).position === 'fixed' && r.height < window.innerHeight / 2) bottom = Math.max(bottom, r.bottom);
      }
    });
    return Math.max(0, bottom);
  }
  function hostTop() { return host.getBoundingClientRect().top + window.pageYOffset; }

  /* 조상에 transform이 있으면 position:fixed가 화면 기준으로 잡히지 않는다(아임웹 등장 애니메이션). */
  function clearTransforms() {
    for (var e = host.parentElement; e && e !== document.body; e = e.parentElement) {
      if (getComputedStyle(e).transform !== 'none') {
        e.style.setProperty('transform', 'none', 'important');
        e.style.setProperty('animation', 'none', 'important');
      }
    }
  }

  function onMessage(e) {
    if (e.source !== frame.contentWindow || e.origin !== ORIGIN || !e.data || !e.data.mtp) return;
    var m = e.data.mtp;
    if (m.type === 'height' && m.h > 0) {
      host.style.setProperty('--h', m.h + 'px');
      queueView();
    } else if (m.type === 'modal') {
      if (m.on) { clearTransforms(); headBottom = visibleHeaderBottom(); }
      host.classList.toggle('mtp-modal', !!m.on);
      /* PC에서 스크롤바를 없애면 화면이 옆으로 밀리므로, 스크롤바가 자리를 차지하지 않는 모바일에서만 잠근다. */
      root.classList.toggle('mtp-lock', !!m.on && window.innerWidth === root.clientWidth);
      sendView();
    } else if (m.type === 'compare') {
      if (m.on) backY = window.pageYOffset;
      /* 화면이 바뀐 뒤의 높이가 반영된 다음 이동한다. */
      setTimeout(function () { jump(m.on ? hostTop() - headerHeight() : backY); }, 60);
    } else if (m.type === 'top') {
      jump(hostTop() - headerHeight(), true);
    } else if (m.type === 'scroll') {
      var y = hostTop() + m.y, head = headerHeight();
      jump(m.block === 'center' ? y - (window.innerHeight + head - m.h) / 2 : y - head - 12, true);
    }
  }

  /* 계산기에 넘길 주소 값. 홈페이지 주소에 유입 정보(utm)가 있으면 그대로 이어 주고, 없으면 홈페이지 유입으로 기록한다. */
  function query() {
    var q = new URLSearchParams({ embed: 1, k: zoom() }), page = new URLSearchParams(location.search);
    if (!page.get('utm_source')) { page.set('utm_source', 'homepage_embed'); page.set('utm_medium', 'referral'); page.set('utm_campaign', 'homepage_embed'); }
    page.forEach(function (v, name) { if (/^utm_|^analytics_debug$/.test(name)) q.set(name, v); });
    return '?' + q;
  }

  function load() {
    if (!HTML) { frame.src = ORIGIN + '/' + query(); host.appendChild(frame); return; }
    host.appendChild(frame);
    /* 주소가 홈페이지와 같은 문서로 열어야 방문자 통계 쿠키가 저장된다(srcdoc·blob은 주소가 없어 안 된다). */
    var win = frame.contentWindow, doc = win.document;
    doc.open();
    win.history.replaceState(null, '', location.pathname + query());
    doc.write(HTML);
    doc.close();
  }

  function init() {
    host = document.getElementById('mytaxiplan');
    if (frame || !host) return;
    var style = document.createElement('style');
    style.textContent = CSS;
    document.head.appendChild(style);
    frame = document.createElement('iframe');
    frame.title = '마이택시플랜 개인택시 준비자금 계산기';
    frame.addEventListener('load', sendView);
    window.addEventListener('message', onMessage);
    window.addEventListener('scroll', queueView, { passive: true });
    window.addEventListener('resize', resetZoom);
    load();
    resetZoom();
  }

  if (document.readyState !== 'loading') init();
  document.addEventListener('DOMContentLoaded', init);
  window.addEventListener('load', init);
})();
