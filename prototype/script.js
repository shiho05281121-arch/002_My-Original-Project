// 試作版のデータはすべて架空のサンプル
const categories = [
  ["飲食店", "🍽️"], ["美容・理容", "✂️"], ["買い物", "🛍️"], ["公共施設", "🏛️"], ["その他", "📌"],
];
const areas = ["桜井", "三輪", "大福", "初瀬", "多武峰"];

// 並び順は登録が新しい順
const shops = [
  [1, "サンプル食堂 みわ", "飲食店", "三輪", "11:00〜20:00", "水曜日", "定食、そうめん、持ち帰り弁当", "12月25日"],
  [2, "サンプル美容室 はな", "美容・理容", "桜井", "9:00〜18:00", "月曜日", "カット、カラー、訪問美容の相談", "12月22日"],
  [3, "サンプルベーカリー こむぎ", "買い物", "大福", "7:30〜17:00", "日曜日・月曜日", "パン、焼き菓子の販売", "12月20日"],
  [4, "サンプル図書館", "公共施設", "桜井", "9:30〜17:00", "火曜日・年末年始", "本の貸出、学習スペース", "12月15日"],
  [5, "サンプル公民館", "公共施設", "初瀬", "9:00〜21:00", "年末年始", "会議室の貸出、地域の講座", "12月10日"],
  [6, "サンプルカフェ やまのべ", "飲食店", "初瀬", "10:00〜17:00", "木曜日", "コーヒー、軽食", "12月5日"],
  [7, "サンプル商店 とうのみね", "買い物", "多武峰", "9:00〜17:00", "不定休", "日用品、おみやげ", "12月1日"],
  [8, "サンプル理容店", "美容・理容", "三輪", "8:30〜19:00", "月曜日", "カット、顔そり", "11月28日"],
  [9, "サンプル教室 まなび", "その他", "大福", "14:00〜20:00", "土曜日・日曜日", "習字、そろばん教室", "11月20日"],
].map(([id, name, category, area, hours, holiday, service, updated]) =>
  ({ id, name, category, area, hours, holiday, service, updated }));

const news = [
  [1, "12月26日", "【サンプル】年末年始の公共施設の休みについて", "年末年始は、お休みになる施設があります。お出かけの前に、各施設の定休日をご確認ください。"],
  [2, "12月23日", "【サンプル】三輪で冬の朝市を開催します", "地域のお店が集まる朝市を開きます。日時と場所は、この画面に掲載する想定です。"],
  [3, "12月18日", "【サンプル】サンプル食堂 みわの新メニュー", "冬限定の、温かいそうめんが始まりました。"],
  [4, "12月8日", "【サンプル】公民館の講座の参加者を募集", "スマートフォンの使い方講座の参加者を募集する想定のお知らせです。"],
].map(([id, date, title, body]) => ({ id, date, title, body }));

// 試作版では、ログイン状態とお気に入りをこのブラウザにだけ保存する
function load(key, fallback) {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
}
function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
}
let loggedIn = load("proto-login", false);
let favorites = load("proto-favorites", []);
let pendingFavorite = null;

const view = document.getElementById("view");
const dialog = document.getElementById("loginDialog");
const authButton = document.getElementById("authButton");

const escapeHtml = (text) => text.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (category) => categories.find(([name]) => name === category)[1];

const shopList = (items) => `<ul class="list">${items.map((s) => `
  <li><a href="#shop/${s.id}"><span class="thumb" aria-hidden="true">${icon(s.category)}</span>
  <span><strong>${s.name}</strong><span class="sub">${s.category}・${s.area}</span></span></a></li>`).join("")}</ul>`;

const newsList = (items) => `<ul class="list">${items.map((n) => `
  <li><a href="#news/${n.id}"><span><span class="sub">${n.date}</span>${n.title}</span></a></li>`).join("")}</ul>`;

const searchForm = (word = "") => `
  <form class="search" role="search">
    <input type="search" name="q" value="${escapeHtml(word)}" placeholder="お店・施設の名前で検索" aria-label="お店・施設の名前">
    <button class="primary">検索</button>
  </form>`;

const options = (values, selected) => ["", ...values].map((v) =>
  `<option value="${v}"${v === selected ? " selected" : ""}>${v || "すべて"}</option>`).join("");

const searchHash = (q, category, area) => "#search?" + new URLSearchParams({ q, category, area });

