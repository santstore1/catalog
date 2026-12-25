"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { NextIntlClientProvider, useTranslations } from "next-intl";
import ru from "@/messages/ru.json";
import en from "@/messages/en.json";
import pl from "@/messages/pl.json";
import { loadCSV, parseProducts } from "@/lib/data";
import { haptic, openDM, tg } from "@/lib/telegram";
import { LANGS, type Banners, type Config, type Lang, type NavState, type Product } from "@/lib/types";
import Header from "./Header";
import Catalog, { NO_FILTERS, type Filters } from "./Catalog";
import ProductView from "./ProductView";

const MESSAGES = { ru, en, pl };

// localStorage с префиксом cat_ — тот же, что у старой версии сайта, поэтому избранное и язык сохраняются
function load<T>(k: string, d: T): T {
  try { return JSON.parse(localStorage.getItem("cat_" + k) ?? "null") ?? d; } catch { return d; }
}
export function save(k: string, v: unknown) {
  try { localStorage.setItem("cat_" + k, JSON.stringify(v)); } catch { /* приватный режим */ }
}

function pickLang(cfg: Config): Lang {
  const langs = cfg.languages ?? [...LANGS];
  const saved = load<Lang | null>("lang", null);
  if (saved && langs.includes(saved)) return saved;
  const code = (tg()?.initDataUnsafe?.user?.language_code || navigator.language || "").slice(0, 2).toLowerCase();
  const guess = (["ru", "uk", "be", "kk"].includes(code) ? "ru" : code) as Lang;
  if (langs.includes(guess)) return guess;
  return cfg.default_lang && langs.includes(cfg.default_lang) ? cfg.default_lang : langs[0];
}

/** Данные, вшитые в страницу при сборке (page.tsx). */
type Data = { cfg: Config; banners: Banners; csv: string; builtAt: number };

export default function Shop(data: Data) {
  const [lang, setLang] = useState<Lang>("en");
  return (
    <NextIntlClientProvider locale={lang} messages={MESSAGES[lang]} timeZone="Europe/Warsaw">
      <App {...data} lang={lang} setLang={setLang} />
    </NextIntlClientProvider>
  );
}

