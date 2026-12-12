import { text } from "./data";
import type { Lang, Product } from "./types";

// мужской -> женский: +2 размера (Arc'teryx Atom: муж. S = жен. L)
const UP: Record<string, string> = { XXS: "S", XS: "M", S: "L", M: "XL", L: "XXL", XL: "XXXL", XXL: "4XL" };
export const LETTERS = /^(XXS|XXL|XS|XL|S|M|L)(\s*[–-]\s*(XXS|XXL|XS|XL|S|M|L))?$/i;
/** мужской буквенный размер -> примерный женский: "S" -> "L", "L-XL" -> "XXL-XXXL" */
export const toWomens = (s: string) => s.replace(/XXS|XXL|XS|XL|S|M|L/gi, (x) => UP[x.toUpperCase()]);

/** в какой сетке размер: у унисекса — мужская; у аксессуаров и где сетка уже вписана в размер — "" */
export const sizeSystem = (p: Product, lang: Lang): "" | "men" | "women" =>
  p.gender && p.category !== "Аксессуары" && !/муж|жен|men|męsk|dams/i.test(text(p.raw, "sizes", lang))
    ? (p.gender === "women" ? "women" : "men") : "";
