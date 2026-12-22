/*  개인택시 준비자금 계산기 — Apps Script (doGet + doPost/솔라피)
 *  솔라피 키·발신번호는 코드에 적지 않는다. 프로젝트 설정 ▸ 스크립트 속성의
 *  SOLAPI_API_KEY / SOLAPI_API_SECRET / SOLAPI_SENDER 를 읽는다(자격진단과 공용).
 */
var SS_ID             = '16tTQilanjKsumRLmSHrbeBghgdMNF2p9FjemZq-9Qco'; // 자금계산기 DB


// ==========================================================================
//  doGet — 계산기 데이터 제공 (기존 코드 그대로)
// ==========================================================================
function doGet(e) {
  var ss = SpreadsheetApp.openById('16tTQilanjKsumRLmSHrbeBghgdMNF2p9FjemZq-9Qco');
  var s = ss.getSheetByName('자금계산기 DB');

  var tz = Session.getScriptTimeZone();
  function fmtDate(v) {
    if (v instanceof Date) return Utilities.formatDate(v, tz, 'yyyy-MM-dd');
    return String(v || '').trim();
  }

  var lastRow = s.getLastRow();

  var carFuels=[],carMakers=[],carNames=[];
  var carBaseRates=[],carPromoRates=[],carPromoConditions=[];
  function rateCell(v){
    if(v===''||v==null)return null;
    var text=String(v).trim(), n=Number(text.replace('%',''));
    if(!isFinite(n)||n<0)return null;
    return Math.round((text.indexOf('%')>=0?n:(n>0&&n<1?n*100:n))*10000)/10000;
  }
  var carTrimsRaw = readCarTrims_(ss);   // '차량옵션' 탭 행렬표 (<차량명> 블록) → {표제목:[{t,p,o}]}
  var carTrims = {};                     // 원본 차량명 키로 재매핑 (아래 차량 루프에서 채움)
  function normNm_(x){ return String(x == null ? '' : x).replace(/\s+/g, ''); }
  var carPrice=[],carOptAmt=[],carOptDesc=[],evSubsidy=[],taxFee=[],meterWork=[],insurance=[],saInsMin=[],saInsMax=[];
  for(var r=3;r<=lastRow;r++){
    var fuel=s.getRange('D'+r).getValue();
    if(fuel==='')continue;
    carFuels.push(String(fuel));
    carBaseRates.push(s.getRange('M'+r+':P'+r).getValues()[0].map(rateCell));   // 구 N:Q
    carPromoRates.push(s.getRange('Q'+r+':T'+r).getValues()[0].map(rateCell));   // 구 R:U
    carPromoConditions.push(String(s.getRange('U'+r).getValue()||''));   // 구 V
    var mk=String(s.getRange('E'+r).getValue());
    carMakers.push(mk);
    var nm=String(s.getRange('F'+r).getValue());
    carNames.push(nm);
    // 차량가격: G열 삭제 → '차량옵션' 탭 해당 차량 첫 트림의 차량가 (없으면 빈값)
    // 표 제목 매칭: 정확 일치 → 공백 무시 → 제조사+차량명 (예: <BYD 돌핀>, <토레스 EVX>)
    var tl=carTrimsRaw[nm];
    if(!tl){
      var tgt=normNm_(nm), tgtMk=normNm_(mk)+normNm_(nm);
      for(var kk in carTrimsRaw){ var nk=normNm_(kk); if(nk===tgt||nk===tgtMk){ tl=carTrimsRaw[kk]; break; } }
    }
    if(tl) carTrims[nm]=tl;   // 계산기에는 원본 차량명 키로 전달
    carPrice.push(tl&&tl.length&&tl[0].p>0?tl[0].p:'');
    carOptAmt.push(s.getRange('G'+r).getValue());   // 구 H
    carOptDesc.push(s.getRange('H'+r).getValue());   // 구 I
    evSubsidy.push(s.getRange('I'+r).getValue());   // 구 J
    taxFee.push(s.getRange('J'+r).getValue());   // 구 K
    meterWork.push(s.getRange('K'+r).getValue());   // 구 L
    insurance.push(s.getRange('W'+r).getValue());   // 구 X
    saInsMin.push(s.getRange('X'+r).getValue());   // 구 Y
    saInsMax.push(s.getRange('Y'+r).getValue());   // 구 Z
  }

  var loanBanks=[],loanLimits=[],loanRates=[],loanRateDisp=[];
  for(var r2=3;r2<=lastRow;r2++){
    var bank=s.getRange('AH'+r2).getValue();   // 구 AI
    if(!bank)continue;
    loanBanks.push(String(bank));
    loanLimits.push(Number(s.getRange('AI'+r2).getValue())||0);   // 구 AJ
    // 이율: '약 5.9 %' 같은 텍스트 표기 허용 — 표시값에서 숫자 추출 + 원문 전달
    var rD=String(s.getRange('AJ'+r2).getDisplayValue()||'').trim();   // 구 AK
    var rM=rD.match(/\d+(?:\.\d+)?/);
    loanRates.push(rM?Number(rM[0]):0);
    loanRateDisp.push(rD.replace(/\s+%/,'%'));
  }

  // ── 작업비 항목 동적 읽기: 필수 AA:AB(27,28), 선택 AD:AE:AF(30,31,32) — 행 추가/삭제 자동 반영 ──
  var REQ2 = (function(){ var out=[]; for(var rq=3; rq<=60; rq++){ var n=String(s.getRange(rq,27).getValue()||'').trim(); if(!n)break; out.push({ n:n, p:Number(s.getRange(rq,28).getValue())||0 }); } return out; })();
  var SEL2 = (function(){ var out=[], lastG=null; for(var rs=3; rs<=60; rs++){
      var g=String(s.getRange(rs,30).getValue()||'').trim();   // AD 항목명(그룹)
      var c=String(s.getRange(rs,31).getValue()||'').trim();   // AE 세부(채널)
      var pv=Number(s.getRange(rs,32).getValue())||0;          // AF 금액
      if(!g&&!c)break;
      if(c){ if(g){ lastG={n:g,ch:[]}; out.push(lastG); } if(lastG&&lastG.ch) lastG.ch.push({n:c,p:pv}); }
      else { out.push({n:g,p:pv}); lastG=null; }
    } return out; })();

  var data = {
    licensePrice:   s.getRange('B3').getValue(),
    commission:     s.getRange('B6').getValue(),
    dataDate:       fmtDate(s.getRange('B9').getValue()),
    dateLicense:    fmtDate(s.getRange('B9').getValue()),
    evSubsidyDate:  fmtDate(s.getRange('B12').getValue()),
    dateCar:        fmtDate(s.getRange('B15').getValue()),
    dateLoan:       fmtDate(s.getRange('B18').getValue()),
    combineFee:     s.getRange('B21').getValue(),
    carFuels:   carFuels,
    carBaseRates: carBaseRates,
    carPromoRates: carPromoRates,
    carPromoConditions: carPromoConditions,
    carMakers:  carMakers,
    carNames:   carNames,
    carPrice:   carPrice,
    carOptAmt:  carOptAmt,
    carOptDesc: carOptDesc,
    // ── 차량 트림·옵션 ('차량옵션' 탭 행렬표: <차량명> 블록, 행=트림, 열=옵션) ──
    // {차량명:[{t:트림명, p:트림 차량가, o:[{n:옵션명, p:금액, b:기본포함}]}]}
    carTrims: carTrims,
    carOptions: {},   // 구 형식 — 옛 캐시 프런트 호환용 (빈 객체면 추천옵션 세트로 폴백)
    evSubsidy:  evSubsidy,
    taxFee:     taxFee,
    meterWork:  meterWork,
    insurance:  insurance,
    saInsMin:   saInsMin,
    saInsMax:   saInsMax,
    // 구 프런트 호환: [2ch,3ch,4ch,5ch,하이패스,페달,블루투스] — SEL2에서 이름으로 역매핑
    selItems: (function(){
      function find(n){ for(var q=0;q<SEL2.length;q++){ var it=SEL2[q];
        if(it.ch){ for(var w=0;w<it.ch.length;w++) if(it.ch[w].n===n) return it.ch[w].p; }
        else if(it.n.indexOf(n)>-1) return it.p; } return ''; }
      return [find('2채널'),find('3채널'),find('4채널'),find('5채널'),find('하이패스'),find('페달'),find('블루투스')];
    })(),
    reqItemsV2: REQ2,
    selItemsV2: SEL2,
    reqItems: REQ2.slice(0,4).map(function(x){return x.p;}),   // 구 프런트 호환 (앞 4개)
    loanBanks:  loanBanks,
    loanLimits: loanLimits,
    loanRates:  loanRates,
    loanRateDisp: loanRateDisp,   // 시트 표기 원문 (예: 약 5.9%)
    // ── 추천 구성 (AL4:AR4, 구 AM4:AS4) ──
    reco: (function(){
      var r = s.getRange('AL4:AR4').getValues()[0];   // AL~AR = 38~44열 (구 AM~AS)
      var t = function(v){ return String(v==null?'':v).trim(); };
      return {
        car:    t(r[0]),   // AM 차량 종류
        option: t(r[1]),   // AN 옵션
        pay:    t(r[2]),   // AO 할부여부
        ins:    t(r[3]),   // AP 보험/조합
        bb:     t(r[4]),   // AQ 블랙박스
        hipass: t(r[5]),   // AR 미터기 연동형 하이패스
        pedal:  t(r[6])    // AS 블랙박스 페달 추가
      };
    })()
  };

  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

// '차량옵션' 탭 행렬표 파서 — 고정 범위 없음, 규칙 기반:
// A열의 <차량명> 셀 = 표 시작(꺾쇠는 반각/전각 모두, '차량 옵션표'/'옵션표' 꼬리말 무시)
// 다음 행 = 헤더(구분|차량가|옵션명들; 옵션명은 빈 칸까지) / 이후 행 = 트림 (빈 행이나 다음 표에서 끝)
// 셀 값: 숫자>0 = 그 트림의 옵션 금액, '기본'·'포함' = 기본 장착(0원, b:true), '-'·빈칸 = 미제공
function readCarTrims_(ss) {
  var out = {};
  try {
    var os = ss.getSheetByName('차량옵션');
    if (!os) return out;
    var v = os.getDataRange().getValues();
    for (var i = 0; i < v.length; i++) {
      var a = String(v[i][0] == null ? '' : v[i][0]).trim();
      var mt = a.match(/^[<\uFF1C](.+)[>\uFF1E]$/);
      if (!mt) continue;
      var name = mt[1].replace(/\s*(차량\s*)?옵션표\s*$/, '').trim();
      var hi = i + 1;
      var h0 = hi < v.length ? String(v[hi][0] == null ? '' : v[hi][0]).trim() : '';
      if (h0 !== '구분' && h0 !== '트림') continue;   // 헤더 첫 칸: 구분/트림 둘 다 허용
      var hdr = v[hi], optNames = [], c;
      for (c = 2; c < hdr.length; c++) {
        var on = String(hdr[c] == null ? '' : hdr[c]).trim();
        if (!on) break;
        optNames.push(on);
      }
      var trims = [];
      for (var rI = hi + 1; rI < v.length; rI++) {
        var tn = String(v[rI][0] == null ? '' : v[rI][0]).trim();
        if (!tn || /^[<\uFF1C]/.test(tn)) break;
        var opts = [];
        for (c = 0; c < optNames.length; c++) {
          var cell = v[rI][c + 2];
          var txt = String(cell == null ? '' : cell).trim();
          if (txt === '' || txt === '-') continue;
          if (txt === '기본' || txt === '포함') { opts.push({ n: optNames[c], p: 0, b: true }); continue; }
          var pn = Number(cell);
          if (isFinite(pn) && pn > 0) opts.push({ n: optNames[c], p: pn });
        }
        trims.push({ t: tn, p: Number(v[rI][1]) || 0, o: opts });
        i = rI;
      }
      if (trims.length) out[name] = trims;
    }
  } catch (e) {}
  return out;
}


// ==========================================================================
//  doPost — 문자 견적 신청 / 의견 접수  (DB 기록 + 솔라피 발송)
// ==========================================================================
// Selection-only usage log. Fixed destination and column allowlist; never store the raw request.
function saveCalculatorUsage_(d){
  function result(v){return ContentService.createTextOutput(v);}
  if(typeof d.quoteId!=='string'||!/^[a-zA-Z0-9-]{12,80}-[12]$/.test(d.quoteId))return result('invalid id');
  if(!Number.isInteger(d.revision)||d.revision<1||d.revision>100000)return result('invalid revision');
  var q=d.selection;
  if(!q||[1,2].indexOf(q.config_number)<0||!d.quoteId.endsWith('-'+q.config_number))return result('invalid selection');
  function txt(v,n){
    var s=typeof v==='string'?v.slice(0,n||100):'';
    // Prevent formula interpretation in Sheets, including whitespace-prefixed formulas.
    return /^\s*[=+@-]/.test(s)?"'"+s:s;
  }
  function choice(v,allowed){return allowed.indexOf(v)>=0?v:'';}
  function flag(v){return v===true?'Y':'N';}
  var complete=q.license_saved===true&&q.car_saved===true&&q.insurance_saved===true&&q.work_saved===true;
  var header=['견적 기록번호','갱신번호','최초 기록시각','최근 기록시각','테스트','구성 번호','완성 여부','비교 진입',
    '면허 저장','차량 저장','보험 저장','작업비 저장','지역','차량','연료','구매 방식','할부 개월수','수수료율 종류',
    '보험 유형','조합 가입','자손/자차','옵션 방식','선택 옵션','블랙박스','블랙박스 채널','하이패스','페달','블루투스 갓등'];
  var recordId=d.quoteId.replace(/-[12]$/,'');
  var fields=['갱신번호'].concat(header.slice(6));
  header=['접속 기록번호','최초 기록시각','최근 기록시각','테스트']
    .concat(fields.map(function(v){return '1번 '+v;}),fields.map(function(v){return '2번 '+v;}));
  var blockCol=5+(q.config_number-1)*fields.length;
  var lock=LockService.getScriptLock();
  if(!lock.tryLock(10000))return result('busy');
  try{
    var ss=SpreadsheetApp.openById(SS_ID);
    var sh=ss.getSheetByName('계산기 이용내역');
    if(sh&&sh.getLastRow()>0&&sh.getRange(1,1).getValue()==='견적 기록번호'){
      sh=ss.getSheetByName('계산기 이용내역(통합)')||ss.insertSheet('계산기 이용내역(통합)');
    }
    if(!sh){sh=ss.insertSheet('계산기 이용내역');sh.getRange(1,1,1,header.length).setValues([header]);sh.setFrozenRows(1);}
    if(sh.getLastRow()===0)sh.getRange(1,1,1,header.length).setValues([header]);
    if(JSON.stringify(sh.getRange(1,1,1,header.length).getValues()[0])!==JSON.stringify(header))return result('schema mismatch');
    var last=sh.getLastRow();
    var found=last>1?sh.getRange(2,1,last-1,1).createTextFinder(recordId).matchEntireCell(true).useRegularExpression(false).findNext():null;
    var row=found?found.getRow():last+1;
    var now=new Date(),first=now;
    if(found){
      var prior=[sh.getRange(row,blockCol).getValue(),sh.getRange(row,2).getValue()];
      if(Number(prior[0])>=d.revision)return result('stale');
      first=prior[1];
    }
    var values=[d.quoteId,d.revision,first,now,flag(d.test),q.config_number,complete?'완성':'작성 중',flag(q.comparison_viewed),
      flag(q.license_saved),flag(q.car_saved),flag(q.insurance_saved),flag(q.work_saved),
      choice(q.region,['서울특별시','경기도','인천광역시','부산광역시','대구광역시','대전광역시','광주광역시','울산광역시','기타 지역']),
      txt(q.car_name),txt(q.fuel,30),choice(q.payment_type,['일시불','전액할부','일부선납']),
      [24,36,48,60].indexOf(q.installment_months)>=0?q.installment_months:'',choice(q.rate_plan,['base','promo','example']),
      choice(q.insurance_type,['공제','사보험']),flag(q.combine),flag(q.self_cover),choice(q.option_mode,['individual','recommended','none']),
      txt(Array.isArray(q.options)?q.options.slice(0,30).filter(function(v){return typeof v==='string';}).map(function(v){return v.slice(0,100);}).join(' | '):'',3100),
      flag(q.blackbox),txt(q.blackbox_channels,10),flag(q.hipass),flag(q.pedal),flag(q.roof_light)];
    if(!found)sh.getRange(row,1,1,header.length).setValues([Array(header.length).fill('')]);
    sh.getRange(row,1,1,4).setValues([[recordId,first,now,flag(d.test)]]);
    sh.getRange(row,blockCol,1,fields.length).setValues([[d.revision].concat(values.slice(6))]);
    sh.getRange(row,2,1,2).setNumberFormat('yyyy-mm-dd hh:mm:ss');
    return result('ok');
  }finally{lock.releaseLock();}
}

function doPost(e){
  try{
    var d  = JSON.parse(e.postData.contents);
    if (d.requestType === 'calculator_usage') return saveCalculatorUsage_(d);
    if (d.requestType === 'sms_request') return qualifySmsPost_(e);   // 자격진단 사이트 문자 신청 → '자격진단 솔라피.gs'
    var ss = SpreadsheetApp.openById(SS_ID);

    if (d.requestType === 'calc_feedback'){
      var fName = d.sheet || '자금계산기 의견수집';
      var shF = ss.getSheetByName(fName) || ss.insertSheet(fName);
      var fHeader = ['접수시각','평가(별점)','의견','성명','전화번호','유입경로'];
      if (shF.getLastRow() === 0){
        shF.appendRow(fHeader);
      } else {
        var fhr = shF.getRange(1,1,1,shF.getLastColumn()).getValues()[0];
        if (fhr.indexOf('평가(별점)') === -1){        // 옛 헤더(별점·평가 분리) → 새 헤더로 치유
          shF.getRange(1,1,1,shF.getLastColumn()).clearContent();
          shF.getRange(1,1,1,fHeader.length).setValues([fHeader]);
        }
      }
      shF.appendRow([d.createdAt||new Date(), d.rating||'', d.comment||'', d.name||'', d.phone||'', d.source||'']);
      return ContentService.createTextOutput('ok');
    }

    if (d.requestType === 'taxi_quote_sms'){
      var TAB = '자금계산기 응답DB';
      var sh  = ss.getSheetByName(TAB) || ss.insertSheet(TAB);

      var vals = d.values || [];
      var h1 = d.h1 || [], h2 = d.h2 || [], h3 = d.h3 || [];   // 3단 헤더(구성/파트/소항목)
      var cols = d.columns || [];

      var FIXED_L = ['접수일시','이름','연락처','유입경로','유입 소스(GA)','유입 매체(GA)','캠페인(GA)','GA 클라이언트ID','referrer'];
      var FIXED_R = ['개인정보 동의','문자 발송 결과','문자 발송 결과(상세)','메시지ID'];

      // 헤더(단일/멀티) 자동 생성·치유
      ensureResponseHeader_(sh, vals.length, h1, h2, h3, cols, FIXED_L, FIXED_R);

      // 솔라피 발송 + 결과 해석(성공 / 실패(사유))
      var result = '실패 (전송 오류)', detail = '', messageId = '';
      try {
        var r  = sendSolapi(d.phone, d.smsText || '개인택시 준비자금 견적입니다.', d.image, d.imageName);
        result    = r.result;      // '성공' 또는 '실패 (사유)'
        detail    = r.detail;      // HTTP/코드/원문 등 상세
        messageId = r.messageId || '';
      } catch (sendErr) {
        result = '실패 (전송 오류)';
        detail = String(sendErr);
      }

      var row = [d.createdAt||new Date(), d.name||'', d.phone||'', d.source||'',
                 d.utmSource||'', d.utmMedium||'', d.utmCampaign||'', d.gaClientId||'', d.gaReferrer||'']
                  .concat(vals)
                  .concat([ d.privacyLabel || (d.privacyAgreed ? '동의' : '미동의'), result, detail, messageId ]);
      sh.appendRow(row);
      return ContentService.createTextOutput('ok');
    }

    return ContentService.createTextOutput('unknown requestType');
  } catch(err){
    return ContentService.createTextOutput('error: ' + err);
  }
}


// ==========================================================================
//  응답DB 헤더 — 3단(구성 → 파트 → 소항목) 멀티행 헤더 생성/치유
//  · 빈 시트(또는 헤더만) → 깔끔한 3행 헤더 + 병합/고정/서식
//  · 데이터가 있고 아직 단일 헤더면 → 위에 2행 추가해 3행으로 승격
//  · 이미 멀티 헤더면 그대로 둠
// ==========================================================================
function ensureResponseHeader_(sh, nA, h1, h2, h3, cols, L, R){
  var multi = (h1.length === nA && h2.length === nA && h3.length === nA && nA > 0);
  var lastRow = sh.getLastRow();
  var top = lastRow > 0 ? sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0] : [];
  var hasHeader = top.indexOf('접수일시') !== -1;
  var hasMulti  = (top.indexOf('1번 구성') !== -1 || top.indexOf('2번 구성') !== -1);

  if (multi && hasMulti) return;                 // 이미 멀티 헤더 → 유지
  if (!multi && hasHeader) return;               // 멀티 데이터 아님 + 헤더 있음 → 유지

  if (multi){
    if (lastRow <= 1){                           // 비었거나 헤더 한 줄뿐 → 깔끔히 재작성
      if (lastRow === 1) sh.getRange(1,1,1,sh.getMaxColumns()).clearContent();
      writeMultiHeader_(sh, h1, h2, h3, L, R);
    } else if (!hasMulti){                        // 데이터 존재 + 옛 단일헤더 → 위에 2행 추가해 승격
      sh.insertRowsBefore(1, 2);
      writeMultiHeader_(sh, h1, h2, h3, L, R);
    }
  } else {                                       // 프런트가 3단 정보를 안 보낸 예외적 경우 → 단일 헤더
    var header = L.concat(cols).concat(R);
    if (lastRow === 0){ sh.appendRow(header); }
    else { sh.insertRowsBefore(1,1); sh.getRange(1,1,1,header.length).setValues([header]); }
    sh.setFrozenRows(1);
    sh.getRange(1,1,1,header.length).setFontWeight('bold').setHorizontalAlignment('center')
      .setBackground('#1C2C5B').setFontColor('#FFFFFF');
  }
}

