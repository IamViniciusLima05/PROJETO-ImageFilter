/* ImageFilter — ajustes por matriz de cor em JavaScript puro (funciona em qualquer navegador) */

const $ = (s) => document.querySelector(s);
const $$ = (s) => [...document.querySelectorAll(s)];

const AJUSTES = [
  ['brilho', 'Brilho', -100, 100, 0], ['contraste', 'Contraste', -100, 100, 0], ['saturacao', 'Saturação', -100, 100, 0],
  ['temperatura', 'Temperatura', -100, 100, 0], ['matiz', 'Matiz', -180, 180, 0], ['sepia', 'Sépia', 0, 100, 0],
  ['pb', 'Preto e branco', 0, 100, 0], ['vinheta', 'Vinheta', 0, 100, 0], ['granulado', 'Granulado', 0, 100, 0],
  ['desfoque', 'Desfoque', 0, 10, 0], ['inverter', 'Inverter cores', 0, 100, 0]
];
const ZERO = Object.fromEntries(AJUSTES.map(([k, , , , v]) => [k, v]));
const PRESETS = [
  ['Original', {}], ['Vintage', { sepia: 45, contraste: -10, vinheta: 45, granulado: 25, temperatura: 20, saturacao: -15 }],
  ['Noir', { pb: 100, contraste: 45, vinheta: 50, brilho: -8 }], ['Verão', { temperatura: 40, saturacao: 30, brilho: 8, contraste: 10 }],
  ['Inverno', { temperatura: -45, saturacao: -20, brilho: 10 }], ['Dramático', { contraste: 55, saturacao: -25, vinheta: 60, brilho: -10 }],
  ['Suave', { contraste: -25, brilho: 12, saturacao: -10 }], ['Pop', { saturacao: 70, contraste: 25, matiz: -8 }]
];
let aj = { ...ZERO }, presetAtivo = 'Original';
let base = null;          // canvas com a imagem original (já girada/espelhada) em tamanho real
let previa = null;        // versão reduzida para editar com fluidez
let nomeArquivo = 'imagem';

/* ---------- Imagem de exemplo desenhada no canvas ---------- */
function exemplo() {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 800; const x = c.getContext('2d');
  let g = x.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#2b5fa8'); g.addColorStop(0.55, '#f3a65c'); g.addColorStop(1, '#ffd89b');
  x.fillStyle = g; x.fillRect(0, 0, 1200, 480);
  x.fillStyle = '#fff3c4'; x.beginPath(); x.arc(1010, 170, 62, 0, Math.PI * 2); x.fill();
  const montanha = (cor, pts) => { x.fillStyle = cor; x.beginPath(); x.moveTo(0, 480); pts.forEach(([a, b]) => x.lineTo(a, b)); x.lineTo(1200, 480); x.fill(); };
  montanha('#7a5a8c', [[0, 330], [180, 220], [340, 340], [520, 200], [700, 330], [900, 240], [1200, 360]]);
  montanha('#4a3a66', [[0, 400], [220, 300], [420, 410], [640, 290], [860, 420], [1050, 330], [1200, 410]]);
  g = x.createLinearGradient(0, 480, 0, 800); g.addColorStop(0, '#e9a36a'); g.addColorStop(0.3, '#3d5f8c'); g.addColorStop(1, '#1d2f4d');
  x.fillStyle = g; x.fillRect(0, 480, 1200, 320);
  x.globalAlpha = 0.5; x.fillStyle = '#fff3c4'; for (let i = 0; i < 14; i++) x.fillRect(950 + Math.sin(i) * 30, 500 + i * 16, 120 - i * 6, 4); x.globalAlpha = 1;
  x.fillStyle = '#16241a'; x.fillRect(0, 700, 1200, 100);
  for (let i = 0; i < 26; i++) { const tx = i * 48 + (i % 3) * 7, h = 120 + (i * 37 % 90); x.beginPath(); x.moveTo(tx, 720); x.lineTo(tx + 22, 720 - h); x.lineTo(tx + 44, 720); x.fill(); }
  return c;
}

