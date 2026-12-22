
/* ==========================================
   YAYAZI WORKS — VISUALIZADOR DE IMAGENS
   ========================================== */

(() => {
    const viewer = document.querySelector('#art-viewer');

    if (!viewer || typeof viewer.showModal !== 'function') return;

    const links = [...document.querySelectorAll('.art-link')];
    const image = viewer.querySelector('#viewer-image');
    const title = viewer.querySelector('#viewer-title');
    const stage = viewer.querySelector('.viewer-stage');
    const canvas = viewer.querySelector('.viewer-canvas');
    const status = viewer.querySelector('.viewer-status');
    const count = viewer.querySelector('#viewer-count');
    const scale = viewer.querySelector('#viewer-scale');

    const controls = Object.fromEntries(
        [...viewer.querySelectorAll('[data-viewer]')]
            .map(b => [b.dataset.viewer, b])
    );

    let index = 0;
    let zoom = 1;
    let activeRequest = 0;
    let trigger;

    /* Preserva os recortes originais das obras */

    function detailSource(src) {
        const crop = src.match(/\/crop\/([^/]+)/);

        if (!crop) {
            return src.replace(/q_\d+/, 'q_95');
        }

        const params = decodeURIComponent(crop[1]);

        const w = params.match(/(?:^|,)w_(\d+)/)?.[1];
        const h = params.match(/(?:^|,)h_(\d+)/)?.[1];

        if (!w || !h) return src;

        return src
            .replace(
                /(\/fill\/)w_\d+(?:%2C|,)h_\d+/i,
                `$1w_${w}%2Ch_${h}`
            )
            .replace(/q_\d+/, 'q_95');
    }

    /* Atualiza os controles */

    function updateControls() {
        count.textContent = `${index + 1} / ${links.length}`;
        scale.textContent = `${Math.round(zoom * 100)}%`;

        controls.out.disabled = image.hidden || zoom <= 1;
        controls.in.disabled = image.hidden || zoom >= 4;
        controls.fit.disabled = image.hidden || zoom === 1;

        controls.prev.disabled = index === 0;
        controls.next.disabled = index === links.length - 1;
    }

    /* Ajusta proporcionalmente a imagem à tela */

    function layout(center = false) {
        if (image.hidden || !image.naturalWidth) return;

        const padding =
            parseFloat(getComputedStyle(canvas).paddingLeft) * 2;

        const fit = Math.min(
            (stage.clientWidth - padding) / image.naturalWidth,
            (stage.clientHeight - padding) / image.naturalHeight,
            1
        );

        image.style.width = `${
            Math.max(1, Math.floor(image.naturalWidth * fit * zoom))
        }px`;

        image.style.height = `${
            Math.max(1, Math.floor(image.naturalHeight * fit * zoom))
        }px`;

        image.classList.toggle('is-zoomed', zoom > 1);

        if (center) {
            stage.scrollLeft =
                (stage.scrollWidth - stage.clientWidth) / 2;

            stage.scrollTop =
                (stage.scrollHeight - stage.clientHeight) / 2;
        }

        updateControls();
    }

    /* Zoom */

    function setZoom(value) {
        zoom = Math.max(1, Math.min(4, value));
        layout(true);
    }

    /* Carregamento das obras */

    function show(i) {
        if (i < 0 || i >= links.length) return;

        const request = ++activeRequest;

        index = i;
        zoom = 1;

        const thumb = links[i].querySelector('img');
        const src = thumb.getAttribute('src');

        title.textContent = thumb.alt || 'Obra do portfólio';

        image.alt = thumb.alt;
        image.hidden = true;

        status.hidden = false;
        status.textContent = 'Carregando obra…';

        updateControls();

        const candidates = [
            ...new Set([detailSource(src), src])
        ];

        function load(n) {
            const preloader = new Image();

            preloader.onload = () => {
                if (
                    request !== activeRequest ||
                    !viewer.open
                ) return;

                image.onload = () => {
                    if (request === activeRequest) {
                        image.hidden = false;
                        status.hidden = true;

                        layout(true);
                    }
                };

                image.src = preloader.src;

                if (image.complete && image.naturalWidth) {
                    image.hidden = false;
                    status.hidden = true;

                    layout(true);
                }
            };

            preloader.onerror = () => {
                if (
                    request !== activeRequest ||
                    !viewer.open
                ) return;

                if (n + 1 < candidates.length) {
                    load(n + 1);
                } else {
                    status.textContent =
                        'Não foi possível carregar a obra. Confira sua conexão ou abra outra imagem.';

                    updateControls();
                }
            };

            preloader.src = candidates[n];
        }

        load(0);
    }

    /* Abertura do visualizador */

    links.forEach((link, i) => {
        link.setAttribute('aria-haspopup', 'dialog');

        link.addEventListener('click', e => {
            if (
                e.ctrlKey ||
                e.metaKey ||
                e.shiftKey ||
                e.altKey
            ) return;

            e.preventDefault();

            trigger = link;

            viewer.showModal();

            document.documentElement.classList.add('viewer-locked');

            show(i);
        });
    });

    /* Fechamento */

    viewer.querySelector('.viewer-close')
        .addEventListener('click', () => viewer.close());

    viewer.addEventListener('close', () => {
        activeRequest++;

        document.documentElement.classList.remove('viewer-locked');

        trigger?.focus({ preventScroll: true });
    });

    viewer.addEventListener('click', e => {
        if (e.target === viewer) viewer.close();
    });

    /* Navegação e ampliação */

    controls.prev.addEventListener('click', () => show(index - 1));

    controls.next.addEventListener('click', () => show(index + 1));

    controls.in.addEventListener('click', () => setZoom(zoom + .5));

    controls.out.addEventListener('click', () => setZoom(zoom - .5));

    controls.fit.addEventListener('click', () => setZoom(1));

    image.addEventListener('click', () => {
        setZoom(zoom > 1 ? 1 : 2);
    });

    /* Navegação pelo teclado */

    viewer.addEventListener('keydown', e => {
        if (zoom > 1 && stage.contains(e.target)) return;

        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
            e.preventDefault();

            show(index + (e.key === 'ArrowRight' ? 1 : -1));
        }

        if (!image.hidden && (e.key === '+' || e.key === '=')) {
            e.preventDefault();

            setZoom(zoom + .5);
        }

        if (!image.hidden && e.key === '-') {
            e.preventDefault();

            setZoom(zoom - .5);
        }
    });

    window.addEventListener('resize', () => {
        if (viewer.open) layout(true);
    });

})();


