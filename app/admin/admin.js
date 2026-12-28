// 管理画面。権限の確認はサーバー側（supabase/schema.sql）で行い、画面はそれに合わせて表示する
const view = document.getElementById("view");
const nav = document.querySelector("nav");
const logoutButton = document.getElementById("logout");
const message = document.getElementById("message");

// ログイン状態はタブを閉じるまで（共用の端末に残さない）
const db = configured ? supabase.createClient(config.supabaseUrl, config.supabaseKey,
  { auth: { storage: window.sessionStorage, detectSessionInUrl: false } }) : null;

let signedIn = false;      // 認証アプリの確認まで終えた有効な管理者
let enrollment = null;     // 設定中の認証アプリ
let factorId = null;       // 確認コードを入力する対象
let draftPhotos = [];      // 編集中の写真 { path } または { blob, url }
let renderCount = 0;
let nextMessage = "";
const noSearch = () => ({ word: "", keyword: "", categories: [], areas: [] });
let search = noSearch();   // 検索画面の条件。編集や削除の後も残す

function notify(text, isError = false) {
  message.textContent = text;
  message.classList.toggle("error", isError);
  if (text) window.scrollTo(0, 0);
}

// サーバーからの結果を受け取り、失敗は例外にする
async function call(request) {
  const { data, error } = await request;
  if (error) throw error;
  return data;
}

const field = (label, name, value = "", max = 100, extra = "") =>
  `<label>${label}<input name="${name}" value="${escapeHtml(value)}" maxlength="${max}" required ${extra}></label>`;
const select = (label, name, values, selected) =>
  `<label>${label}<select name="${name}" required><option value="">選んでください</option>${values.map((v) =>
    `<option${v === selected ? " selected" : ""}>${v}</option>`).join("")}</select></label>`;
const rows = (items, type, title, sub) => items.length ? `<ul class="rows">${items.map((item) => `
  <li><span><strong>${isEnded(item) ? `<s>${escapeHtml(title(item))}</s>` : escapeHtml(title(item))}</strong><small>${escapeHtml(sub(item))}</small></span>
  <a class="button" href="#${type}/${item.id}">編集</a>
  ${type === "news" && (isEnded(item) || !isScheduled(item)) ? `<button type="button" data-end="${item.id}" data-ended="${isEnded(item)}" data-expired="${isExpired(item)}">${isEnded(item) ? "掲載に戻す" : "掲載終了にする"}</button>` : ""}
  <button type="button" class="danger" data-delete="${type}" data-id="${item.id}" data-title="${escapeHtml(title(item))}">削除</button></li>`).join("")}</ul>`
  : "<p>まだ登録がありません。</p>";
const checks = (legend, name, values, selected) =>
  `<fieldset class="checks"><legend>${legend}（複数選べます）</legend>${values.map((v) =>
    `<label><input type="checkbox" name="${name}" value="${v}"${selected.includes(v) ? " checked" : ""}>${v}</label>`).join("")}</fieldset>`;
// 全角と半角、大文字と小文字の違いを区別せずに比べる
const normalize = (text) => String(text).normalize("NFKC").toLowerCase();
const shopRows = (items) => rows(items, "shops", (s) => s.name, (s) => `${s.category}・${s.area}　更新日：${formatDate(s.updated_at)}`);
const dateField = (label, name, value) =>
  `<label>${label}<input type="date" name="${name}" value="${escapeHtml(value ?? "")}" max="9999-12-31"></label>`;
function newsStatus(n) {
  if (isEnded(n)) return `掲載終了（掲載日：${formatDate(newsDate(n))}）`;
  const until = n.end_on ? `　${formatDate(n.end_on)}に掲載終了` : "";
  return isScheduled(n)
    ? `掲載予定：${formatDate(n.start_on)}から${until}`
    : `掲載中（掲載日：${formatDate(newsDate(n))}）${until}`;
}
const formEnd = (type) => `<div class="actions"><button class="primary">保存する</button><a class="button" href="#${type}">キャンセル</a></div>`;
const fileButton = (label, attribute) =>
  `<label class="button file">${label}<input type="file" accept="image/jpeg,image/png" ${attribute}></label>`;

