/* data.js — 사기 유형·예시·공식 채널 데이터 (ChatGPT 구조 기반, 통합 검증)
 * 예시 속 링크는 실제로 존재하지 않는 데모 주소입니다. 어떤 링크도 앱이 열지 않습니다. */
window.SCAM_DATA = {
  types: [
    { id:"delivery", icon:"📦", samples:[
      { ko:"[CJ대한통운] 고객님의 택배가 주소 불일치로 반송 예정입니다. 오늘 18시까지 주소를 확인하지 않으면 자동 반송되며 재배송 비용이 청구됩니다. 확인: http://cj-dlvr-demo.top/addr",
        en:"[CJ Logistics] Your parcel is scheduled for return due to an address mismatch. Confirm before 6 p.m. today or a redelivery fee will be charged. http://cj-dlvr-demo.top/addr" },
      { ko:"[우체국] 미수령 등기 우편물이 있습니다. 보관 기간이 오늘 만료되면 폐기됩니다. 본인 확인 후 수령하세요. http://epost-check-demo.xyz/parcel",
        en:"[Post Office] You have an unclaimed registered mail item. It will be destroyed when the holding period ends today. Verify to receive it. http://epost-check-demo.xyz/parcel" } ] },
    { id:"wedding", icon:"💒", samples:[
      { ko:"안녕! 오랜만이야 😊 나 다음 달 20일에 결혼해. 모바일 청첩장 보냈으니 시간 될 때 한번 봐 줘. http://invite-wedding-demo.top/card",
        en:"Hi! Long time no see. I'm getting married on the 20th next month. I sent you my digital invitation — take a look when you have time. http://invite-wedding-demo.top/card" },
      { ko:"[모바일 청첩장] 좌석 배정과 화환 접수를 위해 청첩장 앱 설치가 필요합니다. 아래 링크에서 설치 후 인증번호를 입력해 주세요. http://wedding-app-demo.xyz/install.apk",
        en:"[Digital Invitation] To assign your seat, the invitation app must be installed. Install it from the link and enter the verification code. http://wedding-app-demo.xyz/install.apk" } ] },
    { id:"obituary", icon:"🕯️", samples:[
      { ko:"[부고] 삼가 고인의 명복을 빕니다. 빈소는 서울 00병원 장례식장 3호실이며 발인은 12월 14일 오전 7시입니다. 조문 안내 http://memorial-demo.top/notice",
        en:"[Obituary] With deep sadness we share this news. The funeral hall is room 3 at 00 Hospital, with the service at 7 a.m. on Dec 14. Details: http://memorial-demo.top/notice" },
      { ko:"갑작스러운 비보를 전합니다. 조문 일정 확인과 부의금 전달을 위해 아래 링크에서 계좌 인증을 부탁드립니다. http://condolence-demo.xyz/pay",
        en:"We are saddened to share this news. To confirm the service schedule and send condolences, please verify your account at the link below. http://condolence-demo.xyz/pay" } ] },
    { id:"authority", icon:"🚨", samples:[
      { ko:"[검찰청] 귀하 명의 계좌가 대포통장 사건에 연루되어 수사 중입니다. 오늘 17시까지 소명하지 않으면 계좌가 동결되고 법적 조치가 진행됩니다. 담당 수사관 확인 및 원격 지원 앱 설치: http://spo-case-demo.top/check",
        en:"[Prosecutor's Office] An account in your name is under investigation for use as a money mule account. Unless you respond by 5 p.m. today, the account will be frozen and legal action taken. Install the remote support app: http://spo-case-demo.top/check" },
      { ko:"[금융감독원] 명의도용으로 예금이 인출될 위험이 있습니다. 자산 보호를 위해 안전계좌로 즉시 이체해 주세요. 미이체 시 보호가 불가합니다. http://fss-safe-demo.xyz/transfer",
        en:"[Financial Supervisory Service] Your deposits are at risk of identity theft withdrawal. Transfer the funds to a protected account immediately to keep them safe. http://fss-safe-demo.xyz/transfer" } ] },
    { id:"tax", icon:"🧾", samples:[
      { ko:"[국세청] 2026년 종합소득세 환급금 387,000원이 미수령 상태입니다. 오늘까지 신청하지 않으면 소멸됩니다. 환급 계좌 인증: http://hometax-refund-demo.xyz/v2",
        en:"[National Tax Service] Your 2026 income tax refund of 387,000 KRW is unclaimed. It expires unless you apply today. Verify your bank account: http://hometax-refund-demo.xyz/v2" },
      { ko:"[홈택스] 세금 미납으로 가산금이 부과될 예정입니다. 최종 통지 후에도 납부하지 않으면 압류 절차가 진행됩니다. 납부 확인: http://hometax-pay-demo.top/due",
        en:"[Tax Portal] Additional charges will be applied for unpaid tax. If payment is not received after this final notice, seizure proceedings will begin. Check payment: http://hometax-pay-demo.top/due" } ] },
    { id:"family", icon:"👨‍👩‍👧", samples:[
      { ko:"엄마 나야. 휴대폰이 물에 빠져서 임시 번호로 연락해. 지금 급하게 돈 보낼 일이 있는데 문자로는 어려워. 이 링크에서 앱 설치하고 인증번호 좀 알려줘. http://family-help-demo.top/app.apk",
        en:"Mum, it's me. My phone fell in water so I'm texting from a temporary number. Something urgent came up and I need money. Install this app and send me the verification code. http://family-help-demo.top/app.apk" },
      { ko:"아빠 나 번호 바뀌었어. 저장해 두고, 급하면 이 번호로 전화해. 그리고 아래 링크에서 인증만 해 줘. http://new-number-demo.xyz/verify",
        en:"Dad, I've changed my number. Save it and call me here if you need me urgently. Also please just confirm through this link. http://new-number-demo.xyz/verify" } ] },
    { id:"secondhand", icon:"🤝", samples:[
      { ko:"안녕하세요! 당근에서 문의 주신 상품 결제 진행하겠습니다. 안전결제 시스템으로 진행되니 아래 링크에서 입금해 주세요. http://daangn-pay-demo.top/safe",
        en:"Hello! I'll process the payment for the item you asked about on the marketplace. We use a secure payment system — pay through this link. http://daangn-pay-demo.top/safe" },
      { ko:"[거래 오류] 안전결제 과정에서 계좌 인증 오류가 발생했습니다. 거래가 취소되지 않도록 아래 링크에서 보증금을 입금해 주세요. http://trade-escrow-demo.xyz/fix",
        en:"[Transaction Error] Bank verification failed during secure payment. To keep the order from being cancelled, send the deposit at the link below. http://trade-escrow-demo.xyz/fix" } ] },
    { id:"card", icon:"💳", samples:[
      { ko:"[삼성카드] 해외 결제 승인 시도가 감지되었습니다. 본인 거래가 아니면 24시간 내 카드 이용이 정지됩니다. 확인: http://samsungcard-sec-demo.xyz/verify",
        en:"[Card Alert] An overseas payment attempt has been detected. If it wasn't you, your card will be blocked within 24 hours. Verify: http://samsungcard-sec-demo.xyz/verify" },
      { ko:"[KB국민은행] 이상거래 감지로 계좌 이용이 제한되었습니다. 본인 확인을 위해 보안 앱 설치 후 인증번호를 입력해 주세요. http://kb-secure-demo.top/app.apk",
        en:"[Bank Alert] Your account has been restricted due to unusual activity. Install the security app and enter the verification code to confirm it's you. http://kb-secure-demo.top/app.apk" } ] },
    { id:"subsidy", icon:"💰", samples:[
      { ko:"[국민건강보험공단] 본인부담금 환급금 124,000원이 발생했습니다. 오늘까지 신청하지 않으면 자동 소멸됩니다. 환급 계좌 인증: http://nhis-refund-demo.xyz/claim",
        en:"[Health Insurance] A reimbursement of 124,000 KRW is available to you. It expires automatically unless claimed today. Verify your bank account: http://nhis-refund-demo.xyz/claim" },
      { ko:"[정부24] 청년 생활안정지원금 대상자로 선정되었습니다. 12월 13일 18시까지 신청해야 지급되며 마감 후에는 재신청이 불가합니다. 신청: http://gov-benefit-demo.top/apply",
        en:"[Gov24] You have been selected for a youth living support grant. Apply before 6 p.m. on Dec 13; after the deadline you cannot reapply. Apply: http://gov-benefit-demo.top/apply" } ] },
    { id:"invest", icon:"📈", samples:[
      { ko:"[투자 안내] 원금 보장, 월 15% 확정 수익 보장. VIP 리딩방에서 종목 추천 받고 오늘 입금하면 보너스 30% 지급. http://invest-vip-demo.top/join",
        en:"[Investment Notice] Principal guaranteed, 15% fixed monthly returns. Join the VIP trading room and get a 30% bonus if you deposit today. http://invest-vip-demo.top/join" },
      { ko:"[수익금 출금 안내] 투자 계좌에 수익이 발생했습니다. 출금 승인을 위해 세금과 보증금을 아래 지갑 주소로 보내 주세요. 0x9f2c4b7e1a8d6c3f5b0e2d7a4c8f1b6e3d9a0c5f",
        en:"[Withdrawal Notice] Your trading account has generated profits. To approve the withdrawal, send the tax and deposit to this wallet address: 0x9f2c4b7e1a8d6c3f5b0e2d7a4c8f1b6e3d9a0c5f" } ] }
  ],

  official: {
    kr:{ name:"대한민국", items:[
        {label:"경찰 긴급 신고", value:"112"},
        {label:"한국인터넷진흥원 스미싱 신고·상담", value:"118"},
        {label:"금융감독원 금융사기 상담", value:"1332"},
        {label:"명의도용방지서비스", value:"1670-1382"} ],
      urls:[ {label:"사이버범죄 신고시스템", url:"https://ecrm.police.go.kr"},
        {label:"개인정보침해 신고센터", url:"https://privacy.kisa.or.kr"},
        {label:"금융감독원", url:"https://www.fss.or.kr"},
        {label:"명의도용방지 Msafer", url:"https://www.msafer.or.kr"},
        {label:"경찰청 사이버안전지킴이 (전화·계좌·이메일 조회)", url:"https://cyberbureau.police.go.kr/mobile/tm/sub/sub_02.jsp"},
        {label:"더치트 (전화·계좌·이메일 피해 조회)", url:"https://thecheat.co.kr/"} ] },
    us:{ name:"United States", items:[
        {label:"Emergency", value:"911"},
        {label:"FTC fraud reporting", value:"1-877-382-4357"},
        {label:"Forward scam SMS", value:"7726"} ],
      urls:[ {label:"FTC Report Fraud", url:"https://reportfraud.ftc.gov"},
        {label:"FBI IC3", url:"https://www.ic3.gov"},
        {label:"Identity Theft", url:"https://www.identitytheft.gov"} ] },
    uk:{ name:"United Kingdom", items:[
        {label:"Emergency", value:"999"},
        {label:"Action Fraud", value:"0300 123 2040"},
        {label:"Forward scam SMS", value:"7726"} ],
      urls:[ {label:"Action Fraud", url:"https://www.reportfraud.police.uk"},
        {label:"NCSC", url:"https://www.ncsc.gov.uk"} ] },
    jp:{ name:"日本", items:[
        {label:"警察 緊急通報", value:"110"},
        {label:"警察相談専用電話", value:"#9110"},
        {label:"消費者ホットライン", value:"188"} ],
      urls:[ {label:"警察庁", url:"https://www.npa.go.jp"},
        {label:"フィッシング対策協議会", url:"https://www.antiphishing.jp"} ] },
    de:{ name:"Deutschland", items:[
        {label:"Polizei Notruf", value:"110"},
        {label:"Sperr-Notruf (Karten)", value:"116 116"} ],
      urls:[ {label:"Bundesnetzagentur", url:"https://www.bundesnetzagentur.de"},
        {label:"BSI", url:"https://www.bsi.bund.de"} ] },
    fr:{ name:"France", items:[
        {label:"Police secours", value:"17"},
        {label:"SMS frauduleux", value:"33700"} ],
      urls:[ {label:"Cybermalveillance", url:"https://www.cybermalveillance.gouv.fr"},
        {label:"PHAROS", url:"https://www.internet-signalement.gouv.fr"} ] },
    es:{ name:"España", items:[
        {label:"INCIBE ciberseguridad", value:"017"},
        {label:"Emergencias", value:"112"} ],
      urls:[ {label:"INCIBE", url:"https://www.incibe.es"},
        {label:"Policía Nacional", url:"https://www.policia.es"} ] },
    vn:{ name:"Việt Nam", items:[
        {label:"Công an khẩn cấp", value:"113"},
        {label:"Phản ánh cuộc gọi lừa đảo", value:"156"} ],
      urls:[ {label:"Bộ Công an", url:"https://bocongan.gov.vn"},
        {label:"Cổng dịch vụ công quốc gia", url:"https://dichvucong.gov.vn"} ] }
  },

  /* 공식 도메인 화이트리스트(대표 목록). 일치만으로 안전을 확정하지 않음. */
  officialDomains:[
    "go.kr","or.kr","ac.kr","gov.kr",".gov",".gov.uk",".gouv.fr",".go.jp",".gov.vn",
    "epost.go.kr","koreapost.go.kr","hometax.go.kr","nts.go.kr","kisa.or.kr","fss.or.kr","fsc.go.kr",
    "police.go.kr","spo.go.kr","nhis.or.kr","msafer.or.kr","bokjiro.go.kr","work24.go.kr","scourt.go.kr",
    "ftc.gov","ic3.gov","irs.gov","bsi.bund.de","incibe.es",
    "naver.com","kakao.com","coupang.com","google.com","apple.com","microsoft.com","amazon.com","paypal.com",
    "cjlogistics.com","hanjin.com","lotteglogis.com","ilogen.com","kdexp.com","fedex.com","ups.com","dhl.com","usps.com",
    "kbstar.com","kbfg.com","shinhan.com","wooribank.com","kebhana.com","nonghyup.com","ibk.co.kr","kakaobank.com","toss.im",
    "samsungcard.com","shinhancard.com","hyundaicard.com","lottecard.co.kr","kbcard.com","hanacard.co.kr","wooricard.com","bccard.com",
    "daangn.com","karrotmarket.com","bunjang.co.kr","joongna.com","musinsa.com","oliveyoung.co.kr"
  ],
  shorteners:[
    "bit.ly","bitly.com","tinyurl.com","goo.gl","t.co","me2.do","han.gl","url.kr","buly.kr","vo.la","ow.ly","is.gd","v.gd",
    "cutt.ly","rebrand.ly","s.id","t.ly","kortlink.kr","shorturl.at","tiny.cc","rb.gy","buff.ly","lnkd.in","youtu.be","amzn.to",
    "aka.ms","surl.li","short.io","bl.ink","dub.sh","soo.gd","qr.ae","ift.tt","trib.al","smarturl.it","naver.me","hanl.link"
  ],
  suspiciousTlds:[
    ".top",".xyz",".cc",".tk",".ml",".ga",".cf",".gq",".zip",".mov",".icu",".click",".link",".work",".rest",".buzz",
    ".monster",".quest",".cfd",".sbs",".lol",".shop",".cam",".cyou",".live",".online",".site",".space",".fun",".vip",".pw",".win",".loan",".support",".today",".download"
  ],
  brands:[
    {name:"CJ대한통운",aliases:["CJ Logistics"],officialHosts:["cjlogistics.com"]},{name:"대한통운",aliases:["CJ Logistics"],officialHosts:["cjlogistics.com"]},
    {name:"우체국",aliases:["Korea Post"],officialHosts:["epost.go.kr","koreapost.go.kr"]},{name:"한진택배",officialHosts:["hanjin.com"]},
    {name:"롯데택배",officialHosts:["lotteglogis.com"]},{name:"로젠택배",officialHosts:["ilogen.com"]},
    {name:"경동택배",officialHosts:["kdexp.com"]},{name:"쿠팡",officialHosts:["coupang.com"]},
    {name:"국세청",aliases:["National Tax Service"],officialHosts:["hometax.go.kr","nts.go.kr"]},{name:"홈택스",aliases:["Hometax"],officialHosts:["hometax.go.kr","nts.go.kr"]},
    {name:"검찰청",aliases:["Prosecutor's Office","Prosecutors"],officialHosts:["spo.go.kr"]},{name:"경찰청",aliases:["Police"],officialHosts:["police.go.kr"]},
    {name:"금융감독원",aliases:["Financial Supervisory Service"],officialHosts:["fss.or.kr"]},{name:"금융위원회",aliases:["Financial Services Commission"],officialHosts:["fsc.go.kr"]},
    {name:"법원",officialHosts:["scourt.go.kr"]},{name:"법무부",officialHosts:["moj.go.kr"]},
    {name:"국민건강보험공단",aliases:["Health Insurance","NHIS"],officialHosts:["nhis.or.kr"]},{name:"건강보험공단",aliases:["Health Insurance","NHIS"],officialHosts:["nhis.or.kr"]},
    {name:"국민연금공단",officialHosts:["nps.or.kr"]},{name:"근로복지공단",officialHosts:["comwel.or.kr"]},
    {name:"정부24",aliases:["Gov24"],officialHosts:["gov.kr"]},{name:"복지로",aliases:["Bokjiro"],officialHosts:["bokjiro.go.kr"]},
    {name:"고용24",officialHosts:["work24.go.kr"]},{name:"한국인터넷진흥원",officialHosts:["kisa.or.kr"]},
    {name:"한국전력",officialHosts:["kepco.co.kr"]},{name:"국민은행",aliases:["KB Kookmin Bank","KB Bank"],officialHosts:["kbstar.com","kbfg.com"]},
    {name:"KB국민은행",aliases:["KB Kookmin Bank","KB Bank"],officialHosts:["kbstar.com","kbfg.com"]},{name:"신한은행",aliases:["Shinhan Bank"],officialHosts:["shinhan.com"]},
    {name:"우리은행",officialHosts:["wooribank.com"]},{name:"하나은행",officialHosts:["kebhana.com"]},
    {name:"농협은행",officialHosts:["nonghyup.com"]},{name:"기업은행",officialHosts:["ibk.co.kr"]},
    {name:"카카오뱅크",aliases:["KakaoBank"],officialHosts:["kakaobank.com"]},{name:"케이뱅크",officialHosts:["kbanknow.com"]},
    {name:"토스",officialHosts:["toss.im","tossbank.com"]},{name:"삼성카드",aliases:["Samsung Card"],officialHosts:["samsungcard.com"]},
    {name:"신한카드",aliases:["Shinhan Card"],officialHosts:["shinhancard.com"]},{name:"현대카드",officialHosts:["hyundaicard.com"]},
    {name:"롯데카드",officialHosts:["lottecard.co.kr"]},{name:"KB국민카드",officialHosts:["kbcard.com"]},
    {name:"하나카드",officialHosts:["hanacard.co.kr"]},{name:"우리카드",officialHosts:["wooricard.com"]},
    {name:"BC카드",officialHosts:["bccard.com"]},{name:"네이버",aliases:["Naver"],officialHosts:["naver.com","navercorp.com"]},
    {name:"네이버페이",officialHosts:["pay.naver.com","naverpay.com"]},{name:"카카오",aliases:["Kakao"],officialHosts:["kakao.com"]},
    {name:"카카오톡",officialHosts:["kakao.com"]},{name:"카카오페이",officialHosts:["kakaopay.com"]},
    {name:"당근마켓",aliases:["Karrot","Daangn"],officialHosts:["daangn.com","karrotmarket.com"]},{name:"당근",aliases:["Karrot","Daangn"],officialHosts:["daangn.com","karrotmarket.com"]},
    {name:"번개장터",aliases:["Bunjang"],officialHosts:["bunjang.co.kr"]},{name:"중고나라",aliases:["Joongna"],officialHosts:["joongna.com"]},
    {name:"SK텔레콤",officialHosts:["sktelecom.com","tworld.co.kr"]},{name:"KT",officialHosts:["kt.com"]},
    {name:"LG유플러스",officialHosts:["lguplus.com"]},{name:"삼성전자",officialHosts:["samsung.com"]},
    {name:"LG전자",officialHosts:["lge.co.kr","lg.com"]},{name:"배달의민족",officialHosts:["baemin.com","woowahan.com"]},
    {name:"무신사",officialHosts:["musinsa.com"]},{name:"올리브영",officialHosts:["oliveyoung.co.kr"]},
    {name:"Amazon",officialHosts:["amazon.com","amazon.co.uk","amazon.de","amazon.fr","amazon.es","amazon.co.jp"]},
    {name:"Apple",officialHosts:["apple.com","icloud.com"]},{name:"PayPal",officialHosts:["paypal.com"]},
    {name:"Microsoft",officialHosts:["microsoft.com","live.com","outlook.com","office.com","microsoftonline.com"]},
    {name:"Google",officialHosts:["google.com","google.co.kr","gmail.com"]},{name:"DHL",officialHosts:["dhl.com","dhl.de"]},
    {name:"FedEx",officialHosts:["fedex.com"]},{name:"UPS",officialHosts:["ups.com"]},{name:"USPS",officialHosts:["usps.com"]},
    {name:"Royal Mail",officialHosts:["royalmail.com"]},{name:"Japan Post",officialHosts:["japanpost.jp"]},
    {name:"La Poste",officialHosts:["laposte.fr"]},{name:"Deutsche Post",officialHosts:["deutschepost.de","dhl.de"]},
    {name:"Correos",officialHosts:["correos.es"]},{name:"Vietnam Post",officialHosts:["vnpost.vn"]},
    {name:"IRS",officialHosts:["irs.gov"]},{name:"HMRC",officialHosts:["gov.uk"]},{name:"FBI",officialHosts:["fbi.gov","ic3.gov"]},
    {name:"FTC",officialHosts:["ftc.gov"]},{name:"Netflix",officialHosts:["netflix.com"]},
    {name:"Meta",officialHosts:["meta.com","facebook.com"]},{name:"Facebook",officialHosts:["facebook.com","fb.com"]},
    {name:"Instagram",officialHosts:["instagram.com"]},{name:"WhatsApp",officialHosts:["whatsapp.com"]},
    {name:"Telegram",officialHosts:["telegram.org","t.me"]},{name:"TikTok",officialHosts:["tiktok.com"]},
    {name:"YouTube",officialHosts:["youtube.com","youtu.be"]},{name:"Spotify",officialHosts:["spotify.com"]},
    {name:"eBay",officialHosts:["ebay.com","ebay.co.uk","ebay.de"]},{name:"AliExpress",officialHosts:["aliexpress.com"]},
    {name:"Temu",officialHosts:["temu.com"]},{name:"Booking.com",officialHosts:["booking.com"]},{name:"Airbnb",officialHosts:["airbnb.com"]},
    {name:"Steam",officialHosts:["steampowered.com","steamcommunity.com"]},{name:"Visa",officialHosts:["visa.com"]},
    {name:"Mastercard",officialHosts:["mastercard.com"]},{name:"American Express",officialHosts:["americanexpress.com"]},
    {name:"Chase",officialHosts:["chase.com"]},{name:"Bank of America",officialHosts:["bankofamerica.com"]},
    {name:"HSBC",officialHosts:["hsbc.com","hsbc.co.uk"]},{name:"Barclays",officialHosts:["barclays.co.uk","barclays.com"]},
    {name:"Coinbase",officialHosts:["coinbase.com"]},{name:"Binance",officialHosts:["binance.com"]},
    {name:"업비트",officialHosts:["upbit.com"]},{name:"빗썸",officialHosts:["bithumb.com"]}
  ],
  meta:{ version:"1.0.1", updated:"2026-12-21", typeCount:10, countryCount:8, demoLinks:true,
    note:"신호 기반 참고 자료이며 사기 여부를 확정하지 않습니다. 예시 링크는 실제로 접속되지 않는 데모 주소입니다." }
};