function App({ cfg, banners, csv, builtAt, lang, setLang }: Data & { lang: Lang; setLang: (l: Lang) => void }) {
  const t = useTranslations();
  const [products, setProducts] = useState<Product[]>(() => parseProducts(csv, cfg));
  const [now, setNow] = useState(builtAt); // первый кадр обязан совпасть с готовой страницей, время ставим после
  const [nav, setNav] = useState<NavState>({}); // копия history.state
  const [filters, setFilters] = useState<Filters>(NO_FILTERS);
  const [favs, setFavs] = useState<string[]>([]);
  const [toastMsg, setToastMsg] = useState<{ text: string; n: number } | null>(null);
  const catalogScroll = useRef(0);

  const current = nav.v === "product" ? products.find((p) => p.id === nav.id) : undefined;

  const toast = (text: string) => setToastMsg((m) => ({ text, n: (m?.n ?? 0) + 1 }));
  useEffect(() => {
    if (!toastMsg) return;
    const id = setTimeout(() => setToastMsg(null), 2400);
    return () => clearTimeout(id);
  }, [toastMsg]);

  // ---------- навигация: каждое открытие вещи или фото — шаг в истории, «назад» возвращает на шаг ----------
  const push = (st: NavState, url?: string) => { history.pushState(st, "", url); setNav(st); };
  const openProduct = (id: string) => {
    catalogScroll.current = window.scrollY;
    push({ v: "product", id }, "?product=" + encodeURIComponent(id));
  };
  const goBack = () => {
    if ((history.state as NavState | null)?.v) history.back();
    else { history.replaceState({}, ""); setNav({}); }
  };
  // логотип: в начало каталога, выбранные фильтры остаются; хлебные крошки: только эта категория
  const goHome = (cat?: string) => {
    setFilters((f) => (cat ? { ...NO_FILTERS, cats: [cat] } : { ...f, page: 1 }));
    catalogScroll.current = 0;
    if (nav.v === "product") goBack(); else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // старт: данные, язык, ссылка на конкретную вещь (t.me/<бот>/<app>?startapp=ID или сайт?product=ID)
  useEffect(() => {
    try { tg()?.ready(); tg()?.expand(); } catch { /* не в Telegram */ }
    history.scrollRestoration = "manual"; // прокрутку при «назад» восстанавливаем сами
    const onPop = (e: PopStateEvent) => setNav((e.state as NavState | null) ?? {});
    window.addEventListener("popstate", onPop);
    const clock = setInterval(() => setNow(Date.now()), 60_000); // таймер «до конца акции»
    // eslint-disable-next-line react-hooks/set-state-in-effect -- язык, избранное и время есть только в браузере
    setNow(Date.now()); setFavs(load<string[]>("favs", [])); setLang(pickLang(cfg));

    let pid = tg()?.initDataUnsafe?.start_param || new URLSearchParams(location.search).get("product");
    const openLinked = (ps: Product[]) => {
      if (!pid || !ps.some((p) => p.id === pid)) return;
      push({ v: "product", id: pid }, "?product=" + encodeURIComponent(pid));
      pid = null;
    };
    // setTimeout: Next дополняет history только после этого эффекта, без его пометки «назад» перезагружает страницу
    const start = setTimeout(() => {
      history.replaceState({}, "", location.pathname); // первый шаг истории — каталог
      openLinked(products);
    });
    loadCSV(cfg, { cache: "no-store" })
      .then((fresh) => { const ps = parseProducts(fresh, cfg); setProducts(ps); openLinked(ps); })
      .catch(console.error); // Google не ответил — остаётся каталог из сборки
    return () => { window.removeEventListener("popstate", onPop); clearInterval(clock); clearTimeout(start); };
    // eslint-disable-next-line react-hooks/exhaustive-deps -- только один раз при открытии
  }, []);

  // при входе в вещь — наверх; при возврате в каталог — туда же, где был покупатель
  const view = current ? "product" : "catalog";
  useLayoutEffect(() => {
    window.scrollTo(0, view === "product" ? 0 : catalogScroll.current);
    document.body.classList.toggle("product", view === "product");
  }, [view, current?.id]);

  // системная кнопка «назад» в Telegram и Escape на компьютере
  useEffect(() => {
    const back = tg()?.BackButton;
    if (back) { if (nav.v === "product" || nav.lb) back.show(); else back.hide(); }
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape" && nav.v === "product" && !nav.lb) goBack(); };
    window.addEventListener("keydown", onKey);
    back?.onClick(goBack);
    return () => { window.removeEventListener("keydown", onKey); back?.offClick(goBack); };
  });

  const changeLang = (l: Lang) => { save("lang", l); haptic(); setLang(l); };
  const toggleFav = (id: string) => {
    const had = favs.includes(id);
    const next = had ? favs.filter((x) => x !== id) : [...favs, id];
    setFavs(next); save("favs", next); haptic();
    if (!had) toast(t("favAdded"));
  };
  const dm = (message: string) => openDM(cfg.dm_link ?? "", message, () => toast(t("copied")));

  return (
    <>
      <Header
        cfg={cfg} lang={lang} onLang={changeLang} strip={banners.strip} now={now}
        showBack={view === "product"} onBack={() => { haptic(); goBack(); }} onLogo={() => { haptic(); goHome(); }}
      />
      {current ? (
        <ProductView
          key={current.id} product={current} cfg={cfg} lang={lang}
          isFav={favs.includes(current.id)} onFav={() => toggleFav(current.id)}
          onCategory={(c) => { haptic(); goHome(c); }}
          lightbox={nav.lb ? nav.photo ?? 0 : null}
          openLightbox={(i) => push({ ...nav, lb: true, photo: i })}
          closeLightbox={() => history.back()}
          toast={toast} dm={dm}
        />
      ) : (
        <Catalog
          cfg={cfg} lang={lang} products={products} banners={banners.slides} now={now}
          filters={filters} setFilters={setFilters} favs={favs} onFav={toggleFav}
          onOpen={(id) => { haptic(); openProduct(id); }} dm={dm}
        />
      )}
      {toastMsg && <div className="toast" key={toastMsg.n}>{toastMsg.text}</div>}
    </>
  );
}
