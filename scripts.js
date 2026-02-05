/*
  Небольшая логика для заполнения заглушек.
  - Меняйте переменные ниже чтобы обновить содержимое страницы.
  - Это не полноценный динамический движок, а пример как интегрировать реальные данные.
*/

const data = {
  background: 'Files/bg.jpg',
};

function applyData(d){
  // фон
  const bg = document.querySelector('.bg-placeholder');
  if(bg && d.background){
    bg.style.backgroundImage = `linear-gradient(rgba(13,14,16,0.6), rgba(13,14,16,0.6)), url('${d.background}')`;
  }

  // ник и подзаголовок
  const nick = document.querySelector('.placeholder-nick');
  const sub = document.querySelector('.placeholder-sub');
  if(nick) nick.textContent = d.nick || 'Ваш никнейм';
  if(sub) sub.textContent = d.sub || '';

  // аватар
  const av = document.querySelector('.placeholder-avatar');
  if(av){
    if(d.avatar){
      av.style.background = `url('${d.avatar}') center/cover no-repeat`;
      const label = av.querySelector('.avatar-label'); if(label) label.style.display = 'none';
    } else {
      av.style.background = '';
    }
  }

  // игровые/статус
  const game = document.querySelector('.placeholder-status .status');
  const name = document.querySelector('.placeholder-status .name');
  if(game) game.textContent = `Playing ${d.playing} — ${d.elapsed}`;
  if(name) name.textContent = `@${d.nick.toLowerCase()}`;

  // песня
  const songEl = document.querySelector('.placeholder-player .line-left');
  if(songEl) songEl.textContent = d.song;


}

// NOTE: Automatic application is intentionally disabled for static sites
// so your manual edits inside `index.html` won't be overwritten.
// To apply the `data` object manually, call `applyData(data)` from the browser console
// or uncomment one of the options below.

// Option 1 — apply immediately (uncomment to enable):
// applyData(data);

// Option 2 — apply on DOMContentLoaded (uncomment to enable):
// document.addEventListener('DOMContentLoaded', ()=>applyData(data));

// Small helper to format time in mm:ss
function formatTime(sec){
  if(!isFinite(sec) || sec === undefined) return '0:00';
  const s = Math.floor(sec);
  const mm = Math.floor(s/60);
  const ss = s % 60;
  return `${mm}:${ss.toString().padStart(2,'0')}`;
}

