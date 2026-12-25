export const LANGS = ["ru", "en", "pl"] as const;
export type Lang = (typeof LANGS)[number];

/** Строка товара как она лежит в Google Таблице. */
export type Raw = Record<string, unknown>;

export type Product = {
  raw: Raw;
  id: string;
  price: number;
  oldPrice: number;
  photos: string[];
  inStock: boolean;
  category: string; // ключ категории (русское название), по нему работает фильтр
  subcategory: string;
  gender: string; // men / women / unisex, пусто — не указан
};

/** config.json */
export type Config = {
  shop_name?: string;
  categories?: string[];
  languages?: Lang[];
  default_lang?: Lang;
  show_prices?: boolean;
  currency?: string;
  dm_link?: string;
  sheet_csv_url: string;
  top_brands?: string[][]; // бренды наверху каталога, группами по порядку
  thumbs?: boolean;
  page_size?: number;
};

/** Один элемент banners.json: фраза полосы или большой слайд. Тексты с суффиксами _en / _pl. */
export type Banner = Raw & {
  from?: string;
  until?: string;
  style?: "dark" | "light" | "green" | "blue";
  countdown?: boolean;
  action?: Raw & { category?: string };
};

export type Banners = { strip: Banner[]; slides: Banner[] };

/** Шаг истории браузера: каталог, вещь или фото на весь экран. */
export type NavState = { v?: "product"; id?: string; lb?: boolean; photo?: number };
