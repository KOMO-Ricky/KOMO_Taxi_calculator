/* 계산기 소스 + embed/homepage.js → 아임웹 코드 위젯에 넣을 코드 한 덩어리.
 * 사용법: 저장소 폴더에서  node "코드 작업/아임웹_빌드.js"
 * 결과(코드 작업/아임웹_계산기_삽입코드.html)를 아임웹 /64 페이지의 코드 위젯에 통째로 바꿔 넣고 게시한다.
 * 결과 파일은 직접 고치지 말 것.
 */
const fs = require('fs'), path = require('path');
const root = path.join(__dirname, '..'), read = f => fs.readFileSync(path.join(root, f), 'utf8').replace(/\r\n/g, '\n');

// 링크 미리보기 정보는 홈페이지 안에서는 쓰이지 않는다.
const html = read('코드 작업/taxi_calculator_v2.0_navy.html').replace(/^<meta (?:property="og:|name="twitter:).*\n/gm, '');
if (html.includes('calculator.licen.co.kr')) throw new Error('계산기가 아직 원본 주소를 쓰고 있다');
const wrapper = read('embed/homepage.js').replace(/\/\*[\s\S]*?\*\//g, '').replace(/^\s*\n/gm, '').trim();

// 아임웹이 저장할 때 주석을 지우는 등 코드를 손대므로, 계산기는 영문·숫자로만 된 base64로 담는다.
const code = Buffer.from(html).toString('base64').replace(/.{1,2000}/g, '$&\n');
const out = `<div id="mytaxiplan"></div>
<script>
window.MTP_HTML = new TextDecoder().decode(Uint8Array.from(atob(\`
${code}\`), function (c) { return c.charCodeAt(0); }));
</script>
<script>
${wrapper}
</script>
`;
fs.writeFileSync(path.join(__dirname, '아임웹_계산기_삽입코드.html'), out);
console.log('완료:', out.length.toLocaleString(), '자 (아임웹 한도 1,000,000자)');
