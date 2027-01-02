/* ÍNDICE: 0) catálogo por secciones · BLOQUES = tu código en el mismo orden
   · al final: PORTADAS, REPRODUCTOR, CARGA, INSTALAR APP */
function plano(d){ if(!d.secciones) return d;
  return {...d, categories:['Todos',...d.secciones.map(s=>s.seccion)],
    items:d.secciones.flatMap(s=>s.titulos.map(t=>({...t,category:s.seccion})))}; }

/* ========== BLOQUE 1 ========== */
;const PLAYER_ERROR_MSG = 'lo sentimos, estamos teniendo problemas con este video en este momento:(';
    const playIcon = (cls = 'text-[#e50914]') =>
      `<svg class="w-3.5 h-3.5 shrink-0 ${cls}" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"></polygon></svg>`;
    const R2_PUBLIC_BASE = 'https://pub-e8643aa4e86d4709b18ec0272cbc92e6.r2.dev';
    const R2_DEFAULT_PREFIX = 'Streamsv/';
    const DEFAULT_HF_DATASET_BASE = 'https://huggingface.co/datasets/cabezaderolon/Peliculas/resolve/main/';

    function resolveStreamUrl(obj) {
      if (!obj) return '';
      if (obj.streamUrl && String(obj.streamUrl).trim()) return String(obj.streamUrl).trim();
      if (obj.r2Key && String(obj.r2Key).trim()) {
        const cleanKey = String(obj.r2Key).replace(/^\/+/, '');
        const prefix = cleanKey.includes('/') ? '' : R2_DEFAULT_PREFIX;
        return `${R2_PUBLIC_BASE}/${prefix}${cleanKey}`;
      }
      return '';
    }

    function resolvePlayableSource(obj) {
      if (obj?.hfUrl && String(obj.hfUrl).trim()) return String(obj.hfUrl).trim();
      return resolveStreamUrl(obj) || obj?.url || '';
    }

    function guessNextHfUrl(item, seasonNum, epIndex) {
      if (!item || seasonNum < 1 || epIndex < 0) return '';
      const baseSlug = String(item.id || '')
        .toLowerCase()
        .replace(/[^a-z0-9._-]+/g, '-')
        .replace(/^-+|-+$/g, '');
      if (!baseSlug) return '';

      const epNum = epIndex + 1;
      const fileName = `${baseSlug}-${seasonNum}x${epNum}.mp4`;

      const seasonObj = item.seasons?.find((s) => Number(s.season) === Number(seasonNum));
      const existingWithHf = seasonObj?.episodes?.find((e) => e?.hfUrl);
      if (existingWithHf?.hfUrl) {
        const slashIdx = existingWithHf.hfUrl.lastIndexOf('/');
        if (slashIdx !== -1) {
          return `${existingWithHf.hfUrl.slice(0, slashIdx + 1)}${fileName}`;
        }
      }
      return `${DEFAULT_HF_DATASET_BASE}${fileName}`;
    }

    function resolveEpisodeSourceWithDefault(item, seasonObj, epObj, epIndex) {
      const explicit = resolvePlayableSource(epObj);
      if (explicit) return explicit;
      const seasonNum = Number(seasonObj?.season ?? 1);
      return guessNextHfUrl(item, seasonNum, epIndex);
    }

    const REMOTE_CATALOG_URL = './catalog.json';
    const LS_PLAYLIST = 'streamsv_pl_';
    const LS_CATALOG_CACHE = 'streamsv_remote_catalog_v52';
    const LS_PROGRESS = 'streamsv_progress_v1';

    const EP_IDLE = 'px-3 py-2 rounded text-xs font-semibold text-left cursor-pointer inline-flex items-center gap-2 w-full bg-white/10 text-neutral-200 hover:bg-white/20';
    const EP_ACTIVE = 'px-3 py-2 rounded text-xs font-bold text-left cursor-pointer inline-flex items-center gap-2 w-full bg-[#e50914] text-white';
    const S_IDLE = 'px-3 py-1 rounded text-xs font-bold whitespace-nowrap cursor-pointer bg-white/10 text-neutral-200 hover:bg-white/20';
    const S_ACTIVE = 'px-3 py-1 rounded text-xs font-bold whitespace-nowrap cursor-pointer bg-[#e50914] text-white';

    function lsGet(k, f) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : f; } catch (e) { return f; } }
    function lsSet(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }

    function getProgress(itemId) {
      const all = lsGet(LS_PROGRESS, {});
      return all[itemId] || { watched: {} };
    }

    function markWatched(itemId, key) {
      if (!itemId || !key) return;
      const all = lsGet(LS_PROGRESS, {});
      const prev = all[itemId] || { watched: {} };
      all[itemId] = { watched: { ...(prev.watched || {}), [key]: true } };
      lsSet(LS_PROGRESS, all);
    }

    function epKey(seasonIdx, epIdx) {
      return `s${seasonIdx}_e${epIdx}`;
    }

    let catalogItems = [];
    let categories = ['Todos', 'Series', 'Anime', 'Princesas', 'Animadas', 'Acción & Aventura', 'Románticas', 'Guerra', 'Superhéroes'];
    let titlesSynopses = {};
    let activeCategory = 'Todos';
    let heroSlides = [];
    let heroIndex = 0;
    let heroTimer = null;
    let hlsInstance = null;
    let ytPlayer = null;
    let ytWaitTimer = null;
    let ytFailTimer = null;
    let ytConfirmed = false;
    let svHideTimer = null;
    let currentItem = null;
    let currentSeason = null;
    let episodeIds = [];
    let manualEpisodes = [];
    let activeManualIndex = 0;
    let deferredPrompt = null;

    const findItem = (id) => catalogItems.find((i) => i.id === id);
    const escapeHtml = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const synopsisFor = (item) => (item.synopsis && item.synopsis.trim()) || titlesSynopses[item.id] || `Disfruta de ${item.title} en ${item.category}.`;

    const ART_FALLBACK = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#2a0b0e"/><stop offset="1" stop-color="#0b0b0b"/></linearGradient></defs><rect width="1280" height="720" fill="url(#g)"/><polygon points="580,270 580,450 730,360" fill="#e50914" fill-opacity=".85"/></svg>'
    );

    function artFor(item) {
      const key = String(item.id || item.title || '');
      const h = [...key].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 0) % 360;
      const h2 = (h + 55) % 360;
      const letter = escapeHtml((String(item.title || '?').trim()[0] || '?').toUpperCase());
      const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
