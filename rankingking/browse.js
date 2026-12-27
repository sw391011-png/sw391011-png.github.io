"use strict";
const ja = document.documentElement.lang === "ja";
const t = (en, jp) => ja ? jp : en;
const byId = id => document.getElementById(id);
const store = byId("store"), chart = byId("chart"), query = byId("query"), sort = byId("sort");
const message = byId("status"), list = document.querySelector("ol");
const stores = {
  daiso:t("Daiso","ダイソー"), naver:"Naver", coupang:t("Coupang","クーパン"), kakao:t("Kakao Gifts","カカオギフト"),
  aliexpress:"AliExpress", oliveyoung:t("Olive Young","オリーブヤング"), hwahae:"Hwahae",
  costco:t("Costco","コストコ"), emart:"E-Mart", nobrand:"No Brand", kurly:"Market Kurly",
  uniqlo:t("Uniqlo","ユニクロ"), topten:"TOPTEN", musinsa:t("Musinsa","ムシンサ"),
  nike:t("Nike","ナイキ"), samsung:"Samsung", muji:t("MUJI","無印良品"), hanssem:"Hanssem",
  yes24:"YES24", aladin:"Aladin", tenbyten:"10x10", abcmart:"ABC-MART", kia:"Kia", hyundai:t("Hyundai","ヒョンデ")
};
const labels = {
  급상승:["Trending","急上昇"], 일간:["Daily","日間"], 주간:["Weekly","週間"],
  "구매 많은 순":["Most purchased","購入数順"], "많이 본 순":["Most viewed","閲覧数順"],
  "선물 랭킹":["Top gifts","人気ギフト"], "휴대폰·통신":["Mobile","携帯・通信"],
  "전자·디지털":["Electronics","デジタル機器"], 생활가전:["Appliances","生活家電"],
  "생활·홈":["Home","暮らし"], "뷰티·헬스":["Beauty & health","美容・健康"],
  "스포츠·레저":["Sports & leisure","スポーツ・レジャー"], "완구·취미":["Toys & hobbies","玩具・趣味"],
  "판매 랭킹":["Top sellers","売上順"], "인기 랭킹":["Popular","人気順"],
  "리뷰 많은 순":["Most reviewed","レビュー数順"], "평점 높은 순":["Top rated","評価順"],
  "전체 베스트":["Overall","総合"], "이마트 베스트":["E-Mart best","E-Mart 人気順"],
  "새벽배송 베스트":["Early delivery","早朝配送"], "노브랜드 베스트":["Best sellers","売れ筋"],
  "실시간 인기랭킹":["Live popularity","リアルタイム人気順"], 여성:["Women","レディース"],
  남성:["Men","メンズ"], 키즈:["Kids","キッズ"], 베이비:["Baby","ベビー"],
  전체:["All","総合"], 아울렛:["Outlet","アウトレット"], 실시간:["Live","リアルタイム"],
  "1일":["Daily","日間"], "1주":["Weekly","週間"], 베스트셀러:["Best sellers","売れ筋"],
  스마트폰:["Phones","スマホ"], TV:["TV","テレビ"], 냉장고:["Refrigerators","冷蔵庫"],
  "세탁기·건조기":["Laundry","洗濯機・乾燥機"], 에어컨:["Air conditioners","エアコン"],
  청소기:["Vacuums","掃除機"], 모니터:["Monitors","モニター"],
  "한샘 인기랭킹":["Popular","人気順"], "종합 베스트":["Overall","総合"], "주간 베스트":["Weekly","週間"]
};
function title(label) {
  const month = /^(\d+)월 국내 판매$/.exec(label);
  if (month) return t("Korean sales · month " + month[1], month[1]+"月 韓国国内販売");
  return labels[label]?.[Number(ja)] || label;
}
let data, version = 0;
async function read(key) {
  const response = await fetch("../data/"+encodeURIComponent(key)+".json", {cache:"no-store"});
  if (!response.ok) throw Error(response.status);
  return response.json();
}
function failed() {
  message.textContent = t("Could not load rankings. Reload to retry.","読み込めませんでした。再読み込みしてください。");
}
async function load() {
  const current = ++version;
  data = null;
  query.value = "";
  chart.replaceChildren();
  list.replaceChildren();
  message.textContent = t("Loading…","読み込み中…");
  try {
    const result = await read(store.value);
    if (version !== current) return;
    data = result;
    for (const [key, tab] of Object.entries(data.tabs)) chart.add(new Option(title(tab.label), key));
    render();
  } catch {
    if (current === version) failed();
  }
}
function render() {
  if (!data) return;
  const items = data.tabs[chart.value]?.items || [];
  const term = query.value.trim().toLowerCase();
  const rows = items.map(item => ({rank:item.rank, p:data.products[item.id]}))
    .filter(({p}) => p && [p.name,p.brand,p.id].some(v => String(v ?? "").toLowerCase().includes(term)));
  const direction = Number(sort.value);
  sort.disabled = !items.some(item => data.products[item.id]?.price > 0);
  if (sort.disabled) sort.value = "0";
  if (direction && !sort.disabled) rows.sort(({p:a},{p:b}) =>
    a.price > 0 && b.price > 0 ? direction*(a.price-b.price) : Number(b.price>0)-Number(a.price>0));
  message.textContent = rows.length ? t("Results: ","検索結果：")+rows.length+" · "+data.meta.updatedAt.slice(0,10)
    : t("No matches. Try another name or chart.","該当する商品がありません。検索語やランキングを変えてください。");
  list.replaceChildren();
  for (const {rank,p} of rows) {
    const li = document.createElement("li");
    const link = /^https?:\/\//i.test(p.productUrl);
    const row = document.createElement(link ? "a" : "div");
    if (link) row.href = p.productUrl;
    const num = document.createElement("b");
    num.textContent = rank;
    const image = document.createElement("img");
    image.alt = "";
    image.loading = "lazy";
    if (p.image) image.src = p.image;
    const name = document.createElement("span");
    name.textContent = p.name;
    const price = document.createElement("small");
    price.textContent = p.price > 0 ? "₩"+Number(p.price).toLocaleString("en-US")
      : (p.metricText || "").replace(/대$/,t(" units","台"));
    name.append(price);
    row.append(num,image,name);
    li.append(row);
    list.append(li);
  }
}
store.onchange = load;
chart.onchange = sort.onchange = query.oninput = render;
read("index").then(index => {
  for (const mall of index.malls) store.add(new Option(stores[mall.key] || mall.label, mall.key));
  return load();
}).catch(failed);
