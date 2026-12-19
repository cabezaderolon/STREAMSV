/* ============================================================
   covers.js  (cárgalo DESPUÉS del script principal de index.html)
   - Portadas horizontales 16:9 para hero, tarjetas y ficha
   - Sinopsis corregidas
   - Tarjetas estilo Netflix
   Campos opcionales por título (en catalog.json o en el catálogo):
     backdrop: 'https://.../imagen-16x9.jpg'   → fuerza una portada
     synopsis: 'Texto'                         → fuerza una sinopsis
   ============================================================ */
(function () {
  'use strict';

  /* ---------- SINOPSIS ---------- */
  Object.assign(titlesSynopses, {
    'onegai-my-melody-temp-1': 'My Melody y sus amigos de Mariland viven aventuras llenas de ternura, magia y amistad, mientras la traviesa Kuromi no deja de complicarles los planes.',
    'no-game-no-life': 'Sora y Shiro, dos hermanos invencibles en los videojuegos, son transportados a Disboard, un mundo donde todo se decide mediante juegos.',
    'friends': 'Seis amigos en Nueva York comparten amores, trabajos, enredos y mucho café en el sofá de Central Perk.',

    'barbie-princesa-de-la-isla': 'Ro, una joven que creció en una isla rodeada de animales tras un naufragio, conoce a un príncipe y viaja a su reino, donde todo es nuevo para ella.',
    'barbie-escuela-de-princesas': 'Blair obtiene una beca para la exclusiva Escuela de Princesas, donde aprende etiqueta y valentía mientras descubre un secreto sobre su origen.',
    'barbie-12-princesas-bailarinas': 'Doce hermanas descubren un pasadizo secreto hacia un mundo mágico donde bailan cada noche, hasta que una amenaza pone en riesgo a su reino.',
    'aventuras-de-princesas': 'Una aventura de fantasía con princesas, amistad y misterios por resolver.',
    'princesa-y-pony-prohibido': 'Una princesa y su pony viven una aventura de fantasía sobre la amistad y el valor.',

    'la-era-de-hielo-1': 'Un mamut solitario, un perezoso torpe y un tigre dientes de sable se unen para devolver un bebé humano a su tribu.',
    'la-era-de-hielo-2': 'El deshielo amenaza el valle y la manada emprende un viaje contrarreloj mientras descubre que no es la última de su especie.',
    'la-era-de-hielo-3': 'Sid adopta unos huevos que resultan ser de dinosaurio, y la manada baja a un mundo subterráneo para rescatarlo.',
    'la-era-de-hielo-4': 'La deriva continental separa a Manny de su familia y lo obliga a enfrentarse a una tripulación pirata en alta mar.',
    'valiente-2012': 'Mérida, una princesa escocesa que rechaza el destino que le imponen, recurre a un hechizo que transforma a su madre y debe deshacerlo antes de que sea tarde.',
    'arthur-y-los-minimoys': 'Arthur, un niño de diez años, se encoge al tamaño de un minimoy para encontrar el tesoro de su abuelo y salvar la casa familiar.',
    'el-libro-de-la-vida': 'En el Día de los Muertos, un joven músico viaja entre tres mundos mágicos para reencontrarse con su gran amor.',
    'bilal-animada': 'Inspirada en la vida de Bilal ibn Rabah, sigue el camino de un joven esclavo en La Meca hacia la libertad.',
    'ozzy-animada': 'Ozzy, un perro mimado, queda internado mientras su familia está de viaje y descubre que el lugar guarda un secreto; con nuevos amigos intentará escapar.',
    'barbie-magia-de-pegaso': 'Con la ayuda de un pegaso mágico, Annika se enfrenta a un hechizo oscuro para salvar a su reino.',
    'barbie-big-city-big-dreams': 'Brooklyn llega a Nueva York con el sueño de brillar en los escenarios y, junto a nuevas amigas, descubre cómo hacer realidad su talento.',

    'cubo-cero-rocket': 'Ryjkin despierta atrapado en el Cubo, una estructura de habitaciones con trampas mortales, en la misma situación que Alderson en la primera película.',
    'persecucion-implacable-rocket': 'Película de acción y suspenso con una persecución sin salida.',
    'impacto-mortal-rocket': 'Película de acción y suspenso con una emergencia a bordo de un avión.',
    'ecos-de-balas': 'En el bar de un hotel de la Ciudad de México, Danny Wright, un empresario estadounidense desesperado por cerrar un negocio que salve su economía, conoce a Julian Noble, un hombre excéntrico y aparentemente encantador.',
    'dos-veintidos-222': 'Tras quedarse paralizado por una luz extraña a las 2:22 p. m., Dylan casi provoca el choque de dos aviones comerciales y termina suspendido.',
    'despertar-de-aventuras': 'Una película de aventuras sobre una travesía que pone a prueba a sus protagonistas.',
    'unexpected-getaway': 'Una escapada que prometía calma se convierte en una aventura llena de giros.',

    'a-dos-metros-de-ti': 'Dos jóvenes pacientes con fibrosis quística se enamoran mientras respetan la distancia que su salud les exige.',
    'un-paraiso-real': 'Olivia, una novelista romántica con bloqueo creativo tras una ruptura, viaja a una isla tropical en busca de inspiración y conoce al príncipe Alejandro, que intenta alejarse de sus obligaciones reales y de un compromiso matrimonial. Inician un romance mientras él oculta su verdadera identidad.',
    'un-paraiso-real-2': 'La historia de amor continúa con nuevos obstáculos y reencuentros.',
    'me-vuelves-loca': 'Alisa alquila el departamento que creía ideal y descubre que el espejo del baño funciona como un portal hacia otra realidad, donde vive Iván, un fiestero carismático.',

    'trampa-de-guerra': 'Eugène, un soldado francés, queda sepultado y atrapado bajo tierra tras una emboscada de las tropas alemanas en un fuerte durante la Segunda Guerra Mundial.',
    'guerra-del-pacifico-2': 'Una nueva generación de pilotos debe detener una segunda invasión de monstruos alienígenas.',
    'vietnam-prisionero-de-guerra': 'Relata los ocho años de prisión del comandante de la Marina estadounidense James Stockdale tras ser capturado en Vietnam del Norte.',
    'superheroes-la-pelicula': 'Parodia de superhéroes: un joven adquiere poderes de forma accidental y debe aprender a usarlos.'
  });

  /* ---------- ESTILOS ---------- */
  const style = document.createElement('style');
  style.textContent = `
    .nf-card{flex:none;width:15rem}
    @media (min-width:640px){.nf-card{width:17rem}}
    @media (min-width:768px){.nf-card{width:auto}}
    #catalogContent .grid > .nf-card{width:100%}
    .nf-card{transition:transform .22s ease, box-shadow .22s ease}
    .nf-card:hover{transform:scale(1.035);box-shadow:0 14px 34px -10px rgba(139,92,246,.55);z-index:5}
    #catalogContent .overflow-x-auto{padding:.5rem .5rem 1rem}
    #heroBackdrop{object-position:center 30%}
  `;
  document.head.appendChild(style);

  /* ---------- PORTADA GENERADA (cuando no hay miniatura de YouTube) ---------- */
  const artCache = new Map();

  function hueOf(str) {
    let h = 0;
    for (const c of String(str)) h = (h * 31 + c.charCodeAt(0)) >>> 0;
    return h % 360;
  }

  function artFor(item) {
    if (artCache.has(item.id)) return artCache.get(item.id);
    const h = hueOf(item.id);
    const h2 = (h + 55) % 360;
    const letter = escapeHtml((item.title.trim()[0] || '?').toUpperCase());
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1280 720">
<defs>
<linearGradient id="b" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},62%,28%)"/><stop offset="1" stop-color="hsl(${h2},70%,8%)"/></linearGradient>
<radialGradient id="r" cx="62%" cy="38%" r="55%"><stop offset="0" stop-color="hsl(${h2},90%,62%)" stop-opacity=".5"/><stop offset="1" stop-color="hsl(${h2},90%,62%)" stop-opacity="0"/></radialGradient>
</defs>
<rect width="1280" height="720" fill="url(#b)"/>
<rect width="1280" height="720" fill="url(#r)"/>
<circle cx="760" cy="300" r="250" fill="none" stroke="hsl(${h2},90%,78%)" stroke-opacity=".18" stroke-width="2"/>
<circle cx="760" cy="300" r="360" fill="none" stroke="hsl(${h2},90%,78%)" stroke-opacity=".10" stroke-width="2"/>
<text x="700" y="480" text-anchor="middle" font-family="Georgia, 'Times New Roman', serif" font-weight="700" font-size="460" fill="hsl(${h2},90%,85%)" fill-opacity=".16">${letter}</text>
<polygon points="680,235 680,365 790,300" fill="#ffffff" fill-opacity=".85"/>
</svg>`;
    const uri = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    artCache.set(item.id, uri);
    return uri;
  }

  /* ---------- PORTADA REAL (miniatura 16:9 del propio video) ---------- */
  function ytIdFor(item) {
    const direct = extractYouTubeId(item.url || '');
    if (direct) return direct;
    const cached = getCachedPlaylist(item);
    if (cached && cached.length) return cached[0];
    const eps = getFirstEpisodesFromItem(item);
    if (eps.length) return extractYouTubeId(eps[0].url || '');
    return null;
  }

  // Si dos títulos apuntan al mismo video de YouTube, solo el primero usa la miniatura
  function isDuplicateVideo(item) {
    const id = ytIdFor(item);
    if (!id) return false;
    const first = allItems().find(i => ytIdFor(i) === id);
    return !!first && first.id !== item.id;
  }

  // Películas de un solo video: se usa un fotograma real del video (sin textos como
  // "película completa"). Cambia el fotograma con FRAME_PICK (1, 2 o 3), o conserva
  // la miniatura original de YouTube agregando el id a KEEP_THUMB.
  const KEEP_THUMB = new Set([]);
  const FRAME_PICK = {};

  window.coverFor = function (item) {
    if (item.backdrop) return item.backdrop;
    const id = ytIdFor(item);
    if (id && !isDuplicateVideo(item)) {
      if (extractYouTubeId(item.url || '') && !KEEP_THUMB.has(item.id)) {
        return `https://i.ytimg.com/vi/${id}/sd${FRAME_PICK[item.id] || 2}.jpg`;
      }
      return `https://i.ytimg.com/vi/${id}/maxresdefault.jpg`;
    }
    return artFor(item);
  };

  // Cadena de respaldo: maxresdefault → mqdefault → portada generada (fotogramas: sdN → hqN → portada generada)
  document.addEventListener('error', function (e) {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    const m = img.src.match(/i\.ytimg\.com\/vi\/([\w-]{11})\/maxresdefault\.jpg/);
    if (m) {
      e.stopPropagation();
      img.src = `https://i.ytimg.com/vi/${m[1]}/mqdefault.jpg`;
      return;
    }
    const f = img.src.match(/i\.ytimg\.com\/vi\/([\w-]{11})\/sd(\d)\.jpg/);
    if (f) {
      e.stopPropagation();
      img.src = `https://i.ytimg.com/vi/${f[1]}/hq${f[2]}.jpg`;
      return;
    }
    if (img.dataset.artDone || img.src.startsWith('data:')) return;
    const item = allItems().find(i => i.title === img.alt);
    if (item) {
      e.stopPropagation();
      img.dataset.artDone = '1';
      img.src = artFor(item);
    }
  }, true);

  // YouTube responde con una imagen de 120x90 cuando no existe la versión maxres
  document.addEventListener('load', function (e) {
    const img = e.target;
    if (!(img instanceof HTMLImageElement)) return;
    if (/maxresdefault\.jpg/.test(img.src) && img.naturalWidth && img.naturalWidth <= 120) {
      img.src = img.src.replace('maxresdefault', 'mqdefault');
    }
  }, true);

  /* ---------- TARJETAS ESTILO NETFLIX (16:9) ---------- */
  window.cardTemplate = function (item) {
    return `
      <div onclick="openPlayerModal('${escapeHtml(item.id)}')"
        class="nf-card group relative rounded-xl overflow-hidden cursor-pointer bg-[#120c22] ring-1 ring-purple-200/10 hover:ring-purple-300/60">
        <div class="relative aspect-video">
          <img src="${escapeHtml(coverFor(item))}" alt="${escapeHtml(item.title)}" loading="lazy"
            class="w-full h-full object-cover" />
          <div class="absolute inset-0 bg-gradient-to-t from-black/90 via-black/10 to-transparent"></div>
          <span class="absolute top-2 left-2 bg-black/65 backdrop-blur text-[10px] font-bold px-2 py-0.5 rounded text-purple-200">
            ${escapeHtml(badgeFor(item))}
          </span>
          <div class="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity">
            <span class="w-11 h-11 rounded-full bg-white/90 text-black flex items-center justify-center shadow-lg">
              <svg class="w-5 h-5 ml-0.5" viewBox="0 0 24 24" fill="currentColor"><polygon points="6,4 20,12 6,20"></polygon></svg>
            </span>
          </div>
          <div class="absolute inset-x-0 bottom-0 p-3">
            <h3 class="text-sm font-bold text-white leading-snug line-clamp-2 drop-shadow">${escapeHtml(item.title)}</h3>
          </div>
        </div>
      </div>
    `;
  };

  /* ---------- HERO ---------- */
  window.renderHero = function () {
    const heroSection = document.getElementById('heroSection');
    const query = document.getElementById('searchInput').value.trim();
    if (!heroSlides.length || activeCategory !== 'Todos' || query) {
      heroSection.classList.add('hidden');
      return;
    }
    heroSection.classList.remove('hidden');

    const item = heroSlides[heroIndex % heroSlides.length];
    const bg = document.getElementById('heroBackdrop');
    delete bg.dataset.artDone;
    bg.alt = item.title;
    bg.src = coverFor(item);
    document.getElementById('heroBadge').textContent = badgeFor(item);
    document.getElementById('heroCategory').textContent = item.category;
    document.getElementById('heroTitle').textContent = item.title;
    document.getElementById('heroSynopsis').textContent = synopsisFor(item);

    document.getElementById('heroDots').innerHTML = heroSlides.map((s, idx) => `
      <button onclick="goToHeroSlide(${idx})" aria-label="Ir a ${escapeHtml(s.title)}"
        class="h-1.5 rounded-full transition-all cursor-pointer ${idx === heroIndex ? 'w-7 bg-white' : 'w-2.5 bg-white/40 hover:bg-white/70'}"></button>
    `).join('');
  };

  /* ---------- FICHA (panel de sinopsis) ---------- */
  const originalOpen = window.openPlayerModal;
  window.openPlayerModal = function (id, opts) {
    const it = findItem(id);
    if (it) {
      const ic = document.getElementById('infoCover');
      delete ic.dataset.artDone;
      ic.alt = it.title;
    }
    return originalOpen.call(this, id, opts);
  };

  /* ---------- REDIBUJAR CON LAS NUEVAS PORTADAS ---------- */
  setupHeroSlides();
  renderCatalog();
})();