function blanks_(n){ var a=[]; for (var i=0;i<n;i++) a.push(''); return a; }

function writeMultiHeader_(sh, h1, h2, h3, L, R){
  var nL = L.length, nR = R.length, nA = h1.length, total = nL + nA + nR;
  var r1 = L.concat(h1).concat(R);
  var r2 = blanks_(nL).concat(h2).concat(blanks_(nR));
  var r3 = blanks_(nL).concat(h3).concat(blanks_(nR));
  sh.getRange(1,1,3,total).setValues([r1, r2, r3]);

  // 병합: 고정 좌/우 컬럼은 세로 3행 병합
  for (var c = 1; c <= nL; c++) sh.getRange(1, c, 3, 1).merge();
  for (var c2 = 0; c2 < nR; c2++) sh.getRange(1, nL + nA + 1 + c2, 3, 1).merge();
  // 1행(구성) 가로 병합, 2행(파트) 같은 구성 안에서 가로 병합
  mergeRun_(sh, 1, nL + 1, h1, null);
  mergeRun_(sh, 2, nL + 1, h2, h1);

  // 서식
  sh.getRange(1,1,3,total).setFontWeight('bold').setHorizontalAlignment('center')
    .setVerticalAlignment('middle').setWrap(true);
  sh.getRange(1,1,1,total).setBackground('#1C2C5B').setFontColor('#FFFFFF');   // 구성행 + 고정칸(병합) = 네이비
  sh.getRange(2, nL + 1, 1, nA).setBackground('#E8ECF5').setFontColor('#1C2C5B'); // 파트행
  sh.getRange(3, nL + 1, 1, nA).setBackground('#F3F5FA').setFontColor('#334155'); // 소항목행
  sh.setFrozenRows(3);
}