// Initialize audio player UI and ID3 tag reading
function initAudioPlayer(){
  const player = document.querySelector('.audio-player');
  if(!player) return;
  const audio = player.querySelector('.audio-element');
  const playBtn = player.querySelector('.play-toggle');
  const progress = player.querySelector('.progress');
  const progressBar = player.querySelector('.progress-bar');
  const current = player.querySelector('.current');
  const durationEl = player.querySelector('.duration');
  const titleEl = player.querySelector('.track-title');
  const artistEl = player.querySelector('.track-artist');
  const coverImg = player.querySelector('.cover-img');
  const coverFallback = player.querySelector('.cover-fallback');

  // Load metadata (ID3 tags) if jsmediatags is available
  if(window.jsmediatags && audio && audio.src){
    try{
      jsmediatags.read(audio.src, {
        onSuccess: function(tag){
          const tags = tag.tags || {};
          if(tags.title) titleEl.textContent = tags.title;
          if(tags.artist) artistEl.textContent = tags.artist;
          if(tags.picture){
            const data = tags.picture.data;
            const format = tags.picture.format || 'image/jpeg';
            const byteArray = new Uint8Array(data);
            const blob = new Blob([byteArray], {type: format});
            const url = URL.createObjectURL(blob);
            coverImg.src = url; coverImg.style.display = 'block'; if(coverFallback) coverFallback.style.display='none';
          } else {
            if(coverImg) coverImg.style.display='none'; if(coverFallback) coverFallback.style.display='block';
          }
        },
        onError: function(err){
          // fallback to file name
          const name = audio.src.split('/').pop() || 'track.mp3';
          titleEl.textContent = name;
        }
      });
    }catch(e){
      const name = audio.src.split('/').pop() || 'track.mp3';
      titleEl.textContent = name;
    }
  } else {
    const name = audio.src.split('/').pop() || 'track.mp3';
    titleEl.textContent = name;
  }

  // Play / pause with SVG icons
  function togglePlay(){
    if(audio.paused){ audio.play(); } else { audio.pause(); }
  }
  playBtn.addEventListener('click', togglePlay);
  const iconPlay = playBtn.querySelector('.icon-play');
  const iconPause = playBtn.querySelector('.icon-pause');
  audio.addEventListener('play', ()=>{
    if(iconPlay) iconPlay.style.display = 'none';
    if(iconPause) iconPause.style.display = 'block';
    playBtn.setAttribute('aria-pressed','true');
    playBtn.setAttribute('aria-label','Pause');
  });
  audio.addEventListener('pause', ()=>{
    if(iconPlay) iconPlay.style.display = 'block';
    if(iconPause) iconPause.style.display = 'none';
    playBtn.setAttribute('aria-pressed','false');
    playBtn.setAttribute('aria-label','Play');
  });

  // Progress update & seeking (drag + keyboard)
  function updateProgressUI(pct){
    progressBar.style.width = (pct*100) + '%';
    progress.setAttribute('aria-valuenow', Math.round(pct*100));
  }

  audio.addEventListener('timeupdate', ()=>{
    // Do not override UI while user is dragging the progress handle
    if(seeking) return;
    const pct = (audio.currentTime / (audio.duration || 1));
    updateProgressUI(pct);
    current.textContent = formatTime(audio.currentTime);
  });
  audio.addEventListener('loadedmetadata', ()=>{
    durationEl.textContent = formatTime(audio.duration);
  });

  // Drag-to-seek: update UI on pointer move, commit on pointerup
  function seekToClientX(clientX){
    const rect = progress.getBoundingClientRect();
    const x = clientX - rect.left;
    const pct = Math.max(0, Math.min(1, x / rect.width));
    // update visual only — do not change audio.currentTime yet
    updateProgressUI(pct);
    return pct;
  }

  let seeking = false;
  let pendingPct = 0;

  progress.addEventListener('pointerdown', (e)=>{
    progress.setPointerCapture(e.pointerId);
    seeking = true;
    pendingPct = seekToClientX(e.clientX);
  });
  progress.addEventListener('pointermove', (e)=>{
    if(!seeking) return;
    pendingPct = seekToClientX(e.clientX);
  });
  progress.addEventListener('pointerup', (e)=>{
    if(!seeking) return;
    seeking = false; try{ progress.releasePointerCapture(e.pointerId); }catch(err){}
    // commit seek on release
    if(audio.duration && !isNaN(audio.duration)){
      audio.currentTime = pendingPct * audio.duration;
      // update time display immediately
      current.textContent = formatTime(audio.currentTime);
    }
  });
  progress.addEventListener('pointercancel', (e)=>{
    if(!seeking) return;
    seeking = false; try{ progress.releasePointerCapture(e.pointerId); }catch(err){}
    // canceled — restore UI to real time
    const pct = (audio.currentTime / (audio.duration || 1));
    updateProgressUI(pct);
  });

  // keyboard support
  progress.addEventListener('keydown', (e)=>{
    if(!audio.duration) return;
    if(e.key === 'ArrowLeft') audio.currentTime = Math.max(0, audio.currentTime - 5);
    else if(e.key === 'ArrowRight') audio.currentTime = Math.min(audio.duration, audio.currentTime + 5);
  });
}

// Auto-init UI on DOM ready
document.addEventListener('DOMContentLoaded', ()=>{
  // inline external SVGs so they inherit `currentColor` for fills
  inlineAllSVGIcons().finally(()=>{
    initAudioPlayer();
    // enable snowfall — adjust maxParticles for strength
    initSnow('.snow-canvas', {maxParticles: 140});
  });
});

// Inline external SVG <img class="svg-icon"> elements to allow CSS fill via currentColor
async function inlineAllSVGIcons(){
  const imgs = Array.from(document.querySelectorAll('img.svg-icon'));
  if(!imgs.length) return;
  const cache = new Map();
  await Promise.all(imgs.map(async (img)=>{
    const src = img.getAttribute('src');
    if(!src) return;
    try{
      let text = cache.get(src);
      if(!text){
        const res = await fetch(src);
        if(!res.ok) throw new Error('Failed to fetch SVG');
        text = await res.text();
        cache.set(src, text);
      }
      const doc = new DOMParser().parseFromString(text, 'image/svg+xml');
      const svg = doc.querySelector('svg');
      if(!svg) return;
      // preserve accessibility: add title from alt if present
      const alt = img.getAttribute('alt') || img.getAttribute('aria-label') || '';
      if(alt){
        let title = svg.querySelector('title');
        if(!title){ title = document.createElementNS('http://www.w3.org/2000/svg','title'); svg.prepend(title); }
        title.textContent = alt;
      }
      // copy classes and sizing
      svg.classList.add('svg-icon');
      svg.setAttribute('role','img');
      svg.removeAttribute('width'); svg.removeAttribute('height'); // allow CSS sizing
      // ensure viewBox exists (for responsiveness)
      if(!svg.getAttribute('viewBox')){
        const w = svg.getAttribute('width'); const h = svg.getAttribute('height');
        if(w && h) svg.setAttribute('viewBox', `0 0 ${w} ${h}`);
      }
      img.replaceWith(document.importNode(svg, true));
    }catch(e){ /* fail silently, keep img as-is */ }
  }));
}


