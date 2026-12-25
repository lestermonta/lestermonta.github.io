/* Común a todas las páginas: el tema claro u oscuro y la cabecera fija. */
(() => {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const oscuro = matchMedia('(prefers-color-scheme: dark)');
  const raiz = document.documentElement;
  const esOscuro = () => (raiz.dataset.tema ? raiz.dataset.tema === 'oscuro' : oscuro.matches);

  /* ---------- Tema claro u oscuro ---------- */
  const interruptor = document.getElementById('tema');
  const aplica = () => {
    const destino = `Cambiar a modo ${esOscuro() ? 'claro' : 'oscuro'}`;
    interruptor.setAttribute('aria-label', destino);
    interruptor.querySelector('.ayuda').textContent = destino;
    interruptor.classList.toggle('a-claro', esOscuro());
    // Con elección manual, la barra del navegador sigue al botón y no al sistema.
    const fondo = getComputedStyle(raiz).getPropertyValue('--fondo').trim();
    if (raiz.dataset.tema) document.querySelectorAll('meta[name="theme-color"]').forEach((m) => { m.content = fondo; });
    dispatchEvent(new Event('cambiotema')); // la portada se redibuja con los colores nuevos
  };
  interruptor.hidden = false;
  interruptor.addEventListener('click', () => {
    const cambia = () => {
      raiz.dataset.tema = esOscuro() ? 'claro' : 'oscuro';
      try { localStorage.setItem('tema', raiz.dataset.tema); } catch {}
      aplica();
    };
    if (!document.startViewTransition || quieto.matches) return cambia();
    const b = interruptor.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    document.startViewTransition(cambia).ready.then(() => {
      raiz.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 700, easing: 'cubic-bezier(.6, 0, .2, 1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
  });
  addEventListener('keydown', (e) => { if (e.key === 'Escape') interruptor.classList.add('sin-ayuda'); });
  for (const t of ['pointerenter', 'pointerleave', 'focus', 'blur']) interruptor.addEventListener(t, () => interruptor.classList.remove('sin-ayuda'));
  oscuro.addEventListener('change', aplica);
  aplica();
  // Al volver atrás el navegador puede recuperar la página de memoria, y otra pestaña puede cambiar el tema: se relee lo guardado.
  const relee = () => {
    let t = null;
    try { t = localStorage.getItem('tema'); } catch {}
    if ((t !== 'claro' && t !== 'oscuro') || t === raiz.dataset.tema) return;
    raiz.dataset.tema = t;
    aplica();
  };
  addEventListener('pageshow', (e) => { if (e.persisted) relee(); });
  addEventListener('storage', relee);

  /* ---------- Zoom del navegador: innerWidth encoge al ampliar y outerWidth no (en Firefox encogen los dos; ahí actúa el CSS) ---------- */
  const conRaton = matchMedia('(hover: hover) and (pointer: fine)');
  const mideZoom = () => raiz.classList.toggle('ampliada', conRaton.matches && outerWidth / innerWidth > 1.9);
  addEventListener('resize', mideZoom);
  mideZoom();

  /* ---------- Cabecera fija: su alto visible y los colores de la sección que cubre ---------- */
  const cabecera = document.querySelector('.cabecera'), enlaces = cabecera.querySelector('nav');
  const zonas = [...document.querySelectorAll('section, footer')];
  const viste = () => {
    const y = cabecera.getBoundingClientRect().bottom - 1;
    const z = zonas.filter((e) => e.getBoundingClientRect().top <= y).pop(); // findLast falla en Safari anterior a 15.4
    for (const t of ['claro', 'noche']) cabecera.classList.toggle(t, !!z?.classList.contains(t));
    cabecera.classList.toggle('fijada', scrollY > 24);
  };
  new ResizeObserver(() => {
    const dosFilas = enlaces.offsetTop > interruptor.offsetTop + interruptor.offsetHeight / 2;
    const sube = dosFilas ? enlaces.offsetTop - 4 : 0;
    raiz.style.setProperty('--sube', `${sube}px`);
    raiz.style.setProperty('--fijo', `${cabecera.offsetHeight - sube}px`);
    viste();
  }).observe(cabecera);
  addEventListener('scroll', viste, { passive: true });
})();