/* ---------- Processamento ---------- */
function matrizCor(a) {
  // começa na identidade; cada ajuste é uma matriz 3×3 multiplicada em sequência
  let m = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const mul = (b) => { const r = []; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) r.push(b[i * 3] * m[j] + b[i * 3 + 1] * m[3 + j] + b[i * 3 + 2] * m[6 + j]); m = r; };
  const s = 1 + a.saturacao / 100, lr = 0.2126, lg = 0.7152, lb = 0.0722;
  mul([lr + (1 - lr) * s, lg - lg * s, lb - lb * s, lr - lr * s, lg + (1 - lg) * s, lb - lb * s, lr - lr * s, lg - lg * s, lb + (1 - lb) * s]);
  if (a.matiz) {
    const h = a.matiz * Math.PI / 180, c = Math.cos(h), sn = Math.sin(h);
    mul([0.213 + c * 0.787 - sn * 0.213, 0.715 - c * 0.715 - sn * 0.715, 0.072 - c * 0.072 + sn * 0.928,
      0.213 - c * 0.213 + sn * 0.143, 0.715 + c * 0.285 + sn * 0.140, 0.072 - c * 0.072 - sn * 0.283,
      0.213 - c * 0.213 - sn * 0.787, 0.715 - c * 0.715 + sn * 0.715, 0.072 + c * 0.928 + sn * 0.072]);
  }
  if (a.sepia) { const t = a.sepia / 100; mul([1 - 0.607 * t, 0.769 * t, 0.189 * t, 0.349 * t, 1 - 0.314 * t, 0.168 * t, 0.272 * t, 0.534 * t, 1 - 0.869 * t]); }
  if (a.pb) { const t = a.pb / 100; mul([1 - t + t * lr, t * lg, t * lb, t * lr, 1 - t + t * lg, t * lb, t * lr, t * lg, 1 - t + t * lb]); }
  return m;
}
function processar(src, a) {
  const w = src.width, h = src.height, out = document.createElement('canvas'); out.width = w; out.height = h;
  const x = out.getContext('2d', { willReadFrequently: true });
  if (a.desfoque && 'filter' in x) { x.filter = `blur(${a.desfoque * Math.max(w, h) / 1200}px)`; }
  x.drawImage(src, 0, 0); x.filter = 'none';
  const img = x.getImageData(0, 0, w, h), d = img.data, m = matrizCor(a);
  const br = a.brilho * 1.28, ct = (100 + a.contraste) / 100, ctF = ct * ct, temp = a.temperatura * 0.4, inv = a.inverter / 100;
  const vin = a.vinheta / 100, gr = a.granulado * 0.6, cx = w / 2, cy = h / 2, rmax = Math.hypot(cx, cy);
  for (let i = 0, p = 0; i < d.length; i += 4, p++) {
    let r = d[i], g = d[i + 1], b = d[i + 2];
    const nr = m[0] * r + m[1] * g + m[2] * b, ng = m[3] * r + m[4] * g + m[5] * b, nb = m[6] * r + m[7] * g + m[8] * b;
    r = (nr - 128) * ctF + 128 + br + temp; g = (ng - 128) * ctF + 128 + br; b = (nb - 128) * ctF + 128 + br - temp;
    if (inv) { r += (255 - 2 * r) * inv; g += (255 - 2 * g) * inv; b += (255 - 2 * b) * inv; }
    if (vin) { const px = p % w, py = (p / w) | 0, dist = Math.hypot(px - cx, py - cy) / rmax, f = 1 - vin * Math.max(0, dist - 0.35) * 1.4; r *= f; g *= f; b *= f; }
    if (gr) { const n = (Math.random() - 0.5) * gr; r += n; g += n; b += n; }
    d[i] = r; d[i + 1] = g; d[i + 2] = b;
  }
  x.putImageData(img, 0, 0);
  return out;
}
function reduzir(src, max) {
  const k = Math.min(1, max / Math.max(src.width, src.height));
  const c = document.createElement('canvas'); c.width = Math.round(src.width * k); c.height = Math.round(src.height * k);
  c.getContext('2d').drawImage(src, 0, 0, c.width, c.height); return c;
}

