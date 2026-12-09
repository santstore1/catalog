import { useTranslations } from "next-intl";
import type { Config, Lang, Product } from "@/lib/types";

// цены показываются, только если в config.json "show_prices": true и у вещи указана цена
export const hasPrice = (p: Product, cfg: Config) => cfg.show_prices === true && p.price > 0;
export const onSale = (p: Product, cfg: Config) => hasPrice(p, cfg) && p.oldPrice > p.price;
export const money = (v: number, cfg: Config, lang: Lang) =>
  v.toLocaleString(lang === "en" ? "en-US" : lang) + " " + (cfg.currency ?? "");

export function PriceTag({ p, cfg, lang }: { p: Product; cfg: Config; lang: Lang }) {
  const t = useTranslations();
  if (!hasPrice(p, cfg)) return <span className="ask">{t("priceOnRequest")}</span>;
  return (
    <>
      <span className="price">{money(p.price, cfg, lang)}</span>
      {p.oldPrice > p.price && <span className="old">{money(p.oldPrice, cfg, lang)}</span>}
    </>
  );
}
