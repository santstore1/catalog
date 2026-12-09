"use client";

import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import { haptic } from "@/lib/telegram";

const Icon = ({ d }: { d: string }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round"><path d={d} /></svg>
);

type Pt = { x: number; y: number };
type Start = { x?: number; y?: number; d?: number; s?: number; cx?: number; cy?: number; tx: number; ty: number };

/**
 * Фото на весь экран: листание пальцем/стрелками, увеличение двумя пальцами, двойным нажатием и колесом мыши,
 * смахнуть вниз — закрыть. Положение и масштаб меняются напрямую в стиле картинки, без перерисовки React.
 */
export default function Lightbox({ photos, index, setIndex, onClose }: {
  photos: string[]; index: number; setIndex: (i: number) => void; onClose: () => void;
}) {
  const t = useTranslations();
  const stage = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const track = useRef<HTMLDivElement>(null);
  const busy = useRef(false); // идёт анимация перелистывания — новые свайпы не принимаем, чтобы не проскочить фото
  const z = useRef({ s: 1, x: 0, y: 0, ptrs: new Map<number, Pt>(), start: null as Start | null, lastTap: 0, moved: false });
  const [zoomed, setZoomed] = useState(false);
  const [hint, setHint] = useState(true);
  const n = photos.length;
  const wrap = (i: number) => ((i % n) + n) % n;
  const show = (i: number) => setIndex(wrap(i));

  // лента: соседние фото лежат слева и справа от текущего и грузятся заранее
  const moveTrack = (x: string, animate: boolean) => {
    const tr = track.current; if (!tr) return;
    tr.style.transition = animate ? "transform .28s cubic-bezier(.2,.8,.2,1)" : "none";
    tr.style.transform = x ? `translateX(${x})` : "";
  };
  const slide = (dir: 1 | -1) => {
    if (n < 2 || busy.current) return;
    busy.current = true; haptic();
    moveTrack(`${-dir * 100}%`, true);
    setTimeout(() => show(index + dir), 280);
  };
  // новое фото уже стоит в центре — возвращаем ленту на место до отрисовки, без мигания
  useLayoutEffect(() => { moveTrack("", false); busy.current = false; }, [index]);

  // положение картинки без увеличения
  const base = () => {
    const el = img.current!, r = stage.current!.getBoundingClientRect();
    return { w: el.offsetWidth, h: el.offsetHeight, ox: (r.width - el.offsetWidth) / 2, oy: (r.height - el.offsetHeight) / 2, W: r.width, H: r.height };
  };
  const apply = () => {
    const s = z.current;
    if (s.s <= 1.001) { s.s = 1; s.x = 0; s.y = 0; }
    else { // края картинки не отрываются от краёв экрана
      const b = base(), w = b.w * s.s, h = b.h * s.s;
      s.x = w <= b.W ? (b.W - w) / 2 - b.ox : Math.min(-b.ox, Math.max(b.W - w - b.ox, s.x));
      s.y = h <= b.H ? (b.H - h) / 2 - b.oy : Math.min(-b.oy, Math.max(b.H - h - b.oy, s.y));
    }
    if (img.current) img.current.style.transform = `translate(${s.x}px, ${s.y}px) scale(${s.s})`;
    setZoomed(s.s > 1);
  };
  const reset = () => { Object.assign(z.current, { s: 1, x: 0, y: 0 }); apply(); };
  const zoomAt = (cx: number, cy: number, ns: number) => { // увеличить к точке экрана
    const s = z.current, b = base(); ns = Math.max(1, Math.min(5, ns));
    const px = cx - b.ox, py = cy - b.oy;
    s.x = px - ((px - s.x) * ns) / s.s; s.y = py - ((py - s.y) * ns) / s.s; s.s = ns; apply();
  };

  // eslint-disable-next-line react-hooks/exhaustive-deps -- при смене фото сбрасываем увеличение
  useEffect(reset, [index]);
  useEffect(() => {
    document.body.style.overflow = "hidden";
    const id = setTimeout(() => setHint(false), 2500);
    return () => { document.body.style.overflow = ""; clearTimeout(id); };
  }, []);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft") slide(-1);
      if (e.key === "ArrowRight") slide(1);
    };
    const onResize = () => apply();
    window.addEventListener("keydown", onKey); window.addEventListener("resize", onResize);
    // колесо мыши — увеличение; обработчик не passive, чтобы страница не прокручивалась
    const st = stage.current!;
    const onWheel = (e: WheelEvent) => { e.preventDefault(); zoomAt(e.clientX, e.clientY, z.current.s * (e.deltaY < 0 ? 1.2 : 1 / 1.2)); };
    st.addEventListener("wheel", onWheel, { passive: false });
    return () => { window.removeEventListener("keydown", onKey); window.removeEventListener("resize", onResize); st.removeEventListener("wheel", onWheel); };
  });

  const down = (e: React.PointerEvent) => {
    const s = z.current;
    if (busy.current) return;
    stage.current!.setPointerCapture(e.pointerId);
    s.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    s.moved = false;
    if (s.ptrs.size === 1) s.start = { x: e.clientX, y: e.clientY, tx: s.x, ty: s.y };
    if (s.ptrs.size === 2) {
      const [a, b] = [...s.ptrs.values()];
      s.start = { d: Math.hypot(a.x - b.x, a.y - b.y), s: s.s, cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2, tx: s.x, ty: s.y };
    }
  };
  const move = (e: React.PointerEvent) => {
    const s = z.current;
    if (!s.ptrs.has(e.pointerId)) return;
    s.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
    const st = s.start; if (!st) return;
    if (s.ptrs.size === 2 && st.d) { // два пальца — масштаб
      const [a, b] = [...s.ptrs.values()];
      const ns = Math.max(1, Math.min(5, (st.s! * Math.hypot(a.x - b.x, a.y - b.y)) / st.d));
      const bb = base(), px = st.cx! - bb.ox, py = st.cy! - bb.oy;
      s.x = px - ((px - st.tx) * ns) / st.s! + ((a.x + b.x) / 2 - st.cx!);
      s.y = py - ((py - st.ty) * ns) / st.s! + ((a.y + b.y) / 2 - st.cy!);
      s.s = ns; s.moved = true; apply();
    } else if (s.ptrs.size === 1) {
      const dx = e.clientX - st.x!, dy = e.clientY - st.y!;
      if (Math.abs(dx) + Math.abs(dy) > 6) s.moved = true;
      if (s.s > 1) { s.x = st.tx + dx; s.y = st.ty + dy; apply(); }
      else if (n > 1) moveTrack(`${dx}px`, false); // листание пальцем: соседнее фото едет следом
    }
  };
  const up = (e: React.PointerEvent) => {
    const s = z.current;
    if (!s.ptrs.has(e.pointerId)) return;
    const st = s.start, single = s.ptrs.size === 1;
    s.ptrs.delete(e.pointerId);
    if (single && st && !st.d) {
      const dx = e.clientX - st.x!, dy = e.clientY - st.y!;
      if (s.s === 1 && n > 1 && Math.abs(dx) > 60 && Math.abs(dx) > Math.abs(dy)) slide(dx < 0 ? 1 : -1);
      else if (s.s === 1 && dy > 110 && Math.abs(dy) > Math.abs(dx)) onClose(); // смахнуть вниз — закрыть
      else if (s.s === 1 && s.moved) moveTrack("", true); // свайп слишком короткий — фото возвращается на место
      else if (!s.moved) { // двойное нажатие — увеличить / вернуть
        const now = Date.now();
        if (now - s.lastTap < 300) {
          if (s.s > 1) reset(); else zoomAt(e.clientX, e.clientY - stage.current!.getBoundingClientRect().top, 2.5);
          s.lastTap = 0;
        } else s.lastTap = now;
        if (s.s === 1) apply();
      } else if (s.s === 1) apply();
    }
    if (s.ptrs.size === 1) { const [a] = [...s.ptrs.values()]; s.start = { x: a.x, y: a.y, tx: s.x, ty: s.y }; }
    if (!s.ptrs.size) s.start = null;
  };

  return (
    <div className={"lb" + (zoomed ? " zoomed" : "")}>
      <div className="lb-stage" ref={stage} onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up}>
        <div className="lb-track" ref={track}>
          {(n > 1 ? [-1, 0, 1] : [0]).map((pos) => (
            <div key={pos} className="lb-panel" style={{ left: `${pos * 100}%` }}>
              {/* eslint-disable-next-line @next/next/no-img-element -- статический сайт, без оптимизации картинок */}
              <img ref={pos === 0 ? img : undefined} src={photos[wrap(index + pos)]} alt="" />
            </div>
          ))}
        </div>
      </div>
      {n > 1 && <span className="lb-count">{index + 1} / {n}</span>}
      <button className="lb-btn lb-close" aria-label="close" onClick={onClose}><Icon d="M6 6l12 12M18 6L6 18" /></button>
      {n > 1 && <button className="lb-btn lb-prev" aria-label="prev" onClick={() => slide(-1)}><Icon d="M15 18l-6-6 6-6" /></button>}
      {n > 1 && <button className="lb-btn lb-next" aria-label="next" onClick={() => slide(1)}><Icon d="M9 18l6-6-6-6" /></button>}
      <span className="lb-hint" style={{ opacity: hint ? 1 : 0 }}>{t("zoomHint")}</span>
    </div>
  );
}