// row행에서 arr의 연속 동일값을 가로 병합 (guard가 있으면 guard도 같아야 병합)
function mergeRun_(sh, row, startCol, arr, guard){
  var i = 0;
  while (i < arr.length){
    var j = i + 1;
    while (j < arr.length && arr[j] === arr[i] && (!guard || guard[j] === guard[i])) j++;
    if (j - i > 1) sh.getRange(row, startCol + i, 1, j - i).merge();
    i = j;
  }
}


// ==========================================================================
//  솔라피(Solapi) 발송 함수
// ==========================================================================
function solapiProp_(name){
  var v = PropertiesService.getScriptProperties().getProperty(name);
  if (!v) throw new Error('스크립트 속성이 비어 있음: ' + name);
  return v.trim();
}

function solapiAuthHeader_(){
  var date = new Date().toISOString();
  var salt = Utilities.getUuid().replace(/-/g,'');
  var raw  = Utilities.computeHmacSha256Signature(date + salt, solapiProp_('SOLAPI_API_SECRET'));
  var sig  = raw.map(function(b){ return ('0'+(b & 0xFF).toString(16)).slice(-2); }).join('');
  return 'HMAC-SHA256 apiKey=' + solapiProp_('SOLAPI_API_KEY') + ', date=' + date + ', salt=' + salt + ', signature=' + sig;
}