/* ---------- Tela ---------- */
const tela = $('#tela'), orig = $('#original');
let agendado = false;
function render() {
  if (agendado) return; agendado = true;
  requestAnimationFrame(() => {
    agendado = false; if (!previa) return;
    const r = processar(previa, aj);
    tela.width = r.width; tela.height = r.height; tela.getContext('2d').drawImage(r, 0, 0);
    posicionarComparacao();
  });
  $$('.ajuste').forEach((el) => { const k = el.dataset.k; el.querySelector('input').value = aj[k]; el.querySelector('output').textContent = (aj[k] > 0 && k !== 'pb' && k !== 'sepia' && k !== 'vinheta' && k !== 'granulado' && k !== 'desfoque' && k !== 'inverter' ? '+' : '') + aj[k]; el.classList.toggle('mudou', aj[k] !== ZERO[k]); });
  $$('.preset').forEach((b) => b.setAttribute('aria-pressed', b.dataset.nome === presetAtivo));
}
function carregarBase(c) {
  base = c; previa = reduzir(base, 1400);
  orig.width = previa.width; orig.height = previa.height; orig.getContext('2d').drawImage(previa, 0, 0);
  $('#info').textContent = `${base.width} × ${base.height} px · ${nomeArquivo}`;
  miniaturas(); render();
}
function miniaturas() {
  const mini = reduzir(previa, 140);
  $('#presets').innerHTML = PRESETS.map(([n]) => `<button class="preset" data-nome="${n}" aria-pressed="${n === presetAtivo}"><canvas width="1" height="1"></canvas>${n}</button>`).join('');
  $$('.preset').forEach((b, i) => { const r = processar(mini, { ...ZERO, ...PRESETS[i][1] }); const c = b.querySelector('canvas'); const lado = Math.min(r.width, r.height); c.width = c.height = 120; c.getContext('2d').drawImage(r, (r.width - lado) / 2, (r.height - lado) / 2, lado, lado, 0, 0, 120, 120); });
}

/* ---------- Comparar antes/depois ---------- */
let corte = 50;
function posicionarComparacao() {
  const comp = $('#comparar'); if (!comp.classList.contains('comparando')) return;
  const rc = comp.getBoundingClientRect(), rt = tela.getBoundingClientRect();
  const antes = $('#antes'); Object.assign(antes.style, { left: rt.left - rc.left + 'px', top: rt.top - rc.top + 'px', height: rt.height + 'px', width: rt.width * corte / 100 + 'px' });
  orig.style.width = rt.width + 'px'; orig.style.height = rt.height + 'px';
  Object.assign($('#divisor').style, { left: rt.left - rc.left + rt.width * corte / 100 - 1 + 'px', top: rt.top - rc.top + 'px', bottom: 'auto', height: rt.height + 'px' });
  $('#divisor').setAttribute('aria-valuenow', Math.round(corte));
}
$('#modo-comp').addEventListener('change', (e) => { $('#comparar').classList.toggle('comparando', e.target.checked); posicionarComparacao(); });
let movendo = false;
const moverCorte = (e) => { const rt = tela.getBoundingClientRect(); corte = Math.max(0, Math.min(100, ((e.clientX - rt.left) / rt.width) * 100)); posicionarComparacao(); };
$('#divisor').addEventListener('pointerdown', (e) => { movendo = true; $('#divisor').setPointerCapture(e.pointerId); });
$('#divisor').addEventListener('pointermove', (e) => { if (movendo) moverCorte(e); });
$('#divisor').addEventListener('pointerup', () => { movendo = false; });
$('#comparar').addEventListener('click', (e) => { if ($('#comparar').classList.contains('comparando') && e.target !== $('#divisor')) moverCorte(e); });
$('#divisor').addEventListener('keydown', (e) => { const d = { ArrowLeft: -5, ArrowRight: 5 }[e.key]; if (d) { corte = Math.max(0, Math.min(100, corte + d)); posicionarComparacao(); } });
addEventListener('resize', posicionarComparacao);

