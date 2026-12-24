import type { NextConfig } from "next";

// Защитные заголовки для всех страниц
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=(), usb=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  // Запрещаем встраивание портала в чужие страницы, плагины и подмену базового адреса
  { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  experimental: {
    // Все запросы к API проходят через proxy.ts, а он по умолчанию обрезает тело запроса до 10 МБ.
    // Из-за этого файлы больше 10 МБ не загружались («Некорректный запрос»). Лимит самой загрузки — 20 МБ.
    proxyClientMaxBodySize: "25mb",
  },
  async headers() {
    return [{ source: "/:path*", headers: securityHeaders }];
  },
};

export default nextConfig;