function solapiUploadImage_(base64){
  var res = UrlFetchApp.fetch('https://api.solapi.com/storage/v1/files', {
    method:'post', contentType:'application/json',
    headers:{ Authorization: solapiAuthHeader_() },
    payload: JSON.stringify({ file: base64, name: 'quote.jpg', type: 'MMS' }),
    muteHttpExceptions: true
  });
  var j = JSON.parse(res.getContentText());
  if (!j.fileId) throw new Error('이미지 업로드 실패: ' + res.getContentText());
  return j.fileId;
}

function sendSolapi(to, text, imageBase64, imageName){
  to = String(to || '').replace(/[^0-9]/g, '');
  if (to.length < 10) throw new Error('수신번호 오류');
  var message = { to: to, from: solapiProp_('SOLAPI_SENDER').replace(/[^0-9]/g, ''), text: text };
  if (imageBase64){
    message.type    = 'MMS';
    message.subject = '개인택시 준비자금 견적';
    message.imageId = solapiUploadImage_(imageBase64);
  } else {
    if (text.length > 45){ message.type = 'LMS'; message.subject = '개인택시 준비자금 견적'; }
    else message.type = 'SMS';
  }
  var res = UrlFetchApp.fetch('https://api.solapi.com/messages/v4/send', {
    method:'post', contentType:'application/json',
    headers:{ Authorization: solapiAuthHeader_() },
    payload: JSON.stringify({ message: message }),
    muteHttpExceptions: true
  });
  return classifySolapi_(res.getResponseCode(), res.getContentText());
}

