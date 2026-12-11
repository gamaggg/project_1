// Запрос к Overpass с повторами: публичный сервер часто отвечает «at capacity» (502/504)
// или HTML вместо JSON. Ждём и пробуем снова.
// 11.12.2026: зеркала private.coffee и kumi.systems отдают страницу ошибки, mail.ru — 504; работает только основной.
const MIRRORS = ['https://overpass-api.de/api/interpreter'];

export async function overpass(query, tries = 8) {
  for (let t = 1; t <= tries; t++) {
    try {
      // OVERPASS_URL — зеркало (например https://overpass.private.coffee/api/interpreter), когда основной перегружен.
      // Без OVERPASS_URL перебираем зеркала по кругу (волна 4, 11.12.2026: основной часто отвечает 502).
      const url = process.env.OVERPASS_URL || MIRRORS[(t - 1) % MIRRORS.length];
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'User-Agent': 'fishing-hex/0.1', 'Content-Type': 'application/x-www-form-urlencoded' },
        body: 'data=' + encodeURIComponent(query),
      });
      const text = await res.text();
      if (text.trim().startsWith('{')) return JSON.parse(text);
      console.error(`Overpass занят (${res.status}), попытка ${t}/${tries}`);
    } catch (err) {
      console.error('Overpass ошибка', err.message, `попытка ${t}/${tries}`);
    }
    await new Promise((r) => setTimeout(r, Math.min(25000 + t * 5000, 90000)));
  }
  throw new Error('Overpass не ответил');
}
