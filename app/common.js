// 一般向けと管理画面で共通の定義
const categories = [
  ["飲食店", "🍽️"], ["美容・理容", "✂️"], ["買い物", "🛍️"], ["公共施設", "🏛️"], ["その他", "📌"],
];
const areas = ["桜井北", "桜井西", "桜井東", "桜井南", "山間部"];
const BUCKET = "photos";
const MAX_PHOTOS = 5;

const config = window.APP_CONFIG ?? {};
const configured = Boolean(config.supabaseUrl && config.supabaseKey);

const escapeHtml = (text) => String(text).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const icon = (category) => categories.find(([name]) => name === category)?.[1] ?? "📌";
const formatDate = (value) => new Date(value).toLocaleDateString("ja-JP",
  { timeZone: "Asia/Tokyo", year: "numeric", month: "long", day: "numeric" });
const photoUrl = (client, path) => client.storage.from(BUCKET).getPublicUrl(path).data.publicUrl;