// ==========================================================================
//  솔라피 응답 → '성공 / 실패(사유)' 로 해석
//  · 접수 성공(statusCode 2000)은 '성공'(이통사로 접수, 리포트 대기 중)으로 기록
//  · 결번/미가입자 등 '최종 전달 실패'는 발송 직후가 아니라 이통사 리포트에
//    반영되므로, 그 사유는 리포트 조회/웹훅으로 갱신해야 정확합니다.
// ==========================================================================
function classifySolapi_(httpCode, body){
  var code='', msg='', mid='', j=null;
  try { j = JSON.parse(body); } catch(e){}
  if (j){
    code = String(j.statusCode || j.errorCode || (j.groupInfo && j.groupInfo.statusMessage) || '');
    msg  = String(j.statusMessage || j.errorMessage || '');
    mid  = String(j.messageId || (j.groupInfo && j.groupInfo.groupId) || '');
  }
  var raw    = 'HTTP ' + httpCode + ' · code:' + code + ' · ' + (msg || String(body).slice(0,200));
  var reason = solapiReason_(code, msg);
  if (reason) return { result: '실패 (' + reason + ')', detail: raw, messageId: mid };

  var accepted = (httpCode >= 200 && httpCode < 300) &&
                 (code === '2000' || code.charAt(0) === '2' || (j && !j.errorCode));
  if (accepted) return { result: '성공 (이통사로 접수, 리포트 대기 중)', detail: raw, messageId: mid };
  return { result: '실패 (사유 미상)', detail: raw, messageId: mid };
}


