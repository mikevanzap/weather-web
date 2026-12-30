# Weather — Skalička Meteo (`weather.mzapdata.com`)

Dashboard pro domácí meteostanici Weather Underground (`ISKALI85`, obec **Skalička**) jako PWA + nativní Kotlin Android aplikace (`android-app/`, `cz.skalice.meteo`).

## Produkční provoz a nasazení (CI/CD)
- **Produkční URL:** https://weather.mzapdata.com/
- **GitHub repozitář:** https://github.com/mikevanzap/weather-web (`public`, MIT)
- **Hosting:** **Cloudflare Pages** (projekt `weather-web`, napojený přímo na větev `main`) + **Cloudflare Pages Function** `/api/weather` (`functions/api/weather.js`)
- **DNS:** Cloudflare (`CNAME weather -> weather-web-djc.pages.dev`, Proxied)
- **Jak nasadit změny:**
  1. Po jakékoli úpravě webových souborů (`index.html`, `styles.css`, `js/*`, `manifest.json`, `assets/*`) **spusť synchronizaci do Androidu**:
     ```powershell
     powershell -ExecutionPolicy Bypass -File .\sync-android-assets.ps1
     ```
  2. Udělej `git commit` a `git push origin main`:
     - **Cloudflare Pages** automaticky nasadí web i `functions/api/weather.js` (~20 s).
     - **GitHub Actions** (`.github/workflows/build-android-apk.yml`) automaticky sestaví nový `SkalickaMeteo-debug-apk`.

## Bezpečnost a důležité konvence
- **Nikdy necommitovat Weather Underground API klíč** do kódu ani do Android assetů!
- V produkci běží API klíč výhradně jako zašifrovaný Secret **`WU_API_KEY`** v Cloudflare Pages (`WU_STATION_ID=ISKALI85`).
- Lokální soubor `js/local-config.js` je v `.gitignore` a skript `sync-android-assets.ps1` ho úmyslně nekopíruje.
- Název obce v UI je vždy **Skalička** (v `js/app.js` je pojistka přepisující WU `Skalice → Skalička` pro `ISKALI85`).
- Při změně statických assetů zvaž zvýšení `CACHE_NAME` v `sw.js`.
