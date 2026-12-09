"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { isActive, list, pick, text } from "@/lib/data";
import { haptic } from "@/lib/telegram";
import type { Banner, Lang } from "@/lib/types";

const Arrow = ({ dir }: { dir: "prev" | "next" }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
    <path d={dir === "prev" ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
  </svg>
);

/**
 * Большие баннеры на главной (banners.json → slides).
 * Пальцем листаются сами по себе; на компьютере — стрелками, точками или перетаскиванием мышью.
 * Каждые 6 секунд перелистываются, если покупатель их не трогал последние 8 секунд.
 */
export default function BannerSlides({ slides, lang, onCategory, dm }: {
  slides: Banner[]; lang: Lang; onCategory: (c: string) => void; dm: (message: string) => void;
}) {
  const t = useTranslations();
  const track = useRef<HTMLDivElement>(null);
  const [i, setI] = useState(0);
  const [now, setNow] = useState(() => Date.now());
  const touched = useRef(0);
  const drag = useRef<{ x: number; left: number } | null>(null);
  const active = slides.filter((x) => isActive(x, now));
  const n = active.length;

  const go = (k: number, smooth = true) => {
    const el = track.current; if (!el || !n) return;
    const idx = ((k % n) + n) % n;
    el.scrollTo({ left: idx * el.clientWidth, behavior: smooth ? "smooth" : "auto" });
    setI(idx);
  };

  useEffect(() => {
    const id = setInterval(() => {
      setNow(Date.now()); // обновляет таймер «до конца акции»
      if (n > 1 && Date.now() - touched.current > 8000 && track.current) {
        const el = track.current, next = (Math.round(el.scrollLeft / el.clientWidth) + 1) % n;
        el.scrollTo({ left: next * el.clientWidth, behavior: "smooth" });
      }
    }, 6000);
    return () => clearInterval(id);
  }, [n]);

  if (!n) return null;

  const left = (until: string) => {
    const ms = Date.parse(until) - now; if (ms <= 0) return "";
    return t("endsIn", { d: Math.floor(ms / 864e5), h: Math.floor((ms % 864e5) / 36e5), m: Math.floor((ms % 36e5) / 6e4) });
  };
  const action = (x: Banner) => {
    const a = x.action ?? {}; haptic();
    if (a.category) onCategory(a.category);
    else if (pick(a, "dm", lang)) dm(text(a, "dm", lang));
  };

  // перетаскивание мышью (на телефоне работает обычная прокрутка пальцем)
  const onDown = (e: React.PointerEvent) => {
    touched.current = Date.now();
    if (e.pointerType !== "mouse" || !track.current) return;
    drag.current = { x: e.clientX, left: track.current.scrollLeft };
  };
  const onMove = (e: React.PointerEvent) => {
    const d = drag.current, el = track.current; if (!d || !el) return;
    if (Math.abs(e.clientX - d.x) > 5) el.classList.add("drag");
    el.scrollLeft = d.left - (e.clientX - d.x);
  };
  const onUp = (e: React.PointerEvent) => {
    const d = drag.current, el = track.current; if (!d || !el) return;
    drag.current = null;
    const dx = e.clientX - d.x;
    go(Math.round(d.left / el.clientWidth) + (dx < -50 ? 1 : dx > 50 ? -1 : 0));
    // прилипание слайдов включаем после плавной прокрутки, иначе оно её обрывает
    setTimeout(() => el.classList.remove("drag"), 500);
  };

  return (
    <div className="banners" id="banners">
      <div className="b-frame">
        <div
          className="b-track" ref={track}
          onScroll={(e) => { const el = e.currentTarget; setI(Math.round(el.scrollLeft / el.clientWidth)); }}
          onPointerDown={onDown} onPointerMove={onMove} onPointerUp={onUp} onPointerLeave={(e) => drag.current && onUp(e)}
        >
          {active.map((x, k) => (
            <div key={String(x.id ?? k)} className={"slide-b " + (x.style === "dark" ? "dark" : "light")}>
              {text(x, "kicker", lang) && <div className="b-kicker">{text(x, "kicker", lang)}</div>}
              <div className="b-title">{text(x, "title", lang)}</div>
              <div className="b-lines">{list(pick(x, "lines", lang)).map((l) => <div key={l}>{l}</div>)}</div>
              <div className="b-row">
                {x.action && <button className="b-btn" onClick={() => action(x)}>{text(x, "button", lang)}</button>}
                {x.countdown && x.until && <span className="b-timer">{left(x.until)}</span>}
              </div>
            </div>
          ))}
        </div>
        {n > 1 && (
          <>
            <button className="arrow prev" aria-label="prev" onClick={() => { touched.current = Date.now(); go(i - 1); }}><Arrow dir="prev" /></button>
            <button className="arrow next" aria-label="next" onClick={() => { touched.current = Date.now(); go(i + 1); }}><Arrow dir="next" /></button>
          </>
        )}
      </div>
      {n > 1 && (
        <div className="b-dots">
          {active.map((x, k) => <i key={k} className={k === i ? "on" : ""} onClick={() => { touched.current = Date.now(); go(k); }} />)}
        </div>
      )}
    </div>
  );
}
