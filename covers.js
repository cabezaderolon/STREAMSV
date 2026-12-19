(function () {
  const VER = 'v40';

  const EXTRA_COVERS = {
    'friends': `./friends.jpg?v=${VER}`,
    'onegai-my-melody-temp-1': `./my-melody.jpg?v=${VER}`,
    'no-game-no-life': `./nogamenolife.jpg?v=${VER}`,
    'death-note': `./death-note.jpg?v=${VER}`,
    'barbie-princesa-de-la-isla': `./barbielaprincesadelaisla.jpg?v=${VER}`,
    'la-era-de-hielo-1': `./laeradehielo1.jpg?v=${VER}`,
    'la-era-de-hielo-2': `./laeradehielo2.jpg?v=${VER}`,
    'valiente-2012': `./valiente.jpg?v=${VER}`,
    'spider-man-brand-new-day': `./spider-man-brand-new-day.jpg?v=${VER}`,
    'spider-man-un-nuevo-universo': 'https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=1280&q=85'
  };

  const EXTRA_SYNOPSES = {
    'spider-man-brand-new-day': 'Peter Parker enfrenta una nueva etapa como Spider-Man entre alianzas inesperadas, amenazas callejeras y el peso de su identidad.'
  };

  const MEGA_OVERRIDES = {
    'la-era-de-hielo-1': 'https://mega.nz/file/KywTgCZB#AMPZ9bFd2HkgNoQzGyiPvscBm0GMsr4krGIi2OZt5Ng',
    'la-era-de-hielo-2': 'https://mega.nz/file/q7AUQara#0Jl3i79PBa45qZg59-BycSSvD75rbrp59GVMtbKsA54',
    'spider-man-un-nuevo-universo': 'https://mega.nz/file/27p2HLLR#GI2L1PfLTXLnyz1uE5osXwRbslAue7oOdrOa3ibPNRw'
  };

  function upgradeYtThumb(url) {
    if (!url || typeof url !== 'string') return url;
    if (url.startsWith('./') || url.startsWith('data:')) return url;
    return url.replace(/\/(hqdefault|mqdefault|default)\.jpg(\?.*)?$/i, '/maxresdefault.jpg$2');
  }

  function ensureItem(items, itemData) {
    if (!items.some((i) => i.id === itemData.id)) items.push(itemData);
  }

  function applyCatalogPatch() {
    if (typeof catalogItems === 'undefined' || !Array.isArray(catalogItems)) return;

    if (typeof categories !== 'undefined' && Array.isArray(categories) && !categories.includes('Anime')) {
      const idx = categories.indexOf('Series');
      categories.splice(idx >= 0 ? idx + 1 : 1, 0, 'Anime');
    }

    if (typeof titlesSynopses !== 'undefined' && titlesSynopses) {
      Object.assign(titlesSynopses, EXTRA_SYNOPSES);
    }

    ensureItem(catalogItems, {
      id: 'spider-man-brand-new-day',
      title: 'Spider-Man: Brand New Day',
      category: 'Superhéroes',
      badge: 'Pronto',
      cover: EXTRA_COVERS['spider-man-brand-new-day'],
      synopsis: EXTRA_SYNOPSES['spider-man-brand-new-day'],
      url: ''
    });

    ensureItem(catalogItems, {
      id: 'spider-man-un-nuevo-universo',
      title: 'Spider-Man: Un Nuevo Universo',
      category: 'Animadas',
      badge: 'MEGA',
      cover: EXTRA_COVERS['spider-man-un-nuevo-universo'],
      url: MEGA_OVERRIDES['spider-man-un-nuevo-universo']
    });

    catalogItems.forEach((item) => {
      if (item.id === 'death-note') {
        item.category = 'Anime';
        const cap21 = item.seasons?.[0]?.episodes?.find((e) => e.title === 'Capítulo 21');
        if (cap21) cap21.url = 'https://mega.nz/file/6yRBjBLK#JDq3KeFDPqUskCVWgO6UyPxmlC7qm4KbX_dcnNmHYDA';
      }
      if (MEGA_OVERRIDES[item.id]) {
        item.url = MEGA_OVERRIDES[item.id];
        item.badge = 'MEGA';
      }
      item.cover = EXTRA_COVERS[item.id] || (item.cover ? upgradeYtThumb(item.cover) : item.cover);
      if (EXTRA_SYNOPSES[item.id] && !item.synopsis) item.synopsis = EXTRA_SYNOPSES[item.id];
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