/* ==========================================
   SOBRE — ANIMAÇÃO DE APRESENTAÇÃO
   ========================================== */

(() => {

    if (
        !('IntersectionObserver' in window) ||
        window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) return;

    const elements = document.querySelectorAll(
        '#sobre .about-visual, #sobre .about-copy'
    );

    const observer = new IntersectionObserver((entries) => {

        entries.forEach(entry => {

            if (!entry.isIntersecting) return;

            entry.target.classList.add('is-visible');

            observer.unobserve(entry.target);

        });

    }, {
        threshold: 0,
        rootMargin: '0px 0px -12% 0px'
    });

    elements.forEach(element => {

        element.classList.add('reveal-ready');

        observer.observe(element);

        element.addEventListener('focusin', () => {

            element.classList.add('is-visible');

            observer.unobserve(element);

        }, { once: true });

    });

})();


/* ==========================================
   FORA DO RABISCO — carrossel fluido
   ========================================== */
(() => {
    const film = document.querySelector('.yasmim-film');
    if (!film) return;

    const windowEl = film.querySelector('.film-window');
    const viewport = film.querySelector('.film-viewport');
    const track = film.querySelector('.film-track');
    const original = film.querySelector('.film-strip');
    const controls = film.querySelector('.film-controls');
    if (!windowEl || !viewport || !track || !original || !controls) return;

    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    const speed = Math.max(0, parseFloat(getComputedStyle(film)
        .getPropertyValue('--film-speed')) || 30);

    // Uma cópia da montagem sempre cobre a largura da janela.
    // A terceira garante margem para o loop em ambas as direções.
    for (let i = 0; i < 2; i++) {
        const clone = original.cloneNode(true);
        clone.alt = '';
        clone.setAttribute('aria-hidden', 'true');
        track.append(clone);
    }

    let width = 0;
    let phase = 0;
    let velocity = 0;
    let frame = 0;
    let last = 0;
    let hovered = false;
    let focused = false;
    let visible = !('IntersectionObserver' in window);
    let drag = null;
    let slide = null;
    let holdUntil = 0;
    let resumeTimer = 0;

    const wrap = (value, period) => ((value % period) + period) % period;
    const ease = t => 1 - Math.pow(1 - t, 3);

    function render() {
        if (!width) return;
        // translate3d conserva as frações de pixel, ao contrário de scrollLeft.
        track.style.transform = `translate3d(${-wrap(phase, width)}px, 0, 0)`;
    }

    function measure() {
        const next = original.getBoundingClientRect().width;
        if (!next || next === width) return;
        phase = width ? wrap(phase, width) / width * next : 0;
        width = next;
        slide = null;
        render();
        sync();
    }

    function autoAllowed(now) {
        return !motion.matches && !hovered && !focused && !drag &&
            now >= holdUntil && visible && !document.hidden;
    }

    function stop() {
        cancelAnimationFrame(frame);
        frame = 0;
        last = 0;
        velocity = 0;
    }

    function sync() {
        if (!visible || document.hidden || !width || drag) {
            stop();
            return;
        }
        if (!slide && !autoAllowed(performance.now()) && Math.abs(velocity) < .05) {
            stop();
            return;
        }
        if (!frame) frame = requestAnimationFrame(tick);
    }

    function tick(now) {
        frame = 0;
        const dt = last ? Math.min((now - last) / 1000, .05) : 0;
        last = now;

        if (slide) {
            const t = Math.min(1, (now - slide.start) / slide.duration);
            phase = slide.from + slide.distance * ease(t);
            if (t >= 1) {
                phase = wrap(phase, width);
                slide = null;
            }
        } else {
            // Aceleração e desaceleração suaves ao entrar/sair do hover.
            const target = autoAllowed(now) ? speed : 0;
            velocity += (target - velocity) * (1 - Math.exp(-dt / .12));
            if (Math.abs(target - velocity) < .05) velocity = target;
            phase = wrap(phase + velocity * dt, width);
        }
        render();
        sync();
    }

    function hold(ms = 1400) {
        holdUntil = performance.now() + ms;
        clearTimeout(resumeTimer);
        resumeTimer = setTimeout(sync, ms + 20);
    }

    function step(direction) {
        if (!width) return;
        const distance = direction * Math.min(viewport.clientWidth * .62, width * .42);
        velocity = 0;
        hold(1500);
        if (motion.matches) {
            slide = null;
            phase = wrap(phase + distance, width);
            render();
            return;
        }
        slide = { from: phase, distance, start: performance.now(), duration: 650 };
        sync();
    }

    controls.querySelector('[data-film="prev"]').addEventListener('click', () => step(-1));
    controls.querySelector('[data-film="next"]').addEventListener('click', () => step(1));

    windowEl.addEventListener('pointerenter', e => {
        if (e.pointerType === 'mouse') { hovered = true; sync(); }
    });
    windowEl.addEventListener('pointerleave', e => {
        if (e.pointerType === 'mouse') { hovered = false; sync(); }
    });

    // Pausa também para quem navega pelo teclado, sem botão extra.
    // O clique comum nas setas não deixa a reprodução travada pelo foco.
    windowEl.addEventListener('focusin', e => {
        focused = e.target === viewport || e.target.matches(':focus-visible');
        sync();
    });
    windowEl.addEventListener('focusout', () => {
        requestAnimationFrame(() => {
            const active = document.activeElement;
            focused = windowEl.contains(active) &&
                (active === viewport || active.matches(':focus-visible'));
            sync();
        });
    });
    windowEl.addEventListener('keydown', e => {
        if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
        e.preventDefault();
        focused = true;
        step(e.key === 'ArrowLeft' ? -1 : 1);
    });

    // Arraste com mouse ou dedo. A rolagem vertical da página fica livre.
    viewport.addEventListener('pointerdown', e => {
        if (!e.isPrimary || (e.pointerType === 'mouse' && e.button !== 0)) return;
        slide = null;
        drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: phase, active: false };
        stop();
        if (e.pointerType === 'mouse') e.preventDefault();
    });
    viewport.addEventListener('pointermove', e => {
        if (!drag || e.pointerId !== drag.id) return;
        const dx = e.clientX - drag.x;
        const dy = e.clientY - drag.y;
        if (!drag.active) {
            if (Math.abs(dy) > 8 && Math.abs(dy) > Math.abs(dx)) {
                endDrag(e);
                return;
            }
            if (Math.abs(dx) < 5) return;
            drag.active = true;
            viewport.setPointerCapture(e.pointerId);
            windowEl.classList.add('is-dragging');
        }
        phase = drag.from - dx;
        render();
    });
    function endDrag(e) {
        if (!drag || e.pointerId !== drag.id) return;
        drag = null;
        phase = wrap(phase, width || 1);
        windowEl.classList.remove('is-dragging');
        if (viewport.hasPointerCapture(e.pointerId)) viewport.releasePointerCapture(e.pointerId);
        hold();
        sync();
    }
    window.addEventListener('pointerup', endDrag);
    window.addEventListener('pointercancel', endDrag);
    viewport.addEventListener('lostpointercapture', endDrag);
    viewport.addEventListener('wheel', e => {
        if (!e.shiftKey && Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
        e.preventDefault();
        slide = null;
        velocity = 0;
        const units = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? viewport.clientWidth : 1;
        phase = wrap(phase + (e.deltaX || e.deltaY) * units, width || 1);
        hold();
        render();
        sync();
    }, { passive: false });

    if ('IntersectionObserver' in window) {
        new IntersectionObserver(([entry]) => {
            visible = entry.isIntersecting;
            if (!visible) slide = null;
            sync();
        }).observe(windowEl);
    }
    if ('ResizeObserver' in window) new ResizeObserver(measure).observe(viewport);
    window.addEventListener('resize', measure);
    document.addEventListener('visibilitychange', sync);
    motion.addEventListener('change', () => {
        slide = null;
        velocity = 0;
        sync();
    });

    windowEl.classList.add('is-enhanced');
    controls.hidden = false;
    measure();
    sync();
})();


