// 一般向けと管理者向けの試作版で共通のデータ。すべて架空のサンプル
// 変更した内容は、このブラウザにだけ保存する
const categories = [
  ["飲食店", "🍽️"], ["美容・理容", "✂️"], ["買い物", "🛍️"], ["公共施設", "🏛️"], ["その他", "📌"],
];
const areas = ["桜井北", "桜井西", "桜井東", "桜井南", "山間部"];

// 見本の写真は、実際の写真の代わりに描いた絵
function sampleImage(label, mark, color) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="600"><rect width="800" height="600" fill="${color}"/><text x="400" y="320" font-size="180" text-anchor="middle">${mark}</text><text x="400" y="480" font-size="44" text-anchor="middle" fill="#333">${label}</text></svg>`;
  return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(svg);
}
const samplePhotos = {
  1: [sampleImage("外観（見本）", "🏠", "#e8dcc8"), sampleImage("料理（見本）", "🍜", "#f3e3d3")],
  2: [sampleImage("店内（見本）", "💈", "#e3e8f1")],
  3: [sampleImage("商品（見本）", "🥐", "#f6e7c9")],
};

// 並び順は登録が新しい順
const defaultShops = [
  [1, "サンプル食堂 みわ", "飲食店", "桜井北", "11:00〜20:00", "水曜日", "定食、そうめん、持ち帰り弁当", "12月25日"],
  [2, "サンプル美容室 はな", "美容・理容", "桜井西", "9:00〜18:00", "月曜日", "カット、カラー、訪問美容の相談", "12月22日"],
  [3, "サンプルベーカリー こむぎ", "買い物", "桜井西", "7:30〜17:00", "日曜日・月曜日", "パン、焼き菓子の販売", "12月20日"],
  [4, "サンプル図書館", "公共施設", "桜井南", "9:30〜17:00", "火曜日・年末年始", "本の貸出、学習スペース", "12月15日"],
  [5, "サンプル公民館", "公共施設", "桜井東", "9:00〜21:00", "年末年始", "会議室の貸出、地域の講座", "12月10日"],
  [6, "サンプルカフェ やまのべ", "飲食店", "桜井東", "10:00〜17:00", "木曜日", "コーヒー、軽食", "12月5日"],
  [7, "サンプル商店 とうのみね", "買い物", "山間部", "9:00〜17:00", "不定休", "日用品、おみやげ", "12月1日"],
  [8, "サンプル理容店", "美容・理容", "桜井北", "8:30〜19:00", "月曜日", "カット、顔そり", "11月28日"],
  [9, "サンプル教室 まなび", "その他", "桜井南", "14:00〜20:00", "土曜日・日曜日", "習字、そろばん教室", "11月20日"],
].map(([id, name, category, area, hours, holiday, service, updated]) =>
  ({ id, name, category, area, hours, holiday, service, updated,
    address: "奈良県桜井市（サンプル）", phone: "0744-00-0000", photos: samplePhotos[id] ?? [] }));

const defaultNews = [
  [1, "12月26日", "【サンプル】年末年始の公共施設の休みについて", "年末年始は、お休みになる施設があります。お出かけの前に、各施設の定休日をご確認ください。"],
  [2, "12月23日", "【サンプル】三輪で冬の朝市を開催します", "地域のお店が集まる朝市を開きます。日時と場所は、この画面に掲載する想定です。"],
  [3, "12月18日", "【サンプル】サンプル食堂 みわの新メニュー", "冬限定の、温かいそうめんが始まりました。"],
  [4, "12月8日", "【サンプル】公民館の講座の参加者を募集", "スマートフォンの使い方講座の参加者を募集する想定のお知らせです。", true],
].map(([id, date, title, body, ended = false]) => ({ id, date, title, body, ended }));

function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
// 保存できなかったとき（容量の超過など）は false を返す
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}
const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (category) => categories.find(([name]) => name === category)?.[1] ?? "📌";
