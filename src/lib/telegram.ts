// Telegram Mini App API (скрипт telegram-web-app.js подключён в layout.tsx).
// Вне Telegram (обычный браузер) объекта нет — все функции тогда просто ничего не делают.

type TelegramWebApp = {
  ready(): void;
  expand(): void;
  initDataUnsafe?: { start_param?: string; user?: { language_code?: string } };
  HapticFeedback?: {
    impactOccurred(style: "light" | "medium"): void;
    notificationOccurred(type: "success" | "error"): void;
  };
  BackButton?: { show(): void; hide(): void; onClick(cb: () => void): void; offClick(cb: () => void): void };
  openTelegramLink?(url: string): void;
};

export const tg = (): TelegramWebApp | undefined =>
  typeof window === "undefined" ? undefined : (window as unknown as { Telegram?: { WebApp?: TelegramWebApp } }).Telegram?.WebApp;

const safe = (fn: () => void) => { try { fn(); } catch { /* старые версии Telegram */ } };
export const haptic = () => safe(() => tg()?.HapticFeedback?.impactOccurred("light"));
export const notify = (t: "success" | "error") => safe(() => tg()?.HapticFeedback?.notificationOccurred(t));

async function copyText(value: string): Promise<boolean> {
  try { await navigator.clipboard.writeText(value); return true; } catch { /* пробуем запасной способ */ }
  try { // для старых WebView
    const ta = document.createElement("textarea");
    ta.value = value; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    const ok = document.execCommand("copy"); ta.remove(); return ok;
  } catch { return false; }
}

/**
 * Открывает личку канала с готовым текстом.
 * Директ канала может не подставить текст сам, поэтому сначала копируем его — покупатель просто вставит.
 */
export async function openDM(dmLink: string, message: string, onCopied: () => void) {
  let link = dmLink;
  if (/^@?[A-Za-z0-9_]{4,}$/.test(link)) link = "https://t.me/" + link.replace("@", "");
  const url = link + (link.includes("?") ? "&" : "?") + "text=" + encodeURIComponent(message);
  if (await copyText(message)) { onCopied(); await new Promise((r) => setTimeout(r, 1200)); }
  const app = tg();
  if (app?.openTelegramLink && /^https:\/\/t\.me\//.test(url)) app.openTelegramLink(url);
  else window.open(url, "_blank");
}
