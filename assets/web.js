(() => {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  // En móvil y tableta la portada se dibuja una vez y se para: dura menos de 5 s, así que no necesita botón de pausa.
  const unaVez = matchMedia('(max-width: 1023px)');
  const oscuro = matchMedia('(prefers-color-scheme: dark)');
  const raiz = document.documentElement;
  const esOscuro = () => (raiz.dataset.tema ? raiz.dataset.tema === 'oscuro' : oscuro.matches);
  const limita = (v, a, b) => Math.min(b, Math.max(a, v));
  const suave = (v) => { const x = limita(v, 0, 1); return x * x * (3 - 2 * x); };

  /* ---------- Portada: del enredo al retrato ---------- */
  const lienzo = document.getElementById('lienzo');
  const boton = document.getElementById('pausa');
  const texto = document.querySelector('.portada-texto');
  const g = lienzo.getContext('2d');
  const ENTRADA = 2800; // ms que tarda el enredo en ordenarse al cargar

  let W = 0, H = 0, finTexto = 0, foto = null, color = {}, lineas = [];
  let marcha = !quieto.matches, visible = true, marco = 0, previo = 0;
  let tiempo = 0, entrada = marcha ? 0 : 1, puntero = 0, empuje = 0;

  // Semilla fija: el enredo es siempre el mismo y la primera imagen no cambia entre visitas.
  const crea = (n) => {
    let s = 7;
    const azar = () => (s = (s * 16807) % 2147483647) / 2147483647;
    lineas = Array.from({ length: n }, () => ({
      c: azar() - .5, v: .6 + azar(), w: .5 + azar(), p: azar() * 6.28, q: azar() * 6.28, k: 4 + azar() * 7, m: 10 + azar() * 13,
    }));
  };

  // Luz del retrato (0 a 1) en coordenadas relativas, con interpolación horizontal.
  const luz = (u, v) => {
    if (!foto || u < 0 || u >= 1 || v < 0 || v >= 1) return 0;
    const x = u * (foto.w - 1), i = x | 0, f = x - i, fila = (v * foto.h | 0) * foto.w;
    return (foto.d[fila + i] * (1 - f) + foto.d[fila + Math.min(i + 1, foto.w - 1)] * f) / 255;
  };

  // Sobre claro, la tinta dibuja las sombras; sobre oscuro, dibuja las luces.
  const grosor = (l) => {
    if (color.oscuro) return l;
    return .1 + .9 * Math.pow(limita(1 - (l - .2) / .62, 0, 1), 1.15);
  };

  // La pantalla de la que sale la persona: marco, barra y tres botones.
  const ventana = (x, y, a, h, e) => {
    const m = 13 * e, barra = 40 * e;
    g.fillStyle = color.linea; g.beginPath();
    g.roundRect(x, y, a, h, 14 * e);
    g.rect(x + m, y + barra, a - 2 * m, h - barra - m);
    g.fill('evenodd');
    g.fillStyle = color.fondo;
    for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + (24 + i * 20) * e, y + barra / 2, 6 * e, 0, 7); g.fill(); }
  };

  const dibuja = () => {
    if (!W) return;
    const movil = innerWidth < 1024;
    const alto = movil ? Math.min(W * 1.02, H - finTexto - 32) : H * .98;  // el retrato se apoya en el borde inferior
    const ancho = alto * 1.018;
    const x0 = movil ? Math.max(W * .06, W * 1.02 - ancho) : W * 1.02 - ancho, y0 = H - alto;
    const n = lineas.length, sep = alto / n, paso = movil ? 3 : 4;
    const reposo = movil ? x0 / W - .1 : .3, tramo = movil ? .24 : .17;
    const orden = 1 - Math.pow(1 - entrada, 3);
    const frente = reposo + (1.15 - reposo) * (1 - orden) + empuje;
    // El enredo se queda por debajo del texto aunque el lector lo amplíe.
    const suelo = movil ? y0 : Math.min(finTexto + 28, H - 120);
    const centro = (suelo + H) / 2, amplitud = (H - suelo) / 3.4;
    const guia = Math.round(n * .84);

    g.clearRect(0, 0, W, H);
    const curva = (l, i) => {
      const y1 = y0 + (i + .5) * sep;
      // Las líneas altas se separan más tarde para rodear el titular.
      const f = frente + (movil ? 0 : .12 * (1 - i / n));
      return (x) => {
        const u = x / W, s = suave((u - f) / tramo);
        if (s === 1) return [y1, 1];
        const a = amplitud * (1 + .5 * u);
        const y = centro + a * (l.c * .7 + .62 * Math.sin(u * l.k + l.p + tiempo * l.v) + .34 * Math.sin(u * l.m + l.q - tiempo * l.w));
        return [y + (y1 - y) * s, s];
      };
    };

    // Primero el sol, que sube a medida que el enredo se ordena, y delante la ventana.
    const radio = alto * .4, sx = x0 + ancho * .6, sy = y0 + alto * (.42 + .8 * (1 - orden));
    const cielo = g.createLinearGradient(0, sy - radio, 0, sy + radio);
    cielo.addColorStop(0, color.solAlto); cielo.addColorStop(1, color.solBajo);
    g.fillStyle = cielo; g.beginPath(); g.arc(sx, sy, radio, 0, 7); g.fill();
    ventana(x0 + ancho * .1, y0 + alto * .2, ancho * .8, alto * .68, alto / 700);

    g.lineJoin = 'round';
    g.strokeStyle = g.fillStyle = color.linea;
    const hilos = new Path2D(), masas = new Path2D(), fondo = new Path2D();
    let marcado = null;
    lineas.forEach((l, i) => {
      const y = curva(l, i), v = (i + .5) / n;
      const p = i === guia ? (marcado = new Path2D()) : hilos;
      let tramoArriba = null, tramoAbajo = null, dentro = false;
      const cierra = () => {
        if (!tramoArriba) return;
        masas.moveTo(...tramoArriba[0]);
        for (const q of tramoArriba) masas.lineTo(...q);
        for (let k = tramoAbajo.length - 1; k >= 0; k--) masas.lineTo(...tramoAbajo[k]);
        masas.closePath();
        tramoArriba = null;
      };
      for (let x = -paso; x <= W + paso; x += paso) {
        const [yy, s] = y(x);
        x < 0 ? p.moveTo(x, yy) : p.lineTo(x, yy);
        // El grosor de cada línea es la luz de la foto en ese punto.
        const l0 = s < .85 ? 0 : luz((x - x0) / ancho, v);
        const t = i === guia || l0 <= .08 ? 0 : grosor(l0) * sep * .48 * (s - .85) / .15;
        // La silueta tapa el sol: cada línea lleva detrás una franja del color de fondo.
        if (l0 > .08 && dentro) fondo.rect(x - paso, yy - sep / 2 - .3, paso + .3, sep + .6);
        dentro = l0 > .08;
        if (t > .15) {
          if (!tramoArriba) { tramoArriba = []; tramoAbajo = []; }
          tramoArriba.push([x, yy - t]); tramoAbajo.push([x, yy + t]);
        } else cierra();
      }
      cierra();
    });
    g.fillStyle = color.persona; g.fill(fondo);
    g.fillStyle = color.linea;
    g.lineWidth = movil ? .6 : .8;
    g.stroke(hilos);
    g.fill(masas);
    g.strokeStyle = color.hilo; g.lineWidth = 5;
    g.stroke(marcado);
  };

  const mide = () => {
    W = lienzo.clientWidth; H = lienzo.clientHeight; finTexto = texto.offsetTop + texto.offsetHeight;
    const d = Math.min(devicePixelRatio || 1, 2);
    lienzo.width = Math.round(W * d); lienzo.height = Math.round(H * d);
    g.setTransform(d, 0, 0, d, 0, 0);
    const n = innerWidth < 1024 ? 84 : 128;
    if (lineas.length !== n) crea(n);
    dibuja();
  };
  const tinta = () => {
    const e = getComputedStyle(document.documentElement);
    const lee = (n) => e.getPropertyValue(n).trim();
    color = { oscuro: esOscuro(), fondo: lee('--fondo'), persona: lee('--persona'), linea: lee('--tinta'), hilo: lee('--hilo'), solAlto: lee('--sol-alto'), solBajo: lee('--sol-bajo') };
  };

  const acabada = () => unaVez.matches && entrada === 1;
  const paso = (ahora) => {
    if (acabada()) return dibuja();
    marco = requestAnimationFrame(paso);
    if (unaVez.matches && !foto) { previo = 0; return; } // quieta hasta tener el retrato
    // Ya ordenado, con 30 fotogramas por segundo basta y gasta la mitad de batería.
    const calma = entrada === 1 && Math.abs(puntero - empuje) < .002;
    if (calma && ahora - previo < 30) return;
    const dt = Math.min(unaVez.matches ? 1000 : 120, ahora - (previo || ahora)); previo = ahora;
    tiempo += dt * .00035 * (unaVez.matches ? 1 - entrada ** 3 : 1); // en móvil frena antes de pararse
    if (foto) entrada = Math.min(1, entrada + dt / ENTRADA);
    empuje += (puntero - empuje) * .06;
    dibuja();
  };
  const arranca = () => {
    cancelAnimationFrame(marco); previo = 0;
    boton.hidden = unaVez.matches;
    boton.textContent = marcha ? 'Pausar el movimiento' : 'Activar el movimiento';
    if (marcha && visible && !acabada()) marco = requestAnimationFrame(paso);
    else dibuja();
  };

  boton.addEventListener('click', () => { marcha = !marcha; if (!marcha) entrada = 1; arranca(); });
  unaVez.addEventListener('change', arranca);
  quieto.addEventListener('change', () => { marcha = !quieto.matches; entrada = 1; arranca(); });
  // A la izquierda el cursor ordena las líneas; a la derecha deja avanzar un poco el enredo.
  const portada = lienzo.parentElement;
  portada.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    const u = e.clientX / innerWidth;
    puntero = u < .5 ? (u - .5) * .7 : (u - .5) * .24;
  });
  portada.addEventListener('pointerleave', () => { puntero = 0; });
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; arranca(); }).observe(lienzo);

  const img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = img.width; c.height = img.height;
    const x = c.getContext('2d'); x.drawImage(img, 0, 0);
    const d = x.getImageData(0, 0, c.width, c.height).data;
    foto = { w: c.width, h: c.height, d: Uint8Array.from({ length: c.width * c.height }, (_, i) => d[i * 4]) };
    dibuja();
  };
  img.src = 'assets/retrato.png';
  tinta();
  const talla = new ResizeObserver(mide);
  talla.observe(lienzo); talla.observe(texto);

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
    tinta(); dibuja();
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

  /* ---------- Un dibujo de siete líneas para cada foco ---------- */
  const onda = (u, i, k = 1) => Math.sin(u * (7 + i * 1.7) * k + i * 2.1);
  const fila = (i) => (i - 3) * 9;
  const TRAZOS = {
    estrategia: (u, i) => { const s = suave((u - .25) / .5); return (1 - s) * 26 * onda(u, i) + s * fila(i); },
    preventa: (u, i) => { const n = Math.min(3, Math.floor(u * 4)); return 22 - 17 * (n + suave((u * 4 - n - .7) / .3) * (n < 3)) + (i - 3) * 3.2; },
    clientes: (u, i) => { const s = suave((u - .2) / .55); return (i - 3) * 3.2 + (i < 3 ? -1 : 1) * (i === 3 ? 0 : 22) * (1 - s) * (1 + .25 * Math.sin(u * 14)); },
    equipos: (u, i) => fila(i) * (.12 + 1.1 * suave((u - .1) / .8)),
    practica: (u, i) => 26 * Math.pow(1 - u, 1.4) * Math.sin(u * 30) + (i - 3) * 3.4,
    conexion: (u, i) => { const h = i % 3, s = suave((u - .55) / .4); return (1 - s) * 24 * Math.sin(u * 13 + h * 2.09) + (i - 3) * 2.6; },
  };
  const vista = new IntersectionObserver((es) => es.forEach((e) => {
    if (e.isIntersecting) { e.target.classList.remove('espera'); vista.unobserve(e.target); }
  }), { threshold: .6 });
  document.querySelectorAll('[data-trazo]').forEach((svg) => {
    const f = TRAZOS[svg.dataset.trazo];
    [0, 1, 2, 4, 5, 6, 3].forEach((i, orden) => { // la línea guía, al final, queda encima
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      let d = '';
      for (let x = 0; x <= 240; x += 3) d += `${x ? 'L' : 'M'}${x} ${(36 + f(x / 240, i)).toFixed(1)}`;
      p.setAttribute('d', d); p.setAttribute('pathLength', 1); p.style.setProperty('--i', orden);
      if (i === 3) p.classList.add('guia');
      svg.append(p);
    });
    svg.classList.add('espera'); vista.observe(svg);
    svg.closest('li').addEventListener('pointerenter', (e) => {
      if (e.pointerType !== 'mouse' || quieto.matches) return;
      svg.classList.add('espera'); svg.getBoundingClientRect(); svg.classList.remove('espera');
    });
  });

  /* ---------- Clientes: cuerdas que llegan enredadas, se tensan y vibran al pasar ---------- */
  const cuerdas = [...document.querySelectorAll('.cuerda')].map((svg, n) => {
    const vias = [0, 1, 3, 4, 2].map((i) => { // la línea guía, al final, queda encima
      const p = document.createElementNS('http://www.w3.org/2000/svg', 'path');
      if (i === 2) p.classList.add('guia');
      svg.append(p);
      return [p, i];
    });
    return { svg, vias, n, fuerza: 0, reloj: 0, marco: 0 };
  });
  const pulsa = (c) => {
    for (const [p, i] of c.vias) {
      let d = '';
      for (let x = 0; x <= 1000; x += 10) {
        const u = x / 1000, onda = Math.sin(u * (9 + i * 3.1) + i * 1.9 + c.n + c.reloj * (1.6 + i * .5)) * Math.sin(Math.PI * u);
        d += `${x ? 'L' : 'M'}${x} ${(22 + (i - 2) * 3.5 + 13 * c.fuerza * onda).toFixed(1)}`;
      }
      p.setAttribute('d', d);
    }
  };
  const tensa = (c, fuerza) => {
    if (!marcha) fuerza = 0; // también obedece al botón de pausa
    c.fuerza = Math.max(c.fuerza, fuerza);
    if (c.marco || !c.fuerza) return;
    let antes = performance.now();
    const cuadro = (ahora) => {
      const dt = Math.min(60, ahora - antes) / 1000; antes = ahora;
      c.reloj += dt * 3; c.fuerza = marcha ? c.fuerza * Math.exp(-dt * 1.9) : 0;
      if (c.fuerza < .01) c.fuerza = 0;
      pulsa(c);
      c.marco = c.fuerza ? requestAnimationFrame(cuadro) : 0;
    };
    c.marco = requestAnimationFrame(cuadro);
  };
  const llegada = new IntersectionObserver((es) => es.forEach((e) => {
    if (!e.isIntersecting) return;
    tensa(cuerdas.find((c) => c.svg === e.target), 1); llegada.unobserve(e.target);
  }), { rootMargin: '0px 0px -12% 0px' });
  cuerdas.forEach((c) => {
    c.fuerza = marcha ? 1 : 0; pulsa(c); llegada.observe(c.svg);
    c.svg.parentElement.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') tensa(c, .7); });
  });

  /* ---------- Cabecera fija: su alto visible y los colores de la sección que cubre ---------- */
  const cabecera = document.querySelector('.cabecera'), enlaces = cabecera.querySelector('nav');
  const zonas = [...document.querySelectorAll('section, footer')];
  const viste = () => {
    const y = cabecera.getBoundingClientRect().bottom - 1;
    const z = zonas.findLast((e) => e.getBoundingClientRect().top <= y);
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

  /* ---------- El hilo que une la página y termina en el contacto ---------- */
  const svg = document.getElementById('hilo'), via = svg.firstElementChild;
  let largo = 0, hecho = 0, marcoHilo = 0, muestras = [];
  const traza = () => {
    const A = document.documentElement.clientWidth, cuerpo = document.body.getBoundingClientRect().top;
    const margen = parseFloat(getComputedStyle(document.querySelector('.cabecera')).paddingLeft);
    const borde = Math.min(margen / 2, 48), r = Math.min(margen / 2, 40);
    const ys = [...document.querySelectorAll('.paso')].map((e) => { const q = e.getBoundingClientRect(); return q.top + q.height / 2 - cuerpo; });
    const b = document.querySelector('.boton').getBoundingClientRect(), fin = b.top + b.height / 2 - cuerpo;
    // Entra por la derecha, cruza cada hueco y baja por el margen contrario.
    let d = `M${A + 10} ${ys[0]}`, izquierda = true;
    ys.forEach((y, i) => {
      const x = izquierda ? borde : A - borde, s = izquierda ? 1 : -1;
      const sig = i < ys.length - 1 ? ys[i + 1] : fin;
      d += `H${x + s * r}Q${x} ${y} ${x} ${y + r}V${sig - r}Q${x} ${sig} ${x + s * r} ${sig}`;
      izquierda = !izquierda;
    });
    d += `H${b.right - 2}`;
    svg.setAttribute('width', A); svg.setAttribute('height', document.body.offsetHeight);
    via.setAttribute('d', d);
    largo = via.getTotalLength();
    muestras = Array.from({ length: 401 }, (_, i) => via.getPointAtLength(largo * i / 400).y);
    via.style.strokeDasharray = `${largo} ${largo}`;
    avanza();
  };
  const avanza = () => {
    if (quieto.matches) { hecho = largo; via.style.strokeDashoffset = 0; return; }
    if (!marcoHilo) marcoHilo = requestAnimationFrame(tira);
  };
  const tira = () => {
    const y = scrollY + innerHeight * .72, tope = scrollY + innerHeight >= document.body.offsetHeight - 4;
    let i = tope ? 400 : muestras.findIndex((m) => m > y) - 1;
    if (i < -1) i = 400;
    const meta = largo * Math.max(0, i) / 400;
    hecho += (meta - hecho) * .09;
    via.style.strokeDashoffset = largo - hecho;
    marcoHilo = Math.abs(meta - hecho) > 1 ? requestAnimationFrame(tira) : 0;
  };
  addEventListener('scroll', avanza, { passive: true });
  quieto.addEventListener('change', avanza);
  new ResizeObserver(traza).observe(document.body);
  document.fonts?.ready.then(traza);
})();
