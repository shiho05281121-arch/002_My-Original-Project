// ポートフォリオ版だけの、体験用のログインとお気に入り（本番では第2段階の機能）。
// 認証は行わず、状態はこのブラウザにだけ保存する。app/public.js の後に読み込む。
(() => {
const LOGIN = "portfolio-login";
const FAVORITES = "portfolio-favorites";
const read = (key, fallback) => {
  try { return JSON.parse(localStorage.getItem(key)) ?? fallback; } catch { return fallback; }
};
const write = (key, value) => {
  try { localStorage.setItem(key, JSON.stringify(value)); } catch {}
};
let loggedIn = read(LOGIN, false);
let favorites = read(FAVORITES, []);
let pendingFavorite = null;

const authButton = document.getElementById("authButton");
const dialog = document.getElementById("loginDialog");

const showShop = pages.shop;
pages.shop = (id) => {
  const html = showShop(id);
  const shop = shops.find((s) => s.id === Number(id));
  if (!shop) return html;
  const on = loggedIn && favorites.includes(shop.id);
  return html.replace("<dl>", `<button type="button" class="fav" data-id="${shop.id}" aria-pressed="${on}">${on ? "♥ お気に入り登録済み" : "♡ お気に入りに登録"}</button>\n      <dl>`);
};

pages.favorites = () => {
  if (!loggedIn) return `<h1>お気に入り</h1><p>お気に入りを使うには、ログインが必要です。</p>
    <button type="button" class="primary" data-login>ログイン</button>`;
  const items = shops.filter((s) => favorites.includes(s.id));
  return `<h1>お気に入り</h1>${items.length ? shopList(items) : "<p>まだ登録がありません。お店の画面で「お気に入りに登録」を押してください。</p>"}`;
};

// 読み込み中は描き直さない
let ready = false;
const draw = render;
render = () => {
  ready = true;
  draw();
};
const refresh = () => {
  authButton.textContent = loggedIn ? "ログアウト" : "ログイン";
  if (ready) render();
};

function setLoggedIn(value) {
  loggedIn = value;
  write(LOGIN, value);
  refresh();
}

function toggleFavorite(id) {
  favorites = favorites.includes(id) ? favorites.filter((x) => x !== id) : [...favorites, id];
  write(FAVORITES, favorites);
}

view.addEventListener("click", (event) => {
  if (event.target.closest("[data-login]")) dialog.showModal();
  const button = event.target.closest(".fav");
  if (!button) return;
  const id = Number(button.dataset.id);
  if (loggedIn) { toggleFavorite(id); render(); }
  else { pendingFavorite = id; dialog.showModal(); }
});

authButton.addEventListener("click", () => {
  if (loggedIn) setLoggedIn(false);
  else dialog.showModal();
});

document.getElementById("loginOk").addEventListener("click", () => {
  if (pendingFavorite !== null && !favorites.includes(pendingFavorite)) toggleFavorite(pendingFavorite);
  dialog.close();
  setLoggedIn(true);
});
document.getElementById("loginCancel").addEventListener("click", () => dialog.close());
dialog.addEventListener("close", () => { pendingFavorite = null; });

refresh();
})();
