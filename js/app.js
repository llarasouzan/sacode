import { LIMITS, SCENE_IDS, decodeCard, encodeCard } from './card.js';
import { MusicBox, SONGS } from './music.js';

const $ = (id) => document.getElementById(id);
const DRAFT = 'sacode:rascunho';
const { Toast, Offcanvas } = window.bootstrap;
const NAMES = {
  vila: ['Vila', 'linear-gradient(#0b1c4d, #3f6fb5 62%, #f3f7ff 63%)'],
  floresta: ['Floresta', 'linear-gradient(#062a3a, #2f8f8c 62%, #e9f4fb 63%)'],
  praia: ['Praia', 'linear-gradient(#2f7fc0, #ffb27a 50%, #1fa7b8 51%, #1fa7b8 66%, #f3cf8e 67%)'],
};

function toast(message) {
  $('toast').querySelector('.toast-body').textContent = message;
  Toast.getOrCreateInstance($('toast'), { delay: 3500 }).show();
}

const linkText = location.hash.slice(1);
const received = decodeCard(linkText, SONGS.length);
let previewing = false;

function draft() {
  try { return decodeCard(localStorage.getItem(DRAFT), SONGS.length); } catch { return null; }
}
const card = received ?? draft() ?? { to: '', from: '', message: 'Que o seu Natal seja leve como neve e barulhento como a família.', scene: 'vila', song: 0 };

/* ---------- Globo ---------- */

let globe = null;
try {
  const { Globe } = await import('./globe.js');
  globe = new Globe($('canvas'));
  globe.setScene(card.scene);
} catch (error) {
  console.error(error);
  $('fallback').hidden = false;
  $('canvas').hidden = true;
}

const plaqueText = () => (card.to ? `Para ${card.to}` : 'Feliz Natal');
const drawPlaque = () => globe?.setPlaque(plaqueText());
drawPlaque();
document.fonts.load('40px "Bagel Fat One"').then(drawPlaque, () => {});

const music = new MusicBox();
function renderMusic() {
  $('btnWind').setAttribute('aria-pressed', music.playing);
  $('btnWind').querySelector('span').textContent = music.playing ? 'Parar música' : 'Dar corda';
}
music.onStop = renderMusic;
async function wind() {
  try { await music.wind(SONGS[card.song]); } catch { toast('O navegador bloqueou o som. Tente de novo.'); }
  renderMusic();
}
$('btnWind').addEventListener('click', () => (music.playing ? music.stop() : wind()));
(function turnKey() { if (globe) globe.keySpeed = music.speed; requestAnimationFrame(turnKey); })();

/* ---------- Sacudir e girar ---------- */

let motionAsked = false;
$('btnShake').addEventListener('click', () => {
  globe?.shake(1);
  if (!motionAsked) {
    motionAsked = true;
    // O iPhone só libera o sensor de movimento depois de um toque.
    if (typeof DeviceMotionEvent !== 'undefined') DeviceMotionEvent.requestPermission?.().catch(() => {});
  }
});

let lastMotion = 0;
addEventListener('devicemotion', ({ acceleration: a }) => {
  if (!a || a.x === null) return;
  const now = performance.now();
  if (Math.hypot(a.x, a.y, a.z) > 13 && now - lastMotion > 350) { lastMotion = now; globe?.shake(0.7); }
});

const canvas = $('canvas');
let drag = null;
canvas.addEventListener('pointerdown', (e) => {
  if (globe?.wrapped) { openGift(); return; }
  drag = { x: e.clientX, direction: 0, t: e.timeStamp };
  canvas.setPointerCapture(e.pointerId);
});
canvas.addEventListener('pointermove', (e) => {
  if (!drag || !globe) return;
  const dx = e.clientX - drag.x;
  const speed = dx / Math.max(4, e.timeStamp - drag.t);
  globe.turn(dx * 0.007);
  // Vai e vem rápido conta como sacudida.
  const direction = Math.sign(dx);
  if (direction && direction !== drag.direction && Math.abs(speed) > 0.7) globe.shake(0.35);
  drag = { x: e.clientX, direction: direction || drag.direction, t: e.timeStamp };
});
for (const type of ['pointerup', 'pointercancel']) canvas.addEventListener(type, () => { drag = null; });
canvas.addEventListener('keydown', (e) => {
  const turn = { ArrowLeft: -0.25, ArrowRight: 0.25 }[e.key];
  if (turn) { e.preventDefault(); globe?.turn(turn); }
  if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); if (globe?.wrapped) openGift(); else globe?.shake(1); }
});