// ==========================================================================
//  발송결과 자동 갱신 — 솔라피 리포트 조회 (결번/미가입자 등 최종 전달 결과)
//  · Apps Script → 트리거 → updateSmsReports 를 '시간 기반 · 5~10분마다'로 등록하세요.
//  · '메시지ID'가 있고 아직 확정(전달완료/실패)되지 않은 행만 갱신합니다.
// ==========================================================================
function updateSmsReports(){
  var ss = SpreadsheetApp.openById(SS_ID);
  var sh = ss.getSheetByName('자금계산기 응답DB');
  if (!sh || sh.getLastRow() < 2) return;

  var header  = sh.getRange(1,1,1,sh.getLastColumn()).getValues()[0];
  var cResult = header.indexOf('문자 발송 결과') + 1;
  var cDetail = header.indexOf('문자 발송 결과(상세)') + 1;
  var cMid    = header.indexOf('메시지ID') + 1;
  if (!cResult || !cMid) return;

  var last = sh.getLastRow();
  for (var r = 2; r <= last; r++){
    var mid = String(sh.getRange(r, cMid).getValue()).trim();
    if (!mid) continue;
    var cur = String(sh.getRange(r, cResult).getValue());
    if (cur.indexOf('전달완료') >= 0 || cur.indexOf('실패 (') === 0) continue;  // 이미 확정된 행은 건너뜀

    var st = solapiMessageStatus_(mid);
    if (st){
      sh.getRange(r, cResult).setValue(st.result);
      if (cDetail) sh.getRange(r, cDetail).setValue(st.detail);
    }
  }
}

