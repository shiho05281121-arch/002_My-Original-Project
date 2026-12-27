// 管理画面の試作版。ログインは体験用で、実際の認証は行わない
let shops = load("proto-shops-v2", defaultShops);
let news = load("proto-news-v2", defaultNews);
let signedIn = false;
try { signedIn = sessionStorage.getItem("proto-admin") === "1"; } catch {}

const view = document.getElementById("view");
const nav = document.querySelector("nav");
const logout = document.getElementById("logout");
const message = document.getElementById("message");
let nextMessage = "";

const today = () => `${new Date().getMonth() + 1}月${new Date().getDate()}日`;

const field = (label, name, value = "", extra = "required") =>
  `<label>${label}<input name="${name}" value="${escapeHtml(value)}" maxlength="100" ${extra}></label>`;
const select = (label, name, values, selected) =>
  `<label>${label}<select name="${name}">${values.map((v) =>
    `<option${v === selected ? " selected" : ""}>${v}</option>`).join("")}</select></label>`;
const rows = (items, type, title, sub) => `<ul class="rows">${items.map((item) => `
  <li><span><strong>${item.ended ? `<s>${escapeHtml(title(item))}</s>` : escapeHtml(title(item))}</strong><small>${escapeHtml(sub(item))}</small></span>
  <a class="button" href="#${type}/${item.id}">編集</a>
  ${type === "news" ? `<button type="button" data-end="${item.id}">${item.ended ? "掲載に戻す" : "掲載終了にする"}</button>` : ""}
  <button type="button" class="danger" data-delete="${type}" data-id="${item.id}">削除</button></li>`).join("")}</ul>`;
const formEnd = (type) => `<div class="actions"><button class="primary">保存する</button><a class="button" href="#${type}">キャンセル</a></div>`;

const pages = {
  login: () => `
    <form class="card login" data-form="login">
      <h1>管理者ログイン</h1>
      <p>試作版のため、入力済みのまま「ログイン」を押してください。</p>
      ${field("メールアドレス", "email", "admin@example.com", "readonly")}
      ${field("パスワード", "password", "sample-password", 'type="password" readonly')}
      ${field("管理者ID", "adminId", "sample-admin-id", 'type="password" readonly')}
      <button class="primary">ログイン</button>
    </form>`,

  top: () => `
    <h1>管理トップ</h1>
    <div class="tiles">
      <div class="card">お店・施設<strong>${shops.length}件</strong><a class="button" href="#shops">一覧を開く</a></div>
      <div class="card">お知らせ<strong>${news.length}件</strong><a class="button" href="#news">一覧を開く</a></div>
    </div>
    <div class="actions">
      <a class="button" href="../index.html" target="_blank">一般向けの画面を見る</a>
      <button type="button" data-reset>サンプルを最初の状態に戻す</button>
    </div>`,

  shops: (id) => {
    if (!id) return `<h1>お店・施設の管理</h1><a class="button primary" href="#shops/new">＋ 新しく登録</a>
      ${rows(shops, "shops", (s) => s.name, (s) => `${s.category}・${s.area}　最終更新日：${s.updated}`)}`;
    const s = id === "new" ? {} : shops.find((x) => x.id === Number(id));
    if (!s) return pages.shops();
    return `<h1>${id === "new" ? "お店・施設の登録" : "お店・施設の編集"}</h1>
      <form class="card" data-form="shops" data-id="${id}">
        ${field("名前", "name", s.name)}
        ${select("ジャンル", "category", categories.map(([n]) => n), s.category)}
        ${select("地域", "area", areas, s.area)}
        ${field("営業時間", "hours", s.hours)}
        ${field("定休日", "holiday", s.holiday)}
        ${field("サービス内容", "service", s.service)}
        <p>住所・電話番号・写真の登録は、試作版では省いています。</p>
        ${formEnd("shops")}
      </form>`;
  },

  news: (id) => {
    if (!id) return `<h1>お知らせの管理</h1><a class="button primary" href="#news/new">＋ 新しく登録</a>
      ${rows(news, "news", (n) => n.title, (n) => `${n.date}　${n.ended ? "掲載終了" : "掲載中"}`)}`;
    const n = id === "new" ? {} : news.find((x) => x.id === Number(id));
    if (!n) return pages.news();
    return `<h1>${id === "new" ? "お知らせの登録" : "お知らせの編集"}</h1>
      <form class="card" data-form="news" data-id="${id}">
        ${field("タイトル", "title", n.title)}
        <label>本文<textarea name="body" rows="5" maxlength="1000" required>${escapeHtml(n.body ?? "")}</textarea></label>
        ${formEnd("news")}
      </form>`;
  },
};