<defs>
<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},55%,26%)"/><stop offset="1" stop-color="hsl(${h2},60%,8%)"/></linearGradient>
<radialGradient id="r" cx="62%" cy="38%" r="55%"><stop offset="0" stop-color="hsl(${h2},85%,58%)" stop-opacity=".45"/><stop offset="1" stop-color="hsl(${h2},85%,58%)" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1280" height="720" fill="url(#b)"/>
<rect width="1280" height="720" fill="url(#r)"/>
<circle cx="760" cy="300" r="250" fill="none" stroke="hsl(${h2},85%,78%)" stroke-opacity=".18" stroke-width="2"/>
<text x="700" y="480" text-anchor="middle" font-family="Georgia, serif" font-weight="700" font-size="460" fill="hsl(${h2},85%,85%)" fill-opacity=".16">${letter}</text>
<polygon points="680,235 680,365 790,300" fill="#ffffff" fill-opacity=".85"/>
</svg>`;
      return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }

    const LS_FILES = 'streamsv_repo_files_v1';
    const CONFUSABLES = { 'а': 'a', 'е': 'e', 'о': 'o', 'р': 'p', 'с': 'c', 'х': 'x', 'у': 'y', 'і': 'i', 'ј': 'j', 'ѕ': 's', 'ο': 'o', 'ν': 'v', 'ı': 'i' };
    function normName(s) {
      return String(s).normalize('NFKD')
        .replace(/[\u0370-\u03FF\u0400-\u04FF\u0131]/g, (ch) => CONFUSABLES[ch] || ch)
        .replace(/[^\x21-\x7E]/g, '')
        .toLowerCase();
    }

    let repoFilesPromise = null;
    function getRepoFiles() {
      if (repoFilesPromise) return repoFilesPromise;
      repoFilesPromise = (async () => {
        const cached = lsGet(LS_FILES, null);
        if (cached && Date.now() - cached.t < 30 * 60 * 1000) return cached.map;
        const owner = location.hostname.endsWith('.github.io') ? location.hostname.split('.')[0] : null;
        const repo = location.pathname.split('/')[1];
        if (!owner || !repo) return {};
        const res = await fetch(`https://api.github.com/repos/${owner}/${repo}/contents/`);
        if (!res.ok) throw new Error('api');
        const files = await res.json();
        const map = {};
        for (const f of files) if (f.type === 'file') map[normName(f.name)] = f.name;
        lsSet(LS_FILES, { t: Date.now(), map });
        return map;
      })().catch(() => ({}));
      return repoFilesPromise;
    }

    async function healLocalImage(img, item) {
      img.dataset.healed = '1';
      const src = img.getAttribute('src') || '';
      let base = src.split('?')[0].replace(/^\.\//, '');
      try { base = decodeURIComponent(base); } catch (e) {}
      const map = await getRepoFiles();
      const real = map[normName(base)];
      if (real && real !== base) { img.src = './' + encodeURIComponent(real); return; }
      img.onerror = null;
      img.src = item ? artFor(item) : ART_FALLBACK;
    }

    const SYNOPSIS_OVERRIDES = {
      'anatomia-segun-grey': 'Drama médico centrado en la residencia quirúrgica de Meredith Grey y sus compañeros en Seattle, entre casos extremos, guardias interminables y relaciones personales.',
      'onegai-my-melody-temp-1': 'My Melody y sus amigos de Mariland viven aventuras llenas de ternura, magia y amistad, mientras la traviesa Kuromi no deja de complicarles los planes.',
      'no-game-no-life': 'Sora y Shiro, dos hermanos invencibles en los videojuegos, son transportados a Disboard, un mundo donde todo se decide mediante juegos.',
      'friends': 'Seis amigos en Nueva York comparten amores, trabajos, enredos y mucho café en el sofá de Central Perk.'
    };

    function handleThumbError(img) {
      const src = img.getAttribute('src') || '';
      if (src.startsWith('data:image/svg+xml')) return;
      if (src.includes('maxresdefault.jpg')) { img.src = src.replace('maxresdefault.jpg', 'sddefault.jpg'); return; }
      if (src.includes('sddefault.jpg')) { img.src = src.replace('sddefault.jpg', 'hqdefault.jpg'); return; }
      const item = catalogItems.find((i) => i.title === img.alt);
      // reintenta tu link antes de usar la imagen generada
      const tries = Number(img.dataset.tries || 0);
      if (/^https?:/.test(src) && tries < 4) {
        img.dataset.tries = tries + 1;
        let next = src.split('#')[0];
        if (tries === 2) next = next.replace('%E2%80%8B', '');
        window.caches?.open('sv-img-v1').then((c) => c.delete(src.split('#')[0])).catch(() => {});
        const expected = img.getAttribute('src');
        setTimeout(() => { if (img.getAttribute('src') === expected) img.src = next + '#r' + (tries + 1); }, 1000 * (tries + 1));
        return;
      }
      if (!/^(https?:|data:)/.test(src) && !img.dataset.healed) { healLocalImage(img, item); return; }
      img.onerror = null;
      img.src = item ? artFor(item) : ART_FALLBACK;
    }

    const ytFrameUrl = (id) => `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
    const extractYouTubeId = (url) => String(url || '').match(/(?:youtube\.com\/(?:watch\?(?:.*&)?v=|embed\/|shorts\/)|youtu\.be\/)([a-zA-Z0-9_-]{11})/)?.[1] || null;
    const extractPlaylistId = (url) => String(url || '').match(/[?&]list=([a-zA-Z0-9_-]+)/)?.[1] || null;
    const toWatchYouTubeUrl = (url) => { const id = extractYouTubeId(url); return id ? `https://www.youtube.com/watch?v=${id}` : url; };
    const getCachedPlaylist = (item) => { const listId = item.playlistUrl ? extractPlaylistId(item.playlistUrl) : null; return listId ? lsGet(LS_PLAYLIST + listId, null) : null; };

    function getFirstEpisodesFromItem(item) {
      if (Array.isArray(item.seasons) && item.seasons.length) {
        return item.seasons.find((x) => Array.isArray(x.episodes) && x.episodes.length)?.episodes || [];
      }
      return Array.isArray(item.episodes) ? item.episodes : [];
    }

    // Opcional: clave gratuita de themoviedb.org (mejores portadas horizontales, sobre todo de películas)
    const TMDB_API_KEY = '299a46eca550f45c014b549f9525152a';
    const LS_ART = 'streamsv_art_v3';
    const artCache = lsGet(LS_ART, {});
    const titleKey = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, 'y').replace(/\band\b/g, 'y').replace(/\(.*?\)/g, '').replace(/[^a-z0-9]+/g, '');
    const getJson = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(r.status); return r.json(); };

    async function findArt(item) {
      const name = item.searchTitle || item.title.replace(/\s*\(.*?\)|\s+Temp\s*\d+$/gi, '');
      const want = titleKey(name), q = encodeURIComponent(name);
      const isSeries = Boolean(item.seasons || item.playlistUrl);
      const sameYear = (d) => !item.year || String(d || '').startsWith(String(item.year));
      if (TMDB_API_KEY) {
        const r = await getJson(`https://api.themoviedb.org/3/search/${isSeries ? 'tv' : 'movie'}?api_key=${TMDB_API_KEY}&language=es-MX&query=${q}`);
        const en = await getJson(`https://api.themoviedb.org/3/search/${isSeries ? 'tv' : 'movie'}?api_key=${TMDB_API_KEY}&language=en-US&query=${q}`);
        const hit = [...r.results, ...en.results].find((x) => [x.name, x.title, x.original_name, x.original_title].some((t) => titleKey(t) === want) && sameYear(x.first_air_date || x.release_date));
        if (hit) {
          const img = (p, w) => p ? `https://image.tmdb.org/t/p/${w}${p}` : '';
          return { cover: img(hit.backdrop_path, 'w780') };
        }
      }
      if (isSeries) {
        const r = await getJson(`https://api.tvmaze.com/search/shows?q=${q}`);
        const hit = r.map((x) => x.show).find((s) => titleKey(s.name) === want && sameYear(s.premiered));
        if (hit) {
          const imgs = await getJson(`https://api.tvmaze.com/shows/${hit.id}/images`);
          const bg = imgs.find((i) => i.type === 'background')?.resolutions?.original?.url || '';
          if (bg) return { cover: bg };
        }
      }
      if (item.category === 'Anime') {
        const r = await getJson(`https://kitsu.io/api/edge/anime?filter%5Btext%5D=${q}`);
        const hit = r.data.map((x) => x.attributes).find((a) => [a.canonicalTitle, ...Object.values(a.titles || {})].some((t) => titleKey(t) === want));
        if (hit?.coverImage?.original) return { cover: hit.coverImage.original };
      }
      for (const lang of ['es', 'en']) {
        const r = await getJson(`https://${lang}.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&gsrsearch=${q}&prop=pageimages&piprop=thumbnail&pithumbsize=800&pilicense=any`);
        const hit = Object.values(r.query?.pages || {}).find((p) => titleKey(p.title) === want && p.thumbnail);
        if (hit && hit.thumbnail.width >= hit.thumbnail.height * 1.3) return { cover: hit.thumbnail.source };
      }
      return null;
    }

    const ART_WAIT = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 16 9"><rect width="16" height="9" fill="#222"/></svg>');
    const artPending = new Set();
    const needsArt = (item) => !item.portadaFija;

    function paintArt(item) {
      document.querySelectorAll('img').forEach((img) => { if (img.alt === item.title) img.src = coverFor(item); });
    }

    async function fillMissingArt() {
      const queue = catalogItems.filter((i) => needsArt(i) && !artCache[i.id]?.cover && !(artCache[i.id]?.miss > Date.now() - 86400000));
      queue.forEach((i) => artPending.add(i.id));
      renderCatalog();
      const worker = async () => {
        let item;
        while ((item = queue.shift())) {
          try {
            const art = await findArt(item);
            artCache[item.id] = art?.cover ? art : { miss: Date.now() };
          } catch (e) {}
          artPending.delete(item.id);
          lsSet(LS_ART, artCache);
          paintArt(item);
        }
      };
      await Promise.all([worker(), worker(), worker()]);
      }

    // descarga todas las portadas en segundo plano; el service worker las guarda
    function preloadCovers() {
      const queue = catalogItems.map(coverFor).filter((u) => /^(https?:|\.\/)/.test(u));
      const next = () => {
        const url = queue.shift();
        if (!url) return;
        const im = new Image();
        im.onload = im.onerror = next;
        im.src = url;
      };
      for (let n = 0; n < 4; n++) next();
    }

    function coverFor(item) {
      if (!item.cover && artCache[item.id]?.cover) return artCache[item.id].cover;
      if (!item.cover && artPending.has(item.id)) return ART_WAIT;
      if (item.cover) {
        const raw = String(item.cover);
        if (raw.startsWith('./') || raw.startsWith('data:image/svg+xml')) return raw;
        return raw.replace(/\/(hqdefault|mqdefault|default)\.jpg(\?.*)?$/i, '/maxresdefault.jpg$2');
      }
      const cached = getCachedPlaylist(item);
      if (cached?.length) return ytFrameUrl(cached[0]);
      const eps = getFirstEpisodesFromItem(item);
      const ytEp = eps.length ? extractYouTubeId(eps[0].url || '') : null;
      if (ytEp) return ytFrameUrl(ytEp);
      const ytUrl = extractYouTubeId(item.url || '');
      return ytUrl ? ytFrameUrl(ytUrl) : artFor(item);
    }

    function heroBackdropFor(item) {
      return item.backdrop || coverFor(item);
    }

    function badgeFor(item) {
      const cached = getCachedPlaylist(item);
      if (cached?.length) return `${cached.length} eps.`;
      if (Array.isArray(item.seasons) && item.seasons.length) {
        if (item.seasons.length === 1) {
          const count = item.seasons[0].episodes?.length || 0;
          return count ? `${count} eps.` : 'Temp 1';
        }
        return `Temp 1–${item.seasons.length}`;
      }
      const eps = getFirstEpisodesFromItem(item);
      return eps.length ? `${eps.length} eps.` : (item.badge || (item.playlistUrl ? 'Playlist' : 'Video'));
    }

    function renderCategories() {
      const html = categories.map((cat) => {
        const active = activeCategory === cat;
        return `<button onclick="selectCategory('${cat}')" class="px-4 py-1.5 rounded-full text-xs font-bold whitespace-nowrap cursor-pointer border transition ${active ? 'bg-white text-black border-white' : 'bg-transparent text-neutral-200 border-white/30 hover:border-white'}">${cat}</button>`;
      }).join('');
      document.getElementById('categoryBar').innerHTML = html;
      document.getElementById('categoryBarMobile').innerHTML = html;
    }

    function selectCategory(cat) {
      activeCategory = cat;
      document.getElementById('sectionTitle').textContent = cat === 'Todos' ? 'Todo el Catálogo' : cat;
      renderCategories();
      renderCatalog();
    }

    function resetFilters() { document.getElementById('searchInput').value = ''; selectCategory('Todos'); }

    function setupHeroSlides() {
      const featuredIds = ['harry-potter','anatomia-segun-grey','breaking-bad','friends','the-good-doctor','dragon-ball-z-kai','death-note','spider-man-un-nuevo-universo','iron-man','rapidos-y-furiosos-1'];
      const picked = featuredIds.map((id) => findItem(id)).filter(Boolean);
      heroSlides = picked.length ? picked : catalogItems.slice(0, 6);
      heroIndex = 0;
      renderHero();
      restartHeroTimer();
      const sec = document.getElementById('heroSection');
      let x0 = null;
      sec.ontouchstart = (e) => { x0 = e.touches[0].clientX; };
      sec.ontouchend = (e) => {
        if (x0 === null) return;
        const dx = e.changedTouches[0].clientX - x0; x0 = null;
        if (Math.abs(dx) > 40) { goToHeroSlide(heroIndex + (dx < 0 ? 1 : -1)); restartHeroTimer(); }
      };
    }

    function restartHeroTimer() {
      clearInterval(heroTimer);
      if (heroSlides.length > 1) heroTimer = setInterval(() => goToHeroSlide(heroIndex + 1), 7000);
    }

    function renderHero() {
      const wrap = document.getElementById('heroWrapper');
      const q = document.getElementById('searchInput').value.trim();
      wrap.hidden = !heroSlides.length || activeCategory !== 'Todos' || Boolean(q);
      if (wrap.hidden) return;
      const item = heroSlides[heroIndex];
      const bg = document.getElementById('heroBackdrop');
      bg.alt = item.title;
      if (bg.dataset.id !== item.id) {
        bg.dataset.id = item.id;
        delete bg.dataset.tries;
        bg.onerror = () => handleThumbError(bg);
        bg.src = coverFor(item);
      }
      document.getElementById('heroBadge').textContent = badgeFor(item);
      document.getElementById('heroCategory').textContent = item.category;
      document.getElementById('heroTitle').textContent = item.title;
      document.getElementById('heroSynopsis').textContent = synopsisFor(item);
      document.getElementById('heroDots').innerHTML = heroSlides.map((_, i) => `<button type="button" aria-label="Destacado ${i + 1}" onclick="goToHeroSlide(${i}); restartHeroTimer()" class="${i === heroIndex ? 'on' : ''}"></button>`).join('');
    }

    function goToHeroSlide(i) { heroIndex = (i + heroSlides.length) % heroSlides.length; renderHero(); }
    function playHeroItem() { const it = heroSlides[heroIndex]; if (it) openPlayerModal(it.id, { autoplay: true }); }
    function openDetailsFromHero() { const it = heroSlides[heroIndex]; if (it) openPlayerModal(it.id); }

    function cardTemplate(item) {
      return `
        <div onclick="openPlayerModal('${escapeHtml(item.id)}')" class="nf-card group relative shrink-0 w-44 sm:w-56 md:w-auto snap-start rounded-md overflow-hidden cursor-pointer bg-[#181818] ring-1 ring-white/10 hover:ring-white/60">
          <div class="relative aspect-video">
            <img src="${escapeHtml(coverFor(item))}" alt="${escapeHtml(item.title)}" loading="lazy" decoding="async" onerror="handleThumbError(this)" class="w-full h-full object-cover" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/95 via-black/35 to-transparent"></div>
            <span class="absolute top-2 left-2 bg-black/80 text-[10px] font-bold px-2 py-0.5 rounded text-white">${escapeHtml(badgeFor(item))}</span>
            <div class="absolute inset-x-0 bottom-0 p-2.5">
              <h3 class="text-xs sm:text-sm font-bold text-white leading-snug line-clamp-2 drop-shadow">${escapeHtml(item.title)}</h3>
            </div>
          </div>
        </div>
      `;
    }

    const plain = (s) => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/&/g, ' y ').replace(/[^a-z0-9]+/g, ' ').trim();

    function renderCatalog() {
      renderHero();
      const q = plain(document.getElementById('searchInput').value);
      const filtered = catalogItems.filter((item) => {
        const matchCat = activeCategory === 'Todos' || item.category === activeCategory;
        const matchQ = !q || [item.title, item.searchTitle, item.category, synopsisFor(item)].some((t) => plain(t).includes(q) || plain(t).replace(/ /g, '').includes(q.replace(/ /g, '')));
        return matchCat && matchQ;
      });
      document.getElementById('resultsCount').textContent = `${filtered.length} título(s)`;
      const container = document.getElementById('catalogContent');
      if (activeCategory === 'Todos' && !q) {
        container.innerHTML = categories.filter((c) => c !== 'Todos').map((cat) => {
          const items = filtered.filter((i) => i.category === cat);
          if (!items.length) return '';
          return `
            <section class="space-y-2.5">
              <div class="flex items-center justify-between">
                <h3 class="text-base sm:text-lg font-extrabold text-white">${escapeHtml(cat)}</h3>
                <button onclick="selectCategory('${escapeHtml(cat)}')" class="text-xs font-bold text-neutral-300 hover:text-white cursor-pointer">Ver todo ›</button>
              </div>
              <div class="flex md:grid md:grid-cols-4 lg:grid-cols-5 gap-3 overflow-x-auto md:overflow-visible scrollbar-hide pb-2 snap-x snap-mandatory">
                ${items.map(cardTemplate).join('')}
              </div>
            </section>
          `;
        }).join('');
      } else {
        container.innerHTML = `<div class="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">${filtered.map(cardTemplate).join('')}</div>`;
      }
    }

    async function lockLandscapeSafe() {
      try {
        if (screen.orientation && typeof screen.orientation.lock === 'function') {
          await screen.orientation.lock('landscape');
          return true;
        }
      } catch (e) {}
      return false;
    }
    function unlockOrientationSafe() { try { screen.orientation?.unlock?.(); } catch (e) {} }

    async function toggleFullscreenLandscape() {
      const stage = document.getElementById('mediaStage');
      if (!stage) return;
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      if (!isFs) {
        const req = stage.requestFullscreen || stage.webkitRequestFullscreen;
        if (req) { try { await req.call(stage); } catch (e) {} }
        const locked = await lockLandscapeSafe();
        if (!locked) stage.classList.add('force-landscape-rotate');
      } else {
        stage.classList.remove('force-landscape-rotate');
        const exit = document.exitFullscreen || document.webkitExitFullscreen;
        if (exit) { try { await exit.call(document); } catch (e) {} }
        unlockOrientationSafe();
      }
    }

    document.addEventListener('fullscreenchange', () => {
      if (!document.fullscreenElement && !document.webkitFullscreenElement) {
        unlockOrientationSafe();
        document.getElementById('mediaStage')?.classList.remove('force-landscape-rotate');
      }
    });

    function setFallbackLink(url) {
      const link = document.getElementById('directFallbackLink');
      link.href = url || '#';
      link.classList.toggle('hidden', !url);
    }

    function setVideoStageVisible(show) {
      document.getElementById('videoContainer').classList.toggle('hidden', !show);
      document.getElementById('stopInlineBtn').classList.toggle('hidden', !show);
      document.getElementById('playerWatermark')?.classList.toggle('hidden', !show);
    }

    function syncEpisodeButtons(activeIdx, total) {
      const seasonIdx = Math.max(0, currentItem?.seasons?.indexOf(currentSeason) ?? 0);
      const prog = currentItem ? getProgress(currentItem.id) : { watched: {} };
      document.querySelectorAll('#episodesGrid button').forEach((b, i) => {
        const isWatched = Boolean(prog.watched?.[epKey(seasonIdx, i)]);
        const titleText = b.querySelector('span.truncate')?.textContent || `Capítulo ${i + 1}`;
        if (i === activeIdx) {
          b.className = `${EP_ACTIVE} justify-between`;
          b.innerHTML = `<span class="inline-flex items-center gap-2 min-w-0">${playIcon('text-white')}<span class="truncate">${escapeHtml(titleText)}</span></span>${isWatched ? '<span class="text-[10px] uppercase tracking-wider font-extrabold opacity-90 shrink-0">visto</span>' : ''}`;
        } else {
          b.className = `${EP_IDLE} ${isWatched ? 'ep-watched' : ''} justify-between`;
          b.innerHTML = `<span class="inline-flex items-center gap-2 min-w-0">${playIcon(isWatched ? 'text-emerald-200' : 'text-[#e50914]')}<span class="truncate">${escapeHtml(titleText)}</span></span>${isWatched ? '<span class="text-[10px] uppercase tracking-wider font-extrabold opacity-90 shrink-0">visto</span>' : ''}`;
        }
      });
      document.getElementById('prevBtn').disabled = activeIdx <= 0;
      document.getElementById('nextBtn').disabled = activeIdx >= total - 1;
      document.getElementById('episodeBar').classList.remove('hidden');
    }

    function destroyPlayers() {
      if (hlsInstance) { hlsInstance.destroy(); hlsInstance = null; }
      if (ytPlayer?.destroy) { try { ytPlayer.destroy(); } catch (e) {} }
      ytPlayer = null;
      clearInterval(ytWaitTimer);
      clearTimeout(ytFailTimer);
      clearTimeout(svHideTimer);
      svHideTimer = null;
      ytConfirmed = false;
      episodeIds = [];
      manualEpisodes = [];
      activeManualIndex = 0;
      document.getElementById('playerNotice').classList.add('hidden');
      setFallbackLink('');
      document.getElementById('videoContainer').innerHTML = '';
      setVideoStageVisible(false);
      document.getElementById('playerWatermark')?.classList.add('hidden');
      document.getElementById('episodeBar').classList.add('hidden');
      document.getElementById('mediaStage')?.classList.remove('force-landscape-rotate');
    }

    function showPlayerNotice(msg = PLAYER_ERROR_MSG) {
      const el = document.getElementById('playerNotice');
      el.textContent = msg;
      el.classList.remove('hidden');
    }

    function showPlayerFailureOverlay(fallbackUrl = '') {
      setVideoStageVisible(true);
      showPlayerNotice(PLAYER_ERROR_MSG);
      if (fallbackUrl) setFallbackLink(fallbackUrl);
      document.getElementById('videoContainer').innerHTML = `
        <div class="w-full h-full flex flex-col items-center justify-center p-6 text-center bg-[#111]">
          <p class="text-sm sm:text-base font-bold text-white max-w-md">${escapeHtml(PLAYER_ERROR_MSG)}</p>
        </div>
      `;
    }

    function renderSeasonsBar(seasons, activeIdx) {
      const bar = document.getElementById('seasonsBar');
      if (!Array.isArray(seasons) || !seasons.length) { bar.classList.add('hidden'); bar.innerHTML = ''; return; }
      bar.classList.remove('hidden');
      bar.innerHTML = seasons.map((s, idx) => `<button onclick="selectSeason(${idx})" class="${idx === activeIdx ? S_ACTIVE : S_IDLE}">${escapeHtml(s.label || `Temporada ${s.season || idx + 1}`)}</button>`).join('');
    }

    function selectSeason(seasonIdx, autoplay = false) {
      const s = currentItem?.seasons?.[seasonIdx];
      if (!s) return;
      currentSeason = s;
      renderSeasonsBar(currentItem.seasons, seasonIdx);
      manualEpisodes = Array.isArray(s.episodes) ? s.episodes : [];
      document.getElementById('episodesLoading').classList.add('hidden');
      document.getElementById('episodesCount').textContent = `${s.label || 'Temporada ' + s.season} • ${manualEpisodes.length}`;
      const grid = document.getElementById('episodesGrid');
      if (!manualEpisodes.length) {
        grid.innerHTML = '';
        document.getElementById('episodeNav').classList.add('hidden');
        showPlayerNotice(PLAYER_ERROR_MSG);
        return;
      }
      const prog = getProgress(currentItem.id);
      grid.innerHTML = manualEpisodes.map((ep, idx) => {
        const isWatched = Boolean(prog.watched?.[epKey(seasonIdx, idx)]);
        return `
          <button onclick="selectManualEpisode(${idx}, true)" class="${EP_IDLE} ${isWatched ? 'ep-watched' : ''} justify-between">
            <span class="inline-flex items-center gap-2 min-w-0">
              ${playIcon(isWatched ? 'text-emerald-200' : 'text-[#e50914]')}
              <span class="truncate">${escapeHtml(ep.title || `Capítulo ${idx + 1}`)}</span>
            </span>
            ${isWatched ? '<span class="text-[10px] uppercase tracking-wider font-extrabold opacity-90 shrink-0">visto</span>' : ''}
          </button>
        `;
      }).join('');
      document.getElementById('episodeNav').classList.remove('hidden');
      selectManualEpisode(0, autoplay);
    }

    function selectManualEpisode(idx, autoplay = true) {
      if (idx < 0 || idx >= manualEpisodes.length) return;
      activeManualIndex = idx;
      const seasonIdx = Math.max(0, currentItem?.seasons?.indexOf(currentSeason) ?? 0);
      if (autoplay && currentItem) {
        markWatched(currentItem.id, epKey(seasonIdx, idx));
      }
      const ep = manualEpisodes[idx];
      const epTitle = ep.title || `Capítulo ${idx + 1}`;
      const prefix = currentSeason ? `${currentItem.title} (${currentSeason.label || 'Temporada ' + currentSeason.season}) — ` : `${currentItem.title} — `;
      const label = `${prefix}${epTitle}`;
      document.getElementById('currentEpisodeLabel').textContent = label;
      syncEpisodeButtons(idx, manualEpisodes.length);
      const sourceUrl = resolveEpisodeSourceWithDefault(currentItem, currentSeason, ep, idx);
      if (autoplay) (sourceUrl ? renderSingleSource(sourceUrl, label, ep?.url || '', epTitle) : showPlayerFailureOverlay(ep?.url || ''));
    }

    function startPlaylist(item) {
      const listId = extractPlaylistId(item.playlistUrl);
      if (!listId) { showPlayerFailureOverlay(item.playlistUrl || ''); return; }
      setVideoStageVisible(true);
      document.getElementById('episodeBar').classList.remove('hidden');
      document.getElementById('videoContainer').innerHTML = '<div id="ytPlayer"></div>';
      const cached = lsGet(LS_PLAYLIST + listId, null);
      if (cached?.length) { episodeIds = cached; renderEpisodes(); }
      const create = () => {
        try {
          const vars = { listType: 'playlist', list: listId, autoplay: 1, rel: 0, playsinline: 1 };
          if (/^https?:$/.test(location.protocol)) vars.origin = location.origin;
          ytPlayer = new YT.Player('ytPlayer', {
            width: '100%', height: '100%', playerVars: vars,
            events: { onReady: syncPlaylist, onStateChange: syncPlaylist, onError: () => showPlayerFailureOverlay(item.playlistUrl) }
          });
          ytFailTimer = setTimeout(() => { if (!ytConfirmed) fallbackPlaylist(listId); }, 12000);
        } catch (e) { showPlayerFailureOverlay(item.playlistUrl); }
      };
      let waited = 0;
      ytWaitTimer = setInterval(() => {
        if (window.YT?.Player) { clearInterval(ytWaitTimer); create(); }
        else if ((waited += 150) > 8000) { clearInterval(ytWaitTimer); fallbackPlaylist(listId); }
      }, 150);
    }

    function fallbackPlaylist(listId) {
      const src = `https://www.youtube.com/embed/videoseries?list=${encodeURIComponent(listId)}&autoplay=1&rel=0&playsinline=1`;
      document.getElementById('videoContainer').innerHTML = `<iframe src="${src}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      showPlayerNotice(PLAYER_ERROR_MSG);
    }

    function syncPlaylist() {
      if (!ytPlayer?.getPlaylist || !currentItem) return;
      const ids = ytPlayer.getPlaylist();
      if (ids?.length) {
        ytConfirmed = true;
        clearTimeout(ytFailTimer);
        episodeIds = ids;
        lsSet(LS_PLAYLIST + extractPlaylistId(currentItem.playlistUrl), ids);
        renderEpisodes();
      }
      updateNowPlaying();
    }

    function renderEpisodes() {
      document.getElementById('episodesLoading').classList.add('hidden');
      document.getElementById('episodesCount').textContent = `${episodeIds.length} capítulos`;
      document.getElementById('episodesGrid').innerHTML = episodeIds.map((_, idx) => `<button onclick="jumpToEpisode(${idx})" class="${EP_IDLE}">${playIcon('text-[#e50914]')}<span class="truncate">Capítulo ${idx + 1}</span></button>`).join('');
      document.getElementById('episodeNav').classList.remove('hidden');
      updateNowPlaying();
    }

    function updateNowPlaying() {
      const idx = ytPlayer?.getPlaylistIndex?.();
      if (idx == null || idx < 0 || !currentItem) return;
      document.getElementById('currentEpisodeLabel').textContent = `${currentItem.title} — Capítulo ${idx + 1}/${episodeIds.length || ''}`;
      syncEpisodeButtons(idx, episodeIds.length);
    }

    function jumpToEpisode(idx) { setVideoStageVisible(true); ytPlayer?.playVideoAt?.(idx); }
    function nextEpisode() {
      if (manualEpisodes.length) return selectManualEpisode(activeManualIndex + 1, true);
      const i = ytPlayer?.getPlaylistIndex?.();
      if (i != null && i < episodeIds.length - 1) ytPlayer.playVideoAt(i + 1);
    }
    function prevEpisode() {
      if (manualEpisodes.length) return selectManualEpisode(activeManualIndex - 1, true);
      const i = ytPlayer?.getPlaylistIndex?.();
      if (i != null && i > 0) ytPlayer.playVideoAt(i - 1);
    }

    function renderSingleSource(url, title, fallbackUrl = '', episodeLabel = '') {
      const container = document.getElementById('videoContainer');
      document.getElementById('playerNotice').classList.add('hidden');
      setFallbackLink('');
      setVideoStageVisible(true);
      if (!url) { showPlayerFailureOverlay(''); return; }

      const ytId = extractYouTubeId(url);
      if (ytId) {
        setFallbackLink(toWatchYouTubeUrl(url));
        container.innerHTML = `<iframe src="https://www.youtube.com/embed/${ytId}?autoplay=1&rel=0&playsinline=1" title="${escapeHtml(title)}" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture" allowfullscreen></iframe>`;
      } else if (url.includes('.m3u8')) {
        container.innerHTML = `<video id="hlsVideo" controls autoplay playsinline></video>`;
        const video = document.getElementById('hlsVideo');
        video.onerror = () => showPlayerFailureOverlay(url);
        if (window.Hls?.isSupported()) {
          hlsInstance = new Hls();
          hlsInstance.on(Hls.Events.ERROR, (_, data) => { if (data?.fatal) showPlayerFailureOverlay(url); });
          hlsInstance.loadSource(url);
          hlsInstance.attachMedia(video);
        } else { video.src = url; }
      } else if (/\.(mp4|webm|ogg)(\?.*)?$/i.test(url) || url.startsWith(R2_PUBLIC_BASE) || url.includes('huggingface.co')) {
        const showTitle = currentItem?.title || title || 'Título';
        const showCat = currentItem?.category || 'Video';
        const epText = episodeLabel || (manualEpisodes[activeManualIndex]?.title) || '';
        const posterSrc = currentItem ? coverFor(currentItem) : '';
        container.innerHTML = `
          <div id="svSkin" class="sv-skin" data-sv-player="1">
            <video id="svCustomVideo" src="${escapeHtml(url)}" autoplay playsinline preload="metadata" controlslist="nodownload"></video>

            <div class="sv-grad-top"></div>
            <div class="sv-grad-bottom"></div>

            <header class="sv-top-bar">
              <div class="sv-show-meta">
                
                <div class="sv-show-texts">
                  <div class="sv-show-title">${escapeHtml(showTitle)}</div>
                  <div class="sv-show-cat">${escapeHtml(showCat)}</div>
                </div>
              </div>
              <div class="sv-top-right"><button type="button" class="sv-ctrl-btn" aria-label="Enviar a TV" onclick="event.stopPropagation();document.querySelector('#playerModal .nx-cast').click()"><svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8V6a2 2 0 012-2h14a2 2 0 012 2v12a2 2 0 01-2 2h-5M3 12a8 8 0 018 8M3 16a4 4 0 014 4M3 20h.01"/></svg></button>
                ${epText ? `<span class="sv-ep-label">${escapeHtml(epText)}</span>` : ''}
              </div>
            </header>

            <div class="sv-center-bar">
              <button id="svPlayToggle" type="button" class="sv-play-naked" aria-label="Reproducir o pausar">
                <svg id="svPauseIcon" viewBox="0 0 24 24" class="w-14 h-14 fill-white"><rect x="5.5" y="4" width="4.5" height="16" rx="1"/><rect x="14" y="4" width="4.5" height="16" rx="1"/></svg>
                <svg id="svPlayIcon" viewBox="0 0 24 24" class="w-14 h-14 fill-white hidden"><path d="M7 5.2c0-.9 1-1.5 1.8-1l10.6 6.6c.8.5.8 1.9 0 2.4L8.800 19.800c-.8.5-1.8-.1-1.8-1z"/></svg>
              </button>
              </div>

            <footer class="sv-bottom-bar">
              <div class="sv-progress-line">
                <span id="svCurTime" class="sv-time-txt">00:00</span>
                <div id="svTrack" class="sv-track" role="slider" aria-label="Progreso">
                  <div id="svTrackBuffer" class="sv-track-buffer"></div>
                  <div id="svTrackFill" class="sv-track-fill"></div>
                  <div id="svTrackThumb" class="sv-track-thumb"></div>
                </div>
                <span id="svDurTime" class="sv-time-txt">00:00</span>
              </div>

              <div class="sv-controls-line">
                <button type="button" class="sv-ctrl-btn" aria-label="Lista" onclick="event.stopPropagation();nxPanel()"><svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor"><rect x="4" y="5" width="16" height="3" rx="1"/><rect x="4" y="10.5" width="14" height="3" rx="1"/><rect x="4" y="16" width="16" height="3" rx="1"/></svg></button>
                <div class="flex items-center gap-1.5">
                  <button id="svSpeedToggle" type="button" class="sv-ctrl-btn">1x</button>
                  <button id="svStageFs" type="button" onclick="toggleFullscreenLandscape()" class="sv-ctrl-btn">⛶</button>
                </div>
              </div>
            </footer>
          </div>
        `;
        initCustomVideoControls(url, fallbackUrl);
      } else {
        try {
          const u = new URL(url);
          let embedUrl = url;
          if (/mega\.nz$/i.test(u.hostname)) {
            const m = u.pathname.match(/^\/file\/([^/#]+)\/?$/i);
            if (m) embedUrl = `${u.origin}/embed/${m[1]}${u.hash}`;
          } else if (/hgcloud\.to$/i.test(u.hostname)) {
            const m = u.pathname.match(/^\/(?:[ed]\/)?([a-z0-9]+)\/?$/i);
            if (m) embedUrl = `${u.origin}/e/${m[1]}`;
          }
          container.innerHTML = `<iframe src="${escapeHtml(embedUrl)}" title="${escapeHtml(title)}" allow="autoplay; fullscreen; picture-in-picture; encrypted-media" allowfullscreen></iframe>`;
          setFallbackLink(url);
        } catch (e) { showPlayerFailureOverlay(url); }
      }
    }

    function initCustomVideoControls(url, fallbackUrl = '') {
      const skin = document.getElementById('svSkin');
      const video = document.getElementById('svCustomVideo');
      if (!skin || !video) return;

      const playBtn = document.getElementById('svPlayToggle');
      const backBtn = document.getElementById('svBack10');
      const fwdBtn = document.getElementById('svFwd10');
      const track = document.getElementById('svTrack');
      const trackFill = document.getElementById('svTrackFill');
      const trackBuffer = document.getElementById('svTrackBuffer');
      const trackThumb = document.getElementById('svTrackThumb');
      const curTimeEl = document.getElementById('svCurTime');
      const durTimeEl = document.getElementById('svDurTime');
      const speedBtn = document.getElementById('svSpeedToggle');
      const muteBtn = document.getElementById('svMuteToggle');
      const volRange = document.getElementById('svVolumeRange');

      let isSeeking = false;
      const HIDE_MS = 4000;

      const fmt = (sec) => {
        if (!Number.isFinite(sec) || sec < 0) return '00:00';
        const m = Math.floor(sec / 60);
        const s = Math.floor(sec % 60);
        return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      };

      const scheduleHide = () => {
        clearTimeout(svHideTimer);
        if (!video.paused && !isSeeking) {
          svHideTimer = setTimeout(() => skin.classList.add('is-idle'), HIDE_MS);
        }
      };

      const revealControls = (autoHide = true) => {
        skin.classList.remove('is-idle');
        if (autoHide) scheduleHide();
        else clearTimeout(svHideTimer);
      };

      let press, held = false, rate = 1, down = false;
      skin.oncontextmenu = (e) => e.preventDefault();
      skin.ondragstart = () => false;
      skin.addEventListener('pointerdown', (e) => {
        if (e.target.closest('button, input, .sv-track')) return;
        clearTimeout(press);
        if (down || !e.isPrimary) { if (held) video.playbackRate = rate; held = false; down = false; return; }
        down = true; held = false;
        press = setTimeout(() => { held = true; rate = video.playbackRate; video.playbackRate = 2; }, 450);
      });
      const release = (e) => {
        if (!down) return;
        down = false; clearTimeout(press);
        if (held) { video.playbackRate = rate; return; }
        if (e.type !== 'pointerup') return;
        if (skin.classList.contains('is-idle')) revealControls(true);
        else { clearTimeout(svHideTimer); skin.classList.add('is-idle'); }
      };
      ['pointerup', 'pointercancel', 'pointerleave'].forEach((t) => skin.addEventListener(t, release));

      skin.addEventListener('mousemove', () => revealControls(true));

      const paintProgress = () => {
        if (!video.duration) return;
        const pct = Math.min(100, Math.max(0, (video.currentTime / video.duration) * 100));
        trackFill.style.width = `${pct}%`;
        trackThumb.style.left = `${pct}%`;
        curTimeEl.textContent = fmt(video.currentTime);
        if (video.buffered.length > 0) {
          const bEnd = video.buffered.end(video.buffered.length - 1);
          trackBuffer.style.width = `${Math.min(100, (bEnd / video.duration) * 100)}%`;
        }
      };

      const seekAtClientX = (clientX) => {
        const rect = track.getBoundingClientRect();
        const ratio = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
        const pct = ratio * 100;
        trackFill.style.width = `${pct}%`;
        trackThumb.style.left = `${pct}%`;
        if (video.duration) {
          video.currentTime = ratio * video.duration;
          curTimeEl.textContent = fmt(video.currentTime);
        }
      };

      track.addEventListener('pointerdown', (e) => {
        e.stopPropagation();
        isSeeking = true;
        track.setPointerCapture(e.pointerId);
        revealControls(false);
        seekAtClientX(e.clientX);
      });
      track.addEventListener('pointermove', (e) => { if (isSeeking) seekAtClientX(e.clientX); });
      const stopSeeking = () => {
        if (!isSeeking) return;
        isSeeking = false;
        scheduleHide();
      };
      track.addEventListener('pointerup', stopSeeking);
      track.addEventListener('pointercancel', stopSeeking);

      video.onerror = () => showPlayerFailureOverlay(fallbackUrl || url);
      video.onended = () => {
        if (manualEpisodes.length && activeManualIndex < manualEpisodes.length - 1) {
          selectManualEpisode(activeManualIndex + 1, true);
        }
      };
      video.onloadedmetadata = () => { durTimeEl.textContent = fmt(video.duration); paintProgress(); };
      video.ontimeupdate = () => { if (!isSeeking) paintProgress(); };
      const playIconSvg = document.getElementById('svPlayIcon');
      const pauseIconSvg = document.getElementById('svPauseIcon');
      const setPlayState = (isPlaying) => {
        if (playIconSvg) playIconSvg.classList.toggle('hidden', isPlaying);
        if (pauseIconSvg) pauseIconSvg.classList.toggle('hidden', !isPlaying);
      };
      video.onplay = () => { setPlayState(true); revealControls(true); };
      video.onpause = () => { setPlayState(false); revealControls(false); };

      playBtn.onclick = (e) => {
        e.stopPropagation();
        if (video.paused) video.play().catch(() => {});
        else video.pause();
      };
      if (backBtn) backBtn.onclick = (e) => {
        e.stopPropagation();
        video.currentTime = Math.max(0, video.currentTime - 10);
        revealControls(true);
      };
      if (fwdBtn) fwdBtn.onclick = (e) => {
        e.stopPropagation();
        video.currentTime = Math.min(video.duration || 0, video.currentTime + 10);
        revealControls(true);
      };

      const speeds = [1, 1.25, 1.5, 2];
      let sIdx = 0;
      speedBtn.onclick = (e) => {
        e.stopPropagation();
        sIdx = (sIdx + 1) % speeds.length;
        video.playbackRate = speeds[sIdx];
        speedBtn.textContent = `${speeds[sIdx]}x`;
        revealControls(true);
      };

      if (muteBtn) muteBtn.onclick = (e) => {
        e.stopPropagation();
        video.muted = !video.muted;
        muteBtn.textContent = video.muted ? 'Silencio' : 'Audio';
        revealControls(true);
      };
      if (volRange) volRange.oninput = (e) => {
        e.stopPropagation();
        video.volume = Number(volRange.value);
        video.muted = video.volume === 0;
        muteBtn.textContent = video.muted ? 'Silencio' : 'Audio';
        revealControls(true);
      };

      video.play().then(() => revealControls(true)).catch(() => {
        setPlayState(false);
        revealControls(false);
      });
    }

    function startInlinePlayback() {
      if (!currentItem) return;
      if (currentItem.seasons?.length) {
        const ep = manualEpisodes[activeManualIndex] || getFirstEpisodesFromItem(currentItem)[0];
        const sourceUrl = resolveEpisodeSourceWithDefault(currentItem, currentSeason, ep, activeManualIndex);
        if (!sourceUrl) return showPlayerFailureOverlay(ep?.url || '');
        const seasonIdx = Math.max(0, currentItem.seasons.indexOf(currentSeason));
        markWatched(currentItem.id, epKey(seasonIdx, activeManualIndex));
        syncEpisodeButtons(activeManualIndex, manualEpisodes.length);
        const epTitle = ep?.title || `Capítulo ${activeManualIndex + 1}`;
        const prefix = currentSeason ? `${currentItem.title} (${currentSeason.label || 'Temporada ' + currentSeason.season}) — ` : `${currentItem.title} — `;
        const label = `${prefix}${epTitle}`;
        document.getElementById('currentEpisodeLabel').textContent = label;
        document.getElementById('episodeBar').classList.remove('hidden');
        renderSingleSource(sourceUrl, label, ep?.url || '', epTitle);
      } else if (resolveStreamUrl(currentItem)) {
        const sourceUrl = resolveStreamUrl(currentItem);
        document.getElementById('currentEpisodeLabel').textContent = currentItem.title;
        document.getElementById('episodeBar').classList.remove('hidden');
        renderSingleSource(sourceUrl, currentItem.title, currentItem.url || '', '');
      } else if (currentItem.playlistUrl) {
        startPlaylist(currentItem);
      } else if (currentItem.url) {
        document.getElementById('currentEpisodeLabel').textContent = currentItem.title;
        document.getElementById('episodeBar').classList.remove('hidden');
        renderSingleSource(currentItem.url, currentItem.title, '', '');
      } else {
        showPlayerFailureOverlay('');
      }
    }

    function stopInlinePlayback() { destroyPlayers(); }

    function renderSimilar(item) {
      const section = document.getElementById('similarSection');
      let related = catalogItems.filter((i) => i.id !== item.id && i.category === item.category);
      if (item.category === 'Anime') {
        related = [...related, ...catalogItems.filter((i) => i.id !== item.id && (i.id === 'no-game-no-life' || i.id === 'onegai-my-melody-temp-1'))];
      }
      related = related.slice(0, 6);
      if (!related.length) { section.classList.add('hidden'); return; }
      section.classList.remove('hidden');
      document.getElementById('similarTitle').textContent = item.category === 'Anime' ? 'Más anime' : `Más de ${item.category}`;
      document.getElementById('similarGrid').innerHTML = related.map((r) => `
        <div onclick="openPlayerModal('${escapeHtml(r.id)}')" class="group relative rounded overflow-hidden cursor-pointer bg-[#181818] ring-1 ring-white/10 hover:ring-white/60">
          <div class="relative aspect-video">
            <img src="${escapeHtml(coverFor(r))}" alt="${escapeHtml(r.title)}" loading="lazy" decoding="async" onerror="handleThumbError(this)" class="w-full h-full object-cover" />
            <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/15 to-transparent"></div>
            <div class="absolute inset-x-0 bottom-0 p-2.5">
              <h4 class="text-xs font-bold text-white line-clamp-2">${escapeHtml(r.title)}</h4>
            </div>
          </div>
        </div>
      `).join('');
    }

    function openPlayerModal(itemId, opts = {}) {
      const item = findItem(itemId);
      if (!item) return;
      destroyPlayers();
      currentItem = item;
      currentSeason = null;
      if (!history.state?.streamsvModal) history.pushState({ streamsvModal: itemId }, '', '#watch');

      document.getElementById('modalCategory').textContent = item.category;
      document.getElementById('modalBadge').textContent = badgeFor(item);
      document.getElementById('modalTitle').textContent = item.title;
      const oldCover = document.getElementById('infoCover');
      const coverEl = oldCover.cloneNode(false);
      coverEl.removeAttribute('src');
      delete coverEl.dataset.healed;
      delete coverEl.dataset.tries;
      oldCover.replaceWith(coverEl);
      coverEl.alt = item.title;
      coverEl.onerror = () => handleThumbError(coverEl);
      coverEl.src = coverFor(item);
      document.getElementById('modalSynopsis').textContent = synopsisFor(item);

      const epSection = document.getElementById('episodesSection');
      const grid = document.getElementById('episodesGrid');
      if (item.seasons?.length) {
        epSection.classList.remove('hidden');
        grid.innerHTML = '';
        selectSeason(0, false);
      } else if (item.playlistUrl) {
        epSection.classList.remove('hidden');
        renderSeasonsBar(null, 0);
        grid.innerHTML = '';
        document.getElementById('episodesLoading').classList.remove('hidden');
        const cached = getCachedPlaylist(item);
        if (cached?.length) { episodeIds = cached; renderEpisodes(); }
      } else {
        epSection.classList.add('hidden');
        renderSeasonsBar(null, 0);
        grid.innerHTML = '';
      }

      renderSimilar(item);
      const modal = document.getElementById('playerModal');
      modal.classList.remove('hidden');
      modal.scrollTop = 0;
      document.body.classList.add('overflow-hidden');
      if (opts.autoplay) startInlinePlayback();
    }

    function closePlayerModal(fromPopstate = false) {
      unlockOrientationSafe();
      destroyPlayers();
      currentItem = null;
      currentSeason = null;
      document.getElementById('playerModal').classList.add('hidden');
      document.body.classList.remove('overflow-hidden');
      if (!fromPopstate && history.state?.streamsvModal) history.back();
    }

    window.addEventListener('popstate', () => {
      if (!document.getElementById('playerModal').classList.contains('hidden')) closePlayerModal(true);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !document.getElementById('playerModal').classList.contains('hidden')) closePlayerModal();
    });

    async function syncRemoteCatalog() {
      const statusEl = document.getElementById('catalogSyncStatus');
      try {
        // Dentro de la APK: primero el catálogo de la web; si falla, la caché y por último la copia interna
        let res = null;
        if (navigator.userAgent.includes('STREAMSV-APK')) {
          res = await Promise.race([
            fetch('https://cabezaderolon.github.io/STREAMSV/catalog.json', { cache: 'no-store' }),
            new Promise((ok) => setTimeout(ok, 6000, null)),
          ]).catch(() => null);
          if (!res?.ok && lsGet(LS_CATALOG_CACHE, null)?.items?.length) throw new Error();
        }
        if (!res?.ok) res = await fetch(REMOTE_CATALOG_URL, { cache: 'no-store' });
        if (!res.ok) throw new Error();
        const data = plano(await res.json());
        const items = Array.isArray(data) ? data : data.items;
        if (!Array.isArray(items) || !items.length) throw new Error();
        if (!Array.isArray(data) && Array.isArray(data.categories) && data.categories.length) categories = data.categories;
        if (!Array.isArray(data) && data.synopses && typeof data.synopses === 'object') titlesSynopses = { ...titlesSynopses, ...data.synopses, ...SYNOPSIS_OVERRIDES };
        catalogItems = items;
        lsSet(LS_CATALOG_CACHE, { items, categories, synopses: titlesSynopses });
        statusEl.textContent = 'Catálogo sincronizado';
      } catch (e) {
        const cached = lsGet(LS_CATALOG_CACHE, null);
        if (cached?.items?.length) {
          catalogItems = cached.items;
          if (Array.isArray(cached.categories)) categories = cached.categories;
          if (cached.synopses) titlesSynopses = { ...cached.synopses, ...SYNOPSIS_OVERRIDES };
          statusEl.textContent = 'Catálogo en caché';
        } else {
          statusEl.textContent = 'Sin catálogo local (revisa catalog.json)';
        }
      }
      renderCategories();
      setupHeroSlides();
      renderCatalog();
      fillMissingArt();
    }

    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      document.getElementById('installPwaBtn').classList.remove('hidden');
    });

    async function installPWA() {
      if (!deferredPrompt) return;
      deferredPrompt.prompt();
      const choice = await deferredPrompt.userChoice;
      if (choice?.outcome === 'accepted') {
        document.getElementById('installPwaBtn').classList.add('hidden');
      }
      deferredPrompt = null;
    }

    window.addEventListener('appinstalled', () => {
      deferredPrompt = null;
      document.getElementById('installPwaBtn').classList.add('hidden');
    });

    if ('serviceWorker' in navigator) {
      window.addEventListener('load', () => {
        navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
      });
    }

    document.getElementById('searchInput').addEventListener('input', renderCatalog);
    renderCategories();
    syncRemoteCatalog();