/* ---------- Foto ---------- */

$('btnPhoto').addEventListener('click', async () => {
  const blob = await globe?.photo();
  if (!blob) return toast('Não foi possível tirar a foto.');
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = 'meu-globo.png';
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 10000);
  toast('Foto salva: meu-globo.png');
});

/* ---------- Receber ---------- */

function showWrapped() {
  music.stop();
  document.body.classList.add('gift', 'wrapped');
  $('title').textContent = card.to ? `${card.to}, chegou para você` : 'Chegou para você';
  $('lead').textContent = card.from ? `${card.from} mandou um presente. Ligue o som antes de abrir.` : 'Tem um presente aqui. Ligue o som antes de abrir.';
  $('letterText').textContent = card.message;
  $('letterFrom').textContent = card.from ? `Com carinho, ${card.from}` : '';
  $('letter').hidden = !card.message && !card.from;
  $('btnMine').hidden = false;
  $('btnMine').textContent = previewing ? 'Voltar a editar' : 'Fazer o meu globo';
  $('unwrap').hidden = false;
  globe?.wrap();
}

let opening = false;
async function openGift() {
  if (opening) return;
  opening = true;
  $('unwrap').hidden = true;
  wind();
  await globe?.open();
  document.body.classList.remove('wrapped');
  $('title').textContent = 'Feliz Natal!';
  canvas.focus({ preventScroll: true });
  opening = false;
}
$('btnOpen').addEventListener('click', openGift);

$('btnMine').addEventListener('click', (e) => {
  if (!previewing) return;
  e.preventDefault();
  previewing = false;
  music.stop();
  document.body.classList.remove('gift', 'wrapped');
  $('title').textContent = 'Sacode!';
  $('lead').textContent = introText;
  $('letter').hidden = $('btnMine').hidden = true;
});
const introText = $('lead').textContent;

/* ---------- Montar ---------- */

$('scenes').innerHTML = SCENE_IDS.map((id) => `<div>
  <input class="visually-hidden" type="radio" name="scene" id="scene-${id}" value="${id}">
  <label for="scene-${id}"><span class="swatch" style="background:${NAMES[id][1]}"></span>${NAMES[id][0]}</label></div>`).join('');
$('song').innerHTML = SONGS.map((s, i) => `<option value="${i}">${s.name}</option>`).join('');

$(`scene-${card.scene}`).checked = true;
$('song').value = card.song;
for (const key of ['to', 'from', 'message']) $(key).value = card[key];
const renderCount = () => { $('count').textContent = `${$('message').value.length}/${LIMITS.message}`; };
renderCount();

function saveDraft() {
  try { localStorage.setItem(DRAFT, encodeCard(card)); } catch { /* armazenamento bloqueado */ }
}
$('form').addEventListener('input', (e) => {
  if (e.target.name === 'scene') { card.scene = e.target.value; globe?.setScene(card.scene); globe?.shake(0.6); }
  else if (e.target.id === 'song') { card.song = Number(e.target.value); wind(); }
  else card[e.target.id] = e.target.value;
  if (e.target.id === 'to') { card.to = card.to.trim(); drawPlaque(); }
  renderCount();
  saveDraft();
});

$('form').addEventListener('submit', async (e) => {
  e.preventDefault();
  const url = new URL(location.href);
  url.search = '';
  url.hash = encodeCard(card);
  try {
    await navigator.clipboard.writeText(url.href);
    toast('Presente embrulhado. O link já está copiado, é só colar na conversa.');
  } catch {
    window.prompt('Copie o link do presente:', url.href);
  }
});

$('btnPreview').addEventListener('click', () => {
  Offcanvas.getInstance($('composer'))?.hide();
  previewing = true;
  showWrapped();
});

addEventListener('hashchange', () => location.reload());

if (received) showWrapped();
else {
  if (linkText) toast('Esse link de presente está incompleto. Peça para enviarem de novo.');
  globe?.shake(0.8);
}
