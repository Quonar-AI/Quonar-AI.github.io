// Quonar AI shared interactions: responsive navigation, animated star field and hero typing effect.
(() => {
  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.getElementById('primary-nav');
  if (menuButton && nav) {
    menuButton.addEventListener('click', () => {
      const open = menuButton.getAttribute('aria-expanded') !== 'true';
      menuButton.setAttribute('aria-expanded', String(open));
      nav.classList.toggle('open', open);
    });
    nav.addEventListener('click', event => {
      if (event.target.closest('a')) {
        menuButton.setAttribute('aria-expanded', 'false');
        nav.classList.remove('open');
      }
    });
  }

  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canvas = document.getElementById('stars');
  if (canvas && !reduceMotion) {
    const ctx = canvas.getContext('2d');
    let dots = [], width = 0, height = 0, raf = 0;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      width = window.innerWidth; height = window.innerHeight;
      canvas.width = Math.floor(width * ratio);
      canvas.height = Math.floor(height * ratio);
      canvas.style.width = width + 'px'; canvas.style.height = height + 'px';
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      dots = Array.from({length: Math.min(70, Math.floor(width / 19))}, () => ({
        x: Math.random() * width, y: Math.random() * height,
        vx: Math.random() * .24 - .12, vy: Math.random() * .24 - .12
      }));
    };
    const draw = () => {
      ctx.clearRect(0, 0, width, height);
      dots.forEach((a, i) => {
        ctx.fillStyle = 'rgba(114,197,255,.72)';
        ctx.fillRect(a.x, a.y, 1.7, 1.7);
        for (let j = i + 1; j < dots.length; j++) {
          const b = dots[j], d = Math.hypot(a.x - b.x, a.y - b.y);
          if (d < 115) {
            ctx.strokeStyle = `rgba(111,140,255,${.16 * (1 - d / 115)})`;
            ctx.lineWidth = .7; ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
          }
        }
      });
    };
    const animate = () => {
      dots.forEach(a => {
        a.x += a.vx; a.y += a.vy;
        if (a.x < 0 || a.x > width) a.vx *= -1;
        if (a.y < 0 || a.y > height) a.vy *= -1;
      });
      draw(); raf = requestAnimationFrame(animate);
    };
    resize(); draw(); animate();
    window.addEventListener('resize', () => { cancelAnimationFrame(raf); resize(); draw(); animate(); }, {passive:true});
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) cancelAnimationFrame(raf);
      else if (!reduceMotion) animate();
    });
  } else if (canvas) {
    const ctx = canvas.getContext('2d');
    canvas.width = window.innerWidth; canvas.height = window.innerHeight;
    ctx.fillStyle = 'rgba(111,140,255,.35)';
    for (let i = 0; i < 55; i++) ctx.fillRect(Math.random()*canvas.width, Math.random()*canvas.height, 1.5, 1.5);
  }

  const type = document.getElementById('type');
  if (type && !reduceMotion) {
    const lines = ['Ask anything.','Discover a new perspective.','Create something meaningful.'];
    let line = 0, n = 0, direction = 1, timer;
    const tick = () => {
      n += direction;
      type.textContent = lines[line].slice(0, n) || '\u00a0';
      let delay = direction > 0 ? 65 : 32;
      if (n >= lines[line].length) { direction = -1; delay = 1700; }
      else if (n <= 0) { direction = 1; line = (line + 1) % lines.length; }
      timer = window.setTimeout(tick, delay);
    };
    tick();
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) clearTimeout(timer);
      else { clearTimeout(timer); timer = setTimeout(tick, 250); }
    });
  }
})();
