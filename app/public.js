// 一般向けの画面。ログインは使わず、情報の閲覧だけを行う
const view = document.getElementById("view");
const db = configured ? supabase.createClient(config.supabaseUrl, config.supabaseKey,
  { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } }) : null;
let shops = [];
let news = [];
let moved = false; // アプリ内で画面を移動したか

const photo = (src, alt) => `<img src="${escapeHtml(src)}" alt="${escapeHtml(alt)}" loading="lazy">`;

const shopList = (items) => `<ul class="list">${items.map((s) => `
  <li><a href="#shop/${s.id}"><span class="thumb" aria-hidden="true">${s.photos.length ? photo(photoUrl(db, s.photos[0]), "") : icon(s.category)}</span>
  <span><strong>${escapeHtml(s.name)}</strong><span class="sub">${s.category}・${s.area}</span></span></a></li>`).join("")}</ul>`;

const newsTitle = (n) => isEnded(n)
  ? `<span class="label">掲載終了</span> <s>${escapeHtml(n.title)}</s>`
  : escapeHtml(n.title);

// 掲載開始日の前のものは出さず、掲載日の新しい順に並べる
const visibleNews = () => news.filter((n) => !isScheduled(n))
  .sort((a, b) => Date.parse(newsDate(b)) - Date.parse(newsDate(a)));
const activeNews = () => visibleNews().filter((n) => !isEnded(n));
const currentNews = (items) => items.length ? newsList(items) : "<p>掲載中のお知らせはありません。</p>";

const newsList = (items) => `<ul class="list">${items.map((n) => `
  <li${isEnded(n) ? ' class="ended"' : ""}><a href="#news/${n.id}"><span><span class="sub">${formatDate(newsDate(n))}</span>${newsTitle(n)}</span></a></li>`).join("")}</ul>`;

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
    return `<button type="button" class="back">← 戻る</button>
      ${s.photos.length
        ? `<div class="photos">${s.photos.map((path, i) => photo(photoUrl(db, path), `${s.name}の写真${i + 1}`)).join("")}</div>`
        : `<div class="photo">写真は準備中です</div>`}
      <h1>${escapeHtml(s.name)}</h1>
      <p class="sub">${s.category}・${s.area}</p>
      <dl>
        <dt>営業時間</dt><dd>${escapeHtml(s.hours)}</dd>
        <dt>定休日</dt><dd>${escapeHtml(s.holiday)}</dd>
        <dt>住所</dt><dd>${escapeHtml(s.address)}</dd>
        <dt>電話番号</dt><dd><a href="tel:${escapeHtml(s.phone.replace(/[^0-9+]/g, ""))}">${escapeHtml(s.phone)}</a></dd>
        <dt>サービス内容</dt><dd>${escapeHtml(s.service)}</dd>
      </dl>
      <p class="sub">更新日：${formatDate(s.updated_at)}</p>`;
  },

  news: (id) => {
    const all = visibleNews();
    const n = all.find((item) => item.id === Number(id));
    return n
      ? `<button type="button" class="back">← 戻る</button><p class="sub">${formatDate(newsDate(n))}</p><h1>${newsTitle(n)}</h1><p class="body">${escapeHtml(n.body)}</p>`
      : `<h1>お知らせ</h1>${currentNews(activeNews())}
        ${all.some(isEnded) ? `<h2 class="past">掲載終了のお知らせ</h2>${newsList(all.filter(isEnded))}` : ""}`;
  },

};

function render() {
  const [path, query] = location.hash.slice(1).split("?");
  const [name, id] = path.split("/");
  const page = Object.hasOwn(pages, name) ? name : "home";
  view.innerHTML = pages[page](id, new URLSearchParams(query));
  document.querySelectorAll("nav a").forEach((a) => {
    if (a.dataset.tab === page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
}

view.addEventListener("submit", (event) => {
  event.preventDefault();
  const value = (name) => view.querySelector(`[name=${name}]`)?.value ?? "";
  location.hash = searchHash(value("q"), value("category"), value("area"));
});

view.addEventListener("change", (event) => {
  if (event.target.matches("select")) view.querySelector("form").requestSubmit();
});

view.addEventListener("click", (event) => {
  if (event.target.closest(".back")) {
    // 直接開いた画面では、アプリの外に出ないようにホームへ移る
    if (moved) history.back();
    else location.hash = "#home";
  }
  if (event.target.closest("[data-retry]")) start();
});

async function start() {
  if (!db) {
    view.innerHTML = "<h1>準備中です</h1><p>接続先が設定されていません（docs/setup.md）。</p>";
    return;
  }
  view.innerHTML = "<p>読み込んでいます…</p>";
  const [shopResult, newsResult] = await Promise.all([
    db.from("shops").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }),
    db.from("news").select("*").order("created_at", { ascending: false }).order("id", { ascending: false }),
  ]);
  if (shopResult.error || newsResult.error) {
    view.innerHTML = `<p>情報を読み込めませんでした。通信の状態を確認してください。</p><button type="button" class="primary" data-retry>もう一度読み込む</button>`;
    return;
  }
  shops = shopResult.data;
  news = newsResult.data;
  window.addEventListener("hashchange", onMove);
  render();
}

function onMove() { moved = true; render(); window.scrollTo(0, 0); }

start();