/* ========== BLOQUE 2 ========== */
;(() => {
const $=(i)=>document.getElementById(i), P='https://huggingface.co/datasets/cabezaderolon/Portadas/resolve/main/';
// Ficha: portada grande con la información encima
const stage=$('mediaStage'), hero=document.createElement('div'), info=document.createElement('div');
hero.id='nxHero'; info.id='nxInfo'; stage.before(hero); hero.append(stage,info);
info.append($('modalTitle').parentElement,$('modalSynopsis').parentElement);
const open=openPlayerModal;
openPlayerModal=function(id,o){ $('nxPanel')?.remove(); const x=findItem(id); open(id,o); if(!x)return;
  if(x.backdrop) $('infoCover').src=x.backdrop;
  else if(x.category==='Saga Star Wars') $('infoCover').src=P+'Findostarwarspc.jpg';
  $('playInlineBtn').focus(); };

window.nxPanel=function(){
  if($('nxPanel')) return $('nxPanel').remove();
  const x=currentItem; if(!x)return;
  const el=document.createElement('div'); el.id='nxPanel';
  const add=(t,f)=>{const b=document.createElement('button');b.textContent=t;b.onclick=()=>{el.remove();f&&f();};el.append(b);};
  add('✕ Cerrar');
  if(x.seasons?.length) x.seasons.forEach((s,si)=>s.episodes.forEach((ep,n)=>add(`T${s.season} · ${ep.title||'Capítulo '+(n+1)}`,()=>{selectSeason(si);selectManualEpisode(n,true);})));
  else if(x.playlistUrl) episodeIds.forEach((_,n)=>add('Capítulo '+(n+1),()=>jumpToEpisode(n)));
  else catalogItems.filter(i=>i.id!==x.id&&i.category===x.category).forEach(i=>add(i.title,()=>openPlayerModal(i.id,{autoplay:true})));
  stage.append(el); el.querySelector('button').focus();
};
const fl=document.createElement('button'); fl.className='nx-float'; fl.textContent='☰'; fl.setAttribute('aria-label','Lista'); fl.onclick=nxPanel; stage.append(fl);

// Enviar a TV
async function cast(){
  const v=$('svCustomVideo')||$('hlsVideo');
  try{ if(v?.webkitShowPlaybackTargetPicker) return v.webkitShowPlaybackTargetPicker();
       if(v?.remote) return await v.remote.prompt(); }catch(e){ if(e.name==='NotAllowedError')return; }
  alert(v?'No se encontró una TV compatible. Prueba el menú de Chrome > Transmitir.':'Primero reproduce un video. Si no conecta, usa el menú de Chrome > Transmitir.');
}
const btn=()=>{const b=document.createElement('button');b.className='nx-cast';b.setAttribute('aria-label','Enviar a TV');b.onclick=cast;
 b.innerHTML='<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 8V6a2 2 0 012-2h14a2 2 0 012 2v12a2 2 0 01-2 2h-5M3 12a8 8 0 018 8M3 16a4 4 0 014 4M3 20h.01"/></svg>';return b;};
$('searchInput').parentElement.parentElement.append(btn());
document.querySelector('[aria-label="Cerrar"]').before(btn());

// TV: control remoto y teclado
const tab=()=>document.querySelectorAll('[onclick]:not(button):not(a):not([tabindex])').forEach(e=>e.tabIndex=0);
new MutationObserver(tab).observe(document.body,{childList:true,subtree:true}); tab();
document.addEventListener('keydown',e=>{
  const modal=!$('playerModal').classList.contains('hidden'), a=document.activeElement;
  if(modal&&(e.keyCode===10009||e.keyCode===461||e.key==='GoBack')){e.preventDefault();return closePlayerModal();}
  if(a?.tagName==='INPUT'&&/Left|Right/.test(e.key))return;
  if(e.key==='Enter'&&a?.tabIndex===0&&!/BUTTON|A|INPUT/.test(a.tagName))return a.click();
  const dir={ArrowLeft:[-1,0],ArrowRight:[1,0],ArrowUp:[0,-1],ArrowDown:[0,1]}[e.key]; if(!dir)return;
  const root=modal?$('playerModal'):document;
  const els=[...root.querySelectorAll('button,a[href],input,[tabindex="0"]')].filter(n=>n.offsetParent&&(modal||!$('playerModal').contains(n)));
  const c=a&&a!==document.body?a.getBoundingClientRect():null; let best,score=1e9;
  if(c) for(const n of els){ if(n===a)continue; const r=n.getBoundingClientRect(), dx=r.x+r.width/2-c.x-c.width/2, dy=r.y+r.height/2-c.y-c.height/2;
    const main=dx*dir[0]+dy*dir[1]; if(main<5)continue; const s=main+3*Math.abs(dx*dir[1]+dy*dir[0]); if(s<score){score=s;best=n;} }
  else best=els[0];
  if(best){e.preventDefault();best.focus();best.scrollIntoView({block:'nearest',inline:'nearest'});}
});
})();