const list = (table) => call(db.from(table).select("*")
  .order("created_at", { ascending: false }).order("id", { ascending: false }));
const one = (table, id) => call(db.from(table).select("*").eq("id", Number(id)).maybeSingle());

const pages = {
  top: async () => {
    const [shops, news] = await Promise.all([list("shops"), list("news")]);
    return `<h1>管理トップ</h1>
      <div class="tiles">
        <div class="card">お店・施設<strong>${shops.length}件</strong><a class="button" href="#shops">一覧を開く</a></div>
        <div class="card">お知らせ<strong>${news.length}件</strong><a class="button" href="#news">一覧を開く</a></div>
      </div>
      <a class="button" href="../index.html" target="_blank" rel="noopener">一般向けの画面を見る</a>`;
  },

  shops: async (id) => {
    if (!id) return `<h1>お店・施設の管理</h1><a class="button primary" href="#shops/new">＋ 新しく登録</a>
      ${shopRows(await list("shops"))}`;
    const s = id === "new" ? { photos: [] } : await one("shops", id);
    if (!s) return "<p>この情報は削除されています。</p><a class=\"button\" href=\"#shops\">一覧へ</a>";
    draftPhotos = s.photos.map((path) => ({ path }));
    return `<h1>${id === "new" ? "お店・施設の登録" : "お店・施設の編集"}</h1>
      <form class="card" data-form="shops" data-id="${s.id ?? ""}" data-photos="${escapeHtml(JSON.stringify(s.photos))}">
        ${field("名前", "name", s.name)}
        ${select("ジャンル", "category", categories.map(([n]) => n), s.category)}
        ${select("地域", "area", areas, s.area)}
        ${field("営業時間", "hours", s.hours)}
        ${field("定休日", "holiday", s.holiday)}
        ${field("住所", "address", s.address, 200)}
        ${field("電話番号", "phone", s.phone, 50, 'type="tel"')}
        ${field("サービス内容", "service", s.service, 500)}
        <div id="photos">${photoEditor()}</div>
        ${formEnd("shops")}
      </form>`;
  },

  // キーワードは空白で区切ると、すべての語を含むものに絞る。
  // 同じ項目で複数選んだものは「どれか」、項目どうしは「すべて」に当てはまるものを表示する
  search: async () => {
    const { word, keyword, categories: genres, areas: places } = search;
    const words = normalize(keyword).split(/\s+/).filter(Boolean);
    const matches = (s) => {
      const texts = [s.name, s.category, s.area, s.hours, s.holiday, s.address, s.phone, s.service].map(normalize);
      return words.every((w) => texts.some((text) => text.includes(w)));
    };
    const found = (await list("shops")).filter((s) => normalize(s.name).includes(normalize(word)) && matches(s)
      && (!genres.length || genres.includes(s.category)) && (!places.length || places.includes(s.area)));
    return `<h1>お店・施設の検索</h1>
      <form class="card" data-form="search">
        <label>キーワード（サービス内容、住所、定休日なども対象）<input type="search" name="keyword" value="${escapeHtml(keyword)}" maxlength="100" placeholder="例：パン　水曜"></label>
        <label>お店・施設の名前<input type="search" name="word" value="${escapeHtml(word)}" maxlength="100"></label>
        ${checks("ジャンル", "category", categories.map(([n]) => n), genres)}
        ${checks("地域", "area", areas, places)}
        <div class="actions"><button class="primary">検索</button><button type="button" data-clear>条件を消す</button></div>
      </form>
      <p>${found.length}件</p>
      ${found.length ? shopRows(found) : "<p>当てはまるお店・施設はありません。</p>"}`;
  },

  news: async (id) => {
    if (!id) return `<h1>お知らせの管理</h1><a class="button primary" href="#news/new">＋ 新しく登録</a>
      ${rows(await list("news"), "news", (n) => n.title, newsStatus)}`;
    const n = id === "new" ? {} : await one("news", id);
    if (!n) return "<p>このお知らせは削除されています。</p><a class=\"button\" href=\"#news\">一覧へ</a>";
    return `<h1>${id === "new" ? "お知らせの登録" : "お知らせの編集"}</h1>
      <form class="card" data-form="news" data-id="${n.id ?? ""}">
        ${field("タイトル", "title", n.title)}
        <label>本文<textarea name="body" rows="5" maxlength="1000" required>${escapeHtml(n.body ?? "")}</textarea></label>
        ${dateField("掲載開始日（空欄は、保存するとすぐに掲載）", "start_on", n.start_on)}
        ${dateField("掲載終了日（この日に掲載終了。空欄は終了しない）", "end_on", n.end_on)}
        ${formEnd("news")}
      </form>`;
  },
};

