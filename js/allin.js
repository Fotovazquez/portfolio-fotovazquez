/**
 * ALL-IN Gallery - Shuffle aleatorio + renderizado (CSS Columns)
 * Carga manifest, baraja aleatoriamente, renderiza, efectos visuales automáticos
 * Sin links, sin lightbox. Efecto "brillo" automático aleatorio sobre las fotos.
 */

(function () {
  'use strict';

  const GRID_SELECTOR = '#allin-grid';
  const MANIFEST_URL = 'allin-manifest.json';

  // Fisher-Yates shuffle - nueva baraja cada carga
  function shuffle(array) {
    const arr = array.slice();
    for (let i = arr.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [arr[i], arr[j]] = [arr[j], arr[i]];
    }
    return arr;
  }

  // Genera HTML para un item (SIN enlace, solo contenedor)
  function createItemHTML(img) {
    const orientationClass = img.cssClass || '';
    const src = `all-in/${img.file}`;
    const srcWebp = `all-in/${img.webp400}`;
    const alt = ''; // Sin metadatos visibles
    
    return `
      <article class="allin-item ${orientationClass}">
        <div class="allin-link skeleton">
          <picture>
            <source srcset="${srcWebp}" type="image/webp">
            <img 
              class="allin-img" 
              src="${src}" 
              loading="lazy" 
              alt="${alt}"
              width="${img.width}" 
              height="${img.height}"
              onload="this.classList.add('loaded'); this.closest('.allin-link').classList.remove('skeleton')"
            >
          </picture>
          <span class="allin-sheen" aria-hidden="true"></span>
        </div>
      </article>
    `;
  }

  // Efecto "brillo" automático aleatorio - MÚLTIPLES fotos visibles a la vez (responsive)
  function startAutoSheen() {
    const grid = document.querySelector(GRID_SELECTOR);
    if (!grid) return;

    const allItems = grid.querySelectorAll('.allin-item .allin-link');
    if (allItems.length === 0) return;

    // IntersectionObserver para detectar items visibles
    const visibleItems = new Set();
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        const link = entry.target;
        if (entry.isIntersecting) {
          visibleItems.add(link);
        } else {
          visibleItems.delete(link);
        }
      });
    }, {
      root: null, // viewport
      rootMargin: '100px', // margen extra para empezar antes de entrar
      threshold: 0.1 // al menos 10% visible
    });

    // Observar todos los items
    allItems.forEach(item => observer.observe(item));

    // Configuración responsive: cuántas fotos simultáneas según ancho de pantalla
    function getSimultaneousRange() {
      const w = window.innerWidth;
      if (w < 768) {
        // Mobile: 2-4 fotos
        return { min: 2, max: 4 };
      } else if (w < 1440) {
        // Tablet/Desktop: 3-5 fotos
        return { min: 3, max: 5 };
      } else {
        // Large desktop: 4-6 fotos
        return { min: 4, max: 6 };
      }
    }

    function triggerRandomSheen() {
      // Filtrar solo items visibles
      const visible = Array.from(visibleItems);
      if (visible.length === 0) {
        // Si ninguno visible, programar reintento
        setTimeout(triggerRandomSheen, 1000);
        return;
      }

      // Obtener rango responsive actual
      const { min: SIMULTANEOUS_MIN, max: SIMULTANEOUS_MAX } = getSimultaneousRange();

      // Cuántas activar esta vez (aleatorio entre min y max, sin pasar de visibles)
      const count = Math.min(
        SIMULTANEOUS_MIN + Math.floor(Math.random() * (SIMULTANEOUS_MAX - SIMULTANEOUS_MIN + 1)),
        visible.length
      );

      // Barajar y tomar los primeros 'count'
      const shuffled = visible.sort(() => Math.random() - 0.5);
      const selected = shuffled.slice(0, count);

      // Activar cada una con un pequeño delay escalonado (0-300ms)
      selected.forEach((item, i) => {
        const staggerDelay = i * (100 + Math.random() * 200); // 0, ~150, ~300, ~450ms
        
        setTimeout(() => {
          item.classList.add('allin-sheen-active');
          
          // Quitar clase tras la animación (1.5s = duracion CSS)
          setTimeout(() => {
            item.classList.remove('allin-sheen-active');
          }, 1500);
        }, staggerDelay);
      });

      // Programar siguiente oleada en intervalo aleatorio (3-7 segundos)
      const nextDelay = 3000 + Math.random() * 4000;
      setTimeout(triggerRandomSheen, nextDelay);
    }

    // Iniciar tras un delay inicial
    setTimeout(triggerRandomSheen, 1500 + Math.random() * 2000);

    // Limpiar observer al salir de la página (opcional)
    window.addEventListener('beforeunload', () => observer.disconnect());
  }

  // Renderiza la galería completa
  function renderGallery(images) {
    const grid = document.querySelector(GRID_SELECTOR);
    if (!grid) return;

    const shuffled = shuffle(images);
    grid.innerHTML = shuffled.map(createItemHTML).join('');

    // Iniciar efecto brillo automático tras render
    requestAnimationFrame(() => {
      startAutoSheen();
    });
  }

  // Carga manifest y renderiza
  async function loadAndRender() {
    try {
      const response = await fetch(MANIFEST_URL);
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const images = await response.json();
      renderGallery(images);
    } catch (err) {
      console.error('Error cargando manifest all-in:', err);
      const grid = document.querySelector(GRID_SELECTOR);
      if (grid) {
        grid.innerHTML = '<p style="color:#888;text-align:center;padding:2rem;">Error cargando la galería</p>';
      }
    }
  }

  // Auto-ejecutar al DOM ready
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', loadAndRender);
  } else {
    loadAndRender();
  }

  // Exponer para debug/re-render manual
  window.allinGallery = {
    reload: loadAndRender,
    shuffle: () => {
      const grid = document.querySelector(GRID_SELECTOR);
      if (!grid) return;
      const items = Array.from(grid.children);
      const shuffled = shuffle(items);
      grid.innerHTML = '';
      shuffled.forEach(el => grid.appendChild(el));
      // Reiniciar efecto brillo
      setTimeout(() => startAutoSheen(), 100);
    }
  };
})();