/* ========== BLOQUE 3 ========== */
;(()=>{
const $=i=>document.getElementById(i), sp=document.createElement('div'); sp.id='splash'; sp.textContent='STREAMSV'; document.body.append(sp);
const done=()=>sp.remove(); setTimeout(done,7000);
// Orden: con link, más nuevos, más conocidos
const CATS=['Todos','Series','Series Animadas','Anime','Doramas','Películas','Películas Animadas','Animadas','Películas Románticas','Películas de Acción'];
const FAMOUS=['breaking-bad','friends','anatomia-segun-grey','harry-potter','iron-man','avengers-endgame','star-wars-i-la-amenaza-fantasma','death-note','dragon-ball-z-kai','naruto','toy-story'];
const hasLink=i=>!!(i.url||i.playlistUrl||i.seasons?.some(s=>s.episodes.some(e=>e.url||e.hfUrl||e.r2Key)));
const year=i=>Number(i.year||String(i.id).match(/20\d\d/)?.[0]||0);
const fame=i=>{const n=FAMOUS.indexOf(i.id);return n<0?99:n};
const rank=(a,b)=>hasLink(b)-hasLink(a)||year(b)-year(a)||fame(a)-fame(b);
const pos=c=>{const n=CATS.indexOf(c);return n<0?50:n};
const render=renderCatalog; let loaded=false;
renderCatalog=function(){  renderCategories(); render();
  if(!loaded&&catalogItems.length){loaded=true; Promise.all([...heroSlides,...catalogItems.slice(0,10)].map(i=>new Promise(r=>{const m=new Image();m.onload=m.onerror=r;m.src=coverFor(i);}))).then(done);} };
const hero=setupHeroSlides;
setupHeroSlides=function(){ hero(); const max=heroSlides.length, fresh=catalogItems.filter(i=>hasLink(i)&&year(i)>=new Date().getFullYear()).sort(rank);
  heroSlides=[...new Set([...fresh,...heroSlides])].slice(0,max); renderHero(); };
// Portadas de texto
const FONT=[[/transformers|bumblebee/i,'Russo One','#9fd3ff'],[/star wars|rogue|solo|mandalorian/i,'Orbitron','#ffe81f'],[/jurassic/i,'Cinzel','#f5b32e'],[/toy story|minion/i,'Luckiest Guy','#ffd23f'],[/scary|walking|vampir/i,'Creepster','#b6ff6b'],[/Saga (Marvel|DC|Spider)/,'Bebas Neue','#fff'],[/anime/i,'Bangers','#ffcf5c'],[/dorama|rom/i,'Dancing Script','#ffc2d4'],[/animad/i,'Fredoka','#fff']];
const art={};
artFor=function(i){ if(art[i.id])return art[i.id]; const [,f,col]=FONT.find(x=>x[0].test(i.title+' '+i.category))||[0,'Oswald','#fff'];
  const c=document.createElement('canvas');c.width=640;c.height=360;const g=c.getContext('2d');const h=[...i.id].reduce((a,x)=>a+x.charCodeAt(0),0)*37%360;
  const gr=g.createLinearGradient(0,0,640,360);gr.addColorStop(0,`hsl(${h},55%,28%)`);gr.addColorStop(1,'#070a18');g.fillStyle=gr;g.fillRect(0,0,640,360);
  g.font=`58px "${f}", sans-serif`;g.fillStyle=col;g.textAlign='center';g.textBaseline='middle';
  const L=[''];String(i.title).split(' ').forEach(w=>{const t=(L.at(-1)+' '+w).trim();g.measureText(t).width>580&&L.at(-1)?L.push(w):L[L.length-1]=t;});
  L.forEach((t,n)=>g.fillText(t,320,180+(n-(L.length-1)/2)*66,600)); const u=c.toDataURL('image/jpeg',.85); if(document.fonts.check(`58px "${f}"`))art[i.id]=u; return u; };
const cover=coverFor; coverFor=i=>{const u=cover(i);return u===ART_WAIT?artFor(i):u;};
document.querySelector('link[href*="Bangers"]').onload=()=>Promise.all(['Bangers','Bebas Neue','Cinzel','Creepster','Dancing Script','Fredoka','Luckiest Guy','Orbitron','Oswald','Russo One'].map(f=>document.fonts.load(`58px "${f}"`))).then(()=>catalogItems.length&&renderCatalog());
// Sinopsis automática (Wikipedia)
const key=s=>String(s).normalize('NFD').replace(/[^a-zA-Z0-9]/g,'').toLowerCase();
async function synopsis(i){ if(i.synopsis||titlesSynopses[i.id])return; let t=lsGet('sv_syn_'+i.id,'');
  if(!t){const name=i.title.replace(/\s*\(.*?\)/,'');const r=await(await fetch('https://es.wikipedia.org/w/api.php?action=query&format=json&origin=*&generator=search&gsrlimit=5&prop=extracts&exintro&explaintext&exlimit=5&gsrsearch='+encodeURIComponent(name+(i.seasons?' serie':' película')))).json();
    t=Object.values(r.query?.pages||{}).sort((a,b)=>a.index-b.index).find(p=>key(p.title).includes(key(name)))?.extract?.split('\n')[0]||''; if(t)lsSet('sv_syn_'+i.id,t);}
  if(t&&currentItem===i)$('modalSynopsis').textContent=t; }
$('modalSynopsis').onclick=e=>e.target.classList.toggle('all');
// Miniaturas de capítulos: cuadro más nítido del video, o imagen de TVmaze
function frame(url){return new Promise(res=>{const v=document.createElement('video'),c=document.createElement('canvas');c.width=320;c.height=180;v.muted=true;v.crossOrigin='anonymous';v.preload='auto';
  const times=[.15,.35,.6];let n=0,best='',top=0;const end=()=>{clearTimeout(to);v.removeAttribute('src');v.load();res(best);};const to=setTimeout(end,20000);
  v.onloadedmetadata=()=>v.currentTime=v.duration*times[0];
  v.onseeked=()=>{try{const g=c.getContext('2d');g.drawImage(v,0,0,320,180);const d=g.getImageData(0,0,320,180).data;let s=0,l=0;for(let p=0;p<d.length-4;p+=16){s+=Math.abs(d[p+1]-d[p+5]);l+=d[p+1];}
      if(l/(d.length/16)>30&&s>top){top=s;best=c.toDataURL('image/jpeg',.7);}}catch(e){return end();} ++n<times.length?v.currentTime=v.duration*times[n]:end();};
  v.onerror=end;v.src=url;});}
const tv={};
async function tvImg(i,s,e){ tv[i.id]??=fetch('https://api.tvmaze.com/singlesearch/shows?embed=episodes&q='+encodeURIComponent(i.searchTitle||i.title)).then(r=>r.json()).catch(()=>null);
  return (await tv[i.id])?._embedded?.episodes.find(x=>x.season==s&&x.number==e)?.image?.medium||''; }
let chain=Promise.resolve();
const direct=u=>/\.(mp4|mkv|webm)(\?|$)/i.test(u);
const season=selectSeason;
selectSeason=function(si,auto){ season(si,auto); const i=currentItem,s=i?.seasons?.[si]; if(!s)return;
  [...$('episodesGrid').children].forEach((b,n)=>{ const ep=s.episodes[n],th=document.createElement('div'),k=`sv_th_${i.id}_${s.season}_${n}`;th.className='th';th.textContent=n+1;b.prepend(th);
    const set=u=>{if(u){th.style.backgroundImage=`url("${u}")`;th.textContent='';}};const c=lsGet(k,'');if(c)return set(c);
    chain=chain.then(async()=>{if(!th.isConnected)return;const u=resolvePlayableSource(ep);const img=(direct(u)&&await frame(u))||await tvImg(i,s.season,n+1).catch(()=>'');if(img){lsSet(k,img);set(img);}}); }); };
const open=openPlayerModal;
openPlayerModal=function(id,o){ open(id,o); const i=findItem(id); if(!i)return; synopsis(i).catch(()=>{});
  $('modalSynopsis').classList.remove('all'); $('similarTitle').textContent='Si te gusta '+i.title;
  if(!i.seasons?.length&&!i.playlistUrl){ $('episodesSection').classList.remove('hidden');$('episodesCount').textContent='';
    const b=document.createElement('button');b.innerHTML=`<div class="th" style="background-image:url('${heroBackdropFor(i)}')">▶</div><span>Ver película</span>`;b.onclick=startInlinePlayback;$('episodesGrid').replaceChildren(b); } };
// Girar al entrar en pantalla completa, también en reproductores externos
const rot=()=>{if(document.fullscreenElement||document.webkitFullscreenElement)screen.orientation?.lock?.('landscape').catch(()=>{});else unlockOrientationSafe();};
document.addEventListener('fullscreenchange',rot);document.addEventListener('webkitfullscreenchange',rot);
new MutationObserver(()=>document.querySelectorAll('#videoContainer iframe:not([allowfullscreen])').forEach(f=>{f.setAttribute('allowfullscreen','');f.src=f.src;})).observe($('videoContainer'),{childList:true});
})();