function photoEditor() {
  return `<fieldset><legend>写真（${draftPhotos.length}／${MAX_PHOTOS}枚）</legend>
    <p>お店の許可をいただいた写真を登録してください。人物が写る場合は、掲載の許可を確認してください。</p>
    <ul class="photo-list">${draftPhotos.map((p, i) => `
      <li><img src="${escapeHtml(p.url ?? photoUrl(db, p.path))}" alt="写真${i + 1}">
        ${fileButton("差し替え", `data-replace="${i}"`)}
        <button type="button" class="danger" data-remove="${i}">削除</button></li>`).join("")}</ul>
    ${draftPhotos.length < MAX_PHOTOS ? fileButton("＋ 写真を追加", "multiple data-add") : `<p>写真は${MAX_PHOTOS}枚までです。</p>`}
  </fieldset>`;
}

function refreshPhotos(note = "", isError = false) {
  document.getElementById("photos").innerHTML = photoEditor();
  notify(note, isError);
}

// 長い辺を1600ピクセルまで縮小する。描き直すため、撮影場所などの付加情報は残らない
async function shrink(file) {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, 1600 / Math.max(image.width, image.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(image.width * scale);
  canvas.height = Math.round(image.height * scale);
  const context = canvas.getContext("2d");
  context.fillStyle = "#fff";
  context.fillRect(0, 0, canvas.width, canvas.height);
  context.drawImage(image, 0, 0, canvas.width, canvas.height);
  return new Promise((resolve, reject) =>
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("変換できません")), "image/jpeg", 0.85));
}

async function addPhotos(files, replaceAt) {
  const target = draftPhotos;
  let note = "";
  for (const file of files) {
    if (replaceAt === undefined && target.length >= MAX_PHOTOS) { note = `写真は${MAX_PHOTOS}枚までです。`; break; }
    if (!["image/jpeg", "image/png"].includes(file.type)) { note = "写真は JPEG か PNG を選んでください。"; continue; }
    try {
      const blob = await shrink(file);
      const item = { blob, url: URL.createObjectURL(blob) };
      if (replaceAt === undefined) target.push(item);
      else target[replaceAt] = item;
    } catch { note = "写真を読み込めませんでした。"; }
  }
  // 処理中に別の画面へ移った場合は何もしない
  if (target === draftPhotos && document.getElementById("photos")) refreshPhotos(note, Boolean(note));
}

const loginForm = () => `
  <form class="card login" data-form="login">
    <h1>管理者ログイン</h1>
    <label>メールアドレス<input name="email" type="email" autocomplete="username" required></label>
    <label>パスワード<input name="password" type="password" autocomplete="current-password" required></label>
    <button class="primary">次へ</button>
  </form>`;

const codeInput = `<label>確認コード（6桁）<input name="code" inputmode="numeric" autocomplete="one-time-code" pattern="[0-9]{6}" maxlength="6" required></label>`;

