// ポートフォリオ版の接続先。Supabase の代わりに、このブラウザの中に保存する。
// app/ の画面のコードはそのまま使う。実際の認証やアクセス制限は行わない。
(() => {
const KEY = "portfolio-v1";
const SESSION = "portfolio-session";
window.APP_CONFIG = { supabaseUrl: "demo", supabaseKey: "demo" };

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


// 日付の表示に使う形に直す
const toIso = (text) => {
  const [, month, day] = text.match(/(\d+)月(\d+)日/);
  return `2026-${month.padStart(2, "0")}-${day.padStart(2, "0")}T12:00:00+09:00`;
};

function initial() {
  const files = {};
  const shops = defaultShops.map(({ updated, photos, ...shop }) => ({
    ...shop, created_at: toIso(updated), updated_at: toIso(updated),
    photos: photos.map((url, i) => { files[`sample-${shop.id}-${i}`] = url; return `sample-${shop.id}-${i}`; }),
  }));
  const news = defaultNews.map(({ date, ...item }) => ({ ...item, created_at: toIso(date) }));
  return { shops, news, files };
}

function read(storage, key) {
  try { return JSON.parse(storage.getItem(key)); } catch { return null; }
}
const state = () => read(localStorage, KEY) ?? initial();
function store(next) {
  try { localStorage.setItem(KEY, JSON.stringify(next)); return true; } catch {
    alert("デモの保存容量がいっぱいです。写真を減らすか、「最初の状態に戻す」を押してください。");
    return false;
  }
}
const session = () => read(sessionStorage, SESSION);
const setSession = (value) => {
  try {
    if (value) sessionStorage.setItem(SESSION, JSON.stringify(value));
    else sessionStorage.removeItem(SESSION);
  } catch {}
};
const isAdmin = () => session()?.aal === "aal2";

const ok = (data) => ({ data, error: null });
const failed = () => ({ data: null, error: { message: "demo" } });
const toDataUrl = (blob) => new Promise((resolve, reject) => {
  const reader = new FileReader();
  reader.onload = () => resolve(reader.result);
  reader.onerror = reject;
  reader.readAsDataURL(blob);
});

function from(table) {
  let operation = "select", payload, filter, mode;
  const run = () => {
    const current = state();
    let rows = current[table];
    if (filter) rows = rows.filter((row) => row[filter[0]] === filter[1]);
    if (operation !== "select") {
      if (!isAdmin()) return failed();
      const now = new Date().toISOString();
      if (operation === "insert") {
        const row = { id: Math.max(0, ...current[table].map((r) => r.id)) + 1, ...(table === "news" ? { ended: false } : {}), ...payload, created_at: now, updated_at: now };
        current[table].push(row);
        rows = [row];
      }
      if (operation === "update") rows.forEach((row) => Object.assign(row, payload, { updated_at: now }));
      if (operation === "delete") current[table] = current[table].filter((row) => !rows.includes(row));
      if (!store(current)) return failed();
    }
    if (mode === "single") return rows.length === 1 ? ok(rows[0]) : failed();
    if (mode === "maybe") return ok(rows[0] ?? null);
    return ok([...rows].sort((a, b) => b.created_at.localeCompare(a.created_at) || b.id - a.id));
  };
  const query = {
    select: () => query, order: () => query,
    eq: (key, value) => { filter = [key, value]; return query; },
    single: () => { mode = "single"; return query; },
    maybeSingle: () => { mode = "maybe"; return query; },
    insert: (value) => { operation = "insert"; payload = value; return query; },
    update: (value) => { operation = "update"; payload = value; return query; },
    delete: () => { operation = "delete"; return query; },
    then: (resolve, reject) => Promise.resolve(run()).then(resolve, reject),
  };
  return query;
}

const bucket = {
  async upload(path, blob) {
    if (!isAdmin()) return failed();
    const url = await toDataUrl(blob);
    const current = state();
    current.files[path] = url;
    return store(current) ? ok({ path }) : failed();
  },
  async remove(paths) {
    const current = state();
    for (const path of paths) delete current.files[path];
    return store(current) ? ok([]) : failed();
  },
  getPublicUrl: (path) => ({ data: { publicUrl: state().files[path] ?? "" } }),
};

const auth = {
  getSession: async () => ok({ session: session() }),
  signInWithPassword: async () => { setSession({ aal: "aal1" }); return ok({}); },
  signOut: async () => { setSession(null); return ok({}); },
  mfa: {
    getAuthenticatorAssuranceLevel: async () => ok({ currentLevel: session()?.aal ?? null }),
    listFactors: async () => { const factor = { id: "demo", status: "verified" }; return ok({ all: [factor], totp: [factor] }); },
    challengeAndVerify: async ({ code }) => {
      if (code !== "123456") return failed();
      setSession({ aal: "aal2" });
      return ok({});
    },
  },
};

window.supabase = {
  createClient: () => ({ from, auth, rpc: async () => ok(isAdmin()), storage: { from: () => bucket } }),
};

// 体験しやすいように、ログイン欄を見本の値で埋める
new MutationObserver(() => {
  const email = document.querySelector('[data-form="login"] [name="email"]');
  if (email && !email.value) {
    email.value = "demo@example.com";
    document.querySelector('[data-form="login"] [name="password"]').value = "demo-password";
  }
}).observe(document.documentElement, { childList: true, subtree: true });

// 下に固定した注意書きの高さを CSS に伝える
const notice = document.querySelector(".notice");
if (notice) new ResizeObserver(() =>
  document.documentElement.style.setProperty("--notice-h", `${notice.offsetHeight}px`)).observe(notice);

document.addEventListener("click", (event) => {
  if (!event.target.closest("[data-demo-reset]")) return;
  if (!confirm("登録・編集・削除した内容を取り消して、最初のサンプルに戻します。よろしいですか？")) return;
  try { [KEY, "portfolio-login", "portfolio-favorites"].forEach((key) => localStorage.removeItem(key)); } catch {}
  location.reload();
});
})();
