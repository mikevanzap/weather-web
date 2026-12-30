/* ============================================================
   Interaktivní české nápovědy (Hover na webu + Tap na mobilu/Androidu)
   ============================================================ */
window.MeteoHints = (function () {
  const HINTS = {
    feelsLike: {
      title: 'Pocitová teplota',
      desc: 'Jakou teplotu skutečně vnímá lidské tělo. V chladu ji snižuje vítr (wind chill), v horku ji zvyšuje vysoká vlhkost (heat index).',
      example: 'Při 2 °C a větru 30 km/h klesá pocitová teplota zhruba na −4 °C, takže je potřeba teplejší bunda.'
    },
    dewPoint: {
      title: 'Rosný bod (Td)',
      desc: 'Teplota, na kterou by se vzduch musel ochladit, aby vodní pára zkondenzovala v rosu, mlhu nebo jinovatku. Spolehlivěji než vlhkost ukazuje, zda je venku dusno.',
      example: 'Pod 10 °C je vzduch svěží, 16–19 °C působí dusně, nad 20 °C bývá těžké letní dusno.'
    },
    humidity: {
      title: 'Relativní vlhkost vzduchu',
      desc: 'Vyjadřuje v procentech, jak moc je vzduch nasycený vodní párou oproti maximu při dané teplotě.',
      example: 'Příjemná vlhkost je 40–60 %. Nad 90 % bývá sychravo, mlha a prádlo venku téměř neschne.'
    },
    spread: {
      title: 'Rozdíl T − Td (blízkost mlhy)',
      desc: 'Rozdíl mezi aktuální teplotou vzduchu a rosným bodem. Čím menší rozdíl, tím blíže je vzduch ke kondenzaci.',
      example: 'Při teplotě 4,3 °C a rosném bodu 3,8 °C je rozdíl jen 0,5 °C → velmi vysoká šance na mlhu, rosu či namrzání skel.'
    },
    pressure: {
      title: 'Barometrický tlak a 3h trend',
      desc: 'Atmosférický tlak přepočtený na hladinu moře (normál je 1013,25 hPa). Důležitější než samotné číslo je rychlost jeho změny za poslední 3 hodiny.',
      example: 'Tlak nad 1020 hPa značí tlakovou výši a klidnější počasí. Pokles o více než 2–3 hPa za 3 hodiny často věští příchod fronty a deště.'
    },
    wind: {
      title: 'Vítr, nárazy a Beaufortova stupnice',
      desc: 'Rychlost ukazuje ustálený průměr větru, zatímco nárazy zachycují krátké silné poryvy. Beaufortova stupnice (Bft 0–12) popisuje účinek větru v přírodě.',
      example: 'Bft 2 (6–11 km/h) lehce šelestí listím, Bft 5 (29–38 km/h) rozkýve menší stromy, Bft 7+ (>50 km/h) už komplikuje chůzi.'
    },
    astro: {
      title: 'Sluneční oblouk a fáze Měsíce',
      desc: 'Ukazuje přesný východ a západ slunce, délku denního světla a aktuální polohu slunce nad obzorem. Lunární den (0–29) odpovídá fázi Měsíce.',
      example: 'Lunární den 0 = nov, den 7 = první čtvrť, den 14–15 = úplněk, den 22 = poslední čtvrť.'
    },
    visibility: {
      title: 'Viditelnost a riziko mlhy',
      desc: 'Maximální vzdálenost, na kterou jsou za dne zřetelně rozeznatelné objekty. Kombinuje modelovou dohlednost (Open-Meteo) s rosným bodem ze stanice.',
      example: 'Pod 1 000 m = mlha (pozor na silnici), 1–4 km = kouřmo/opar, nad 10 km = čistá dobrá dohlednost.'
    },
    precip: {
      title: 'Srážky (mm) a intenzita (mm/h)',
      desc: 'Úhrn srážek udává výšku vodního sloupce. Platí jednoduché pravidlo: 1 mm srážek = přesně 1 litr vody na 1 m² plochy.',
      example: '0,5–1 mm/h je slabé mrholení/déšť, 3–6 mm/h běžný vydatný déšť, nad 15 mm/h prudký liják nebo bouřka.'
    },
    solar: {
      title: 'Sluneční záření (W/m²) a UV index',
      desc: 'Osvit měří energii slunečního záření dopadající na 1 m². UV index (0–11+) určuje sílu ultrafialového záření pro pokožku.',
      example: 'Zatažený zimní den mívá 50–150 W/m², jasné letní poledne 800–1 000 W/m². Od UV 3 výše se doporučuje sluneční ochrana.'
    },
    aqi: {
      title: 'Kvalita ovzduší (EAQI, PM2.5, PM10)',
      desc: 'Evropský index kvality ovzduší (0–100+) z lokální sítě Open-Meteo. PM2.5 jsou nejjemnější prachové částice pronikající hluboko do plic, PM10 hrubší prach a pyl.',
      example: 'EAQI 0–20 = výborný vzduch, 20–40 = dobrý, nad 60 = zhoršené rozptylové podmínky (např. zimní inverze a lokální topeniště).'
    },
    bio: {
      title: 'Biometeorologická zátěž (Bio 1–3)',
      desc: 'Orientační index vlivu počasí na lidský organismus podle české 3stupňové škály. Vychází z 24h změny tlaku vzduchu, teplotního skoku, síly větru a vlhkosti.',
      example: 'Bio 1 = bez omezení · Bio 2 = mírná únava či kolísání krevního tlaku · Bio 3 = silná frontální změna (citliví lidé mívají migrény a bolesti kloubů).'
    },
    bioPressure: {
      title: 'Změna tlaku za 24 hodin (Bio tlak)',
      desc: 'Rychlý pokles nebo vzestup tlaku vzduchu je hlavním spouštěčem meteosenzitivity. Zvýrazňuje přechod tlakových front.',
      example: 'Změna do ±3 hPa za 24 h je nevýrazná. Skok nad ±6 hPa způsobuje střední biozátěž, nad ±10 hPa vysokou zátěž.'
    },
    skyFog: {
      title: 'Slunce, oblačnost a mlha (48 h)',
      desc: 'Společný přehled pokrytí oblohy mraky (%), předpokládaných minut slunečního svitu v každé hodině a dohlednosti (km).',
      example: 'Když zelená křivka viditelnosti spadne pod červenou čáru 1 km, v danou hodinu hrozí mlha. Žluté sloupce 50–60 min/h znamenají jasnou slunečnou hodinu.'
    },
    rainChance: {
      title: 'Srážky (mm) a šance deště (%)',
      desc: 'Modré sloupce ukazují očekávané množství deště v mm za hodinu, čárkovaná čára pravděpodobnost, že v danou hodinu vůbec zaprší.',
      example: 'Šance 20 % = spíše sucho, 50 % = lokální přeháňky, nad 80 % + sloupce nad 1 mm = téměř jistý déšť.'
    },
    forecastWind: {
      title: 'Předpokládaný vítr a nárazy (48 h)',
      desc: 'Modrá křivka je průměrný vítr ve výšce 10 m, oranžová čárkovaná ukazuje špičkové nárazy. Po najetí/klepnutí na graf uvidíte i směr větru.',
      example: 'Nárazy nad 50 km/h (14 m/s) už mohou lámat slabé větve a shazovat nezajištěné věci na zahradě.'
    },
    wuFiveDay: {
      title: '5denní předpověď Weather Underground',
      desc: 'Oficiální předpověď služby The Weather Company načtená přímo vaším WU API klíčem v češtině, rozdělená na denní a noční úseky.',
      example: 'Údaj „Déšť 85 % (4,1 mm)“ znamená vysokou pravděpodobnost, že během dne spadne kolem 4 litrů vody na m².'
    },
    histRain: {
      title: 'Historie srážek ze stanice',
      desc: 'Modrá schodovitá plocha zobrazuje celkový nasčítaný úhrn za den (mm), světle modré sloupce zachycují okamžitou intenzitu deště (mm/h).',
      example: 'Vodorovná čára znamená, že nepršelo. Prudký schod nahoru přesně odhalí čas a sílu konkrétní přeháňky.'
    },
    histSun: {
      title: 'Historie slunečního záření a UV',
      desc: 'Zlatá křivka ukazuje průběh slunečního osvitu (W/m²) z čidla vaší stanice, fialová křivka zaznamenává UV index.',
      example: 'Plynulý hladký „zvon“ značí jasný slunečný den bez mráčku. „Zubatá“ křivka ukazuje střídání slunce a mraků.'
    },
    histWind: {
      title: 'Historie větru a nárazů',
      desc: 'Porovnání průměrné rychlosti větru a maximálních nárazů naměřených anemometrem stanice ISKALI85.',
      example: 'Velký rozdíl mezi modrou (průměr) a oranžovou (náraz) čarou typicky ukazuje na nárazový frontální nebo bouřkový vítr.'
    },
    windRose: {
      title: 'Větrná růžice (16 směrů)',
      desc: 'Polární graf ukazuje, odkud vítr během vybraného období nejčastěji foukal. Delší výseč = častější směr, barva = síla větru.',
      example: 'Pokud je nejdelší rameno u ZJZ, vítr nejčastěji vanul od západo-jihozápadu (v ČR nejčastější převládající proudění).'
    },
    histTemp: {
      title: 'Historie teploty, pocitové teploty a rosného bodu',
      desc: 'Detailní průběh teplot ze stanice s vyznačeným bodem mrazu (0 °C). Pomocí spodního posuvníku nebo kolečka myši můžete graf libovolně přiblížit.',
      example: 'V místech, kde se modrá čárkovaná čára rosného bodu téměř dotýká červené teploty, byla venku mlha nebo silná rosa.'
    },
    histPressure: {
      title: 'Historie barometrického tlaku',
      desc: 'Vývoj tlaku vzduchu (hPa) vůči standardní hodnotě 1013,25 hPa.',
      example: 'Plynulý vzestup po dešti signalizuje přechod do stabilnějšího a jasnějšího počasí.'
    },
    histHumidity: {
      title: 'Historie vlhkosti a rozdílu T − Td',
      desc: 'Modrá plocha ukazuje relativní vlhkost (%), fialová čárkovaná čára rozdíl teploty a rosného bodu (Δ °C).',
      example: 'Když fialová čára klesne k 0–1 °C a vlhkost stoupne k 95–100 %, vzduch je zcela nasycený (mlha/rosa).'
    }
  };

  let popoverEl = null;
  let activeTrigger = null;
  let hideTimer = null;
  let pinned = false;

  function ensurePopover() {
    if (popoverEl) return popoverEl;
    popoverEl = document.createElement('div');
    popoverEl.id = 'hintPopover';
    popoverEl.className = 'hint-popover hidden';
    popoverEl.setAttribute('role', 'tooltip');
    popoverEl.innerHTML = `
      <div class="hint-pop-head">
        <strong id="hintPopTitle"></strong>
        <button type="button" class="hint-pop-close" id="hintPopClose" aria-label="Zavřít nápovědu">✕</button>
      </div>
      <p class="hint-pop-desc" id="hintPopDesc"></p>
      <div class="hint-pop-example">
        <span class="hint-ex-label">Příklad:</span>
        <span id="hintPopExample"></span>
      </div>
    `;
    document.body.appendChild(popoverEl);

    popoverEl.addEventListener('mouseenter', () => {
      if (hideTimer) clearTimeout(hideTimer);
    });
    popoverEl.addEventListener('mouseleave', () => {
      if (!pinned) scheduleHide();
    });
    popoverEl.querySelector('#hintPopClose').addEventListener('click', (e) => {
      e.stopPropagation();
      hide(true);
    });
    return popoverEl;
  }

  function positionPopover(trigger) {
    const pop = ensurePopover();
    const vw = window.innerWidth;
    const vh = window.innerHeight;

    // Na úzkých mobilech ukotvit elegantně jako spodní kartu nad navigací
    if (vw <= 640) {
      pop.classList.add('mobile-sheet');
      pop.style.left = '';
      pop.style.top = '';
      return;
    }

    pop.classList.remove('mobile-sheet');
    const rect = trigger.getBoundingClientRect();
    const popW = Math.min(340, vw - 24);
    pop.style.width = `${popW}px`;

    // Změříme výšku po zobrazení
    const popH = pop.offsetHeight || 160;
    let top = rect.bottom + 10;
    if (top + popH > vh - 14) {
      top = Math.max(12, rect.top - popH - 10);
    }
    let left = rect.left + rect.width / 2 - popW / 2;
    left = Math.max(12, Math.min(vw - popW - 12, left));

    pop.style.left = `${Math.round(left)}px`;
    pop.style.top = `${Math.round(top)}px`;
  }

  function show(trigger, isPinned) {
    const key = trigger.getAttribute('data-hint');
    const data = HINTS[key];
    if (!data) return;

    if (hideTimer) clearTimeout(hideTimer);
    activeTrigger = trigger;
    pinned = Boolean(isPinned);

    const pop = ensurePopover();
    pop.querySelector('#hintPopTitle').textContent = data.title;
    pop.querySelector('#hintPopDesc').textContent = data.desc;
    pop.querySelector('#hintPopExample').textContent = data.example;

    pop.classList.remove('hidden');
    positionPopover(trigger);
    pop.classList.add('visible');
  }

  function scheduleHide() {
    if (hideTimer) clearTimeout(hideTimer);
    hideTimer = setTimeout(() => hide(false), 160);
  }

  function hide(force) {
    if (!popoverEl) return;
    if (pinned && !force) return;
    pinned = false;
    activeTrigger = null;
    popoverEl.classList.remove('visible');
    popoverEl.classList.add('hidden');
  }

  function init() {
    const triggers = document.querySelectorAll('[data-hint]');
    triggers.forEach((el) => {
      el.classList.add('has-hint');
      if (!el.hasAttribute('tabindex')) el.setAttribute('tabindex', '0');

      // Přidáme nenápadnou ikonu „i“ pro jasnou vizuální nápovědu
      if (!el.querySelector('.hint-dot-icon')) {
        const icon = document.createElement('span');
        icon.className = 'hint-dot-icon';
        icon.setAttribute('aria-hidden', 'true');
        icon.textContent = 'i';
        el.appendChild(icon);
      }

      // Desktop hover
      el.addEventListener('mouseenter', () => {
        if (window.matchMedia('(hover: hover)').matches) {
          show(el, false);
        }
      });
      el.addEventListener('mouseleave', () => {
        if (window.matchMedia('(hover: hover)').matches && !pinned) {
          scheduleHide();
        }
      });

      // Kliknutí / klepnutí (funguje na mobilu i desktopu)
      el.addEventListener('click', (e) => {
        e.stopPropagation();
        if (activeTrigger === el && pinned) {
          hide(true);
        } else {
          show(el, true);
        }
      });

      // Klávesnice (přístupnost)
      el.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          show(el, true);
        } else if (e.key === 'Escape') {
          hide(true);
        }
      });
    });

    // Zavření kliknutím mimo nebo při scrollování
    document.addEventListener('click', (e) => {
      if (!popoverEl || popoverEl.classList.contains('hidden')) return;
      if (!popoverEl.contains(e.target) && (!activeTrigger || !activeTrigger.contains(e.target))) {
        hide(true);
      }
    });

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') hide(true);
    });

    window.addEventListener('scroll', () => {
      if (activeTrigger && !popoverEl.classList.contains('hidden') && window.innerWidth > 640) {
        positionPopover(activeTrigger);
      }
    }, { passive: true });

    window.addEventListener('resize', () => hide(true));
  }

  return { init, hide, HINTS };
})();
