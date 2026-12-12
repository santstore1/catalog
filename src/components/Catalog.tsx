"use client";

import { useTranslations } from "next-intl";
import { items, text, thumb } from "@/lib/data";
import type { Banner, Config, Lang, Product } from "@/lib/types";
import { hasPrice, money, onSale, PriceTag } from "./price";
import BannerSlides from "./Banners";
import Pager from "./Pager";
import Photo from "./Photo";
import { LETTERS, sizeSystem, toWomens } from "@/lib/sizes";

export const ALL = "__all";
const SORTS = ["new", "cheap", "exp", "sale"] as const;
type Sort = (typeof SORTS)[number];
export type Filters = {
  cats: string[]; // выбранные категории; пусто — все
  favs: boolean; // показать только избранное
  sub: string;
  q: string;
  sort: Sort;
  gender: "" | "men" | "women";
  page: number; // с 1
};
export const NO_FILTERS: Filters = { cats: [], favs: false, sub: ALL, q: "", sort: "new", gender: "", page: 1 };

type Props = {
  cfg: Config; lang: Lang; products: Product[]; banners: Banner[]; failed: boolean; loading: boolean;
  filters: Filters; setFilters: (f: Filters) => void; favs: string[]; onFav: (id: string) => void;
  onOpen: (id: string) => void; dm: (message: string) => void;
};

