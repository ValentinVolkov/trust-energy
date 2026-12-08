const menuButton = document.querySelector('.menu-toggle');
const nav = document.querySelector('.nav');

menuButton?.addEventListener('click', () => {
  const open = nav.classList.toggle('open');
  menuButton.setAttribute('aria-expanded', String(open));
});

nav?.querySelectorAll('a').forEach((link) => link.addEventListener('click', () => {
  nav.classList.remove('open');
  menuButton?.setAttribute('aria-expanded', 'false');
  nav.querySelectorAll('.nav-services, .nav-articles-group').forEach((group) => group.classList.remove('open'));
  nav.querySelectorAll('.services-toggle, .articles-toggle').forEach((button) => button.setAttribute('aria-expanded', 'false'));
}));

document.querySelectorAll('.services-toggle, .articles-toggle').forEach((button) => {
  button.addEventListener('click', () => {
    const group = button.closest('.nav-services, .nav-articles-group');
    const open = group.classList.toggle('open');
    button.setAttribute('aria-expanded', String(open));
  });
});

document.querySelectorAll('.year').forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const galleryTrack = document.querySelector('#gallery-track');
document.querySelector('[data-gallery-prev]')?.addEventListener('click', () => {
  galleryTrack?.scrollBy({ left: -galleryTrack.clientWidth * 0.82, behavior: 'smooth' });
});
document.querySelector('[data-gallery-next]')?.addEventListener('click', () => {
  galleryTrack?.scrollBy({ left: galleryTrack.clientWidth * 0.82, behavior: 'smooth' });
});

// Responsive navigation: close after outside click, Escape, or returning to desktop.
const closeResponsiveMenu = () => {
  nav?.classList.remove('open');
  menuButton?.setAttribute('aria-expanded', 'false');
  nav?.querySelectorAll('.nav-services, .nav-articles-group').forEach((group) => group.classList.remove('open'));
  nav?.querySelectorAll('.services-toggle, .articles-toggle').forEach((button) => button.setAttribute('aria-expanded', 'false'));
};

document.addEventListener('click', (event) => {
  if (nav?.classList.contains('open') && !event.target.closest('.header')) closeResponsiveMenu();
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && nav?.classList.contains('open')) closeResponsiveMenu();
});
window.addEventListener('resize', () => {
  if (window.matchMedia('(min-width: 1100px)').matches) closeResponsiveMenu();
}, { passive: true });

// Floating navigation gently compacts after the visitor starts exploring.
(() => { const header=document.querySelector('.header'); if(!header)return; let raf=0; const update=()=>{raf=0;header.classList.toggle('is-compact',window.scrollY>28);}; window.addEventListener('scroll',()=>{if(!raf)raf=requestAnimationFrame(update);},{passive:true}); update(); })();