// 메시지ID 하나의 최종 상태 조회
function solapiMessageStatus_(messageId){
  var res = UrlFetchApp.fetch('https://api.solapi.com/messages/v4/list?messageId=' + encodeURIComponent(messageId), {
    method:'get', headers:{ Authorization: solapiAuthHeader_() }, muteHttpExceptions: true
  });
  try {
    var j = JSON.parse(res.getContentText());
    var list = j.messageList || {};
    var keys = Object.keys(list);
    if (!keys.length) return null;
    var m      = list[keys[0]];
    var status = String(m.status || '');            // PENDING / SENDING / COMPLETE / FAILED
    var code   = String(m.statusCode || '');
    var msg    = String(m.statusMessage || '');
    var raw    = 'status:' + status + ' · code:' + code + ' · ' + msg;

    var reason = solapiReason_(code, msg);
    if (reason)                          return { result: '실패 (' + reason + ')', detail: raw };
    if (status === 'COMPLETE')           return { result: '성공 (전달완료)',        detail: raw };
    if (status === 'FAILED')             return { result: '실패 (' + (msg || '전달 실패') + ')', detail: raw };
    if (status === 'PENDING' || status === 'SENDING')
                                         return { result: '성공 (이통사로 접수, 리포트 대기 중)', detail: raw };
    return null;
  } catch(e){ return null; }
}