export default function Catalog({ cfg, lang, products, banners, failed, loading, filters: f, setFilters, favs, onFav, onOpen, dm }: Props) {
  const t = useTranslations();
  // любая смена фильтра возвращает на первую страницу
  const set = (patch: Partial<Filters>) => setFilters({ ...f, page: 1, ...patch });
  const favIds = favs.filter((id) => products.some((p) => p.id === id));
  const favsOn = f.favs && favIds.length > 0;

  // категории: ключ (русское название) -> название на текущем языке; порядок из config.json
  const names = new Map<string, string>();
  products.forEach((p) => { if (p.category && !names.has(p.category)) names.set(p.category, text(p.raw, "category", lang)); });
  const order = cfg.categories ?? [];
  const pos = (k: string) => (order.includes(k) ? order.indexOf(k) : 999);
  const cats = [...names].sort((a, b) => pos(a[0]) - pos(b[0]));

  // подкатегории — только если выбрана ровно одна категория и у её вещей они есть
  const subs = new Map<string, string>();
  if (!favsOn && f.cats.length === 1) products.forEach((p) => {
    if (p.category === f.cats[0] && p.subcategory && !subs.has(p.subcategory)) subs.set(p.subcategory, text(p.raw, "subcategory", lang));
  });
  const sub = subs.has(f.sub) ? f.sub : ALL;

  // фильтр «мужское / женское» появляется, когда пол указан у всех вещей
  const genders = products.length > 0 && products.every((p) => p.gender);

  let list = products.slice();
  if (favsOn) list = list.filter((p) => favs.includes(p.id));
  else if (f.cats.length) list = list.filter((p) => f.cats.includes(p.category) && (sub === ALL || p.subcategory === sub));
  if (genders && f.gender) list = list.filter((p) => p.gender === f.gender || p.gender === "unisex");
  if (f.q.trim()) {
    const q = f.q.trim().toLowerCase();
    list = list.filter((p) => [text(p.raw, "title", lang), text(p.raw, "description", lang), text(p.raw, "category", lang)].join(" ").toLowerCase().includes(q));
  }
  if (f.sort === "cheap") list.sort((a, b) => a.price - b.price);
  if (f.sort === "exp") list.sort((a, b) => b.price - a.price);
  if (f.sort === "sale") list = list.filter((p) => onSale(p, cfg));
  list.sort((a, b) => Number(b.inStock) - Number(a.inStock)); // проданное — в конец

  const size = cfg.page_size || 24;
  const pages = Math.max(1, Math.ceil(list.length / size));
  const page = Math.min(f.page, pages);
  const shown = list.slice((page - 1) * size, page * size);

  const sorts = SORTS.filter((k) =>
    k === "new" || (k === "sale" ? products.some((p) => onSale(p, cfg)) : products.some((p) => hasPrice(p, cfg))));

  const chip = (k: string, name: string, on: boolean, click: () => void) => (
    <button key={k} className={"chip" + (on ? " active" : "")} onClick={click}>{name}</button>
  );
  const toggleCat = (k: string) => set({ favs: false, sub: ALL, cats: f.cats.includes(k) ? f.cats.filter((c) => c !== k) : [...f.cats, k] });

  const meta = (p: Product) => {
    const sizes = items(p.raw, "sizes", lang), colors = items(p.raw, "colors", lang);
    // унисекс: видно, что размер мужской, и примерный женский — иначе в «Женском» S читается как женский
    if (sizes.length && p.gender === "unisex" && sizeSystem(p, lang) === "men")
      return sizes.every((s) => LETTERS.test(s)) ? `${sizes.join(" · ")} ♂ ≈ ${sizes.map(toWomens).join(" · ")} ♀` : `${sizes.join(" · ")} ♂`;
    if (sizes.length) return sizes.join(" · ");
    if (colors.length > 1) return t("colorsN", { count: colors.length });
    return colors[0] ?? "";
  };

  return (
    <section id="v-catalog">
      <div className="wrap">
        <div className="head-in">
          <div className="search">
            <input type="search" autoComplete="off" placeholder={t("search")} value={f.q} onChange={(e) => set({ q: e.target.value })} />
          </div>
        </div>
        {/* баннеры видны всегда, в том числе при выбранной категории и поиске */}
        <BannerSlides slides={banners} lang={lang} onCategory={(c) => { set({ cats: [c], favs: false, sub: ALL }); window.scrollTo({ top: 0 }); }} dm={dm} />

        <div className="chips">
          {chip(ALL, t("all"), !f.cats.length && !favsOn, () => set({ cats: [], favs: false, sub: ALL }))}
          {favIds.length > 0 && chip("__favs", t("favs"), favsOn, () => set({ favs: true, cats: [], sub: ALL }))}
          {cats.map(([k, name]) => chip(k, name, !favsOn && f.cats.includes(k), () => toggleCat(k)))}
        </div>
        {subs.size > 0 && (
          <div className="chips sub">
            {chip(ALL, t("all"), sub === ALL, () => set({ sub: ALL }))}
            {[...subs].map(([k, name]) => chip(k, name, sub === k, () => set({ sub: k })))}
          </div>
        )}
        {genders && (
          <div className="chips sub">
            {(["", "men", "women"] as const).map((g) => chip(g || ALL, t(`gender.${g || "all"}`), f.gender === g, () => set({ gender: g })))}
          </div>
        )}

        <div className="sort">
          <span>{!loading && t("items", { count: list.length })}</span>
          {sorts.length > 1 && (
            <select value={f.sort} onChange={(e) => set({ sort: e.target.value as Sort })}>
              {sorts.map((k) => <option key={k} value={k}>{t(`sort.${k}`)}</option>)}
            </select>
          )}
        </div>

        <div className="grid">
          {shown.map((p) => (
            <button key={p.id} className="card" onClick={() => onOpen(p.id)}>
              <div className={"img" + (p.inStock ? "" : " out")}>
                {p.photos[0] && <Photo src={thumb(p.photos[0], cfg)} full={p.photos[0]} alt={text(p.raw, "title", lang)} />}
                {!p.inStock ? <span className="tag gray">{t("outOfStock")}</span>
                  : onSale(p, cfg) && <span className="tag">−{Math.round(100 - (p.price * 100) / p.oldPrice)}%</span>}
                <span className="fav" onClick={(e) => { e.stopPropagation(); onFav(p.id); }}>{favs.includes(p.id) ? "❤️" : "🤍"}</span>
              </div>
              <div className="info">
                <div className="title">{text(p.raw, "title", lang)}</div>
                <div className="meta">{meta(p)}</div>
                <div><PriceTag p={p} cfg={cfg} lang={lang} /></div>
              </div>
            </button>
          ))}
        </div>

        {!loading && !shown.length && (
          <div className="empty"><div className="big">{failed ? "⚠️" : "🧥"}</div>{failed ? t("loadError") : t("nothing")}</div>
        )}
        <Pager page={page} pages={pages} onPage={(n) => { setFilters({ ...f, page: n }); window.scrollTo({ top: 0, behavior: "smooth" }); }} />
      </div>

      {favsOn && (
        <div className="bottom">
          <div className="wrap">
            <button className="cta" onClick={() => {
              const chosen = favIds.map((id) => products.find((p) => p.id === id)!);
              dm([t("msgHelloMany"), ...chosen.map((p) => `• ${text(p.raw, "title", lang)}` + (hasPrice(p, cfg) ? ` — ${money(p.price, cfg, lang)}` : ""))].join("\n"));
            }}>{t("askFavs")}</button>
          </div>
        </div>
      )}
    </section>
  );
}