function render() {
  const [name, id] = location.hash.slice(1).split("/");
  const page = !signedIn ? "login" : Object.hasOwn(pages, name) && name !== "login" ? name : "top";
  view.innerHTML = pages[page](id);
  nav.hidden = logout.hidden = !signedIn;
  nav.querySelectorAll("a").forEach((a) => {
    if (a.hash === "#" + page) a.setAttribute("aria-current", "page");
    else a.removeAttribute("aria-current");
  });
  message.textContent = nextMessage;
  nextMessage = "";
  window.scrollTo(0, 0);
}

// 画面の移動先が今と同じときは、その場で描き直す
function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

function setSignedIn(value) {
  signedIn = value;
  try { sessionStorage.setItem("proto-admin", value ? "1" : "0"); } catch {}
}

view.addEventListener("submit", (event) => {
  event.preventDefault();
  const form = event.target;
  const type = form.dataset.form;
  if (type === "login") { setSignedIn(true); return go("#top"); }

  const values = Object.fromEntries([...new FormData(form)].map(([k, v]) => [k, v.trim()]));
  if (Object.values(values).some((v) => !v)) {
    message.textContent = "空白だけの項目があります。入力してください。";
    return window.scrollTo(0, 0);
  }
  const list = type === "shops" ? shops : news;
  const stamp = type === "shops" ? { updated: today() } : {};
  const old = list.find((x) => x.id === Number(form.dataset.id));
  if (old) Object.assign(old, values, stamp);
  else list.unshift({ id: Math.max(0, ...list.map((x) => x.id)) + 1, ...values, ...stamp, ...(type === "news" ? { date: today() } : {}) });
  save(`proto-${type}-v2`, list);
  nextMessage = "保存しました。";
  go("#" + type);
});

view.addEventListener("click", (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.dataset.end) {
    const item = news.find((x) => x.id === Number(button.dataset.end));
    if (!item) return;
    item.ended = !item.ended;
    save("proto-news-v2", news);
    nextMessage = item.ended ? "掲載終了にしました。" : "掲載中に戻しました。";
    render();
  }
  if (button.dataset.delete) {
    const type = button.dataset.delete;
    const id = Number(button.dataset.id);
    const list = type === "shops" ? shops : news;
    const item = list.find((x) => x.id === id);
    if (!item || !confirm(`「${item.name ?? item.title}」を削除します。よろしいですか？`)) return;
    const next = list.filter((x) => x.id !== id);
    if (type === "shops") shops = next; else news = next;
    save(`proto-${type}-v2`, next);
    nextMessage = "削除しました。";
    render();
  }
  if (button.matches("[data-reset]") && confirm("登録・編集・削除した内容を取り消して、最初のサンプルに戻します。よろしいですか？")) {
    shops = structuredClone(defaultShops);
    news = structuredClone(defaultNews);
    save("proto-shops-v2", shops);
    save("proto-news-v2", news);
    nextMessage = "最初の状態に戻しました。";
    render();
  }
});

logout.addEventListener("click", () => { setSignedIn(false); go(""); render(); });
window.addEventListener("hashchange", render);
render();