/* ========== BLOQUE 4 ========== */
;(()=>{
const $=i=>document.getElementById(i);
const sync=syncEpisodeButtons;
syncEpisodeButtons=function(a,t){ const b=[...$('episodesGrid').children], th=b.map(x=>x.querySelector('.th')); sync(a,t); b.forEach((x,n)=>th[n]&&x.prepend(th[n])); };
const box=document.createElement('div');box.className='nx-top';
const cast=document.querySelector('#playerModal .nx-cast');
const x=document.createElement('button');x.type='button';x.textContent='✕';x.setAttribute('aria-label','Salir');
x.onclick=()=>{ $('nxPanel')?.remove(); if($('videoContainer').classList.contains('hidden'))return closePlayerModal();
  if(document.fullscreenElement)document.exitFullscreen(); stopInlinePlayback(); setVideoStageVisible(false); $('playerModal').scrollTo(0,0); };
box.append(cast,x);$('mediaStage').append(box);
})();

/* ========== BLOQUE 5 ========== */
;(()=>{
const $=i=>document.getElementById(i), stage=$('mediaStage'), modal=$('playerModal');
const pip=on=>{stage.classList.toggle('nx-pip',on);modal.classList.toggle('has-pip',on);};
const leave=()=>{ if(document.pictureInPictureElement)document.exitPictureInPicture().catch(()=>{}); pip(false); };
const top=()=>{leave();modal.scrollTo({top:0,behavior:'smooth'});};
const destroy=destroyPlayers; destroyPlayers=function(){leave();destroy();};
$('episodesGrid').addEventListener('click',top);
// X: pasar el video a la ventana flotante de Android
const stop=()=>{const si=Math.max(0,currentItem?.seasons?.indexOf(currentSeason)??0); stopInlinePlayback(); if(currentItem?.seasons)selectSeason(si); modal.scrollTo(0,0);};
document.querySelector('[aria-label="Salir"]').onclick=async()=>{ $('nxPanel')?.remove(); if($('videoContainer').classList.contains('hidden'))return closePlayerModal();
  const v=$('svCustomVideo')||$('hlsVideo');
  try{ if(!v)throw 0; await v.requestPictureInPicture();
    v.addEventListener('leavepictureinpicture',()=>setTimeout(()=>{ if(!v.isConnected)return;
      if(!v.paused)return pip(false);
      const y=modal.scrollTop,before=modal.scrollHeight,si=Math.max(0,currentItem?.seasons?.indexOf(currentSeason)??0);
      stopInlinePlayback(); if(currentItem?.seasons)selectSeason(si); pip(false); modal.scrollTop=y>0?y+modal.scrollHeight-before:0; },250),{once:true}); pip(true); modal.scrollTo(0,0);
    if(document.fullscreenElement)await document.exitFullscreen(); unlockOrientationSafe();
  }catch(e){ if(document.fullscreenElement)document.exitFullscreen(); unlockOrientationSafe(); stop(); } };
const back=document.createElement('button');back.className='nx-back';back.textContent='✕';back.setAttribute('aria-label','Volver al catálogo');back.onclick=()=>closePlayerModal();modal.firstElementChild.append(back);
// Un toque muestra, otro oculta: el móvil simula "mousemove" al tocar
const add=EventTarget.prototype.addEventListener;
new MutationObserver(()=>{const k=$('svSkin');if(!k||k.dataset.tap)return;k.dataset.tap=1;
  let touch=false;add.call(k,'pointerdown',e=>{touch=e.pointerType!=='mouse';},true);add.call(k,'mousemove',e=>{if(touch)e.stopImmediatePropagation();},true);}).observe($('videoContainer'),{childList:true});
// Transmitir con el selector de dispositivos de Google Cast
let ready=false;
window.__onGCastApiAvailable=ok=>{ if(!ok)return; cast.framework.CastContext.getInstance().setOptions({receiverApplicationId:chrome.cast.media.DEFAULT_MEDIA_RECEIVER_APP_ID,autoJoinPolicy:chrome.cast.AutoJoinPolicy.ORIGIN_SCOPED}); ready=true; };
const sc=document.createElement('script');sc.src='https://www.gstatic.com/cv/js/sender/v1/cast_sender.js?loadCastFramework=1';document.head.append(sc);
async function send(){
  const v=$('svCustomVideo')||$('hlsVideo');
  const ep=manualEpisodes[activeManualIndex];
  const url=v?.currentSrc||(ep?resolvePlayableSource(ep):currentItem&&resolvePlayableSource(currentItem))||'';
  const ok=/\.(mp4|webm|mkv|m3u8)(\?|$)/i.test(url);
  if(currentItem&&!ok)return alert('Este video usa un reproductor externo y no se puede enviar desde aquí. Usa "Transmitir" en el menú de Chrome.');
  try{
    if(!ready){ if(v?.remote)return await v.remote.prompt(); if(v?.webkitShowPlaybackTargetPicker)return v.webkitShowPlaybackTargetPicker(); return; }
    const ctx=cast.framework.CastContext.getInstance(); await ctx.requestSession();
    if(!ok)return;
    const type=/m3u8/i.test(url)?'application/x-mpegurl':/webm/i.test(url)?'video/webm':'video/mp4';
    const m=new chrome.cast.media.MediaInfo(url,type);m.metadata=new chrome.cast.media.GenericMediaMetadata();m.metadata.title=currentItem.title;
    const req=new chrome.cast.media.LoadRequest(m);req.currentTime=v?.currentTime||0;
    await ctx.getCurrentSession().loadMedia(req); v?.pause();
  }catch(e){ if(e==='cancel'||e?.name==='NotAllowedError')return; alert('No se pudo transmitir. Revisa que el teléfono y la TV estén en el mismo WiFi.'); }
}
document.querySelectorAll('.nx-cast').forEach(b=>b.onclick=send);
})();

