"use client";

import { useEffect, useState } from "react";
import { useTranslations } from "next-intl";
import { isActive, text } from "@/lib/data";
import { LANGS, type Banner, type Config, type Lang } from "@/lib/types";

const LANG_LABELS: Record<Lang, string> = { ru: "RU", en: "EN", pl: "PL" };

type Props = {
  cfg: Config; lang: Lang; onLang: (l: Lang) => void; strip: Banner[]; now: number;
  showBack: boolean; onBack: () => void; onLogo: () => void;
};

/** Шапка на всех страницах: «назад», логотип по центру, языки, бегущая полоса объявлений. */
export default function Header({ cfg, lang, onLang, strip, now, showBack, onBack, onLogo }: Props) {
  const t = useTranslations();
  const langs = cfg.languages ?? [...LANGS];
  return (
    <div className="topbar" id="topbar">
      <div className="wrap bar-in">
        <div className="bar-l">
          {showBack && (
            <button className="back" onClick={onBack}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round"><path d="M15 18l-6-6 6-6" /></svg>
              <span>{t("back")}</span>
            </button>
          )}
        </div>
        <button className="logo" onClick={onLogo}>{cfg.shop_name}</button>
        <div className="bar-r">
          {langs.length > 1 && (
            <div className="langs">
              {langs.map((l) => (
                <button key={l} className={l === lang ? "active" : ""} onClick={() => onLang(l)}>{LANG_LABELS[l]}</button>
              ))}
            </div>
          )}
        </div>
      </div>
      <Strip items={strip} now={now} lang={lang} />
    </div>
  );
}

/** Полоса под шапкой. Видна, только когда большого баннера нет на экране; фраза меняется каждые 9 секунд. */
function Strip({ items, now, lang }: { items: Banner[]; now: number; lang: Lang }) {
  const [i, setI] = useState(0);
  const [fade, setFade] = useState(false);
  const [show, setShow] = useState(false);
  const active = items.filter((x) => isActive(x, now));

  useEffect(() => {
    const update = () => {
      const banner = document.getElementById("banners"); // есть на странице только в каталоге без фильтров
      const out = !banner || banner.getBoundingClientRect().bottom < document.getElementById("topbar")!.getBoundingClientRect().bottom;
      setShow(active.length > 0 && out);
      // место под полосу, когда баннера нет — чтобы страница не прыгала
      document.body.classList.toggle("reserve", active.length > 0 && !banner);
    };
    update();
    window.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => { window.removeEventListener("scroll", update); window.removeEventListener("resize", update); };
  }); // без зависимостей: пересчёт после каждой перерисовки (смена страницы, фильтров)

  useEffect(() => {
    if (active.length < 2) return;
    const id = setInterval(() => {
      setFade(true);
      setTimeout(() => { setI((n) => n + 1); setFade(false); }, 350);
    }, 9000);
    return () => clearInterval(id);
  }, [active.length]);

  if (!active.length) return null;
  return (
    <div className={"strip" + (show ? " show" : "")}>
      <div className={"strip-in" + (fade ? " fade" : "")}>{text(active[i % active.length], "text", lang)}</div>
    </div>
  );
}
