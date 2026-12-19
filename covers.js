(function () {
  const EXTRA_COVERS = {
    'friends': './friends.jpg',
    'onegai-my-melody-temp-1': './my-melody.jpg',
    'death-note': './death-note.jpg',
    'spider-man-brand-new-day': 'https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=1280&q=85',
    'spider-man-un-nuevo-universo': 'https://images.unsplash.com/photo-1635805737707-575885ab0820?auto=format&fit=crop&w=1280&q=85',
    'la-era-de-hielo-1': 'https://i.ytimg.com/vi/EgO7nlihBck/maxresdefault.jpg',
    'la-era-de-hielo-2': 'https://i.ytimg.com/vi/XEEr3ZUn6Ww/maxresdefault.jpg'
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

  function applyCatalogPatch() {
    if (typeof catalogItems === 'undefined' || !Array.isArray(catalogItems)) return;

    if (typeof categories !== 'undefined' && Array.isArray(categories) && !categories.includes('Anime')) {
      const idx = categories.indexOf('Series');
      categories.splice(idx >= 0 ? idx + 1 : 1, 0, 'Anime');
    }

    if (typeof titlesSynopses !== 'undefined' && titlesSynopses) {
      Object.assign(titlesSynopses, EXTRA_SYNOPSES);
    }

    if (!catalogItems.some((i) => i.id === 'spider-man-brand-new-day')) {
      catalogItems.push({
        id: 'spider-man-brand-new-day',
        title: 'Spider-Man: Brand New Day',
        category: 'Superhéroes',
        badge: 'Pronto',
        cover: EXTRA_COVERS['spider-man-brand-new-day'],
        synopsis: EXTRA_SYNOPSES['spider-man-brand-new-day'],
        url: ''
      });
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
        const s1 = item.seasons && item.seasons[0];
        const cap21 = s1 && Array.isArray(s1.episodes) && s1.episodes.find((e) => e.title === 'Capítulo 21');
        if (cap21) cap21.url = 'https://mega.nz/file/6yRBjBLK#JDq3KeFDPqUskCVWgO6UyPxmlC7qm4KbX_dcnNmHYDA';
      }
      if (MEGA_OVERRIDES[item.id]) {
        item.url = MEGA_OVERRIDES[item.id];
        item.badge = 'MEGA';
      }
      if (EXTRA_COVERS[item.id]) {
        item.cover = EXTRA_COVERS[item.id];
      } else if (item.cover) {
        item.cover = upgradeYtThumb(item.cover);
      }
      if (EXTRA_SYNOPSES[item.id] && !item.synopsis) {
        item.synopsis = EXTRA_SYNOPSES[item.id];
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