/* ========== PORTADAS de la web (TMDB, TVmaze, Kitsu, Wikipedia) ========== */
const portadaPropia=coverFor, fondoPropio=heroBackdropFor;
/* Portadas de la web en alta calidad; la tuya queda de respaldo */
coverFor=i=>(!i.portadaFija&&artCache[i.id]?.cover)||portadaPropia(i);
/* si una imagen de la web se borró, se olvida y se busca de nuevo la próxima vez */
document.addEventListener('error',e=>{const m=e.target; if(m.tagName!=='IMG'||!m.alt)return;
  const i=catalogItems.find(x=>x.title===m.alt); if(!i||artCache[i.id]?.cover!==m.getAttribute('src'))return;
  delete artCache[i.id]; lsSet(LS_ART,artCache); m.src=portadaPropia(i); },true);

/* ========== REPRODUCTOR independiente de la ficha ========== */
(()=>{
const $=id=>document.getElementById(id);
const r=document.createElement('div'); r.id='repro'; r.hidden=true;
r.innerHTML='<div id="puntos" hidden><i></i><i></i><i></i></div><div class="r-btns"><button id="rMin" aria-label="Minimizar">—</button><button id="rX" aria-label="Cerrar video">✕</button></div>';
r.prepend($('videoContainer'),$('playerWatermark'));
const escenario=$('mediaStage'); escenario.append(r);
// mueve el reproductor sin cortar el video
const mover=destino=>{ if(r.parentNode===destino)return; const v=r.querySelector('video'), seguia=v&&!v.paused;
  destino.moveBefore?destino.moveBefore(r,null):destino.append(r); if(seguia)v.play().catch(()=>{}); };
const grande=()=>{ r.classList.remove('mini'); mover(escenario); };
const mini=()=>{ if(document.fullscreenElement)document.exitFullscreen(); $('nxPanel')?.remove(); r.classList.add('mini'); mover(document.body); };
window.minimizarVideo=()=>{ if(r.hidden||r.classList.contains('mini'))return false; mini(); return true; };
let conservar=false, sonando=null;
const ver=setVideoStageVisible;
setVideoStageVisible=s=>{ ver(s); r.hidden=!s; $('puntos').hidden=!s; };
const destruir=destroyPlayers;
destroyPlayers=()=>{ if(!conservar) destruir(); };
for(const n of ['openPlayerModal','closePlayerModal']){
  const f=window[n];
  window[n]=(...a)=>{ conservar=!r.hidden; if(conservar)mini(); try{ f(...a); }finally{ conservar=false; } };
}
const fuente=renderSingleSource;
renderSingleSource=(...a)=>{
  if(hlsInstance){hlsInstance.destroy();hlsInstance=null;}
  grande(); fuente(...a);
  const pv=r.querySelector('video'); if(pv)pv.poster='data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7';
  sonando={item:currentItem,season:currentSeason,eps:manualEpisodes,i:activeManualIndex};
  const v=$('svCustomVideo')||$('hlsVideo'), f=$('videoContainer').querySelector('iframe');
  if(f) f.onload=()=>$('puntos').hidden=true;
  if(!v)return;
  v.onended=()=>{ ofrecerApp(); const s=sonando, ep=s.eps[s.i+1]; if(!ep)return;
    const url=resolveEpisodeSourceWithDefault(s.item,s.season,ep,s.i+1); if(!url)return;
    const chico=r.classList.contains('mini'), ficha=[currentItem,currentSeason,manualEpisodes,activeManualIndex];
    [currentItem,currentSeason,manualEpisodes,activeManualIndex]=[s.item,s.season,s.eps,s.i+1];
    markWatched(s.item.id,epKey(Math.max(0,s.item.seasons.indexOf(s.season)),s.i+1));
    renderSingleSource(url,ep.title,ep.url||'',ep.title); if(chico)mini();
    if(ficha[0]&&ficha[0]!==s.item)[currentItem,currentSeason,manualEpisodes,activeManualIndex]=ficha; };
};
/* CARGA: 3 puntos */
['loadstart','waiting','seeking','stalled'].forEach(e=>r.addEventListener(e,()=>$('puntos').hidden=false,true));
['playing','canplay','seeked','pause','error'].forEach(e=>r.addEventListener(e,()=>$('puntos').hidden=true,true));
$('rMin').onclick=e=>{e.stopPropagation();mini();};
$('rX').onclick=e=>{e.stopPropagation(); if(document.fullscreenElement)document.exitFullscreen(); destruir(); mover(escenario); r.classList.remove('mini');
  if(currentItem?.seasons&&!$('playerModal').classList.contains('hidden'))selectSeason(Math.max(0,currentItem.seasons.indexOf(currentSeason))); };
r.addEventListener('click',e=>{ if(r.classList.contains('mini')&&!e.target.closest('.r-btns')){e.stopPropagation();volver();} },true);
function volver(){ const s=sonando; if(!s)return;
  if($('playerModal').classList.contains('hidden')||currentItem!==s.item){ openPlayerModal(s.item.id); if(s.item.seasons)selectSeason(s.item.seasons.indexOf(s.season)); }
  currentSeason=s.season; manualEpisodes=s.eps; activeManualIndex=s.i; grande(); $('playerModal').scrollTo(0,0);
  if(manualEpisodes.length){syncEpisodeButtons(s.i,s.eps.length);} }
const x=document.querySelector('[aria-label="Salir"]'); if(x)x.onclick=()=>{ $('nxPanel')?.remove(); if(!minimizarVideo())closePlayerModal(); };
addEventListener('keydown',e=>{ if((e.key==='Escape'||e.key==='GoBack')&&minimizarVideo()){e.stopImmediatePropagation();e.preventDefault();} },true);
})();