/* Easter egg — estrelas douradas ao clicar, tocar ou usar Enter/Espaço. */
(() => {
    const button = document.querySelector('.mascot-magic');
    const stars = button?.querySelector('.mascot-stars');
    if (!stars) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)');
    let timer;
    const points = [
        [43, 13, -15, -20], [64, 4, -3, -25], [84, 10, 15, -22],
        [94, 28, 20, -10], [91, 53, 21, 4], [79, 72, 14, 15],
        [49, 68, -13, 15], [38, 39, -19, 1]
    ];
    button.addEventListener('click', () => {
        clearTimeout(timer);
        button.classList.remove('is-sparkling');
        stars.replaceChildren();
        // Reinicia o brilho mesmo se o usuário clicar rapidamente.
        void button.offsetWidth;
        button.classList.add('is-sparkling');
        const unit = Math.max(0.6, Math.min(1, button.clientWidth / 140));
        points.forEach(([x, y, dx, dy], i) => {
            const star = document.createElement('span');
            star.className = 'mascot-star';
            star.textContent = i % 3 === 1 ? '✧' : '✦';
            star.style.setProperty('--x', `${x}%`);
            star.style.setProperty('--y', `${y}%`);
            star.style.setProperty('--dx', `${dx * unit}px`);
            star.style.setProperty('--dy', `${dy * unit}px`);
            star.style.setProperty('--size', `${(i % 3 === 0 ? 19 : 12) * unit}px`);
            star.style.setProperty('--delay', `${i * 24}ms`);
            star.style.setProperty('--star-color', i % 2 ? '#fff8dc' : '#fff1a8');
            stars.append(star);
        });
        timer = setTimeout(() => {
            button.classList.remove('is-sparkling');
            stars.replaceChildren();
        }, reduced.matches ? 650 : 1250);
    });
})();
