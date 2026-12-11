import type { Banner, Banners, Config, Lang, Product, Raw } from "./types";

/** "a, b" или ["a","b"] -> ["a","b"] */
export const list = (v: unknown): string[] =>
  (Array.isArray(v) ? v.map(String) : String(v ?? "").split(/[,\n]/)).map((s) => s.trim()).filter(Boolean);

/** Значение поля на нужном языке: title_pl, иначе title, иначе любой другой язык. */
export function pick(raw: Raw, name: string, lang: Lang): unknown {
  for (const k of [`${name}_${lang}`, name, `${name}_ru`, `${name}_en`, `${name}_pl`]) {
    const v = raw[k];
    if (v !== undefined && v !== null && v !== "") return v;
  }
  return "";
}
export const text = (raw: Raw, name: string, lang: Lang) => {
  const v = pick(raw, name, lang);
  return Array.isArray(v) ? v.join(", ") : String(v);
};
export const items = (raw: Raw, name: string, lang: Lang) => list(pick(raw, name, lang));

const num = (v: unknown) => Number(String(v ?? "").replace(/\s/g, "").replace(",", ".")) || 0;
// пусто = да; "нет / false / no / nie / 0" = нет
const yes = (v: unknown) =>
  v === undefined || v === "" || !["0", "false", "нет", "no", "nie"].includes(String(v).trim().toLowerCase());

const key = (raw: Raw, f: string) =>
  String(raw[f] || raw[f + "_ru"] || raw[f + "_en"] || raw[f + "_pl"] || "").trim();

// "Men" / "мужское" / "M" -> men; "Women" / "женское" / "Ж" -> women
function gender(v: unknown): string {
  const s = String(v ?? "").trim().toLowerCase();
  if (!s) return "";
  if (/^(w|women|female|ж|жен|женское|damskie|k)/.test(s)) return "women";
  if (/^(m|men|male|м|муж|мужское|męskie)/.test(s)) return "men";
  return "unisex";
}

export function normalize(raw: Raw, i: number): Product {
  return {
    raw,
    id: String(raw.id || i + 1),
    price: num(raw.price),
    oldPrice: num(raw.old_price),
    photos: list(raw.photos),
    inStock: raw.in_stock === false ? false : yes(raw.in_stock),
    category: key(raw, "category"),
    subcategory: key(raw, "subcategory"),
    gender: gender(raw.gender ?? raw["пол"]),
  };
}

/** CSV из Google Таблицы -> массив строк-объектов (заголовки в нижнем регистре). */
export function parseCSV(csv: string): Raw[] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  for (let i = 0; i < csv.length; i++) {
    const c = csv[i];
    if (quoted) {
      if (c === '"' && csv[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"') quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && csv[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) { row.push(cell); rows.push(row); }
  const head = (rows.shift() ?? []).map((h) => h.trim().toLowerCase());
  return rows
    .filter((r) => r.some((c) => c.trim()))
    .map((r) => Object.fromEntries(head.map((h, i) => [h, r[i] ?? ""])));
}

const getJSON = (url: string) => fetch(url, { cache: "no-store" }).then((r) => {
  if (!r.ok) throw new Error(`${url}: ${r.status}`);
  return r.json();
});

/** Файлы лежат рядом с сайтом (папка public), поэтому пути относительные. */
export async function loadShop(): Promise<{ cfg: Config; products: Product[] }> {
  const cfg: Config = await getJSON("config.json");
  let raw: Raw[] = [];
  if (cfg.sheet_csv_url) {
    try {
      const r = await fetch(cfg.sheet_csv_url, { cache: "no-store" });
      const rows = r.ok ? parseCSV(await r.text()) : [];
      if (rows.some((x) => x.title)) raw = rows; // вместо таблицы может прийти страница ошибки Google
    } catch { /* Google не ответил — ниже возьмём запасной список */ }
  }
  // запасной список вещей, если таблица не подключена или недоступна
  if (!raw.length) raw = await getJSON("products.json");
  const products = raw
    .map(normalize)
    .filter((p) => ["title", "title_ru", "title_en", "title_pl"].some((k) => p.raw[k]));
  return { cfg, products };
}

export async function loadBanners(): Promise<Banners> {
  try {
    const b = await getJSON("banners.json");
    return { strip: b.strip ?? [], slides: b.slides ?? [] };
  } catch {
    return { strip: [], slides: [] }; // баннеров может и не быть
  }
}

/** Баннер показывается между from и until (оба необязательны). */
export const isActive = (x: Banner, now = Date.now()) =>
  (!x.from || Date.parse(x.from) <= now) && (!x.until || Date.parse(x.until) > now);

/** images/x.jpg -> images/thumbs/x.jpg (маленькое превью для сетки). */
export const thumb = (u: string, cfg: Config) =>
  cfg.thumbs && /^images\/[^/]+$/.test(u) ? u.replace("images/", "images/thumbs/") : u;