/* ========== INSTALAR APP (se pregunta una sola vez) ========== */
function ofrecerApp(){
  if(navigator.userAgent.includes('STREAMSV-APK')||lsGet('sv_app_preguntado',false))return;
  lsSet('sv_app_preguntado',true);
  if(document.fullscreenElement)document.exitFullscreen();
  const t=document.createElement('div'); t.id='toastApp'; t.setAttribute('role','dialog');
  t.innerHTML='<strong>¿Deseas instalar la app?</strong><button>Sí</button><button>No</button>';
  const [si,no]=t.querySelectorAll('button');
  si.onclick=()=>{const a=document.createElement('a');a.href='./streamsv.apk';a.download='streamsv.apk';a.click();t.remove();};
  no.onclick=()=>t.remove();
  document.body.append(t); si.focus();
}
/* TV: las tarjetas se pueden seleccionar con el control */
new MutationObserver(()=>document.querySelectorAll('.nf-card:not([tabindex]),#similarGrid>*:not([tabindex])').forEach(e=>e.tabIndex=0)).observe(document.body,{childList:true,subtree:true});

/* ========== CARGA con el nombre, marca en la esquina del video y texto libre ========== */
(()=>{
const r=document.getElementById('repro');
const m=document.createElement('div'); m.id='marca'; m.textContent='STREAMSV'; m.hidden=true; r.append(m);
const esquina=()=>{ const v=r.querySelector('video'); if(!v?.videoWidth)return;
  const k=Math.min(r.clientWidth/v.videoWidth,r.clientHeight/v.videoHeight);
  r.style.setProperty('--wr',(r.clientWidth-v.videoWidth*k)/2+8+'px');
  r.style.setProperty('--wb',(r.clientHeight-v.videoHeight*k)/2+8+'px'); };
new ResizeObserver(esquina).observe(r);
r.addEventListener('loadedmetadata',esquina,true);
['playing','canplay','loadeddata','error'].forEach(e=>r.addEventListener(e,()=>m.hidden=true,true));
new MutationObserver(()=>{
  r.style.removeProperty('--wr'); r.style.removeProperty('--wb');
  const c=r.querySelector('#videoContainer'); m.hidden=!c.firstElementChild;
  const f=c.querySelector('iframe'); if(f)f.addEventListener('load',()=>m.hidden=true);
  const cap=c.querySelector('.sv-ep-label'), textos=c.querySelector('.sv-show-texts');
  if(cap&&textos)textos.append(cap);
}).observe(r.querySelector('#videoContainer'),{childList:true});
})();