const pages = {
  home: () => `
    ${searchForm()}
    <div class="categories">${categories.map(([name, mark]) =>
      `<a href="${searchHash("", name, "")}"><span aria-hidden="true">${mark}</span>${name}</a>`).join("")}</div>
    <div class="columns"><section>
    <div class="head"><h2>お知らせ</h2><a href="#news">もっと見る</a></div>
    ${newsList(news.slice(0, 3))}
    </section><section>
    <div class="head"><h2>新着情報</h2><a href="#search">もっと見る</a></div>
    ${shopList(shops.slice(0, 3))}
    </section></div>`,

  search: (_, params) => {
    const q = params.get("q") ?? "";
    const category = params.get("category") ?? "";
    const area = params.get("area") ?? "";
    const found = shops.filter((s) =>
      s.name.includes(q.trim()) && (!category || s.category === category) && (!area || s.area === area));
    return `<h1>お店・施設を探す</h1>
      ${searchForm(q)}
      <div class="filters">
        <label>ジャンル<select name="category">${options(categories.map(([n]) => n), category)}</select></label>
        <label>地域<select name="area">${options(areas, area)}</select></label>
      </div>
      <p>${found.length}件</p>
      ${found.length ? shopList(found) : "<p>見つかりませんでした。条件を変えてお試しください。</p>"}`;
  },

  shop: (id) => {
    const s = shops.find((item) => item.id === Number(id));
    if (!s) return pages.home();
    const on = loggedIn && favorites.includes(s.id);
    return `<button type="button" class="back">← 戻る</button>
      <div class="photo" role="img" aria-label="写真の代わりの絵">${icon(s.category)}</div>
      <h1>${s.name}</h1>
      <p class="sub">${s.category}・${s.area}</p>
      <button type="button" class="fav" data-id="${s.id}" aria-pressed="${on}">${on ? "♥ お気に入り登録済み" : "♡ お気に入りに登録"}</button>
      <dl>
        <dt>営業時間</dt><dd>${s.hours}</dd>
        <dt>定休日</dt><dd>${s.holiday}</dd>
        <dt>住所</dt><dd>奈良県桜井市${s.area}（サンプル）</dd>
        <dt>電話番号</dt><dd>0744-00-0000（サンプル）</dd>
        <dt>サービス内容</dt><dd>${s.service}</dd>
      </dl>
      <p class="sub">最終更新日：2026年${s.updated}</p>`;
  },

  news: (id) => {
    const n = news.find((item) => item.id === Number(id));
    return n
      ? `<button type="button" class="back">← 戻る</button><p class="sub">${n.date}</p><h1>${n.title}</h1><p>${n.body}</p>`
      : `<h1>お知らせ</h1>${newsList(news)}`;
  },

  favorites: () => {
    if (!loggedIn) return `<h1>お気に入り</h1><p>お気に入りを使うには、ログインが必要です。</p>
      <button type="button" class="primary" data-login>ログイン・会員登録</button>`;
    const items = shops.filter((s) => favorites.includes(s.id));
    return `<h1>お気に入り</h1>${items.length ? shopList(items) : "<p>まだ登録がありません。お店の画面で「お気に入りに登録」を押してください。</p>"}`;
  },
};

function render() {
  const [path, query] = location.hash.slice(1).split("?");
  const [name, id] = path.split("/");
  const page = Object.hasOwn(pages, name) ? name : "home";
  view.innerHTML = pages[page](id, new URLSearchParams(query));
  authButton.textContent = loggedIn ? "ログアウト" : "ログイン";
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.dataset.tab === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

function toggleFavorite(id) {
  favorites = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
  save("proto-favorites", favorites);
}

view.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = (name) => view.querySelector(`[name=${name}]`)?.value ?? "";
  location.hash = searchHash(value("q"), value("category"), value("area"));
});

view.addEventListener("change", (event) => {
  if (event.target.matches("select")) event.target.closest("main").querySelector("form").requestSubmit();
});

view.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.matches(".back")) history.back();
  if (button.matches("[data-login]")) dialog.showModal();
  if (button.matches(".fav")) {
    const id = Number(button.dataset.id);
    if (loggedIn) { toggleFavorite(id); render(); }
    else { pendingFavorite = id; dialog.showModal(); }
  }
});

authButton.addEventListener("click", () => {
  if (!loggedIn) return dialog.showModal();
  loggedIn = false;
  save("proto-login", false);
  render();
});

document.getElementById("loginOk").addEventListener("click", () => {
  loggedIn = true;
  save("proto-login", true);
  if (pendingFavorite !== null && !favorites.includes(pendingFavorite)) toggleFavorite(pendingFavorite);
  dialog.close();
  render();
});
document.getElementById("loginCancel").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => { pendingFavorite = null; });

window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
render();
