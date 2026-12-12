"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { items, text, thumb } from "@/lib/data";
import { haptic, notify } from "@/lib/telegram";
import type { Config, Lang, Product } from "@/lib/types";
import { hasPrice, money, PriceTag } from "./price";
import Lightbox from "./Lightbox";
import Photo from "./Photo";
import SizeChart, { isShoe } from "./SizeChart";

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

// мужской -> женский: +2 размера (Arc'teryx Atom: муж. S = жен. L)
const UP: Record<string, string> = { XXS: "S", XS: "M", S: "L", M: "XL", L: "XXL", XL: "XXXL", XXL: "4XL" };
const LETTERS = /^(XXS|XXL|XS|XL|S|M|L)(\s*[–-]\s*(XXS|XXL|XS|XL|S|M|L))?$/i;
/** мужской буквенный размер -> примерный женский: "S" -> "L", "L-XL" -> "XXL-XXXL" */
const toWomens = (s: string) => s.replace(/XXS|XXL|XS|XL|S|M|L/gi, (x) => UP[x.toUpperCase()]);

type Props = {
  product: Product; cfg: Config; lang: Lang; isFav: boolean; onFav: () => void; onCategory: (c?: string) => void;
  lightbox: number | null; openLightbox: (i: number) => void; closeLightbox: () => void;
  toast: (m: string) => void; dm: (message: string) => void;
};