if(navigator.userAgent.includes('STREAMSV-APK'))document.documentElement.classList.add('apk');

/* ========== PORTADA MANUAL: "portada": "link" en catalog.json (Pinterest u otra) ========== */
const portadaAuto=coverFor, fondoAuto=heroBackdropFor;
coverFor=i=>i.portada||portadaAuto(i);
heroBackdropFor=i=>i.backdrop||i.portada||fondoAuto(i);

/* ========== AVISO DE ACTUALIZACIÓN (solo dentro de la APK) ========== */
const WEB_URL='https://cabezaderolon.github.io/STREAMSV/'; // dirección de tu web, terminada en /
(async()=>{
  const mia=Number(navigator.userAgent.match(/STREAMSV-APK\/(\d+)/)?.[1]);
  if(!mia||!WEB_URL)return;
  try{
    const v=await (await fetch(WEB_URL+'version.json',{cache:'no-store'})).json();
    if(!(v.version>mia))return;
    const t=document.createElement('div'); t.id='toastApp'; t.setAttribute('role','dialog');
    t.innerHTML='<strong>Hay una actualización</strong><button>Actualizar</button><button>Después</button>';
    const [si,no]=t.querySelectorAll('button');
    si.onclick=()=>{location.href=WEB_URL+'streamsv.apk?v='+v.version;t.remove();};
    no.onclick=()=>t.remove();
    document.body.append(t); si.focus();
  }catch(e){}
})();

/* ========== PORTADAS: búsqueda flexible si no hay nombre exacto ========== */
const buscarExacta=findArt;
findArt=async item=>{
  try{ const a=await buscarExacta(item); if(a?.cover)return a; }catch(e){}
  const base=(item.searchTitle||item.title).replace(/\(.*?\)|\bTemp(orada)?\s*\d+/gi,'').trim();
  for(const nombre of new Set([base,base.split(/[:\-–]/)[0].trim()])){
    const r=await getJson(`https://api.themoviedb.org/3/search/multi?api_key=${TMDB_API_KEY}&language=es-MX&query=${encodeURIComponent(nombre)}`);
    const lista=r.results.filter(x=>x.media_type!=='person');
    const x=lista.find(x=>x.backdrop_path)||lista.find(x=>x.poster_path);
    if(x)return {cover:'https://image.tmdb.org/t/p/w780'+(x.backdrop_path||x.poster_path)};
  }
  return null;
};
/* vuelve a buscar las que antes fallaron */
Object.keys(artCache).forEach(k=>{ if(!artCache[k].cover)delete artCache[k]; });
lsSet(LS_ART,artCache);


/* ========== INVITACIÓN A LA APP (solo web, al abrir el primer título) ========== */
ofrecerApp=()=>{
  if(navigator.userAgent.includes('STREAMSV-APK')||lsGet('sv_app_invitado',false))return;
  lsSet('sv_app_invitado',true);
  const f=document.createElement('div'); f.id='invita'; f.setAttribute('role','dialog');
  f.innerHTML='<div><b>STREAMSV</b><h2>STREAMSV quiere estar más cerca de ti</h2><small>La app mejora la experiencia</small><button>Instalar app</button><button>Seguir en la web</button></div>';
  const [si,no]=f.querySelectorAll('button');
  si.onclick=()=>{const a=document.createElement('a');a.href='./streamsv.apk';a.download='streamsv.apk';a.click();f.remove();};
  no.onclick=()=>f.remove();
  document.body.append(f); si.focus();
};
const abrirFicha=openPlayerModal;
openPlayerModal=(...a)=>{ abrirFicha(...a); ofrecerApp(); };

/* ========== INICIO: espera 1 minuto cargado, máximo 5 segundos ========== */
(()=>{
const c=document.querySelector('#repro #videoContainer');
const p=document.createElement('div'); p.id='espera'; p.hidden=true;
p.innerHTML='<b>STREAMSV</b><span><i></i><i></i><i></i></span>'; c.parentNode.append(p);
let reloj, soltar;
new MutationObserver(()=>{
  clearInterval(reloj); p.hidden=true;
  const v=c.querySelector('video'); if(!v)return;
  v.autoplay=false; v.preload='auto'; p.hidden=false;
  const frenar=()=>v.pause(); v.addEventListener('play',frenar); v.pause();
  const inicio=Date.now();
  soltar=()=>{ clearInterval(reloj); v.removeEventListener('play',frenar); p.hidden=true; };
  reloj=setInterval(()=>{
    if(!v.isConnected)return soltar();
    const t=v.currentTime, b=v.buffered; let hay=0;
    for(let i=0;i<b.length;i++) if(b.start(i)<=t+.5&&b.end(i)>=t) hay=b.end(i)-t;
    const meta=Math.max(1,Math.min(60,(v.duration||Infinity)-t-1));
    if(hay>=meta||Date.now()-inicio>=5000){ soltar(); v.play().catch(()=>{}); }
  },250);
  v.addEventListener('error',soltar);
}).observe(c,{childList:true});
})();


/* ========== BOTÓN "App": en Android descarga la APK (en PC e iPhone sigue igual) ========== */
(()=>{
  if(!/Android/i.test(navigator.userAgent))return;
  const b=document.getElementById('installPwaBtn');
  if(navigator.userAgent.includes('STREAMSV-APK')){ b.style.display='none'; return; } // ya está dentro de la app
  b.classList.remove('hidden');
  window.addEventListener('appinstalled',()=>b.classList.remove('hidden'));
  installPWA=()=>{const a=document.createElement('a');a.href='./streamsv.apk';a.download='streamsv.apk';a.click();};
})();


/* ========== GESTOS Y SALTOS DEL REPRODUCTOR ========== */
(()=>{
const css=document.createElement('style');
css.textContent=`#svSkin{touch-action:none}#svSkin .sv-center-bar{display:flex;align-items:center;justify-content:center;gap:clamp(18px,7vw,70px)}
.sv-salto{pointer-events:auto;width:56px;height:56px;color:#fff}.sv-salto svg{width:100%;height:100%}
#svNivel{position:absolute;top:18%;left:50%;transform:translateX(-50%);z-index:60;background:#000c;color:#fff;display:flex;align-items:center;gap:8px;padding:8px 16px;border-radius:20px;font:700 14px sans-serif;pointer-events:none}`;
document.head.append(css);
let brillo=1,g=null,reloj;
const poner=()=>{const s=document.getElementById('svSkin'),v=s?.querySelector('video'),barra=s?.querySelector('.sv-center-bar');
  if(!barra||barra.dataset.saltos)return; barra.dataset.saltos=1; v.style.filter=`brightness(${brillo})`;
  const boton=n=>{const b=document.createElement('button');b.type='button';b.className='sv-salto';b.innerHTML=iconoSalto(n);b.setAttribute('aria-label',(n>0?'Adelantar':'Retroceder')+' 10 segundos');
    b.onclick=e=>{e.stopPropagation();v.currentTime=Math.max(0,Math.min(v.duration||1e9,v.currentTime+n));};return b;};
  barra.prepend(boton(-10)); barra.append(boton(10));};
new MutationObserver(poner).observe(document.getElementById('videoContainer'),{childList:true,subtree:true});
addEventListener('touchstart',e=>{const s=e.target.closest?.('#svSkin'); g=null;
  if(!s||e.touches.length>1||e.target.closest('button,header,footer'))return;
  const r=s.getBoundingClientRect(),t=e.touches[0],v=s.querySelector('video'),rot=!!document.fullscreenElement&&!!s.closest('.force-landscape-rotate')&&innerHeight>innerWidth,der=rot?t.clientY>r.top+r.height/2:t.clientX>r.left+r.width/2;
  g={s,v,der,x:t.clientX,y:t.clientY,h:rot?r.width:r.height,rot,ini:der?brillo:v.volume,activo:false};},{capture:true,passive:true});
addEventListener('touchmove',e=>{if(!g)return; const t=e.touches[0],dy=g.rot?t.clientX-g.x:g.y-t.clientY;
  if(!g.activo){ if(Math.abs(dy)<12||Math.abs(dy)<Math.abs(g.rot?t.clientY-g.y:t.clientX-g.x))return; g.activo=true; }
  e.preventDefault(); let n=g.ini+dy/(g.h*.8), txt;
  if(g.der){ brillo=Math.max(.2,Math.min(1.5,n)); g.v.style.filter=`brightness(${brillo})`; txt='☀ Brillo '+Math.round(brillo*100)+'%'; }
  else{ n=Math.max(0,Math.min(1,n)); g.v.volume=n; g.v.muted=n===0; txt=iconoVol(Math.round(n*100))+Math.round(n*100)+'%'; }
  let a=document.getElementById('svNivel'); if(!a){a=document.createElement('div');a.id='svNivel';g.s.append(a);}
  a.innerHTML=txt; clearTimeout(reloj); reloj=setTimeout(()=>a.remove(),900);},{capture:true,passive:false});
})();

/* bocina: 3 líneas al máximo, 2 a la mitad, 1 al mínimo, ninguna en silencio */
function iconoVol(n){const l=n<=0?0:n<=33?1:n<=66?2:3;
  return '<svg viewBox="0 0 24 24" width="26" height="26" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M2 9h4l6-5v16l-6-5H2z" fill="currentColor" stroke-linejoin="round"/>'
  +['M14.5 9.5q2.5 2.5 0 5','M16.5 6.5q5 5.5 0 11','M18.5 3.5q7.5 8.5 0 17'].slice(0,l).map(d=>'<path d="'+d+'"/>').join('')+'</svg>';}
function iconoSalto(n){return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><g '+(n>0?'transform="matrix(-1 0 0 1 24 0)"':'')+'><path d="M4 12a8 8 0 1 0 3-6.2"/><path d="M7 2v4h4"/></g><text x="12" y="15.5" text-anchor="middle" font-size="7" font-weight="700" fill="currentColor" stroke="none">10</text></svg>';}
