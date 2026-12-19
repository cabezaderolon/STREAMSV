(function () {
  const DEATH_NOTE_COVER =
    'data:image/svg+xml;charset=UTF-8,' +
    encodeURIComponent(
      `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
        <defs>
          <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1">
            <stop offset="0%" stop-color="#09090b"/>
            <stop offset="55%" stop-color="#18181b"/>
            <stop offset="100%" stop-color="#450a0a"/>
          </linearGradient>
        </defs>
        <rect width="1280" height="720" fill="url(#bg)"/>
        <rect x="460" y="120" width="360" height="480" rx="14" fill="#111113" stroke="#e50914" stroke-width="4"/>
        <text x="640" y="330" text-anchor="middle" fill="#ffffff" font-family="Georgia, serif" font-size="74" font-weight="700" letter-spacing="6">DEATH</text>
        <text x="640" y="420" text-anchor="middle" fill="#e50914" font-family="Georgia, serif" font-size="74" font-weight="700" letter-spacing="6">NOTE</text>
        <text x="640" y="515" text-anchor="middle" fill="#a1a1aa" font-family="Arial, sans-serif" font-size="22" letter-spacing="8">STREAMSV</text>
      </svg>`
    );

  const EXTRA_COVERS = {
    'death-note': DEATH_NOTE_COVER,
    'spider-man-un-nuevo-universo': 'https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=1280&q=85',
    'la-era-de-hielo-1': 'https://i.ytimg.com/vi/EgO7nlihBck/maxresdefault.jpg',
    'la-era-de-hielo-2': 'https://i.ytimg.com/vi/XEEr3ZUn6Ww/maxresdefault.jpg'
  };

  const MEGA_OVERRIDES = {
    'la-era-de-hielo-1': 'https://mega.nz/file/KywTgCZB#AMPZ9bFd2HkgNoQzGyiPvscBm0GMsr4krGIi2OZt5Ng',
    'la-era-de-hielo-2': 'https://mega.nz/file/q7AUQara#0Jl3i79PBa45qZg59-BycSSvD75rbrp59GVMtbKsA54',
    'spider-man-un-nuevo-universo': 'https://mega.nz/file/27p2HLLR#GI2L1PfLTXLnyz1uE5osXwRbslAue7oOdrOa3ibPNRw'
  };

  function upgradeYtThumb(url) {
    if (!url || typeof url !== 'string') return url;
    return url.replace(/\/(hqdefault|mqdefault|default)\.jpg(\?.*)?$/i, '/maxresdefault.jpg$2');
  }

  function applyCatalogPatch() {
    if (typeof catalogItems === 'undefined' || !Array.isArray(catalogItems)) return;

    if (typeof categories !== 'undefined' && Array.isArray(categories) && !categories.includes('Anime')) {
      const idx = categories.indexOf('Series');
      categories.splice(idx >= 0 ? idx + 1 : 1, 0, 'Anime');
    }

    let spidey = catalogItems.find((i) => i.id === 'spider-man-un-nuevo-universo');
    if (!spidey) {
      catalogItems.push({
        id: 'spider-man-un-nuevo-universo',
        title: 'Spider-Man: Un Nuevo Universo',
        category: 'Animadas',
        badge: 'MEGA',
        cover: EXTRA_COVERS['spider-man-un-nuevo-universo'],
        url: MEGA_OVERRIDES['spider-man-un-nuevo-universo']
      });
    }

    catalogItems.forEach((item) => {
      if (item.id === 'death-note') {
        item.category = 'Anime';
        item.cover = DEATH_NOTE_COVER;
        const s1 = item.seasons && item.seasons[0];
        const cap21 = s1 && Array.isArray(s1.episodes) && s1.episodes.find((e) => e.title === 'Capítulo 21');
        if (cap21) cap21.url = 'https://mega.nz/file/6yRBjBLK#JDq3KeFDPqUskCVWgO6UyPxmlC7qm4KbX_dcnNmHYDA';
      }
      if (MEGA_OVERRIDES[item.id]) {
        item.url = MEGA_OVERRIDES[item.id];
        item.badge = 'MEGA';
      }
      if (item.id !== 'death-note') {
        if (EXTRA_COVERS[item.id]) {
          item.cover = EXTRA_COVERS[item.id];
        } else if (item.cover) {
          item.cover = upgradeYtThumb(item.cover);
        }
      }
    });
  }

  function refreshUI() {
    applyCatalogPatch();
    if (typeof renderCategories === 'function') renderCategories();
    if (typeof setupHeroSlides === 'function') setupHeroSlides();
    if (typeof renderCatalog === 'function') renderCatalog();
    if (typeof currentItem !== 'undefined' && currentItem && typeof renderSimilar === 'function') {
      renderSimilar(currentItem);
    }
  }

  if (typeof syncRemoteCatalog === 'function' && !syncRemoteCatalog._coversPatched) {
    const originalSync = syncRemoteCatalog;
    window.syncRemoteCatalog = async function () {
      await originalSync();
      refreshUI();
    };
    window.syncRemoteCatalog._coversPatched = true;
  }

  refreshUI();
})();