/** Страница вещи: галерея, размер/цвет, описание и кнопка «написать». */
export default function ProductView({ product: p, cfg, lang, isFav, onFav, onCategory, lightbox, openLightbox, closeLightbox, toast, dm }: Props) {
  const t = useTranslations();
  const [broken, setBroken] = useState<string[]>([]); // фото, которых нет на сервере, — не показываем
  const photos = p.photos.filter((u) => !broken.includes(u));
  const n = photos.length;
  const [photo, setPhoto] = useState(lightbox ?? 0);
  const slides = useRef<HTMLDivElement>(null);
  const optsRef = useRef<HTMLDivElement>(null);
  const [shake, setShake] = useState("");

  // варианты, которые покупатель выбирает: размер и цвет; единственный вариант выбран сразу
  const OPTS = [
    { field: "sizes", label: t("size"), msg: t("msgSize"), pick: t("pickSize") },
    { field: "colors", label: t("color"), msg: t("msgColor"), pick: t("pickColor") },
  ].map((o) => ({ ...o, vals: items(p.raw, o.field, lang) }));
  const [sel, setSel] = useState<Record<string, number>>(() =>
    Object.fromEntries(OPTS.filter((o) => o.vals.length === 1).map((o) => [o.field, 0])));

  const scrollTo = (k: number, smooth: boolean) =>
    slides.current?.scrollTo({ left: k * slides.current.clientWidth, behavior: smooth ? "smooth" : "auto" });
  const goPhoto = (i: number) => {
    const k = Math.max(0, Math.min(n - 1, i));
    setPhoto(k); scrollTo(k, true);
  };
  // после закрытия фото на весь экран галерея стоит на том же фото
  useEffect(() => { if (lightbox === null) scrollTo(photo, false); }, [lightbox]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    // Telegram шлёт resize и при смене высоты окна; перематываем только при смене ширины, иначе свайп дёргается
    let w = window.innerWidth;
    const onResize = () => { if (window.innerWidth !== w) { w = window.innerWidth; scrollTo(photo, false); } };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  });

  const choose = (field: string, i: number) => {
    setSel({ ...sel, [field]: i }); haptic();
    // если фото столько же, сколько цветов, — показываем фото выбранного цвета
    if (field === "colors" && n === OPTS[1].vals.length) goPhoto(i);
  };

  const buy = () => {
    const missing = OPTS.find((o) => o.vals.length && sel[o.field] === undefined);
    if (missing) {
      optsRef.current?.querySelector(`[data-f="${missing.field}"]`)?.scrollIntoView({ behavior: "smooth", block: "center" });
      setShake(""); requestAnimationFrame(() => setShake(missing.field));
      notify("error"); toast(missing.pick); return;
    }
    notify("success");
    const chosen = OPTS.filter((o) => sel[o.field] !== undefined).map((o) => `${o.msg}: ${o.vals[sel[o.field]]}${o.field === "sizes" && sizeSys ? ` (${t(`sizeSys.${sizeSys}`)})` : ""}`);
    const priced = hasPrice(p, cfg);
    dm([priced ? t("msgHello") : t("msgHelloAsk"), `• ${text(p.raw, "title", lang)}`, ...chosen,
      priced ? `${t("msgPrice")}: ${money(p.price, cfg, lang)}` : ""].filter(Boolean).join("\n"));
  };

  // в какой сетке размер: у унисекса — мужская; у аксессуаров и где сетка уже вписана в размер — не пишем
  const sizeSys = p.gender && p.category !== "Аксессуары" && !/муж|жен|men|męsk|dams/i.test(text(p.raw, "sizes", lang))
    ? (p.gender === "women" ? "women" : "men") : "";
  // унисекс в мужской сетке: буквенный размер переводим в женский, примерно на размер больше
  const womens = p.gender === "unisex" && sizeSys === "men" && OPTS[0].vals.length > 0 && OPTS[0].vals.every((s) => LETTERS.test(s))
    ? OPTS[0].vals.map(toWomens).join(", ") : "";
  const title = text(p.raw, "title", lang);
  const fit = text(p.raw, "fit", lang);
  const desc = text(p.raw, "description", lang);
  const sizes = OPTS[0].vals;
  // «Написать» у подсказки про размер: спрашиваем замеры, а не цену
  const askSize = () => {
    notify("success");
    const s = sizes[sel.sizes ?? 0];
    const sys = t(`sizeSys.${sizeSys}`) + (womens ? `, ≈ ${t("sizeWomens", { s: toWomens(s) })}` : "");
    dm([t("msgAskSize"), `• ${title}`, `${t("msgSize")}: ${s} (${sys})`,
      hasPrice(p, cfg) ? `${t("msgPrice")}: ${money(p.price, cfg, lang)}` : t("msgAskPriceToo")].join("\n"));
  };
  const cta = !p.inStock ? t("outOfStock") : hasPrice(p, cfg) ? t("buy") : t("buyAsk");
  const actions = (
    <>
      <button className="sq" onClick={onFav}>{isFav ? "❤️" : "🤍"}</button>
      <button className="cta" disabled={!p.inStock} onClick={buy}>{cta}</button>
    </>
  );

  return (
    <section id="v-product">
      <div className="wrap">
        <nav className="crumbs">
          <button onClick={() => onCategory()}>{t("back")}</button><span>/</span>
          {p.category && <><button onClick={() => onCategory(p.category)}>{text(p.raw, "category", lang)}</button><span>/</span></>}
          <span className="cur">{title}</span>
        </nav>
        <div className="p-layout">
          <div className="gal">
            <div className="frame">
              <div className="slides" ref={slides} onScroll={(e) => {
                const i = Math.round(e.currentTarget.scrollLeft / e.currentTarget.clientWidth);
                if (i !== photo) setPhoto(i);
              }}>
                {(n ? photos : [""]).map((u, i) => (
                  <div key={u || i} className="slide" onClick={() => { if (n) { setPhoto(i); openLightbox(i); } }}>
                    {/* соседние фото грузим заранее, чтобы при свайпе они не появлялись рывком */}
                    {u && <Photo src={u} lazy={Math.abs(i - photo) > 1} onMissing={() => setBroken((b) => [...b, u])} />}
                  </div>
                ))}
              </div>
              {n > 1 && <>
                <button className="arrow prev" aria-label="prev" disabled={photo <= 0} onClick={() => goPhoto(photo - 1)}><Icon d="M15 18l-6-6 6-6" /></button>
                <button className="arrow next" aria-label="next" disabled={photo >= n - 1} onClick={() => goPhoto(photo + 1)}><Icon d="M9 18l6-6-6-6" /></button>
                <span className="counter">{photo + 1} / {n}</span>
              </>}
              <span className="zoom-hint">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="M21 21l-4.3-4.3M11 8v6M8 11h6" /></svg>
              </span>
            </div>
            {n > 1 && (
              <div className="thumbs">
                {photos.map((u, i) => (
                  <button key={u} className={i === photo ? "on" : ""} onClick={() => goPhoto(i)}>
                    <Photo src={thumb(u, cfg)} full={u} />
                  </button>
                ))}
              </div>
            )}
          </div>

          <div>
            <h1>{title}</h1>
            {p.gender && <div className="p-gender">{{ men: "♂", women: "♀" }[p.gender] ?? "⚥"} {t(`gender.${p.gender}`)}</div>}
            <div className="p-price"><PriceTag p={p} cfg={cfg} lang={lang} /></div>
            <div ref={optsRef}>
              {OPTS.filter((o) => o.vals.length).map((o) => (
                <div key={o.field}>
                  <div className="label">{o.label}{o.field === "sizes" && sizeSys && <span className="size-sys">{sizeSys === "women" ? "♀" : "♂"} {t(`sizeSys.${sizeSys}`)}</span>}
                    {o.field === "sizes" && womens && <span className="size-sys">≈ {t("sizeWomens", { s: womens })}</span>}</div>
                  <div className={"sizes" + (shake === o.field ? " shake" : "")} data-f={o.field}>
                    {o.vals.map((v, i) => (
                      <button key={v + i} className={"size" + (sel[o.field] === i ? " active" : "")} onClick={() => choose(o.field, i)}>{v}</button>
                    ))}
                  </div>
                  {o.field === "sizes" && p.gender === "unisex" && sizeSys && (
                    <div className="size-note">{womens && t("sizeApprox") + " "}{t("sizeAsk")} <button onClick={askSize}>{t("sizeAskBtn")}</button></div>
                  )}
                </div>
              ))}
            </div>
            {isShoe(p.category, sizes) && <SizeChart sizes={sizes} lang={lang} />}
            {fit && <div className="fit">{fit}</div>}
            {desc && <>
              <div className="label">{t("description")}</div>
              <div className="desc">{desc}</div>
            </>}
            <div className="p-actions show">{actions}</div>
          </div>
        </div>
      </div>

      <div className="bottom"><div className="wrap">{actions}</div></div>
      {lightbox !== null && n > 0 && (
        <Lightbox photos={photos} index={Math.min(photo, n - 1)} setIndex={setPhoto} onClose={closeLightbox} />
      )}
    </section>
  );
}
