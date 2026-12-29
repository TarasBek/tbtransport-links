# tbtransport.online

- `/` – сайт про застосунок (index.html, папка site). Анімація під час скролу: site/film.js (сценарій і камера), site/van.js (Добло з фото doblo.webp збоку, top.webp зверху і wheel.webp і wheel-fast.webp для коліс; навантажувач forklift*.webp і forks.webp: фото Action Construction Equipment, pexels.com/photo/38418246, безкоштовна ліцензія Pexels, перефарбований; pallet.webp: власний рендер; дорога), site/sky.js (небо від дня до ночі й гори), site/horn.js (сигнал, коли натиснути на бус), site/map.js (карта); three.min.js – бібліотека 3D (MIT), europe.json – берегова лінія (Natural Earth)
- `/app/` – сам застосунок. Тут його немає: workflow «Site and app» збирає його з TarasBek/tbtransport (гілка main) кожні 15 хвилин або одразу через «Run workflow».
- `/?s=КОД` – статус для логіста, `/join#КОД` – запрошення в групу.

Не вписувати цей домен у налаштування Pages репозиторію tbtransport: старі версії застосунку беруть сторінки з tarasbek.github.io і перестануть відкриватися.
