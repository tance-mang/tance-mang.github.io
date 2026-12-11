/* Stellar Morph — shared hero interaction, Canvas 2D, no runtime dependencies. */
(() => {
  'use strict';
  const title = document.querySelector('.hero-word');
  const hero = title?.closest('.hero');
  if (!hero) return;
  const config = {
    interval: 6000, hoverDelay: 700, duration: 3400, radius: 340,
    gravity: 0.055, spring: 0.018, damping: 0.9, maxDpr: 1.4,
    particles: [900, 1800, 2800], stars: [65, 110, 160], crystals: 22,
    colors: ['#D9C5FF', '#A78BFA', '#E6F0FF', '#F8DDA2', '#FFF4D6', '#F0ABFC', '#A5B4FC'],
    quality: innerWidth < 700 || navigator.hardwareConcurrency < 5 ? 0 : 2
  };
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const original = title.innerHTML;
  title.innerHTML = '<span class="stellar-label">TANCE</span><span class="stellar-measure" aria-hidden="true">TANCE</span>';
  title.removeAttribute('role');
  title.removeAttribute('tabindex');
  title.setAttribute('aria-label', '切换名字 TANCE 与芒');
  const label = title.firstElementChild;
  const canvas = document.createElement('canvas');
  canvas.className = 'stellar-canvas';
  canvas.setAttribute('aria-hidden', 'true');
  hero.append(canvas);
  const context = canvas.getContext('2d');
  if (!context) { title.innerHTML = original; return; }
  const toggle = document.createElement('button');
  toggle.className = 'stellar-motion';
  toggle.textContent = '减少动画';
  toggle.type = 'button';
  toggle.setAttribute('aria-pressed', 'false');
  hero.append(toggle);
  let reduced = motion.matches;
  let width = 0, height = 0, box, shapes = [], particles = [], stars = [];
  const glyphs = [], glyphBounds = [];
  let ready = false;
  let identity = 0, phase = 'IDLE', started = 0, last = 0, raf = 0;
  let elapsed = 0, nextSwitch = performance.now() + config.interval;
  let hoverTimer, resizeTimer, visible = true, frameAverage = 16, slowFrames = 0;
  let ripple = null, vortex = null;
  let composition = 0, userWeight = 0, simulationTime = 0;
  const frameSamples = [];
  const grid = new Map();
  const pointer = { x: -1000, y: -1000, active: false, speed: 0, moved: 0, lastInteraction: 0 };
  const trail = Array.from({ length: 24 }, () => ({ x: 0, y: 0, life: 0 }));
  let trailIndex = 0;
  const listeners = [];
  function listen(target, event, handler, options) {
    target.addEventListener(event, handler, options);
    listeners.push(() => target.removeEventListener(event, handler, options));
  }
  const ease = t => t * t * (3 - 2 * t);
  const clamp = t => Math.max(0, Math.min(1, t));
  function sample(text, ignoredSize, ignoredSpacing, family) {
    const id = text === '芒' ? 1 : 0;
    const buffer = document.createElement('canvas');
    buffer.width = Math.ceil(width); buffer.height = Math.ceil(height);
    const ctx = buffer.getContext('2d', { willReadFrequently: true });
    const mobile = width < 700;
    const size = id ? Math.min(height * .49, width * .72, 440) : Math.min(width * .135, 175);
    const spacing = id ? 0 : size * .28;
    ctx.font = `200 ${size}px ${family}`; ctx.textBaseline = 'alphabetic';
    const letters = [...text];
    const textWidth = letters.reduce((sum,ch)=>sum+ctx.measureText(ch).width,0)+spacing*(letters.length-1);
    const centerX = width * (id ? .54 : .48);
    const centerY = height * (mobile ? .39 : .43);
    const metrics = ctx.measureText(text);
    const baseline = centerY + (metrics.actualBoundingBoxAscent - metrics.actualBoundingBoxDescent) / 2;
    let x = centerX-textWidth/2;
    ctx.fillStyle = '#fff';
    letters.forEach(ch=>{ctx.fillText(ch,x,baseline);x+=ctx.measureText(ch).width+spacing;});
    const pixels = ctx.getImageData(0,0,buffer.width,buffer.height).data;
    const points=[]; let minX=width,maxX=0,minY=height,maxY=0;
    for(let y=0;y<buffer.height;y+=2) for(let x=0;x<buffer.width;x+=2) {
      if(pixels[(y*buffer.width+x)*4+3]>90) {
        points.push({x,y});minX=Math.min(minX,x);maxX=Math.max(maxX,x);minY=Math.min(minY,y);maxY=Math.max(maxY,y);
      }
    }
    points.sort((a,b)=>a.x-b.x||a.y-b.y);
    glyphBounds[id]={x:minX,y:minY,width:maxX-minX,height:maxY-minY};
    ctx.globalCompositeOperation='source-in';
    const gradient=ctx.createLinearGradient(0,minY,0,maxY);
    gradient.addColorStop(0,id?'#FFF4D6':'#FFFFFF');gradient.addColorStop(.55,'#D9C5FF');gradient.addColorStop(1,'#A78BFA');
    ctx.fillStyle=gradient;ctx.fillRect(0,0,width,height);
    glyphs[id]=buffer;
    const count=config.particles[config.quality];
    return Array.from({length:count},(_,i)=>points[Math.floor(i*points.length/count)]||{x:centerX,y:centerY});
  }
  function resize() {
    const bounds = hero.getBoundingClientRect();
    const textBounds = title.getBoundingClientRect();
    width = bounds.width; height = bounds.height;
    if (width < 700) config.quality = 0;
    const dpr = Math.min(devicePixelRatio || 1, config.maxDpr);
    canvas.width = Math.round(width * dpr); canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
    box = { x: width*.1, y: height*.2, width:width*.8, height:height*.46 };
    const style = getComputedStyle(title);
    shapes = [sample('TANCE', parseFloat(style.fontSize), parseFloat(style.letterSpacing) || 0, style.fontFamily),
      sample('芒', parseFloat(style.fontSize) * 1.5, 0, '"Stellar Mang", "Microsoft YaHei", sans-serif')];
    particles = shapes[identity].map((p, i) => ({ x: p.x, y: p.y, px: p.x, py: p.y,
      angle: i * 2.399963, depth: .3 + (i % 17) / 17, size: .6 + (i % 5) * .23 }));
    stars = Array.from({ length: config.stars[config.quality] }, () => {
      const x = Math.random() * width, y = Math.random() * height;
      return { x, y, ax: x, ay: y, vx: 0, vy: 0, depth: .3 + Math.random() * .7 };
    });
    phase = 'IDLE'; renderLabel(); label.style.opacity = '1'; elapsed = 0;
    composition = identity; hero.style.setProperty('--stellar-form', composition);
    hero.classList.remove('stellar-active');
    nextSwitch = performance.now() + config.interval;
  }
  function switchName(manual = false) {
    if (!ready || phase !== 'IDLE' || !visible || document.hidden) return false;
    if (manual) pointer.lastInteraction = performance.now();
    if (reduced) {
      identity = 1 - identity; composition = identity; hero.style.setProperty('--stellar-form', composition); renderLabel(); context.clearRect(0,0,width,height); context.drawImage(glyphs[identity],0,0); return true;
    }
    phase = 'AWAKENING'; elapsed = 0; started = performance.now();
    hero.classList.add('stellar-active');
    return true;
  }
  function renderLabel() {
    label.textContent = identity ? '芒' : 'TANCE';
    title.classList.toggle('stellar-mang', !!identity);
  }
  function wave(x, y) {
    if (ripple && ripple.age < 800) return;
    ripple = { x, y, age: 0 };
  }
  function drawIdentity(dt) {
    if (!ready) return;
    if (phase === 'IDLE') {
      context.drawImage(glyphs[identity],0,0);
      context.globalAlpha=.12; context.fillStyle='#E6F0FF';
      for(let i=0;i<particles.length;i+=3) {
        const q=shapes[identity][i];
        context.fillRect(q.x+Math.sin(simulationTime*.001+i)*.25,q.y+Math.cos(simulationTime*.001+i)*.25,.75,.75);
      }
      context.globalAlpha=1;return;
    }
    elapsed += dt;
    const t = clamp(elapsed / config.duration), target = 1 - identity;
    const travel = ease(t);
    composition = identity + (target - identity) * travel;
    hero.style.setProperty('--stellar-form', composition.toFixed(4));
    hero.style.setProperty('--stellar-energy', Math.sin(Math.PI * t).toFixed(3));
    phase = t < .15 ? 'AWAKENING' : t < .45 ? 'DISINTEGRATING' : t < .85 ? 'REASSEMBLING' : 'SETTLING';
    // Coverage surfaces and migrating dust share these exact sampled geometries.
    // Each vertical region departs and arrives at its own time.
    for(let strip=0;strip<24;strip++) {
      const x=width*strip/24, w=width/24+1;
      const lag=(strip%5)*.022;
      const oldAlpha=1-ease(clamp((t-lag)/.38));
      const newAlpha=ease(clamp((t-.32-lag)/.56));
      context.globalAlpha=oldAlpha;
      context.drawImage(glyphs[identity],x,0,w,height,x,0,w,height);
      context.globalAlpha=newAlpha;
      context.drawImage(glyphs[target],x,0,w,height,x,0,w,height);
    }
    context.globalAlpha=1;
    const alpha=Math.min(ease(clamp(t/.18)),1-ease(clamp((t-.68)/.32)));
    context.globalCompositeOperation = 'lighter';
    const cx = width * .5, cy = box.y + box.height * .5;
    const haze = context.createRadialGradient(cx, cy, 10, cx, cy, width * .45);
    haze.addColorStop(0, `rgba(167,139,250,${.035 * Math.sin(Math.PI * t)})`);
    haze.addColorStop(1, 'transparent'); context.fillStyle = haze;
    context.fillRect(0, 0, width, height);
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i], from = shapes[identity][i], to = shapes[target][i];
      const delay = (i % 23) / 23 * .13;
      const q = ease(clamp((t - delay) / (.84 - delay)));
      const arc = Math.sin(Math.PI * q);
      const envelope = arc * arc;
      const lane = i % 7;
      const direction = target ? 1 : -1;
      const reach = (lane < 2 ? .32 : .13) * Math.min(width, 1250) * p.depth;
      const angle = p.angle + direction * q * Math.PI * (lane < 2 ? 2 : 1);
      p.px = p.x; p.py = p.y;
      // Smooth paths preserve movement through departure, transit and arrival.
      p.x = from.x + (to.x - from.x) * q + Math.cos(angle) * reach * envelope;
      p.y = from.y + (to.y - from.y) * q + Math.sin(angle) * reach * .7 * envelope;
      if (!target) p.x += Math.sin(q * Math.PI * 2 + lane) * width * .06 * envelope;
      p.vx = (p.x - p.px) / Math.max(dt, 1);
      p.vy = (p.y - p.py) / Math.max(dt, 1);
      context.globalAlpha = alpha * (.35 + p.depth * .5);
      context.fillStyle = config.colors[i % 20 < 11 ? i % 2 : i % 7];
      if (i % 18 === 0 && q > 0 && q < 1) {
        context.strokeStyle = context.fillStyle; context.lineWidth = .65;
        context.beginPath(); context.moveTo(p.x - p.vx * 45, p.y - p.vy * 45);
        context.quadraticCurveTo(p.px, p.py, p.x, p.y); context.stroke();
      }
      if (i < config.crystals && config.quality > 0) {
        context.save(); context.translate(p.x, p.y); context.rotate(angle);
        context.beginPath(); context.moveTo(-5, 0); context.lineTo(-1, -2);
        context.lineTo(4, -1); context.lineTo(6, 1); context.lineTo(0, 3);
        context.closePath(); context.fill(); context.restore();
      } else context.fillRect(p.x, p.y, p.size, p.size);
    }
    context.globalCompositeOperation = 'source-over'; context.globalAlpha = 1;
    if (t >= 1) {
      identity = target; renderLabel(); phase = 'IDLE'; label.style.opacity = '1';
      wave(cx, cy); hero.classList.remove('stellar-active'); hero.style.setProperty('--stellar-energy', '0');
      nextSwitch = performance.now() + config.interval + Math.sin(simulationTime * .001) * 400;
    }
  }
  function drawSpace(dt, now) {
    const dwell = pointer.active ? now - pointer.moved : 0;
    if (ripple) { ripple.age += dt; if (ripple.age > 1500) ripple = null; }
    if (vortex) { vortex.age += dt; if (vortex.age > 1800) vortex = null; }
    grid.clear();
    simulationTime += dt;
    userWeight += ((pointer.active ? 1 : 0) - userWeight) * (1 - Math.exp(-dt / 250));
    stars.forEach((s, i) => {
      let dx = pointer.x - s.x, dy = pointer.y - s.y;
      const distance = Math.hypot(dx, dy) || 1;
      const force = pointer.active ? Math.pow(clamp(1 - distance / config.radius), 2) : 0;
      let fx = dx * config.gravity * force * userWeight, fy = dy * config.gravity * force * userWeight;
      const clock = simulationTime * .0002;
      const anchorX = s.ax + Math.sin(clock + i * .7) * (12 + s.depth * 20);
      const anchorY = s.ay + Math.cos(clock * .7 + i) * (8 + s.depth * 12);
      const sourceX = width * (.5 + Math.sin(clock * .6) * .25);
      const sourceY = height * (.4 + Math.cos(clock * .8) * .15);
      const ax = sourceX - s.x, ay = sourceY - s.y;
      const influence = clamp(1 - Math.hypot(ax, ay) / (width * .55));
      fx += (ax * .0004 - ay * .0007) * influence;
      fy += (ay * .0004 + ax * .0007) * influence;
      if (composition > 0) {
        const a = clock + i * 2.399;
        fx += (width * .5 + Math.cos(a) * width * .25 - s.x) * .001 * composition;
        fy += (height * .4 + Math.sin(a) * height * .22 - s.y) * .001 * composition;
      }
      if (dwell > 800 && distance < config.radius) {
        const a = now * .0005 + i * 2.399;
        fx += (pointer.x + Math.cos(a) * 65 - s.x) * .014 * force;
        fy += (pointer.y + Math.sin(a) * 65 - s.y) * .014 * force;
      }
      if (vortex) {
        const vx = s.x - vortex.x, vy = s.y - vortex.y;
        const influence = clamp(1 - Math.hypot(vx, vy) / 380) * Math.sin(Math.PI * vortex.age / 1800);
        fx += (-vy * .025 - vx * .02) * influence; fy += (vx * .025 - vy * .02) * influence;
      }
      if (ripple) {
        const rx = s.x - ripple.x, ry = s.y - ripple.y, r = Math.hypot(rx, ry) || 1;
        const impulse = Math.exp(-Math.pow((r - ripple.age * .5) / 30, 2)) * 2;
        fx += rx / r * impulse; fy += ry / r * impulse;
      }
      if (phase !== 'IDLE') { fx += (width / 2 - s.x) * .0008; fy += (height * .4 - s.y) * .0008; }
      s.vx = (s.vx + fx + (anchorX - s.x) * config.spring) * config.damping;
      s.vy = (s.vy + fy + (anchorY - s.y) * config.spring) * config.damping;
      s.x += Math.max(-7, Math.min(7, s.vx)) * dt / 16.67;
      s.y += Math.max(-7, Math.min(7, s.vy)) * dt / 16.67;
      context.fillStyle = i % 9 ? '#D9C5FF' : '#F8DDA2'; context.globalAlpha = .25 + force * .6;
      context.beginPath(); context.arc(s.x, s.y, s.depth * 1.4, 0, Math.PI * 2); context.fill();
      const gx = Math.floor(s.x / 90), gy = Math.floor(s.y / 90);
      for (let ox = -1; ox <= 1; ox++) for (let oy = -1; oy <= 1; oy++) {
        const neighbours = grid.get(`${gx + ox},${gy + oy}`) || [];
        neighbours.slice(-3).forEach(n => {
          const d = Math.hypot(s.x - n.x, s.y - n.y);
          if (d < 95) {
            context.globalAlpha = (1 - d / 95) * (dwell > 2000 ? .28 : .1);
            context.strokeStyle = '#D9C5FF'; context.beginPath(); context.moveTo(s.x, s.y);
            context.quadraticCurveTo((s.x + n.x) / 2 + force * 15, (s.y + n.y) / 2, n.x, n.y); context.stroke();
          }
        });
      }
      const key = `${gx},${gy}`; if (!grid.has(key)) grid.set(key, []); grid.get(key).push(s);
    });
    trail.forEach(p => {
      if (p.life <= 0) return; p.life -= dt;
      context.globalAlpha = Math.max(0, p.life / 500) * .4; context.strokeStyle = '#F8DDA2';
      context.beginPath(); context.moveTo(p.x, p.y); context.lineTo(p.x - p.dx * 2, p.y - p.dy * 2); context.stroke();
    });
    if (ripple) {
      context.globalAlpha = .25 * (1 - ripple.age / 1500); context.strokeStyle = '#F8DDA2';
      context.beginPath(); context.ellipse(ripple.x, ripple.y, ripple.age * .5, ripple.age * .3, -.2, 0, Math.PI * 2); context.stroke();
    }
    context.globalAlpha = 1;
  }
  function frame(now) {
    raf = 0;
    if (document.hidden || !visible || reduced) return;
    const rawDt = now - (last || now - 16);
    const dt = Math.min(50, rawDt); last = now;
    if (frameSamples.length < 10000) frameSamples.push(rawDt);
    frameAverage = frameAverage * .97 + rawDt * .03;
    if (frameAverage > 29) slowFrames++; else slowFrames = Math.max(0, slowFrames - 1);
    if (slowFrames > 180 && config.quality > 0 && phase === 'IDLE') { config.quality--; slowFrames = 0; resize(); }
    context.clearRect(0, 0, width, height); drawSpace(dt, now); drawIdentity(dt);
    if (phase === 'IDLE' && now > nextSwitch) switchName();
    raf = requestAnimationFrame(frame);
  }
  function resume() { last = 0; if (!raf && !reduced && visible && !document.hidden) raf = requestAnimationFrame(frame); }
  function setMotion() {
    if (raf) cancelAnimationFrame(raf); raf = 0;
    phase = 'IDLE'; composition = identity; hero.style.setProperty('--stellar-form', composition); hero.style.setProperty('--stellar-energy', '0'); label.style.opacity = '1'; renderLabel(); context.clearRect(0, 0, width, height); if (ready) context.drawImage(glyphs[identity],0,0);
    hero.classList.remove('stellar-active'); hero.classList.toggle('stellar-reduced', reduced);
    toggle.textContent = reduced ? '开启动画' : '减少动画'; toggle.setAttribute('aria-pressed', String(reduced));
    nextSwitch = performance.now() + config.interval; resume();
  }
  const identityButton = document.createElement('button');
  identityButton.type='button';identityButton.className='stellar-identity-control';identityButton.textContent='切换名字';
  hero.append(identityButton);
  listen(identityButton,'click',()=>switchName(true));
  listen(title, 'keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); switchName(true); } });
  listen(title, 'pointerleave', () => clearTimeout(hoverTimer));
  listen(toggle, 'click', () => { reduced = !reduced; setMotion(); });
  listen(motion, 'change', () => { reduced = motion.matches; setMotion(); });
  listen(hero, 'pointermove', e => {
    if (reduced) return;
    const r = hero.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top;
    const dx = pointer.active ? x - pointer.x : 0, dy = pointer.active ? y - pointer.y : 0;
    pointer.speed = Math.hypot(dx, dy);
    if (pointer.speed > 2) pointer.moved = performance.now();
    if (pointer.speed > 12) { const t = trail[trailIndex++ % trail.length]; Object.assign(t, { x, y, dx, dy, life: 500 }); }
    Object.assign(pointer, { x, y, active: true, lastInteraction: performance.now() });
    hero.style.setProperty('--stellar-light-x', `${x / width * 100}%`);
  }, { passive: true });
  listen(hero, 'pointerup', e => { if (e.pointerType === 'touch') pointer.active = false; });
  listen(hero, 'pointerleave', () => { pointer.active = false; });
  function blank(e) { return !e.target.closest('a, button, input, select, [role="button"]'); }
  listen(hero,'click',e=>{
    if(!blank(e)||!ready)return;
    const r=hero.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,b=glyphBounds[identity];
    if(x>b.x&&x<b.x+b.width&&y>b.y&&y<b.y+b.height) switchName(true);
    else if(!reduced)wave(x,y);
  });
  listen(hero, 'dblclick', e => { if (!reduced && config.quality > 0 && blank(e)) { const r = hero.getBoundingClientRect(); vortex = { x: e.clientX - r.left, y: e.clientY - r.top, age: 0 }; } });
  listen(window, 'resize', () => { clearTimeout(resizeTimer); resizeTimer = setTimeout(resize, 120); });
  listen(document, 'visibilitychange', () => { if (document.hidden) { cancelAnimationFrame(raf); raf = 0; } else { nextSwitch = performance.now() + config.interval; resume(); } });
  const observer = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    if (!visible) { cancelAnimationFrame(raf); raf = 0; } else resume();
  });
  observer.observe(hero);
  if (new URLSearchParams(location.search).has('stellar-debug')) {
    const panel = document.createElement('details');
    panel.className = 'stellar-debug';
    panel.innerHTML = '<summary>动画参数</summary>';
    [['radius',80,450,10],['gravity',0,.09,.005],['interval',3000,20000,1000]].forEach(([key,min,max,step]) => {
      const label = document.createElement('label'); label.textContent = key;
      const input = document.createElement('input');
      Object.assign(input,{type:'range',min,max,step,value:config[key]});
      input.addEventListener('input',()=>{config[key]=Number(input.value);});
      label.append(input); panel.append(label);
    });
    hero.append(panel);
  }
  window.StellarMorph = { config, switchName, get status() { return { phase, identity, quality: config.quality, frameMs: frameAverage, particles: particles.length, composition, simulationTime, glyphBounds, frameSamples: frameSamples.slice(-120) }; } };
  listen(window, 'pagehide', () => { cancelAnimationFrame(raf); clearTimeout(hoverTimer); clearTimeout(resizeTimer); observer.disconnect(); listeners.forEach(remove => remove()); });
  Promise.all([document.fonts.ready, document.fonts.load('200 100px "Stellar Mang"', '芒')]).then(() => { resize(); ready = true; setMotion(); });
})();