// ログインの段階に応じた画面を返す。完了していれば null
async function loginStep() {
  const { session } = await call(db.auth.getSession());
  if (!session) return loginForm();

  const level = await call(db.auth.mfa.getAuthenticatorAssuranceLevel());
  if (level.currentLevel !== "aal2") {
    const factors = await call(db.auth.mfa.listFactors());
    if (factors.totp.length) {
      factorId = factors.totp[0].id;
      return `<form class="card login" data-form="code"><h1>確認コードの入力</h1>
        <p>認証アプリに表示されている数字を入力してください。</p>${codeInput}
        <div class="actions"><button class="primary">ログイン</button><button type="button" data-cancel>戻る</button></div></form>`;
    }
    if (!enrollment) {
      // 設定の途中でやめたものが残っていれば消してから、作り直す
      for (const f of factors.all.filter((f) => f.status !== "verified")) {
        await call(db.auth.mfa.unenroll({ factorId: f.id }));
      }
      enrollment = await call(db.auth.mfa.enroll({ factorType: "totp", friendlyName: `admin-${Date.now()}` }));
    }
    factorId = enrollment.id;
    return `<form class="card login" data-form="code"><h1>認証アプリの設定（初回）</h1>
      <ol><li>スマートフォンに認証アプリを入れます</li><li>アプリで次の二次元コードを読み取ります</li><li>表示された6桁の数字を入力します</li></ol>
      <img class="qr" src="${escapeHtml(enrollment.totp.qr_code)}" alt="認証アプリで読み取る二次元コード">
      <p>読み取れない場合は、次の文字を入力してください。<br><span class="secret">${escapeHtml(enrollment.totp.secret)}</span></p>
      ${codeInput}
      <div class="actions"><button class="primary">設定してログイン</button><button type="button" data-cancel>戻る</button></div></form>`;
  }

  if (!await call(db.rpc("is_admin"))) {
    await signOut();
    notify("このアカウントは利用できません。", true);
    return loginForm();
  }
  return null;
}

async function render() {
  const current = ++renderCount;
  if (!db) { view.innerHTML = "<p>接続先が設定されていません（docs/setup.md）。</p>"; return; }
  notify(nextMessage);
  nextMessage = "";
  try {
    const step = await loginStep();
    const [name, id] = location.hash.slice(1).split("/");
    const page = Object.hasOwn(pages, name) ? name : "top";
    const html = step ?? await pages[page](id);
    if (current !== renderCount) return;
    signedIn = step === null;
    view.innerHTML = html;
    nav.hidden = logoutButton.hidden = !signedIn;
    nav.querySelectorAll("a").forEach((a) => {
      if (a.hash === "#" + page) a.setAttribute("aria-current", "page");
      else a.removeAttribute("aria-current");
    });
  } catch {
    if (current !== renderCount) return;
    view.innerHTML = `<p>読み込めませんでした。通信の状態を確認してください。</p><button type="button" data-retry>もう一度読み込む</button>`;
  }
}

async function signOut() {
  enrollment = null;
  draftPhotos = [];
  signedIn = false;
  search = noSearch();
  await db.auth.signOut({ scope: "local" });
}

// 操作に失敗したとき。停止されたアカウントはログアウトする
async function fail(text) {
  const { data: allowed, error } = await db.rpc("is_admin");
  if (!error && !allowed) {
    await signOut();
    await render();
    notify("このアカウントは利用できません。", true);
  } else {
    notify(text, true);
  }
}

function go(hash) {
  if (location.hash === hash) render();
  else location.hash = hash;
}

async function saveShop(values, form) {
  const uploaded = [];
  try {
    const photos = [];
    for (const item of draftPhotos) {
      if (item.path) { photos.push(item.path); continue; }
      const path = `${crypto.randomUUID()}.jpg`;
      await call(db.storage.from(BUCKET).upload(path, item.blob, { contentType: "image/jpeg", cacheControl: "3600" }));
      uploaded.push(path);
      photos.push(path);
    }
    const row = { ...values, photos };
    const id = Number(form.dataset.id);
    // single() により、権限がなく1件も変わらなかった場合も失敗になる
    await call((id ? db.from("shops").update(row).eq("id", id) : db.from("shops").insert(row)).select().single());
    const unused = JSON.parse(form.dataset.photos).filter((path) => !photos.includes(path));
    nextMessage = "保存しました。";
    if (unused.length) {
      const { error } = await db.storage.from(BUCKET).remove(unused);
      if (error) nextMessage = "保存しました。使わなくなった写真の削除に失敗しました。開発者に連絡してください。";
    }
    go("#shops");
  } catch (error) {
    if (uploaded.length) await db.storage.from(BUCKET).remove(uploaded);
    throw error;
  }
}

