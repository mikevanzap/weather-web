# Skalička Meteo · ISKALI85 (Český mobilní dashboard + Android aplikace)

Moderní meteostanice v češtině optimalizovaná pro mobilní telefony i desktop, s nativní **Android aplikací** (`android-app/`) a podporou instalace jako **PWA**.

## 3 hlavní záložky
1. **Aktuální data** — Živá teplota, pocitová teplota, rosný bod, dnešní min/max/průměr, sluneční oblouk a fáze měsíce, otočný větrný kompas (`S/SV/V/JV/J/JZ/Z/SZ`), barometr + 3h trend, vlhkost + viditelnost + riziko mlhy, srážky, slunce/UV, kvalita ovzduší (EAQI, PM2.5, PM10, NO₂, O₃) a dnešní 5min graf.
2. **Předpověď** —
   - **Biometeorologická zátěž (Bio 1–3)** počítaná ze změny tlaku (Δ hPa/24h), teplotního skoku, větru a vlhkosti + 48h graf vývoje tlaku vzduchu.
   - **Slunce, oblačnost, mlha a viditelnost (48 h)** včetně hodin slunečního svitu a hranice mlhy (`< 1 km`).
   - **Déšť, pravděpodobnost srážek a teplota (48 h)** + posuvný hodinový pás.
   - **Předpokládaný vítr a nárazy (48 h)** včetně směru.
   - **Oficiální 5denní předpověď Weather Underground v češtině (`cs-CZ`)** z vašeho API klíče + 48h kvalita ovzduší.
3. **Historie** — Přehled srážek, slunce/UV, větru a 16směrné větrné růžice, teploty, tlaku a vlhkosti pro období **Dnes (5 min)**, **7 dní hodinově**, **7 dní denně**, nebo **libovolný den z kalendáře**, včetně 7denní tabulky a exportu do CSV.

## České jednotky
- `°C`, `hPa`, `mm`, `mm/h`, `W/m²`, `km`/`m` (viditelnost), 24h čas a české datum.
- Rychlé přepínání jednotek větru mezi **`km/h`** a **`m/s`** v horní liště.

---

## Jak aplikaci používat na Androidu

### Způsob 1: Nativní Android APK (`android-app/`)
Projekt v složce `android-app/` je plnohodnotná Kotlin Android aplikace (`cz.skalice.meteo`) s:
- nativní spodní navigací, tmavou stavovou lištou, gestem **potáhnutí dolů pro obnovení (SwipeRefresh)**, tlačítkem Zpět a lokálně zabaleným ECharts pro bleskový start.

**Sestavení `.apk`:**
- **V Android Studiu:** Otevřete složku `android-app/` → *Build → Build APK(s)*.
- **Automaticky bez Android Studia (přes GitHub):** Nahrajte repozitář na GitHub — workflow `.github/workflows/build-android-apk.yml` automaticky sestaví soubor `SkalickaMeteo-debug-apk` ke stažení v záložce **Actions** a instalaci přímo do telefonu.
- Po úpravě webových souborů spusťte `.\sync-android-assets.ps1` pro aktualizaci souborů v `android-app/app/src/main/assets/www/`.

### Způsob 2: Okamžitá instalace jako PWA (bez sestavování APK)
Pokud složku nahrajete na **GitHub Pages** / **Netlify** / **Cloudflare Pages** a otevřete v Chrome na Androidu, zvolte v menu Chrome **„Nainstalovat aplikaci“ / „Přidat na plochu“** — aplikace se nainstaluje s vlastní ikonou a běží přes celou obrazovku.

### Způsob 3: Nasazení na Cloudflare Pages (s bezpečným skrytím API klíče)
Soubor `functions/api/weather.js` poskytuje serverovou proxy `/api/weather` s edge kešováním:
1. V Cloudflare Pages propojte repozitář `mikevanzap/weather-web` (bez build příkazu, výstupní složka `/`).
2. V **Settings → Variables and Secrets** přidejte tajnou proměnnou **`WU_API_KEY`** (váš Weather Underground API klíč) a volitelně `WU_STATION_ID=ISKALI85`.
3. Připojte vlastní doménu `weather.mzapdata.com` — jak web, tak nativní Android aplikace pak načítají živá data bez ukládání API klíče v prohlížeči nebo v APK.

### Způsob 4: Otevření lokálně na PC
Stačí dvakrát kliknout na **`index.html`** (s volitelným lokálním souborem `js/local-config.js` dle šablony `js/local-config.example.js`, nebo přímo přes živou proxy `weather.mzapdata.com`).