// Snowfall implementation (lightweight canvas particle system)
function initSnow(selector, opts){
  const canvas = document.querySelector(selector);
  if(!canvas) return null;
  const ctx = canvas.getContext('2d');
  let width = 0, height = 0;
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  const options = Object.assign({maxParticles:120, speed:0.6, wind:0.25}, opts||{});

  let particles = [];
  function createParticles(count){
    const arr = [];
    for(let i=0;i<count;i++){
      arr.push({
        x: Math.random()*width,
        y: Math.random()*height,
        r: 0.8 + Math.random()*3.2,
        vx: (Math.random()-0.5)*options.wind,
        vy: 0.3 + Math.random()*options.speed,
        swing: Math.random()*Math.PI*2,
        swingSpeed: 0.002 + Math.random()*0.01,
        opacity: 0.45 + Math.random()*0.55
      });
    }
    return arr;
  }

  function resize(){
    width = Math.max(300, canvas.clientWidth);
    height = Math.max(200, canvas.clientHeight);
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    ctx.setTransform(dpr,0,0,dpr,0,0);
    const density = Math.round((options.maxParticles * width * height) / (800 * 600));
    particles = createParticles(Math.max(20, density));
  }

  let running = true;
  let rafId = null;
  function frame(){
    if(!running) return;
    ctx.clearRect(0,0,width,height);
    ctx.fillStyle = 'rgba(255,255,255,0.99)';
    for(const p of particles){
      p.x += p.vx + Math.sin(p.swing) * 0.4;
      p.y += p.vy;
      p.swing += p.swingSpeed;
      if(p.y > height + 10){ p.y = -10; p.x = Math.random()*width; }
      if(p.x < -30) p.x = width + 30;
      if(p.x > width + 30) p.x = -30;
      ctx.globalAlpha = p.opacity;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI*2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    rafId = requestAnimationFrame(frame);
  }

  function onVisibility(){
    running = document.visibilityState === 'visible';
    if(running){ if(!rafId) rafId = requestAnimationFrame(frame); }
    else { if(rafId) cancelAnimationFrame(rafId); rafId = null; }
  }

  window.addEventListener('resize', resize);
  document.addEventListener('visibilitychange', onVisibility);
  resize();
  rafId = requestAnimationFrame(frame);

  return {
    destroy(){ running = false; if(rafId) cancelAnimationFrame(rafId); window.removeEventListener('resize', resize); document.removeEventListener('visibilitychange', onVisibility); }
  };
}

// Decorative tilt effect for the main bio card. Simpler, hover-based, with robust cleanup.
function initTilt(selector, opts){
  const el = document.querySelector(selector);
  if(!el) return null;
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const canHover = window.matchMedia && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
  if(prefersReduced || !canHover) return null;
  const options = Object.assign({max:12, scale:1.02, ease:0.16}, opts||{});

  let rect = el.getBoundingClientRect();
  let targetX = 0, targetY = 0, currentX = 0, currentY = 0, rafId = null;

  function updateRect(){ rect = el.getBoundingClientRect(); }

  function calcTargets(clientX, clientY){
    const px = Math.max(0, Math.min(1, (clientX - rect.left) / rect.width));
    const py = Math.max(0, Math.min(1, (clientY - rect.top) / rect.height));
    // rotateY based on X, rotateX based on Y (invert for natural feel)
    targetY = (px - 0.5) * 2 * options.max;
    targetX = (0.5 - py) * 2 * options.max;
    el.style.setProperty('--tilt-x', Math.round(px*100) + '%');
    el.style.setProperty('--tilt-y', Math.round(py*100) + '%');
  }

  function onPointerEnter(e){
    if(e && e.pointerType === 'touch') return;
    updateRect();
    el.classList.add('is-tilting');
    calcTargets(e.clientX, e.clientY);
    startLoop();
  }
  function onPointerMove(e){
    if(e && e.pointerType === 'touch') return;
    calcTargets(e.clientX, e.clientY);
    if(!rafId) startLoop();
  }
  function onPointerLeave(){
    targetX = 0; targetY = 0;
    el.style.setProperty('--tilt-x','50%'); el.style.setProperty('--tilt-y','50%');
    if(!rafId) startLoop();
  }

  function startLoop(){
    if(rafId) return;
    function loop(){
      currentX += (targetX - currentX) * options.ease;
      currentY += (targetY - currentY) * options.ease;
      const scale = el.classList.contains('is-tilting') ? options.scale : 1;
      el.style.transform = `perspective(900px) rotateX(${currentX.toFixed(3)}deg) rotateY(${currentY.toFixed(3)}deg) scale(${scale})`;
      if(Math.abs(targetX - currentX) < 0.03 && Math.abs(targetY - currentY) < 0.03){
        // close to target
        cancelAnimationFrame(rafId); rafId = null;
        if(targetX === 0 && targetY === 0){ el.style.transform = ''; el.classList.remove('is-tilting'); }
        return;
      }
      rafId = requestAnimationFrame(loop);
    }
    rafId = requestAnimationFrame(loop);
  }

  // Named handlers so removal works predictably
  el.addEventListener('pointerenter', onPointerEnter);
  el.addEventListener('pointermove', onPointerMove);
  el.addEventListener('pointerleave', onPointerLeave);
  // keep rect updated on resize
  const ro = new ResizeObserver(updateRect); ro.observe(el);

  return {
    destroy(){
      el.removeEventListener('pointerenter', onPointerEnter);
      el.removeEventListener('pointermove', onPointerMove);
      el.removeEventListener('pointerleave', onPointerLeave);
      ro.disconnect();
      if(rafId) cancelAnimationFrame(rafId);
    }
  };
}

let entranceStarted = false;

function initEntrance(){
  if(entranceStarted) return; entranceStarted = true;
  const prefersReduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement;
  const elements = [];
  const pushIf = (sel)=>{ const el = document.querySelector(sel); if(el) elements.push(el); };

  // Ordered sequence for pleasant reveal
  pushIf('.bio-card');
  pushIf('.banner');
  pushIf('.profile-row');
  pushIf('.links');
  pushIf('.audio-player');
  pushIf('.placeholder-status');
  // GIF cards in document order
  document.querySelectorAll('.gif-card').forEach(el => elements.push(el));
  pushIf('.snow-canvas');
  pushIf('.bg-placeholder');

  if(prefersReduced){ root.classList.add('is-ready'); return; }

  // base delay and stagger (slower + smoother)
  const base = 120; const step = 110;
  elements.forEach((el, i)=>{
    if(!el) return;
    el.classList.add('preload');
    const delay = base + i * step;
    el.style.setProperty('--delay', `${delay}ms`);
  });

  // small delay to allow initial paint, then trigger reveal
  requestAnimationFrame(()=> setTimeout(()=> {
    root.classList.add('is-ready');
    // After elements animate in, remove preload classes to let interactive transforms (tilt) apply cleanly.
    const cleanupBase = 700; // ms after element's own delay
    elements.forEach((el, i)=>{
      const delay = base + i*step;
      setTimeout(()=> { el.classList.remove('preload'); el.style.removeProperty('--delay'); }, delay + cleanupBase);
    });
    // Initialize tilt after bio-card reveal (ensure respects reduced-motion)
    if(!window.matchMedia || !window.matchMedia('(prefers-reduced-motion: reduce)').matches){
      const bioDelay = base + 0*step;
      setTimeout(()=> { if(typeof initTilt === 'function') initTilt('.bio-card', {max:9, scale:1.02, ease:0.16}); }, bioDelay + cleanupBase + 40);
    }
  }, 60));
}

// Run entrance early on DOMContentLoaded
document.addEventListener('DOMContentLoaded', ()=> initEntrance());
// Also attempt to start entrance immediately (script is loaded at end of body). Guard prevents double-run.
initEntrance();

// Lanyard integration — fetch presence and render into .placeholder-status
(function(){
  const LANYARD_BASE = 'https://api.lanyard.rest/v1/users/';
  const USER_ID = '1246499612144046221';
  let elapsedIntervals = {};

  function formatElapsedSeconds(s){
    if(!isFinite(s) || s < 0) return '0:00';
    const h = Math.floor(s/3600);
    const m = Math.floor((s%3600)/60);
    const sec = Math.floor(s%60);
    if(h>0) return `${h}:${m.toString().padStart(2,'0')}:${sec.toString().padStart(2,'0')}`;
    return `${m}:${sec.toString().padStart(2,'0')}`;
  }

  function startElapsedUpdater(key, startTimestamp, el){
    stopElapsedUpdater(key);
    function tick(){
      const now = Date.now();
      const elapsedSec = Math.max(0, Math.floor((now - startTimestamp)/1000));
      const span = el.querySelector('.elapsed');
      if(span) span.textContent = formatElapsedSeconds(elapsedSec);
    }
    tick();
    elapsedIntervals[key] = setInterval(tick, 1000);
  }
  function stopElapsedUpdater(key){ if(elapsedIntervals[key]){ clearInterval(elapsedIntervals[key]); delete elapsedIntervals[key]; } }

  async function fetchLanyardAndRender(){
    const card = document.querySelector('.placeholder-status');
    if(!card) return;

    // enter loading state — hide old placeholders immediately
    card.classList.add('loading');
    const nameEl0 = card.querySelector('.status-meta .name'); if(nameEl0) nameEl0.textContent = '';
    const statusEl0 = card.querySelector('.status-meta .status'); if(statusEl0) statusEl0.textContent = '';
    const actions0 = card.querySelector('.actions'); if(actions0) actions0.innerHTML = '<div class="loading-dots" aria-hidden="true"><span></span><span></span><span></span></div>';

    try{
      const res = await fetch(LANYARD_BASE + USER_ID);
      if(!res.ok) throw new Error('Bad response');
      const payload = await res.json();
      const d = payload.data || {};
      // user info
      const user = d.discord_user || {};
      const username = user.username || 'Unknown';
      const discr = user.discriminator || '0000';
      const avatarUrl = user.id && user.avatar ? `https://cdn.discordapp.com/avatars/${user.id}/${user.avatar}.png?size=256` : 'Files/avatar.jpg';
      // update avatar
      const smallAvatar = card.querySelector('.small-avatar');
      if(smallAvatar){ smallAvatar.innerHTML = `<img src="${avatarUrl}" alt="${username}" draggable="false"/>`; }
      // update name — display as @username (no discriminator)
      const nameEl = card.querySelector('.status-meta .name');
      if(nameEl){
        const display = username.startsWith('@') ? username : '@' + username;
        nameEl.textContent = display;
      }
      // presence
      const statusRow = card.querySelector('.status-row');
      const statusTextEl = card.querySelector('.status-meta .status');
      const discordStatus = d.discord_status || 'offline';
      // set presence class
      if(statusRow){ statusRow.classList.remove('presence-online','presence-idle','presence-dnd','presence-offline'); statusRow.classList.add('presence-' + discordStatus); }

      // pick activity to show (prefer non-custom activities)
      let activity = null;
      if(Array.isArray(d.activities) && d.activities.length){
        activity = d.activities.find(a=> a.name !== 'Custom Status') || d.activities[0];
      }

      if(activity && activity.name === 'Custom Status'){
        // If the only activity is a 'Custom Status' we treat it as no activity
        if(statusTextEl) statusTextEl.textContent = 'Нет активности';
        stopElapsedUpdater(USER_ID);
      } else if(activity){
        // Compose activity string (don't show raw discord status prefix)
        let activityText = activity.name || '';
        if(activity.details) activityText += ` — ${activity.details}`;
        if(activity.state && activity.name !== 'Spotify') activityText += ` (${activity.state})`;
        // update status text and elapsed if present (no leading 'Dnd' prefix)
        if(statusTextEl) {
          statusTextEl.innerHTML = `<span class="activity">${activityText}</span> ${activity.timestamps && activity.timestamps.start ? '— <span class="elapsed">0:00</span>' : ''}`;
        }
        // handle elapsed timer
        if(activity.timestamps && activity.timestamps.start){
          const startMs = activity.timestamps.start;
          startElapsedUpdater(USER_ID, startMs, card);
        } else {
          stopElapsedUpdater(USER_ID);
        }
      } else {
        // If no activity, show simple presence ('Online', 'Offline', etc.)
        const humanStatus = discordStatus.charAt(0).toUpperCase()+discordStatus.slice(1);
        if(statusTextEl) statusTextEl.textContent = humanStatus;
        stopElapsedUpdater(USER_ID);
      }

      // actions — removed (card itself links to profile)
      const actions = card.querySelector('.actions');
      if(actions){ actions.innerHTML = ''; }

      // remove loading placeholder
      card.classList.remove('loading');

    }catch(err){
      console.warn('Unable to fetch Lanyard data', err);
      // show graceful fallback
      if(actions0) actions0.innerHTML = '';
      if(statusEl0) statusEl0.textContent = 'Offline';
      if(card) card.classList.remove('loading');
    }
  }

  // initial fetch and periodic polling
  document.addEventListener('DOMContentLoaded', ()=>{ fetchLanyardAndRender(); setInterval(fetchLanyardAndRender, 30000); });
})();

// Export helpers
window.bioTemplate = {applyData, data, applyDataNow: ()=>applyData(data), initAudioPlayer, initSnow};
