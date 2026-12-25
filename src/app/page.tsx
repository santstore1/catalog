import Shop from "@/components/Shop";
import { loadCSV } from "@/lib/data";
import type { Banners, Config } from "@/lib/types";
import config from "../../public/config.json";
import banners from "../../public/banners.json";

// Каталог вшивается в страницу при сборке, поэтому виден сразу; свежая таблица подгружается уже в браузере.
// Google не ответил при сборке — сборка падает, и на сайте остаётся предыдущая версия.
export default async function Page() {
  const cfg = config as Config;
  return <Shop cfg={cfg} banners={banners as Banners} csv={await loadCSV(cfg)} builtAt={new Date().getTime()} />;
}
