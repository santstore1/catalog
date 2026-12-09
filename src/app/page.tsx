import Shop from "@/components/Shop";

// Вся страница — один клиентский компонент: каталог и вещи грузятся в браузере из
// config.json / products.json (или Google Таблицы), поэтому новые вещи появляются без пересборки сайта.
export default function Page() {
  return <Shop />;
}