view.addEventListener("submit", async (event) => {
  event.preventDefault();
  const form = event.target;
  const type = form.dataset.form;
  if (type === "search") {
    const data = new FormData(form);
    search = { word: data.get("word").trim(), keyword: data.get("keyword").trim(), categories: data.getAll("category"), areas: data.getAll("area") };
    return render();
  }
  const values = Object.fromEntries([...new FormData(form)]
    .filter(([, v]) => typeof v === "string").map(([k, v]) => [k, k === "password" ? v : v.trim()]));
  const optional = ["start_on", "end_on"]; // お知らせの掲載期間は空欄でもよい
  if (Object.entries(values).some(([k, v]) => !v && !optional.includes(k))) return notify("空白だけの項目があります。入力してください。", true);
  if (type === "news") {
    for (const key of optional) values[key] ||= null;
    if (values.start_on && values.end_on && values.end_on <= values.start_on) {
      return notify("掲載終了日は、掲載開始日より後の日付にしてください。", true);
    }
  }
  const button = form.querySelector("button.primary");
  button.disabled = true;
  notify("");
  try {
    if (type === "login") {
      const { error } = await db.auth.signInWithPassword(values);
      if (error) return notify("メールアドレスかパスワードが違います。", true);
      await render();
    } else if (type === "code") {
      const { error } = await db.auth.mfa.challengeAndVerify({ factorId, code: values.code });
      if (error) return notify("確認コードが違います。", true);
      enrollment = null;
      go("#top");
      await render();
    } else if (type === "shops") {
      await saveShop(values, form);
    } else {
      const id = Number(form.dataset.id);
      await call((id ? db.from("news").update(values).eq("id", id) : db.from("news").insert(values)).select().single());
      nextMessage = "保存しました。";
      go("#news");
    }
  } catch {
    if (signedIn) await fail("保存できませんでした。通信の状態を確認して、もう一度お試しください。");
    else notify("ログインできませんでした。もう一度お試しください。", true);
  } finally {
    button.disabled = false;
  }
});

view.addEventListener("click", async (event) => {
  const button = event.target.closest("button");
  if (!button) return;
  if (button.matches("[data-retry]")) return render();
  if (button.matches("[data-clear]")) { search = noSearch(); return render(); }
  if (button.matches("[data-cancel]")) { await signOut(); return render(); }
  if (button.dataset.remove) {
    draftPhotos.splice(Number(button.dataset.remove), 1);
    return refreshPhotos("「保存する」を押すと反映されます。");
  }
  if (button.dataset.end) {
    button.disabled = true;
    const ended = button.dataset.ended !== "true";
    // 掲載終了日を過ぎたものを戻すときは、終了日を消す
    const changes = !ended && button.dataset.expired === "true" ? { ended, end_on: null } : { ended };
    try {
      await call(db.from("news").update(changes).eq("id", Number(button.dataset.end)).select().single());
      nextMessage = ended ? "掲載終了にしました。" : "掲載中に戻しました。";
      await render();
    } catch {
      button.disabled = false;
      await fail("変更できませんでした。");
    }
  }
  if (button.dataset.delete) {
    if (!confirm(`「${button.dataset.title}」を削除します。元に戻せません。よろしいですか？`)) return;
    button.disabled = true;
    const table = button.dataset.delete;
    try {
      const removed = await call(db.from(table).delete().eq("id", Number(button.dataset.id)).select().single());
      nextMessage = "削除しました。";
      if (removed.photos?.length) {
        const { error } = await db.storage.from(BUCKET).remove(removed.photos);
        if (error) nextMessage = "削除しました。写真の削除に失敗しました。開発者に連絡してください。";
      }
      await render();
    } catch {
      button.disabled = false;
      await fail("削除できませんでした。");
    }
  }
});

view.addEventListener("change", (event) => {
  const input = event.target;
  if (input.matches("[data-add]")) addPhotos([...input.files]);
  if (input.matches("[data-replace]")) addPhotos([...input.files], Number(input.dataset.replace));
});

logoutButton.addEventListener("click", async () => {
  await signOut();
  nav.hidden = logoutButton.hidden = true;
  go("#top");
  await render();
});
window.addEventListener("hashchange", render);
render();