// Lead form: base64 payload is POSTed to the same-origin target iframe.
// This avoids redirecting the visitor and lets Apps Script save files to Drive.
(() => {
  const form = document.getElementById('trustenergy-lead-form');
  if (!form) return;

  const frame = document.getElementById('trustenergy-form-frame');
  const status = document.getElementById('lead-form-status');
  const submitButton = form.querySelector('button[type="submit"]');
  const nonceField = document.getElementById('client-nonce');
  const startedAtField = document.getElementById('form-started-at');
  const payloadField = document.getElementById('form-payload');
  const fileInput = document.getElementById('lead-files');
  const fileList = document.getElementById('lead-file-list');
  if (!frame || !status || !submitButton || !nonceField || !startedAtField || !payloadField) return;

  const MAX_FILES = 5;
  const MAX_FILE_BYTES = 5 * 1024 * 1024;
  const MAX_TOTAL_BYTES = 8 * 1024 * 1024;
  const ALLOWED_EXTENSIONS = new Set(['pdf', 'doc', 'docx', 'jpg', 'jpeg', 'png']);
  const selectedFiles = [];
  let submitting = false;
  let responseTimer = 0;

  startedAtField.value = String(Date.now());

  const formatSize = (bytes) => {
    if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} КБ`;
    return `${(bytes / (1024 * 1024)).toFixed(1).replace('.', ',')} МБ`;
  };

  const showStatus = (message, kind = 'neutral') => {
    status.textContent = message;
    status.dataset.state = kind;
  };

  const currentTotalBytes = () => selectedFiles.reduce((sum, file) => sum + file.size, 0);

  const syncNativeFileInput = () => {
    if (!fileInput || typeof DataTransfer === 'undefined') return;
    const transfer = new DataTransfer();
    selectedFiles.forEach((file) => transfer.items.add(file));
    fileInput.files = transfer.files;
  };

  const renderFiles = () => {
    if (!fileList) return;
    fileList.replaceChildren();
    selectedFiles.forEach((file, index) => {
      const item = document.createElement('li');
      const details = document.createElement('span');
      details.className = 'lead-file-details';
      const name = document.createElement('b');
      name.className = 'lead-file-name';
      name.textContent = file.name;
      name.title = file.name;
      const size = document.createElement('small');
      size.textContent = formatSize(file.size);
      details.append(name, size);

      const remove = document.createElement('button');
      remove.type = 'button';
      remove.className = 'lead-file-remove';
      remove.dataset.fileIndex = String(index);
      remove.setAttribute('aria-label', `Удалить файл ${file.name}`);
      remove.textContent = '×';
      item.append(details, remove);
      fileList.append(item);
    });
  };

  fileInput?.addEventListener('change', () => {
    const incoming = Array.from(fileInput.files || []);
    let next = selectedFiles.slice();
    let selectionError = '';
    for (const file of incoming) {
      if (next.length >= MAX_FILES) {
        selectionError = `Можно прикрепить не более ${MAX_FILES} файлов.`;
        break;
      }
      const extension = file.name.includes('.') ? file.name.split('.').pop().toLowerCase() : '';
      if (!ALLOWED_EXTENSIONS.has(extension)) {
        selectionError = `Формат файла «${file.name}» не поддерживается.`;
        continue;
      }
      if (file.size <= 0 || file.size > MAX_FILE_BYTES) {
        selectionError = `Файл «${file.name}» должен быть не больше 5 МБ.`;
        continue;
      }
      if (next.some((existing) => existing.name === file.name && existing.size === file.size && existing.lastModified === file.lastModified)) {
        continue;
      }
      const total = next.reduce((sum, existing) => sum + existing.size, 0) + file.size;
      if (total > MAX_TOTAL_BYTES) {
        selectionError = 'Общий размер вложений не должен превышать 8 МБ.';
        break;
      }
      next.push(file);
    }
    selectedFiles.splice(0, selectedFiles.length, ...next);
    syncNativeFileInput();
    renderFiles();
    if (selectionError) showStatus(selectionError, 'error');
    else if (selectedFiles.length) showStatus('Файлы готовы к отправке.');
    else showStatus('Можно выбрать документы для заявки.');
  });

  fileList?.addEventListener('click', (event) => {
    const button = event.target.closest('button[data-file-index]');
    if (!button) return;
    const index = Number(button.dataset.fileIndex);
    if (!Number.isInteger(index) || index < 0 || index >= selectedFiles.length) return;
    selectedFiles.splice(index, 1);
    syncNativeFileInput();
    renderFiles();
    showStatus(selectedFiles.length ? 'Вложение удалено.' : 'Можно выбрать документы для заявки.');
  });

  const readFileAsBase64 = (file) => new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onerror = () => reject(new Error(`Не удалось прочитать файл «${file.name}».`));
    reader.onload = () => {
      const result = String(reader.result || '');
      const comma = result.indexOf(',');
      if (comma < 0) return reject(new Error(`Не удалось обработать файл «${file.name}».`));
      resolve({ name: file.name, size: file.size, mimeType: file.type || '', dataBase64: result.slice(comma + 1) });
    };
    reader.readAsDataURL(file);
  });

  const makeNonce = () => {
    if (window.crypto?.randomUUID) return window.crypto.randomUUID();
    return `${Date.now()}-${Math.random().toString(36).slice(2)}-${Math.random().toString(36).slice(2)}`;
  };

  const setBusy = (busy) => {
    submitButton.disabled = busy;
    submitButton.setAttribute('aria-busy', String(busy));
    submitButton.style.opacity = busy ? '.68' : '';
    submitButton.style.cursor = busy ? 'progress' : '';
  };

  form.addEventListener('submit', async (event) => {
    event.preventDefault();
    if (submitting) return;

    const captcha = form.querySelector('[name="h-captcha-response"]');
    if (!captcha?.value) {
      showStatus('Пожалуйста, пройдите проверку hCaptcha.', 'error');
      form.querySelector('.lead-captcha')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      return;
    }

    if (selectedFiles.length > MAX_FILES || currentTotalBytes() > MAX_TOTAL_BYTES) {
      showStatus('Проверьте количество и общий размер вложений.', 'error');
      return;
    }

    submitting = true;
    setBusy(true);
    showStatus('Подготавливаем заявку и вложения…');

    try {
      const nonce = makeNonce();
      nonceField.value = nonce;
      const attachments = await Promise.all(selectedFiles.map(readFileAsBase64));
      const payload = {
        nonce,
        startedAt: Number(startedAtField.value) || Date.now(),
        name: form.querySelector('#lead-name')?.value.trim() || '',
        phone: form.querySelector('#lead-phone')?.value.trim() || '',
        objectType: form.querySelector('#lead-object')?.value || '',
        description: form.querySelector('#lead-task')?.value.trim() || '',
        consent: Boolean(form.querySelector('[name="Согласие на обработку данных"]')?.checked),
        honeypot: form.querySelector('[name="_honey"]')?.value || '',
        captchaToken: captcha.value,
        files: attachments
      };
      payloadField.value = JSON.stringify(payload);
      showStatus('Отправляем заявку безопасным соединением…');

      if (responseTimer) window.clearTimeout(responseTimer);
      responseTimer = window.setTimeout(() => {
        if (!submitting) return;
        submitting = false;
        setBusy(false);
        showStatus('Сервер не подтвердил получение заявки. Проверьте почту перед повторной отправкой; при отсутствии письма обновите страницу и попробуйте ещё раз.', 'error');
      }, 45000);

      // Native form navigation is directed to a hidden iframe, never away from the site.
      HTMLFormElement.prototype.submit.call(form);
    } catch (error) {
      submitting = false;
      setBusy(false);
      showStatus(error instanceof Error ? error.message : 'Не удалось подготовить вложения.', 'error');
    }
  });

  window.addEventListener('message', (event) => {
    const data = event.data;
    if (!data || data.type !== 'trustenergy-form-result') return;
    let trustedOrigin = false;
    try {
      const host = new URL(event.origin).hostname;
      trustedOrigin = host === 'script.google.com' || /\.googleusercontent\.com$/.test(host);
    } catch (_) { /* Ignore malformed origins. */ }
    if (!trustedOrigin || !data.nonce || data.nonce !== nonceField.value) return;

    if (responseTimer) window.clearTimeout(responseTimer);
    responseTimer = 0;
    submitting = false;
    setBusy(false);

    if (data.success) {
      showStatus('Заявка успешно отправлена. Спасибо за обращение!', 'success');
      window.setTimeout(() => { window.location.href = 'thanks.html'; }, 900);
      return;
    }

    showStatus(data.message || 'Не удалось отправить заявку. Проверьте проверку hCaptcha и попробуйте ещё раз.', 'error');
    if (window.hcaptcha && typeof window.hcaptcha.reset === 'function') window.hcaptcha.reset();
  });
})();

// Four-layer electric universe: nebulae/stars, power traces, atoms/molecules and electrons.
(() => {
  const reducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)');
  const effectsButton = document.getElementById('te-effects-toggle');
  let effectsEnabled = true;
  try { effectsEnabled = localStorage.getItem('te-effects-enabled') !== 'false'; } catch (_) {}
  const applyEffectsState = () => {
    document.body.classList.toggle('te-effects-off', !effectsEnabled);
    if (effectsButton) {
      effectsButton.setAttribute('aria-pressed', String(effectsEnabled));
      effectsButton.querySelector('.te-effects-label').textContent = effectsEnabled ? 'Отключить эффекты' : 'Включить эффекты';
      effectsButton.setAttribute('aria-label', effectsEnabled ? 'Отключить визуальные эффекты' : 'Включить визуальные эффекты');
    }
  };
  applyEffectsState();
  effectsButton?.addEventListener('click', () => {
    effectsEnabled = !effectsEnabled;
    try { localStorage.setItem('te-effects-enabled', String(effectsEnabled)); } catch (_) {}
    applyEffectsState();
    window.dispatchEvent(new CustomEvent('te-effects-change', { detail: { enabled: effectsEnabled } }));
  });
  if (reducedMotion.matches || !('requestAnimationFrame' in window)) {
    // Keep the effects toggle visible; reduced-motion users retain the static background.
    return;
  }

  const canvas = document.createElement('canvas');
  canvas.id = 'te-electron-field';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const ctx = canvas.getContext('2d', { alpha: true });
  if (!ctx) { canvas.remove(); return; }

  let width = 0;
  let height = 0;
  let dpr = 1;
  let frame = 0;
  let lastFrameTime = 0;
  let animationId = 0;
  let stars = [];
  let nebulae = [];
  let comets = [];
  let wires = [];
  let atoms = [];
  let bonds = [];
  let electrons = [];
  let compact = window.matchMedia('(max-width: 720px)').matches;
  const pointer = { x: -1000, y: -1000, active: false, energy: 0, lastX: -1000, lastY: -1000 };
  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (value, min, max) => Math.max(min, Math.min(max, value));

  function resize(initial = false) {
    const nextCompact = window.matchMedia('(max-width: 720px)').matches;
    const nextWidth = Math.max(320, window.innerWidth);
    // Mobile browser chrome changes innerHeight while scrolling. Keep the existing
    // particle field and its coordinate system unless the actual layout width changes.
    if (!initial && nextCompact && compact && Math.abs(nextWidth - width) < 2) return;
    compact = nextCompact;
    dpr = Math.min(window.devicePixelRatio || 1, compact ? 1.15 : 1.45);
    width = nextWidth;
    height = Math.max(320, compact ? Math.max(window.innerHeight, window.screen?.availHeight || 0) : window.innerHeight);
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const starCount = compact ? 74 : 142;
    stars = Array.from({ length: starCount }, () => ({
      x: rand(0, width), y: rand(0, height), radius: rand(0.35, 1.35),
      phase: rand(0, Math.PI * 2), speed: rand(0.008, 0.027), alpha: rand(0.28, 0.82), depth: rand(0.15, 0.5)
    }));

    nebulae = Array.from({ length: compact ? 5 : 8 }, () => ({
      x: rand(-width * 0.1, width * 1.1), y: rand(-height * 0.1, height * 1.1),
      radius: rand(compact ? 90 : 130, compact ? 190 : 290),
      hue: Math.random() < 0.72 ? 205 : 184, alpha: rand(0.075, 0.145),
      phase: rand(0, Math.PI * 2), speed: rand(0.00025, 0.0008), depth: rand(0.12, 0.38)
    }));
    comets = [];

    const wireCount = compact ? 7 : 13;
    wires = Array.from({ length: wireCount }, (_, index) => {
      const y1 = rand(-height * 0.08, height * 1.08);
      const y2 = clamp(y1 + rand(-height * 0.25, height * 0.25), -height * 0.08, height * 1.08);
      return {
        x1: -width * 0.06, y1, x2: width * 1.06, y2,
        c1x: width * rand(0.16, 0.36), c1y: y1 + rand(-height * 0.2, height * 0.2),
        c2x: width * rand(0.62, 0.86), c2y: y2 + rand(-height * 0.2, height * 0.2),
        width: index % 5 === 0 ? rand(1.7, 2.5) : rand(0.55, 1.35),
        alpha: rand(0.08, 0.2), speed: rand(0.0016, 0.0045), phase: rand(0, 1),
        depth: rand(0.2, 0.6), hue: index % 4 === 0 ? 185 : 205, branch: index % 3 === 0
      };
    });

    const atomCount = compact ? 6 : 11;
    atoms = Array.from({ length: atomCount }, (_, index) => ({
      x: rand(width * 0.04, width * 0.96), y: rand(height * 0.08, height * 0.92),
      radius: rand(8, compact ? 23 : 34), angle: rand(0, Math.PI * 2),
      spin: rand(-0.002, 0.002), phase: rand(0, Math.PI * 2), speed: rand(0.012, 0.025),
      depth: rand(0.45, 1), index
    }));
    bonds = [];
    for (let i = 0; i < atoms.length - 1; i += 1) {
      if (i % 2 === 0 || Math.random() > 0.55) bonds.push([i, i + 1]);
    }
    if (atoms.length > 4) bonds.push([1, 4]);

    const electronCount = compact ? 62 : (navigator.hardwareConcurrency && navigator.hardwareConcurrency <= 4 ? 88 : 124);
    electrons = Array.from({ length: electronCount }, () => ({
      x: rand(0, width), y: rand(0, height), vx: rand(-0.65, 0.65), vy: rand(-0.65, 0.65),
      radius: rand(0.65, 1.85), phase: rand(0, Math.PI * 2), speed: rand(0.025, 0.08),
      charge: rand(0.6, 1.45), flash: 0, depth: rand(0.45, 1)
    }));
  }

  function trackPointer(event) {
    if (event.pointerType && event.pointerType !== 'mouse' && event.pointerType !== 'pen') return;
    pointer.lastX = pointer.x;
    pointer.lastY = pointer.y;
    pointer.x = event.clientX;
    pointer.y = event.clientY;
    pointer.active = true;
    const distance = Math.hypot(pointer.x - pointer.lastX, pointer.y - pointer.lastY);
    pointer.energy = Math.min(1, pointer.energy + distance / 95);
  }
  window.addEventListener('pointermove', trackPointer, { passive: true });
  window.addEventListener('pointerleave', () => { pointer.active = false; }, { passive: true });
  window.addEventListener('blur', () => { pointer.active = false; });
  let resizeTimer = 0;
  window.addEventListener('resize', () => {
    window.clearTimeout(resizeTimer);
    resizeTimer = window.setTimeout(() => resize(false), 180);
  }, { passive: true });

  function glow(x, y, radius, color, blur = 12) {
    ctx.beginPath();
    ctx.arc(x, y, radius, 0, Math.PI * 2);
    ctx.fillStyle = color;
    ctx.shadowColor = color;
    ctx.shadowBlur = blur;
    ctx.fill();
    ctx.shadowBlur = 0;
  }

  function cubicPoint(curve, t) {
    const mt = 1 - t;
    const mt2 = mt * mt;
    const t2 = t * t;
    return {
      x: mt2 * mt * curve.x1 + 3 * mt2 * t * curve.c1x + 3 * mt * t2 * curve.c2x + t2 * t * curve.x2,
      y: mt2 * mt * curve.y1 + 3 * mt2 * t * curve.c1y + 3 * mt * t2 * curve.c2y + t2 * t * curve.y2
    };
  }

  function drawUniverse() {
    // Layer 1: deep-space clouds, distant star field and rare passing flashes.
    nebulae.forEach((cloud, index) => {
      cloud.phase += cloud.speed;
      const px = pointer.active ? (pointer.x - width / 2) * -cloud.depth * 0.018 : 0;
      const py = pointer.active ? (pointer.y - height / 2) * -cloud.depth * 0.018 : 0;
      const x = cloud.x + px + Math.sin(cloud.phase + index) * 5;
      const y = cloud.y + py + Math.cos(cloud.phase * 0.8 + index) * 4;
      const radius = cloud.radius * (0.96 + 0.04 * Math.sin(cloud.phase * 1.7));
      const gradient = ctx.createRadialGradient(x, y, 0, x, y, radius);
      gradient.addColorStop(0, `hsla(${cloud.hue}, 95%, 60%, ${cloud.alpha})`);
      gradient.addColorStop(0.45, `hsla(${cloud.hue + 14}, 88%, 44%, ${cloud.alpha * 0.52})`);
      gradient.addColorStop(1, `hsla(${cloud.hue}, 85%, 30%, 0)`);
      ctx.fillStyle = gradient;
      ctx.beginPath();
      ctx.arc(x, y, radius, 0, Math.PI * 2);
      ctx.fill();
    });

    stars.forEach((star) => {
      star.phase += star.speed;
      const twinkle = 0.62 + 0.38 * Math.sin(star.phase);
      const x = star.x + (pointer.active ? (pointer.x - width / 2) * -star.depth * 0.012 : 0);
      const y = star.y + (pointer.active ? (pointer.y - height / 2) * -star.depth * 0.012 : 0);
      ctx.fillStyle = `rgba(190, 231, 255, ${star.alpha * twinkle})`;
      ctx.beginPath();
      ctx.arc(x, y, star.radius, 0, Math.PI * 2);
      ctx.fill();
      if (star.radius > 1.05) glow(x, y, star.radius * 1.7, `rgba(112, 203, 255, ${star.alpha * twinkle * 0.25})`, 6);
    });

    if (frame % (compact ? 360 : 300) === 0 && Math.random() < 0.8) {
      comets.push({ x: rand(-40, width * 0.7), y: rand(0, height * 0.5), vx: rand(4, 7), vy: rand(1.4, 3.2), life: 1 });
    }
    comets = comets.filter((comet) => comet.life > 0);
    comets.forEach((comet) => {
      comet.x += comet.vx;
      comet.y += comet.vy;
      comet.life -= 0.009;
      const tail = ctx.createLinearGradient(comet.x - 100, comet.y - 35, comet.x, comet.y);
      tail.addColorStop(0, 'rgba(77, 188, 255, 0)');
      tail.addColorStop(1, `rgba(190, 244, 255, ${comet.life * 0.65})`);
      ctx.strokeStyle = tail;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(comet.x - 100, comet.y - 35);
      ctx.lineTo(comet.x, comet.y);
      ctx.stroke();
      glow(comet.x, comet.y, 1.8, `rgba(225, 251, 255, ${comet.life})`, 13);
    });
  }

  function drawWires() {
    // Layer 2: technical conduits with different thicknesses, bends and travelling current.
    wires.forEach((wire, index) => {
      const parX = pointer.active ? (pointer.x - width / 2) * -wire.depth * 0.026 : 0;
      const parY = pointer.active ? (pointer.y - height / 2) * -wire.depth * 0.026 : 0;
      const shift = Math.sin(frame * 0.006 + wire.phase * 10) * 5;
      const curve = {
        x1: wire.x1, y1: wire.y1 + parY + shift,
        c1x: wire.c1x, c1y: wire.c1y + parY + parX * 0.35,
        c2x: wire.c2x, c2y: wire.c2y + parY - parX * 0.35,
        x2: wire.x2, y2: wire.y2 + parY - shift * 0.5
      };
      ctx.beginPath();
      ctx.moveTo(curve.x1, curve.y1);
      ctx.bezierCurveTo(curve.c1x, curve.c1y, curve.c2x, curve.c2y, curve.x2, curve.y2);
      ctx.strokeStyle = `hsla(${wire.hue}, 92%, 62%, ${wire.alpha})`;
      ctx.lineWidth = wire.width;
      ctx.shadowColor = '#218bdc';
      ctx.shadowBlur = wire.width > 1.8 ? 12 : 7;
      ctx.stroke();
      ctx.shadowBlur = 0;

      const t = (frame * wire.speed + wire.phase) % 1;
      const pulse = cubicPoint(curve, t);
      glow(pulse.x, pulse.y, wire.width > 1.8 ? 2.3 : 1.5, 'rgba(194, 245, 255, .9)', 13);
      if (wire.branch) {
        const branch = cubicPoint(curve, 0.53);
        ctx.beginPath();
        ctx.moveTo(branch.x, branch.y);
        ctx.quadraticCurveTo(branch.x + 24 + parX, branch.y + 22 + parY, branch.x + 48 + parX, branch.y + 12 + parY);
        ctx.strokeStyle = 'rgba(70, 177, 235, .10)';
        ctx.lineWidth = 0.8;
        ctx.stroke();
      }
      if (index % 4 === 0) {
        ctx.beginPath();
        ctx.arc(pulse.x, pulse.y, 5.2, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(97, 207, 255, .18)';
        ctx.lineWidth = 0.75;
        ctx.stroke();
      }
    });
  }

  function getAtomPosition(atom) {
    const parallax = pointer.active ? (pointer.x - width / 2) * -atom.depth * 0.055 : 0;
    const parallaxY = pointer.active ? (pointer.y - height / 2) * -atom.depth * 0.055 : 0;
    return {
      x: atom.x + parallax + Math.sin(frame * 0.003 + atom.index) * 5,
      y: atom.y + parallaxY + Math.cos(frame * 0.004 + atom.index) * 5
    };
  }

  function drawAtoms() {
    // Layer 3a: molecular bonds between nearby atomic centres.
    const centres = atoms.map(getAtomPosition);
    bonds.forEach(([aIndex, bIndex], index) => {
      const a = centres[aIndex];
      const b = centres[bIndex];
      if (!a || !b) return;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.strokeStyle = `rgba(73, 176, 227, ${0.12 + 0.04 * Math.sin(frame * 0.018 + index)})`;
      ctx.lineWidth = 1.05;
      ctx.stroke();
      const t = (frame * 0.003 + index * 0.31) % 1;
      glow(a.x + (b.x - a.x) * t, a.y + (b.y - a.y) * t, 1.35, 'rgba(170, 237, 255, .68)', 8);
    });

    // Layer 3b: independent atoms, rotated orbital shells, nucleus and orbiting electrons.
    atoms.forEach((atom, index) => {
      atom.angle += atom.spin;
      atom.phase += atom.speed;
      const { x, y } = centres[index];
      for (let ring = 0; ring < 3; ring += 1) {
        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(atom.angle + ring * Math.PI / 3);
        ctx.beginPath();
        ctx.ellipse(0, 0, atom.radius * 1.65, atom.radius * 0.58, 0, 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(${ring === 1 ? '83, 207, 255' : '67, 151, 223'}, ${0.18 + 0.09 * Math.sin(atom.phase + ring)})`;
        ctx.lineWidth = atom.radius > 25 ? 1.15 : 0.8;
        ctx.shadowColor = '#38aaff';
        ctx.shadowBlur = 8;
        ctx.stroke();
        ctx.shadowBlur = 0;
        const electronAngle = atom.phase * (ring % 2 ? -1.15 : 1.25) + ring * 2.1;
        const ex = Math.cos(electronAngle) * atom.radius * 1.65;
        const ey = Math.sin(electronAngle) * atom.radius * 0.58;
        glow(ex, ey, atom.depth > 0.8 ? 2.0 : 1.5, 'rgba(197, 242, 255, .92)', 12);
        ctx.restore();
      }
      glow(x, y, atom.radius * 0.17, 'rgba(97, 194, 255, .9)', 15);
      glow(x - atom.radius * 0.12, y - atom.radius * 0.08, atom.radius * 0.08, 'rgba(229, 250, 255, 1)', 9);
      for (let n = 0; n < 3; n += 1) {
        const angle = n * (Math.PI * 2 / 3) + atom.phase * 0.16;
        glow(x + Math.cos(angle) * atom.radius * 0.14, y + Math.sin(angle) * atom.radius * 0.14,
          Math.max(1, atom.radius * 0.045), n === 1 ? 'rgba(135, 231, 255, .75)' : 'rgba(89, 171, 255, .78)', 6);
      }
    });
  }

  function drawElectrons() {
    // Free electrons drift independently. No connecting rods, discharge streaks or sparks.
    electrons.forEach((particle) => {
      particle.phase += particle.speed;
      particle.vx += Math.cos(particle.phase) * 0.0035;
      particle.vy += Math.sin(particle.phase * 0.82) * 0.0035;
      if (pointer.active) {
        const dx = pointer.x - particle.x;
        const dy = pointer.y - particle.y;
        const distance = Math.hypot(dx, dy) || 1;
        if (distance < 175) {
          const force = (1 - distance / 175) * (0.035 + pointer.energy * 0.055) * particle.charge;
          particle.vx += dx / distance * force;
          particle.vy += dy / distance * force;
        }
      }
      particle.vx *= 0.988;
      particle.vy *= 0.988;
      particle.x += particle.vx;
      particle.y += particle.vy;
      if (particle.x < -12) particle.x = width + 12;
      if (particle.x > width + 12) particle.x = -12;
      if (particle.y < -12) particle.y = height + 12;
      if (particle.y > height + 12) particle.y = -12;
      const pulse = 0.55 + 0.45 * Math.sin(particle.phase * 2.7);
      const radius = particle.radius * (0.78 + pulse * 0.55);
      glow(particle.x, particle.y, radius, `rgba(121, 221, 255, ${0.38 + pulse * 0.34})`, 7 + pulse * 9);
    });
    pointer.energy *= 0.965;
  }

  let pointerOrbitPhase = 0;
  let pointerOrbitNext = 0;
  let pointerOrbitElectrons = [];
  let pointerSequence = 0;
  let pointerBurstUntil = 0;
  function drawPointerOrbitals(time) {
    if (!pointer.active) return;
    pointerOrbitPhase += compact ? 0.026 : 0.034;
    const rings = [
      { rx: 22, ry: 9, angle: -0.55, speed: 1.0 },
      { rx: 35, ry: 14, angle: 0.72, speed: -0.78 },
      { rx: 47, ry: 18, angle: -1.02, speed: 0.52 }
    ];
    // Invisible orbital paths: only electrons are rendered.
    if (time >= pointerOrbitNext) {
      if (pointerSequence < 4) {
        const ringIndex = pointerSequence % rings.length;
        pointerOrbitElectrons.push({ ring:ringIndex, phase:rand(0,Math.PI*2), direction:Math.random()<.5?-1:1, age:0, duration:rand(4200,5600), launch:700, size:rand(1.7,2.4), phaseType:'single' });
        pointerSequence++;
        pointerOrbitNext = time + rand(520,850);
      } else if (pointerSequence === 4) {
        // Once the first electrons have launched, reveal the full orbital cloud together.
        for (let i=0;i<15;i++) pointerOrbitElectrons.push({ring:i%3,phase:rand(0,Math.PI*2),direction:Math.random()<.5?-1:1,age:rand(0,500),duration:rand(2600,4200),launch:650,size:rand(1.2,2.3),phaseType:'swarm'});
        pointerSequence++;
        pointerBurstUntil = time + 5200;
        pointerOrbitNext = time + 5200;
      } else {
        // A short, soft flash: electrons appear at once at many positions around the pointer.
        pointerOrbitElectrons = Array.from({length:28},(_,i)=>({ring:i%3,phase:rand(0,Math.PI*2),direction:Math.random()<.5?-1:1,age:rand(0,180),duration:rand(850,1450),launch:0,size:rand(1.5,3.0),phaseType:'flash'}));
        pointerSequence = 0;
        pointerOrbitNext = time + rand(7200,9800);
      }
    }
    pointerOrbitElectrons = pointerOrbitElectrons.filter(e=>e.age<e.duration);
    pointerOrbitElectrons.forEach(e=>{
      e.age += compact ? 27 : 31;
      const ring=rings[e.ring];
      const angle=e.phase + pointerOrbitPhase*ring.speed*e.direction;
      const orbitalX=Math.cos(angle)*ring.rx;
      const orbitalY=Math.sin(angle)*ring.ry;
      const launchProgress=e.launch ? Math.min(1,e.age/e.launch) : 1;
      const eased=1-Math.pow(1-launchProgress,3);
      const spread=e.phaseType==='flash' ? 1.0 : eased;
      const x=pointer.x+orbitalX*spread;
      const y=pointer.y+orbitalY*spread;
      const fadeIn=Math.min(1,e.age/(e.phaseType==='flash'?90:240));
      const fadeOut=Math.min(1,(e.duration-e.age)/350);
      const alpha=Math.max(0,Math.min(fadeIn,fadeOut));
      glow(x,y,e.size,`rgba(190, 239, 255, ${0.96*alpha})`,13*alpha);
      glow(x,y,Math.max(.7,e.size*.45),`rgba(255,255,255,${alpha})`,5*alpha);
    });
    if (time < pointerBurstUntil) {
      // A restrained luminous nucleus remains, without drawing rings or connecting lines.
      glow(pointer.x,pointer.y,2.4,'rgba(155,226,255,.25)',10);
    }
  }

  function draw(time) {
    if (document.hidden || reducedMotion.matches) return;
    const targetInterval = compact ? 36 : 28;
    if (time - lastFrameTime < targetInterval) {
      animationId = requestAnimationFrame(draw);
      return;
    }
    lastFrameTime = time;
    frame += 1;
    ctx.clearRect(0, 0, width, height);
    drawUniverse();
    drawWires();
    drawAtoms();
    drawElectrons();
    drawPointerOrbitals(time);
    animationId = requestAnimationFrame(draw);
  }

  function start() {
    if (effectsEnabled && !animationId && !document.hidden && !reducedMotion.matches) animationId = requestAnimationFrame(draw);
  }
  function stop() {
    if (animationId) cancelAnimationFrame(animationId);
    animationId = 0;
  }
  resize(true);
  start();
  window.addEventListener('te-effects-change', (event) => {
    effectsEnabled = Boolean(event.detail && event.detail.enabled);
    if (effectsEnabled) start(); else stop();
  });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) stop(); else start();
  });
  reducedMotion.addEventListener?.('change', () => {
    if (reducedMotion.matches) stop();
    else start();
  });
})();