/* ---------- Controles ---------- */
$('#ajustes').innerHTML = AJUSTES.map(([k, n, min, max]) => `<div class="ajuste" data-k="${k}"><label for="aj-${k}">${n}</label><output title="Duplo clique zera">0</output><input type="range" id="aj-${k}" min="${min}" max="${max}" step="1"></div>`).join('');
$('#ajustes').addEventListener('input', (e) => { const el = e.target.closest('.ajuste'); if (!el) return; aj[el.dataset.k] = +e.target.value; presetAtivo = null; render(); });
$('#ajustes').addEventListener('dblclick', (e) => { const el = e.target.closest('.ajuste'); if (!el) return; aj[el.dataset.k] = ZERO[el.dataset.k]; render(); });
$('#presets').addEventListener('click', (e) => { const b = e.target.closest('.preset'); if (!b) return; presetAtivo = b.dataset.nome; aj = { ...ZERO, ...PRESETS.find(([n]) => n === presetAtivo)[1] }; render(); });
$('#resetar').addEventListener('click', () => { aj = { ...ZERO }; presetAtivo = 'Original'; render(); });
function transformar(fn) {
  const c = document.createElement('canvas'), x = c.getContext('2d'); fn(c, x); carregarBase(c);
}
$('#girar-d').addEventListener('click', () => transformar((c, x) => { c.width = base.height; c.height = base.width; x.translate(c.width, 0); x.rotate(Math.PI / 2); x.drawImage(base, 0, 0); }));
$('#girar-e').addEventListener('click', () => transformar((c, x) => { c.width = base.height; c.height = base.width; x.translate(0, c.height); x.rotate(-Math.PI / 2); x.drawImage(base, 0, 0); }));
$('#espelhar').addEventListener('click', () => transformar((c, x) => { c.width = base.width; c.height = base.height; x.translate(c.width, 0); x.scale(-1, 1); x.drawImage(base, 0, 0); }));
$('#qualidade').addEventListener('input', (e) => { $('#qual-v').textContent = e.target.value + '%'; });

/* ---------- Abrir e baixar ---------- */
function abrirArquivo(f) {
  if (!f || !f.type.startsWith('image/')) return toast('Escolha um arquivo de imagem');
  const url = URL.createObjectURL(f), img = new Image();
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = img.naturalWidth; c.height = img.naturalHeight; c.getContext('2d').drawImage(img, 0, 0);
    URL.revokeObjectURL(url); nomeArquivo = f.name.replace(/\.[^.]+$/, ''); carregarBase(c); toast('Imagem aberta');
  };
  img.onerror = () => toast('Não foi possível abrir essa imagem');
  img.src = url;
}
$('#arquivo').addEventListener('change', (e) => abrirArquivo(e.target.files[0]));
const palco = $('#palco');
['dragenter', 'dragover'].forEach((t) => palco.addEventListener(t, (e) => { e.preventDefault(); palco.classList.add('arrastando'); }));
['dragleave', 'drop'].forEach((t) => palco.addEventListener(t, (e) => { e.preventDefault(); palco.classList.remove('arrastando'); }));
palco.addEventListener('drop', (e) => abrirArquivo(e.dataTransfer.files[0]));
addEventListener('paste', (e) => { const f = [...(e.clipboardData?.files || [])].find((x) => x.type.startsWith('image/')); if (f) abrirArquivo(f); });
$('#baixar').addEventListener('click', () => {
  toast('Processando em tamanho real…');
  setTimeout(() => {
    const r = processar(reduzir(base, 4096), aj), tipo = $('#formato').value, ext = { 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' }[tipo];
    r.toBlob((blob) => {
      if (!blob) return toast('Não foi possível gerar o arquivo');
      const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `${nomeArquivo}-${(presetAtivo || 'editada').toLowerCase()}.${ext}`; a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 2000); toast(`Baixado (${(blob.size / 1024).toFixed(0)} KB)`);
    }, tipo, +$('#qualidade').value / 100);
  }, 30);
});

let toastT;
function toast(msg) { const t = $('#toast'); t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => { t.hidden = true; }, 2400); }
nomeArquivo = 'paisagem-exemplo'; carregarBase(exemplo());
