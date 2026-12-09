"use client";

import { useTranslations } from "next-intl";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

// Обычная таблица соответствия европейского размера обуви и длины стопы (ориентировочно).
const EU_TO_CM: [number, number][] = [
  [35, 22.5], [36, 23], [37, 23.5], [38, 24], [39, 25], [40, 25.5], [41, 26],
  [42, 26.5], [43, 27.5], [44, 28], [45, 29], [46, 29.5], [47, 30],
];

/** Есть ли у вещи обувной размер: категория «Обувь» или размер вида «42 EU». */
export const isShoe = (category: string, sizes: string[]) => category === "Обувь" || sizes.some((s) => /\bEU\b/i.test(s));

/** Ссылка «Таблица размеров» и окно с таблицей; размеры этой вещи подсвечены. */
export default function SizeChart({ sizes, lang }: { sizes: string[]; lang: string }) {
  const t = useTranslations();
  const mine = new Set(sizes.map((s) => Math.round(parseFloat(s))).filter(Boolean));
  const cm = (v: number) => t("cm", { v: v.toLocaleString(lang === "en" ? "en-US" : lang) });
  return (
    <Dialog>
      <DialogTrigger render={<button className="chart-btn" />}>{t("sizeChart")}</DialogTrigger>
      <DialogContent className="flex flex-col">
        <DialogHeader>
          <DialogTitle>{t("sizeChart")}</DialogTitle>
          <DialogDescription>{t("sizeChartNote")}</DialogDescription>
        </DialogHeader>
        <div className="chart-wrap">
          <table className="chart">
            <thead><tr><th>EU</th><th>{t("footLength")}</th></tr></thead>
            <tbody>
              {EU_TO_CM.map(([eu, len]) => (
                <tr key={eu} className={mine.has(eu) ? "on" : ""}><td>{eu}</td><td>{cm(len)}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      </DialogContent>
    </Dialog>
  );
}
