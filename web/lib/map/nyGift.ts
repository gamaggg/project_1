// Новогодняя коробка (04.12.2026): красная, с золотой лентой и бантом, под ней тень. Стоит на стикере «12 дней»
// и на новогоднем экране. Покачивание — CSS (nyGiftSway в new-year.css), при «уменьшении движения» коробка стоит.
export const NY_GIFT_SVG = `<svg viewBox="0 0 34 34" width="34" height="34" aria-hidden="true">
  <ellipse cx="17" cy="31.5" rx="10" ry="2.2" fill="rgba(20,30,50,.28)"/>
  <rect x="5" y="13" width="24" height="17" rx="3" fill="#E2261C"/>
  <rect x="5" y="13" width="24" height="17" rx="3" fill="url(#nyg-sh)"/>
  <rect x="3.5" y="9.5" width="27" height="6" rx="2.2" fill="#F23A2E"/>
  <rect x="15" y="9.5" width="4" height="20.5" fill="#FFC531"/>
  <path d="M17 9.6c-2.2-4.6-7.6-5.4-8-2.3-.3 2.4 4.1 2.6 8 2.3z" fill="#FFC531"/>
  <path d="M17 9.6c2.2-4.6 7.6-5.4 8-2.3.3 2.4-4.1 2.6-8 2.3z" fill="#F4B21F"/>
  <circle cx="17" cy="9.4" r="1.9" fill="#FFD75E"/>
  <path d="M7 15.5h9" stroke="#fff" stroke-opacity=".35" stroke-width="1.4" stroke-linecap="round"/>
  <defs><linearGradient id="nyg-sh" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#fff" stop-opacity=".12"/><stop offset=".6" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".18"/></linearGradient></defs>
</svg>`
