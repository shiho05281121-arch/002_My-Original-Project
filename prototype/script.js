// 試作版では、ログイン状態とお気に入りをこのブラウザにだけ保存する
let shops = load("proto-shops-v2", defaultShops);
let news = load("proto-news-v2", defaultNews);
let loggedIn = load("proto-login", false);
let favorites = load("proto-favorites", []);
let pendingFavorite = null;

const view = document.getElementById("view");
const dialog = document.getElementById("loginDialog");
const authButton = document.getElementById("authButton");

const shopList = (items) => `<ul class="list">${items.map((s) => `
  <li><a href="#shop/${s.id}"><span class="thumb" aria-hidden="true">${icon(s.category)}</span>
  <span><strong>${escapeHtml(s.name)}</strong><span class="sub">${s.category}・${s.area}</span></span></a></li>`).join("")}</ul>`;

const newsTitle = (n) => n.ended
  ? `<span class="label">掲載終了</span> <s>${escapeHtml(n.title)}</s>`
  : escapeHtml(n.title);

const activeNews = () => news.filter((n) => !n.ended);
const currentNews = (items) => items.length ? newsList(items) : "<p>掲載中のお知らせはありません。</p>";

const newsList = (items) => `<ul class="list">${items.map((n) => `
  <li${n.ended ? ' class="ended"' : ""}><a href="#news/${n.id}"><span><span class="sub">${escapeHtml(n.date)}</span>${newsTitle(n)}</span></a></li>`).join("")}</ul>`;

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
    ${currentNews(activeNews().slice(0, 3))}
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
      <h1>${escapeHtml(s.name)}</h1>
      <p class="sub">${s.category}・${s.area}</p>
      <button type="button" class="fav" data-id="${s.id}" aria-pressed="${on}">${on ? "♥ お気に入り登録済み" : "♡ お気に入りに登録"}</button>
      <dl>
        <dt>営業時間</dt><dd>${escapeHtml(s.hours)}</dd>
        <dt>定休日</dt><dd>${escapeHtml(s.holiday)}</dd>
        <dt>住所</dt><dd>奈良県桜井市（サンプル）</dd>
        <dt>電話番号</dt><dd>0744-00-0000（サンプル）</dd>
        <dt>サービス内容</dt><dd>${escapeHtml(s.service)}</dd>
      </dl>
      <p class="sub">最終更新日：2026年${s.updated}</p>`;
  },

  news: (id) => {
    const n = news.find((item) => item.id === Number(id));
    return n
      ? `<button type="button" class="back">← 戻る</button><p class="sub">${escapeHtml(n.date)}</p><h1>${newsTitle(n)}</h1><p class="body">${escapeHtml(n.body)}</p>`
      : `<h1>お知らせ</h1>${currentNews(activeNews())}
        ${news.some((x) => x.ended) ? `<h2 class="past">掲載終了のお知らせ</h2>${newsList(news.filter((x) => x.ended))}` : ""}`;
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

// 別のタブの管理画面で変更した内容を反映する
window.addEventListener("storage", () => {
  shops = load("proto-shops-v2", defaultShops);
  news = load("proto-news-v2", defaultNews);
  render();
});
window.addEventListener("hashchange", () => { render(); window.scrollTo(0, 0); });
render();