// Custom energy cursor; no probe/crosshair artwork.
(() => {
  if (!window.matchMedia('(hover: hover) and (pointer: fine)').matches) return;
  const cursor=document.createElement('div'); cursor.id='te-custom-cursor'; cursor.setAttribute('aria-hidden','true');
  cursor.innerHTML='<span></span><i></i>';
  document.body.appendChild(cursor);
  window.addEventListener('pointermove',e=>{cursor.style.transform=`translate3d(${e.clientX}px,${e.clientY}px,0)`;},{passive:true});
  document.addEventListener('pointerdown',()=>cursor.classList.add('is-down'));
  document.addEventListener('pointerup',()=>cursor.classList.remove('is-down'));
  document.addEventListener('pointerleave',()=>cursor.classList.add('is-hidden'));
  document.addEventListener('pointerenter',()=>cursor.classList.remove('is-hidden'));
})();

// Three-click logo easter egg: a small elastic cable hangs from the lamp.
// Drag its end to the discreet ENERGY socket; no modal puzzle or blocking overlay.
(() => {
  const logo = document.querySelector('.header .brand');
  const lamp = document.querySelector('.header .brand-mark');
  if (!logo || !lamp) return;

  let clicks = 0;
  let clickTimer = 0;
  let cable = null;
  let dragging = false;
  let connected = false;
  let raf = 0;
  let dragPoint = null;
  let phase = 0;
  let celestialTimer = 0;
  let sunTimer = 0;
  let resizeHandler = null;

  const createCelestial = () => {
    if (document.querySelector('.te-celestial-stage')) return;
    const stage = document.createElement('div');
    stage.className = 'te-celestial-stage';
    stage.setAttribute('aria-hidden', 'true');
    stage.innerHTML = '<div class="te-celestial-quasar"><i class="te-quasar-jet"></i><i class="te-quasar-disk"></i><i class="te-quasar-core"></i><i class="te-quasar-halo"></i></div><div class="te-celestial-sun"><i class="te-sun-surface"></i><i class="te-sun-corona"></i><i class="te-sun-flare"></i></div>';
    document.body.appendChild(stage);
  };

  const stopCelestial = () => {
    if (celestialTimer) clearInterval(celestialTimer);
    if (sunTimer) clearTimeout(sunTimer);
    celestialTimer = sunTimer = 0;
    document.body.classList.remove('te-celestial-powered', 'te-celestial-sun');
    document.querySelector('.te-celestial-stage')?.remove();
  };

  const removeCable = () => {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    cable?.svg.remove();
    cable?.grip.remove();
    cable?.target.remove();
    cable?.hint.remove();
    cable = null;
    if (resizeHandler) window.removeEventListener('resize', resizeHandler);
    resizeHandler = null;
    dragging = false;
    connected = false;
    document.body.classList.remove('te-lamp-overcharged');
    stopCelestial();
  };

  const positionCable = (time = 0) => {
    if (!cable || connected) return;
    const bulb = lamp.getBoundingClientRect();
    const ax = bulb.left + bulb.width * .5;
    const ay = bulb.bottom - 2;
    const swing = dragging && dragPoint
      ? dragPoint
      : { x: ax + Math.sin(time * .0017 + phase) * 13, y: ay + 82 + Math.abs(Math.sin(time * .0013 + phase)) * 7 };
    cable.grip.style.left = `${swing.x}px`;
    cable.grip.style.top = `${swing.y}px`;
    cable.svg.setAttribute('viewBox', `0 0 ${window.innerWidth} ${window.innerHeight}`);
    const dx = swing.x - ax;
    const d = `M ${ax} ${ay} C ${ax + dx * .12 - 34} ${ay + 42}, ${swing.x - dx * .15 + 30} ${swing.y - 28}, ${swing.x} ${swing.y}`;
    cable.path.setAttribute('d', d);
    cable.shadow.setAttribute('d', d);
    cable.coil.setAttribute('cx', `${swing.x - 3}`);
    cable.coil.setAttribute('cy', `${swing.y - 7}`);
    if (!dragging) raf = requestAnimationFrame(positionCable);
    else raf = 0;
  };

  const powerUp = () => {
    if (connected) return;
    connected = true;
    dragging = false;
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
    cable.grip.classList.add('is-connected');
    cable.target.classList.add('is-connected');
    cable.hint.querySelector('.te-cable-hint-text').textContent = 'ЭНЕРГИЯ ПОДКЛЮЧЕНА';
    cable.hint.classList.add('is-powered');
    document.body.classList.add('te-lamp-overcharged', 'te-celestial-powered');
    createCelestial();
    celestialTimer = window.setInterval(() => {
      document.body.classList.add('te-celestial-sun');
      sunTimer = window.setTimeout(() => document.body.classList.remove('te-celestial-sun'), 7200);
    }, 22000);
  };

  const revealCable = () => {
    if (cable) return;
    const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
    svg.classList.add('te-cable-overlay');
    svg.setAttribute('aria-hidden', 'true');
    svg.innerHTML = '<path class="te-cable-shadow"/><path class="te-cable-line"/><circle class="te-cable-coil" r="5"/>';
    document.body.appendChild(svg);

    const grip = document.createElement('button');
    grip.type = 'button';
    grip.className = 'te-cable-grip';
    grip.setAttribute('aria-label', 'Взять свободный конец провода и подключить к ENERGY');
    grip.innerHTML = '<span></span>';
    document.body.appendChild(grip);

    const target = document.createElement('button');
    target.type = 'button';
    target.className = 'te-energy-port';
    target.setAttribute('aria-label', 'Подключить провод к ENERGY');
    target.innerHTML = '<span class="te-energy-core"></span><b>ENERGY</b>';
    document.body.appendChild(target);

    const hint = document.createElement('div');
    hint.className = 'te-cable-hint';
    hint.innerHTML = '<span class="te-cable-hint-text">Похоже, от лампы свисает провод…</span><button type="button" class="te-cable-hint-close" aria-label="Свернуть подсказку">×</button>';
    document.body.appendChild(hint);

    cable = { svg, path: svg.querySelector('.te-cable-line'), shadow: svg.querySelector('.te-cable-shadow'), coil: svg.querySelector('.te-cable-coil'), grip, target, hint };
    hint.querySelector('.te-cable-hint-close').addEventListener('click', () => hint.classList.add('is-collapsed'));
    grip.addEventListener('pointerdown', event => {
      if (connected) return;
      dragging = true;
      dragPoint = { x: event.clientX, y: event.clientY };
      grip.setPointerCapture?.(event.pointerId);
      grip.classList.add('is-grabbed');
      if (raf) cancelAnimationFrame(raf);
      raf = 0;
      positionCable(performance.now());
      event.preventDefault();
    });
    grip.addEventListener('pointermove', event => {
      if (!dragging) return;
      dragPoint = { x: event.clientX, y: event.clientY };
      positionCable(performance.now());
    });
    const release = event => {
      if (!dragging) return;
      dragging = false;
      grip.classList.remove('is-grabbed');
      const r = target.getBoundingClientRect();
      const x = event.clientX, y = event.clientY;
      const inside = x >= r.left - 20 && x <= r.right + 20 && y >= r.top - 20 && y <= r.bottom + 20;
      if (inside) powerUp();
      else { dragPoint = null; raf = requestAnimationFrame(positionCable); }
    };
    grip.addEventListener('pointerup', release);
    grip.addEventListener('pointercancel', release);
    target.addEventListener('click', event => {
      if (!connected && event.detail === 0) powerUp(); // keyboard activation
    });
    target.addEventListener('pointerup', event => {
      if (dragging) release(event);
    });
    resizeHandler = () => { if (cable && !dragging && !connected) positionCable(performance.now()); };
    window.addEventListener('resize', resizeHandler, { passive: true });
    phase = Math.random() * Math.PI * 2;
    positionCable(performance.now());
  };

  logo.addEventListener('click', event => {
    event.preventDefault();
    clicks += 1;
    clearTimeout(clickTimer);
    clickTimer = window.setTimeout(() => {
      if (clicks > 0 && clicks < 3) window.location.href = logo.href;
      clicks = 0;
    }, 900);
    if (clicks >= 3) {
      clearTimeout(clickTimer);
      clicks = 0;
      if (!cable) revealCable();
      else removeCable();
    }
  });
})();