// 상태 메시지/코드 → 실패 사유 분류 (해당 없으면 '' = 성공/접수)
function solapiReason_(code, msg){
  var m = String(msg || '');
  var table = [
    [/결번|없는\s*번호|잘못된\s*(수신)?\s*번호|유효하지\s*않은\s*번호|수신번호\s*오류/, '없는 번호 / 결번'],
    [/미가입|가입되지\s*않|해지|없는\s*가입자|서비스\s*미가입/,                   '미가입자'],
    [/전송\s*경로|라우팅|경로가?\s*없/,                                          '전송경로 없음'],
    [/발신번호|미승인|미등록/,                                                   '발신번호 미승인/미등록'],
    [/잔액|캐시|충전|포인트\s*부족|balance/i,                                     '캐시(잔액) 부족'],
    [/스팸|수신\s*거부|차단/,                                                     '수신거부/차단'],
    [/한도|초과|limit/i,                                                          '발송 한도 초과'],
    [/용량|사이즈|크기|size|too\s*large/i,                                        '이미지 용량 초과'],
    [/타임아웃|timeout/i,                                                         '통신 지연/타임아웃']
  ];
  for (var i=0;i<table.length;i++){ if (table[i][0].test(m)) return table[i][1]; }
  return '';   // 정상 접수/대기 → 성공 처리
}
