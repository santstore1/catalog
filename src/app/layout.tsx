import type { Metadata, Viewport } from "next";
import Script from "next/script";
import "./globals.css";
import "./shop.css";

export const metadata: Metadata = { title: "Sant.store × humanraceeei" };
export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en">
      <body>
        {children}
        {/* API Telegram Mini App: тема, кнопка «назад», вибрация, открытие лички */}
        <Script src="https://telegram.org/js/telegram-web-app.js" strategy="beforeInteractive" />
      </body>
    </html>
  );
}