// Brand-styled context menu with real copy/paste actions (clipboard permissions remain browser-controlled).
(() => {
  let menu=null,lastEditable=null;
  const editable=el=>el instanceof HTMLElement&&(el.isContentEditable||/^(INPUT|TEXTAREA)$/.test(el.tagName));
  const hide=()=>{menu?.remove();menu=null;};
  const selectedText=()=>{
    const el=lastEditable;
    if(el&&(/^(INPUT|TEXTAREA)$/.test(el.tagName))&&el.selectionStart!==el.selectionEnd)return el.value.slice(el.selectionStart,el.selectionEnd);
    return String(window.getSelection?.()||'');
  };
  const item=(label,action,disabled=false)=>{
    const b=document.createElement('button');b.type='button';b.className='te-context-item';b.textContent=label;b.disabled=disabled;
    b.addEventListener('click',async()=>{try{await action();}catch(e){announce('Браузер не разрешил операцию с буфером обмена.');}hide();});menu.appendChild(b);
  };
  let noticeTimer=0;
  const announce=message=>{let n=document.querySelector('.te-context-notice');if(!n){n=document.createElement('div');n.className='te-context-notice';n.setAttribute('role','status');document.body.appendChild(n);}n.textContent=message;n.classList.add('is-visible');clearTimeout(noticeTimer);noticeTimer=setTimeout(()=>n.classList.remove('is-visible'),2200);};
  document.addEventListener('contextmenu',event=>{
    event.preventDefault();hide();
    lastEditable=editable(event.target)?event.target:null;
    menu=document.createElement('div');menu.className='te-context-menu';menu.setAttribute('role','menu');menu.style.left=`${Math.min(event.clientX,innerWidth-190)}px`;menu.style.top=`${Math.min(event.clientY,innerHeight-150)}px`;
    const selected=selectedText();
    item('Копировать',async()=>{const text=selected||location.href;if(navigator.clipboard?.writeText)await navigator.clipboard.writeText(text);else{const ta=document.createElement('textarea');ta.value=text;document.body.appendChild(ta);ta.select();const ok=document.execCommand('copy');ta.remove();if(!ok)throw Error('copy');}announce(selected?'Текст скопирован':'Адрес страницы скопирован');},!selected&&!location.href);
    item('Вставить',async()=>{if(!lastEditable)throw Error('not-editable');const text=await navigator.clipboard.readText();if(lastEditable.isContentEditable){lastEditable.focus();document.execCommand('insertText',false,text);}else{const el=lastEditable,start=el.selectionStart??el.value.length,end=el.selectionEnd??el.value.length;el.setRangeText(text,start,end,'end');el.dispatchEvent(new Event('input',{bubbles:true}));el.focus();}announce('Текст вставлен');},!lastEditable);
    item('Выделить всё',()=>{if(editable(event.target)){event.target.focus();if(event.target.select)event.target.select();else document.execCommand('selectAll');}else{const range=document.createRange();range.selectNodeContents(document.body);const sel=getSelection();sel.removeAllRanges();sel.addRange(range);}});
    document.body.appendChild(menu);menu.querySelector('button')?.focus();
  });
  document.addEventListener('pointerdown',event=>{if(menu&&!event.target.closest('.te-context-menu'))hide();});
  document.addEventListener('keydown',event=>{if(event.key==='Escape')hide();});
})();


// Customer email: copy address, then guide the visitor to the document-enabled request form.
(() => {
  const card = document.querySelector('[data-copy-email]');
  if (!card) return;
  const copyText = async (value) => {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(value);
      return;
    }
    const helper = document.createElement('textarea');
    helper.value = value;
    helper.setAttribute('readonly', '');
    helper.style.position = 'fixed';
    helper.style.opacity = '0';
    document.body.appendChild(helper);
    helper.select();
    const ok = document.execCommand('copy');
    helper.remove();
    if (!ok) throw new Error('copy unavailable');
  };
  card.addEventListener('click', async () => {
    const value = card.dataset.copyEmail || 'roman@trust-energy.ru';
    try {
      await copyText(value);
      card.classList.add('is-copied');
      const address = card.querySelector('.customer-email-address');
      if (address) address.dataset.originalText ||= address.textContent.trim();
      if (address) address.innerHTML = 'Адрес скопирован <i aria-hidden="true">✓</i>';
    } catch (_) {
      card.classList.add('copy-failed');
    }
    document.querySelector('.lead-form-card')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => {
      const address = card.querySelector('.customer-email-address');
      if (address && address.dataset.originalText) address.innerHTML = `${address.dataset.originalText} <i aria-hidden="true">↗</i>`;
      card.classList.remove('is-copied', 'copy-failed');
    }, 2400);
  });
})();
