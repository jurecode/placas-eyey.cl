/* La plantilla de Seguridad Pública de Puerto Montt.
 *
 * Es un apartado suelto: arma la imagen y la descarga, no publica en ninguna
 * red. Cada descarga queda en el historial (api/seguridad.php), con sus
 * fotos, para volver a abrirla desde cualquier equipo.
 *
 * Las medidas son las del arte original, de 1080 x 1350. */

import { dibujarFoto } from './placa.js';

export const ANCHO = 1080, ALTO = 1350;

const FINA = '500 {px}px "Barlow"', GRUESA = '900 {px}px "Barlow"';
const T = {
  x: 132, maxAncho: 830,      // el titular: dónde empieza y hasta dónde llega
  base: 1191,                 // la línea de apoyo del último renglón
  px: 70, renglon: 85.2 / 70, // el cuerpo, y la distancia entre renglones
  inter: -0.033,              // el espaciado del arte, medido sobre él
  mayuscula: 0.7,             // alto de las mayúsculas de Barlow
  alto: 520,                  // hasta cuánto puede crecer antes de achicarse
  arriba: 12, abajo: 15,      // el aire del recuadro
  alMargen: 8, adentro: 14, derecha: 11, separa: 11,
};
const AMARILLO = '#F8E34E', TINTA = '#26388D', AZUL = '#0233DF';

/* Dónde va cada foto. Se encuadran hasta donde se ven, que es donde empieza
   el titular (VISTA); de ahí al azul liso (HASTA) siguen reflejadas. Si el
   encuadre llegara hasta el azul, las caras quedarían detrás del texto. */
const VISTA = 915, HASTA = 1100, CORTE = 526, MITAD = 547, FILETE = 2;
export const DISENOS = {
  1: [[0, 0, ANCHO, VISTA]],
  2: [[0, 0, ANCHO / 2 - 1, VISTA], [ANCHO / 2 + 1, 0, ANCHO / 2 - 1, VISTA]],
  3: [[0, 0, ANCHO, CORTE],
      [0, CORTE + FILETE, MITAD, VISTA - CORTE - FILETE],
      [MITAD + FILETE, CORTE + FILETE, ANCHO - MITAD - FILETE, VISTA - CORTE - FILETE]],
  // dos horizontales, una arriba de la otra
  4: [[0, 0, ANCHO, 456], [0, 456 + FILETE, ANCHO, VISTA - 456 - FILETE]],
};

/* ------------------------------------------------------------------ */
/* el dibujo                                                           */
/* ------------------------------------------------------------------ */

/* Las palabras de cada renglón escrito, con su marca. La marca sigue de un
   renglón al otro, para poder resaltar una frase partida en dos. */
function enPalabras(texto){
  let marcado = false;
  return String(texto).toUpperCase().split('\n').map((renglon) => {
    const palabras = [];
    let p = null;
    for(const c of renglon){
      if(c === '*'){ marcado = !marcado; continue; }
      if(/\s/.test(c)){ p = null; continue; }
      if(!p) palabras.push(p = { t: '', marcado });
      p.t += c;
    }
    return palabras;
  });
}

function acomodar(ctx, palabras, px){
  const inter = T.inter * px, u = px / T.px;
  const medir = (t, marcado) => {
    ctx.font = (marcado ? GRUESA : FINA).replace('{px}', px);
    ctx.letterSpacing = inter + 'px';
    return ctx.measureText(t).width;
  };
  let x = 0;
  const puestas = palabras.map((p, i) => {
    const antes = palabras[i - 1];
    if(antes){
      if(antes.marcado === p.marcado) x += medir(' ', p.marcado);
      else x += (p.marcado ? T.separa + T.adentro : T.derecha + T.separa) * u;
    }
    const puesta = { ...p, x, ancho: medir(p.t, p.marcado) };
    x += puesta.ancho;
    return puesta;
  });
  return { puestas, ancho: x };
}

function repartir(ctx, texto, px){
  const lineas = [];
  for(const palabras of enPalabras(texto)){
    let linea = [];
    for(const p of palabras){
      if(linea.length && acomodar(ctx, [...linea, p], px).ancho > T.maxAncho){
        lineas.push(linea);
        linea = [];
      }
      linea.push(p);
    }
    lineas.push(linea);
  }
  // los renglones vacíos del final no empujan el titular hacia arriba
  while(lineas.length && !lineas.at(-1).length) lineas.pop();
  return lineas;
}

function dibujarTitular(ctx, texto){
  let px = T.px, lineas;
  for(;;){
    lineas = repartir(ctx, texto, px);
    const ancho = Math.max(0, ...lineas.map((l) => acomodar(ctx, l, px).ancho));
    if((lineas.length * px * T.renglon <= T.alto && ancho <= T.maxAncho) || px <= 30) break;
    px -= 2;
  }
  const u = px / T.px, salto = px * T.renglon;
  const renglones = lineas.map((l, i) => ({
    base: T.base - (lineas.length - 1 - i) * salto, ...acomodar(ctx, l, px),
  }));

  // un recuadro por cada tramo resaltado
  const cajas = [];
  renglones.forEach((r, n) => {
    for(let i = 0; i < r.puestas.length; i++){
      if(!r.puestas[i].marcado) continue;
      let fin = i;
      while(r.puestas[fin + 1]?.marcado) fin++;
      const tinta = T.x + r.puestas[fin].x + r.puestas[fin].ancho;
      cajas.push({ n, base: r.base, desde: T.x + r.puestas[i].x - (i ? T.adentro : T.alMargen) * u,
                   tinta, hasta: tinta + T.derecha * u });
      i = fin;
    }
  });
  /* Dos recuadros seguidos que terminan casi a la misma altura se emparejan,
     como en el arte: si no, queda un escalón que parece un error. */
  for(let i = 1; i < cajas.length; i++){
    const a = cajas[i - 1], b = cajas[i];
    if(b.n === a.n + 1 && Math.abs(a.hasta - b.hasta) <= 14 * u){
      a.hasta = b.hasta = Math.max(a.tinta + 2 * u, b.tinta + 2 * u, Math.min(a.hasta, b.hasta));
    }
  }
  ctx.fillStyle = AMARILLO;
  for(const c of cajas){
    const arriba = Math.round(c.base - (T.mayuscula * T.px + T.arriba) * u);
    ctx.fillRect(Math.round(c.desde), arriba, Math.round(c.hasta) - Math.round(c.desde),
      Math.round(c.base + T.abajo * u) - arriba);
  }

  ctx.textBaseline = 'alphabetic';
  ctx.letterSpacing = T.inter * px + 'px';
  for(const r of renglones) for(const p of r.puestas){
    ctx.font = (p.marcado ? GRUESA : FINA).replace('{px}', px);
    ctx.fillStyle = p.marcado ? TINTA : '#fff';
    ctx.fillText(p.t, T.x + p.x, r.base);
  }
}

/* El ícono de Instagram no venía en la tira del pie: se dibuja. */
function dibujarInstagram(ctx){
  ctx.strokeStyle = ctx.fillStyle = AMARILLO;
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.roundRect(517.5, 1241.5, 35, 35, 9); ctx.stroke();
  ctx.beginPath(); ctx.arc(535, 1259, 8.5, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(545, 1249, 2, 0, Math.PI * 2); ctx.fill();
}

/* Lo último que se ve de la foto, dado vuelta hacia abajo. */
function reflejar(ctx, x, w){
  const alto = HASTA - VISTA;
  ctx.save();
  ctx.translate(0, VISTA + alto);
  ctx.scale(1, -1);
  ctx.drawImage(ctx.canvas, x, VISTA - alto, w, alto, x, 0, w, alto);
  ctx.restore();
}

/* `fotos` va en el orden de DISENOS[diseno]: { img, x, y, zoom }. */
export function dibujarSeguridad(ctx, { titulo, diseno, fotos }, arte){
  ctx.clearRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = AZUL;
  ctx.fillRect(0, 0, ANCHO, ALTO);
  ctx.fillStyle = '#16181d';   // el filete entre las fotos
  ctx.fillRect(0, 0, ANCHO, HASTA);
  DISENOS[diseno].forEach(([x, y, w, h], i) => {
    const f = fotos[i];
    if(f?.img){
      dibujarFoto(ctx, f.img, x, y, w, h, 'cubrir', f.x, f.y, 1, f.zoom);
      if(y + h === VISTA) reflejar(ctx, x, w);
      return;
    }
    ctx.fillStyle = '#c9cfda';
    ctx.fillRect(x, y, w, y + h === VISTA ? HASTA - y : h);
    ctx.fillStyle = '#5d6678';
    ctx.font = '500 30px "Barlow"';
    ctx.letterSpacing = '0px';
    ctx.textAlign = 'center';
    ctx.fillText('+ Foto ' + (i + 1), x + w / 2, y + Math.min(h, 520) / 2);
    ctx.textAlign = 'left';
  });
  ctx.drawImage(arte.fondo, 0, 0);
  dibujarTitular(ctx, titulo);
  ctx.letterSpacing = '0px';
  ctx.drawImage(arte.pie, 85, 1225);
  dibujarInstagram(ctx);
}

/* ------------------------------------------------------------------ */
/* la página                                                           */
/* ------------------------------------------------------------------ */

const $ = (s) => document.querySelector(s);
const lienzo = $('#lienzo');
const ctx = lienzo.getContext('2d');
const GUARDADO = 'seguridad_titular';

const datos = {
  titulo: 'Dirección de Seguridad\nPública refuerza\nel llamado *no usar\nfuegos artificiales.*',
  diseno: 3, fotos: [],
};
let arte = null;

const foto = (i) => datos.fotos[i] ||= { img: null, x: 50, y: 50, zoom: 1 };
let cuantas = 0;   // cada foto que entra lleva un número: así se sabe si cambió
const lugares = () => DISENOS[datos.diseno];
const faltan = () => lugares().map((_, i) => i).filter((i) => !foto(i).img);

function decir(texto, mal = false){
  $('#estado').textContent = texto;
  $('#estado').classList.toggle('error', mal);
}

/* Con setTimeout y no con requestAnimationFrame, como en el editor: el otro
   no corre con la pestaña de fondo y la vista quedaba congelada. */
/* Lo que pasa con las fotos se dice al lado de las fotos y debajo de la
   placa: abajo de todo, en el teléfono, no se veía. */
function decirFotos(texto, mal = false){
  document.querySelectorAll('[data-aviso-fotos]').forEach((el) => {
    el.textContent = texto;
    el.hidden = !texto;
    el.classList.toggle('error', mal);
  });
}

let pedido = 0;
function pintar(){
  if(pedido) return;
  pedido = setTimeout(() => { pedido = 0; if(arte) dibujarSeguridad(ctx, datos, arte); }, 16);
}

const cargar = (src) => new Promise((ok, mal) => {
  const i = new Image();
  i.onload = () => ok(i);
  i.onerror = () => mal(new Error('No se pudo cargar ' + src));
  i.src = src;
});

/* Una foto de cámara tiene muchos más píxeles que la placa: se achica una
   vez al entrar, así moverla no se traba y tres juntas no agotan la memoria
   del teléfono. */
const LADO_MAX = matchMedia('(pointer: coarse)').matches ? 1800 : 2200;

async function leerFoto(archivo){
  try{ return await achicar(archivo); }
  catch(e){
    /* HEIC es el formato de las fotos del iPhone y solo Safari lo abre. El
       conversor pesa 3 MB: se baja nada más que cuando hace falta. */
    if(!await esHeic(archivo)) throw e;
    decirFotos('Convirtiendo una foto de iPhone…');
    const { heicTo } = await import('./assets/seguridad/heic-to.js');
    return achicar(await heicTo({ blob: archivo, type: 'image/jpeg', quality: 0.92 }));
  }
}

/* Por sus primeros bytes: el nombre y el tipo pueden venir vacíos. */
async function esHeic(archivo){
  const b = String.fromCharCode(...new Uint8Array(await archivo.slice(0, 32).arrayBuffer()));
  return b.slice(4, 8) === 'ftyp' && /hei[cxms]|hev[cx]|mif1|msf1/.test(b);
}

async function achicar(archivo){
  const url = URL.createObjectURL(archivo);
  let img = null;
  try{
    img = await cargar(url);
    const e = Math.min(1, LADO_MAX / Math.max(img.naturalWidth, img.naturalHeight));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(img.naturalWidth * e));
    c.height = Math.max(1, Math.round(img.naturalHeight * e));
    const k = c.getContext('2d');
    k.imageSmoothingQuality = 'high';
    k.drawImage(img, 0, 0, c.width, c.height);
    return c;
  }finally{
    if(img) img.src = '';   // suelta la foto entera, que en memoria pesa muchísimo
    URL.revokeObjectURL(url);
  }
}

/* Con `lugar`, la primera va ahí. Sin él, llenan los huecos en orden, y si
   no queda ninguno reemplazan desde la primera. Si eligieron más de las que
   lleva el diseño, se pasa al que las lleva. */
async function ponerFotos(archivos, lugar = null){
  if(lugar === null && archivos.length > lugares().length) datos.diseno = Math.min(3, archivos.length);
  const destinos = lugar !== null ? [lugar]
    : (faltan().length >= archivos.length ? faltan() : lugares().map((_, i) => i));
  decirFotos(archivos.length > 1 ? 'Abriendo las fotos…' : 'Abriendo la foto…');
  // cada una por su cuenta: si una no se puede abrir, las demás entran igual
  const fallaron = [];
  let k = 0;
  for(const archivo of archivos){
    if(k >= destinos.length) break;
    try{
      const img = await leerFoto(archivo);
      datos.fotos[destinos[k++]] = { img, numero: ++cuantas, x: 50, y: 50, zoom: 1 };
      // dos horizontales entran mejor una arriba de la otra que lado a lado
      if(lugar === null && datos.diseno === 2 && [0, 1].every((n) => foto(n).img?.width > foto(n).img?.height)) datos.diseno = 4;
      pintarFotos();
      pintar();
    }catch(e){
      console.error('no se abrió la foto', archivo.name, e);
      fallaron.push(`${archivo.name || 'la foto'} (${archivo.type || 'tipo desconocido'}, ${(archivo.size / 1048576).toFixed(1)} MB)`);
    }
  }
  pintarFotos();
  pintar();
  const sobran = archivos.length - k - fallaron.length;
  if(fallaron.length) decirFotos(`No se pudo abrir ${fallaron.join(', ')}. Probá con otra foto.`, true);
  else decirFotos(sobran > 0 ? `La placa lleva hasta tres fotos: ${sobran} no entr${sobran > 1 ? 'aron' : 'ó'}.` : '');
}

/* Cada foto tiene sus propios selectores de archivos, transparentes y puestos
   justo encima de lo que se toca: el botón de la tarjeta y el hueco de la
   placa. Los abre el navegador, no el código: con uno compartido había
   teléfonos donde la primera entraba y las siguientes no, y con uno puesto
   en otro lado la página saltaba hasta él. Se arman una vez y no se tocan. */
const selector = (i) => `<input type="file" accept="image/*,.heic,.heif" aria-label="Elegir la foto ${i + 1}">`;
const tarjetas = [0, 1, 2].map((i) => {
  const caja = document.createElement('div');
  caja.className = 'foto';
  caja.innerHTML = `
    <canvas width="112" height="112"></canvas>
    <div>
      <div class="foto__fila"><b>Foto ${i + 1}</b>
        <span class="boton toca"><span></span>${selector(i)}</span></div>
      <label class="acercar">Acercar <input type="range" min="1" max="4" step="0.01" data-zoom="${i}"></label>
    </div>`;
  caja.querySelector('[data-zoom]').oninput = (ev) => { foto(i).zoom = Number(ev.target.value); pintar(); };
  const hueco = document.createElement('div');
  hueco.className = 'hueco toca';
  hueco.innerHTML = selector(i);
  $('#fotos').append(caja);
  $('#marco').append(hueco);
  return { caja, hueco };
});

function recibir(campo, lugar){
  campo.onclick = () => { campo.value = ''; };   // para poder elegir dos veces la misma
  campo.onchange = () => { if(campo.files.length) ponerFotos([...campo.files], lugar); };
}
recibir($('#archivo'), null);
tarjetas.forEach((t, i) => [t.caja, t.hueco].forEach((el) => recibir(el.querySelector('[type=file]'), i)));

function pintarFotos(){
  document.querySelectorAll('[data-diseno]').forEach((b) =>
    b.setAttribute('aria-pressed', String(Number(b.dataset.diseno) === datos.diseno)));
  tarjetas.forEach(({ caja, hueco }, i) => {
    const lugar = lugares()[i];
    caja.hidden = !lugar;
    hueco.hidden = !lugar || !!foto(i).img;
    if(!lugar) return;
    const f = foto(i), [x, y, w, h] = lugar;
    Object.assign(hueco.style, { left: x / ANCHO * 100 + '%', top: y / ALTO * 100 + '%',
      width: w / ANCHO * 100 + '%', height: h / ALTO * 100 + '%' });
    caja.querySelector('.toca span').textContent = f.img ? 'Cambiar…' : 'Elegir…';
    caja.querySelector('.acercar').hidden = !f.img;
    caja.querySelector('[data-zoom]').value = f.zoom;
    const k = caja.querySelector('canvas').getContext('2d');
    k.clearRect(0, 0, 112, 112);
    if(f.img) dibujarFoto(k, f.img, 0, 0, 112, 112, 'cubrir', 50, 50, 1);
  });
  const falta = faltan();
  for(const id of ['guardar', 'a_fotos', 'descargar', 'descargar_jpg']) $('#' + id).disabled = !!falta.length;
  $('#falta').textContent = falta.length
    ? `Falta${falta.length > 1 ? 'n las fotos ' : ' la foto '}${falta.map((i) => i + 1).join(', ').replace(/, (\d)$/, ' y $1')}.` : '';
}

/* ---------- mover las fotos sobre la placa ---------- */

function enLienzo(ev){
  const r = lienzo.getBoundingClientRect();
  return [(ev.clientX - r.left) * ANCHO / r.width, (ev.clientY - r.top) * ALTO / r.height];
}
function fotoEn(px, py){
  const i = lugares().findIndex(([x, y, w, h]) => px >= x && px < x + w && py >= y && py < y + h);
  return i >= 0 ? i : null;
}

let agarre = null;
lienzo.addEventListener('pointerdown', (ev) => {
  const [x, y] = enLienzo(ev);
  const i = fotoEn(x, y);
  if(i === null) return;
  if(!foto(i).img) return;
  agarre = { i, x, y };
  try{ lienzo.setPointerCapture(ev.pointerId); }catch(e){}
});
lienzo.addEventListener('pointermove', (ev) => {
  if(!agarre) return;
  const [x, y] = enLienzo(ev);
  mover(agarre.i, x - agarre.x, y - agarre.y);
  agarre.x = x; agarre.y = y;
});
for(const fin of ['pointerup', 'pointercancel']) lienzo.addEventListener(fin, () => { agarre = null; });

/* Lo que sobra de la foto se reparte de 0 a 100, igual que en el editor. */
function mover(i, dx, dy){
  const f = foto(i), [, , w, h] = lugares()[i];
  const e = Math.max(w / f.img.width, h / f.img.height) * f.zoom;
  const tope = (v) => Math.min(100, Math.max(0, v));
  const sobraX = f.img.width * e - w, sobraY = f.img.height * e - h;
  if(sobraX > 0.5) f.x = tope(f.x - dx * 100 / sobraX);
  if(sobraY > 0.5) f.y = tope(f.y - dy * 100 / sobraY);
  pintar();
}

/* Pellizcar en el trackpad (o Ctrl + rueda) acerca; la rueda sola baja la
   página, como en cualquier lado. */
lienzo.addEventListener('wheel', (ev) => {
  if(!ev.ctrlKey) return;
  const i = fotoEn(...enLienzo(ev));
  if(i === null || !foto(i).img) return;
  ev.preventDefault();
  foto(i).zoom = Math.min(4, Math.max(1, foto(i).zoom * Math.exp(-ev.deltaY * 0.01)));
  const barra = $(`[data-zoom="${i}"]`);
  if(barra) barra.value = foto(i).zoom;
  pintar();
}, { passive: false });

/* ---------- controles ---------- */

document.querySelectorAll('[data-diseno]').forEach((b) => {
  b.onclick = () => { datos.diseno = Number(b.dataset.diseno); decirFotos(''); pintarFotos(); pintar(); };
});
document.addEventListener('dragover', (ev) => ev.preventDefault());
document.addEventListener('drop', (ev) => {
  ev.preventDefault();
  if(!ev.dataTransfer.files.length) return;
  ponerFotos([...ev.dataTransfer.files], $('#marco').contains(ev.target) && ev.dataTransfer.files.length === 1
    ? fotoEn(...enLienzo(ev)) : null);
});

const campo = $('#titulo');
function escribir(){
  datos.titulo = campo.value;
  try{ localStorage.setItem(GUARDADO, campo.value); }catch(e){}
  pintar();
}
campo.oninput = escribir;
$('#resaltar').onclick = () => {
  let a = campo.selectionStart, b = campo.selectionEnd;
  const v = campo.value;
  while(a < b && /\s/.test(v[a])) a++;
  while(b > a && /\s/.test(v[b - 1])) b--;
  if(a === b){ decir('Seleccioná en el titular lo que querés resaltar.', true); return campo.focus(); }
  const elegido = v.slice(a, b);
  // si ya estaba resaltado, se le saca
  const adentro = v[a - 1] === '*' && v[b] === '*';
  if(adentro){ a--; b++; }
  const nuevo = adentro || elegido.includes('*') ? elegido.replaceAll('*', '') : `*${elegido}*`;
  campo.setRangeText(nuevo, a, b, 'select');
  decir('');
  escribir();
  campo.focus();
};

/* En el teléfono, lo descargado va a parar a Archivos y no a las fotos. Desde
   el menú de compartir sí se puede guardar en Fotos, o mandarla por WhatsApp. */
const conMenu = matchMedia('(pointer: coarse)').matches
  && !!navigator.canShare?.({ files: [new File(['x'], 'x.png', { type: 'image/png' })] });

/* Entrega la imagen de `deLienzo`: por el menú del teléfono con `porMenu`, o
   como descarga. Devuelve false si se cerró el menú sin elegir nada. */
async function entregar(deLienzo, titulo, extension, porMenu){
  const tipo = extension === 'jpg' ? 'image/jpeg' : 'image/png';
  const blob = await new Promise((r) => deLienzo.toBlob(r, tipo, 0.95));
  if(!blob) throw new Error('no se pudo generar la imagen, probá de nuevo');
  const nombre = titulo.replaceAll('*', '').normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .toLowerCase().replace(/[^a-z0-9]+/g, '-').slice(0, 60).replace(/^-|-$/g, '') || 'placa';
  const archivo = new File([blob], `seguridad-publica-${nombre}.${extension}`, { type: tipo });
  if(porMenu){
    try{ await navigator.share({ files: [archivo] }); return true; }
    catch(e){
      if(e.name === 'AbortError') return false;
      // si el teléfono no dejó abrir el menú, se descarga y listo
    }
  }
  const a = document.createElement('a');
  a.href = URL.createObjectURL(archivo);
  a.download = archivo.name;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
  return true;
}

async function descargar(extension, porMenu = false){
  dibujarSeguridad(ctx, datos, arte);
  try{
    if(await entregar(lienzo, datos.titulo, extension, porMenu)) await guardar(true);
  }catch(e){ decir('No se descargó: ' + e.message, true); }
}
$('#descargar').onclick = () => descargar('png');
$('#descargar_jpg').onclick = () => descargar('jpg');
$('#a_fotos').onclick = () => descargar('jpg', true);
$('#a_fotos').hidden = !conMenu;
$('#descargar').classList.toggle('principal', !conMenu);
$('#guardar').onclick = () => { dibujarSeguridad(ctx, datos, arte); guardar(false); };

/* ---------- el historial ---------- */

const clave = () => localStorage.getItem('clave_publicar') || '';
async function api(ruta, opciones = {}){
  const r = await fetch('api/seguridad.php' + ruta, { ...opciones, headers: { 'x-clave': clave() } });
  const d = await r.json().catch(() => ({}));
  if(!r.ok) throw new Error(d.error || `el servidor contestó ${r.status}`);
  return d;
}

/* Lo que se ve en la placa. Si no cambió desde lo último guardado —bajar el
   PNG y después el JPG, o volver a bajar una del historial— no se repite. */
const firma = () => JSON.stringify([datos.titulo, datos.diseno,
  lugares().map((_, i) => foto(i)).map((f) => [f.numero, f.x, f.y, f.zoom])]);
let guardada = '';
let guardando = 0;
const sinGuardar = () => datos.fotos.some((f) => f?.img) && firma() !== guardada;

const aJpg = (lienzo, calidad) => new Promise((ok, mal) =>
  lienzo.toBlob((b) => b ? ok(b) : mal(new Error('no se pudo preparar una foto')), 'image/jpeg', calidad));

/* La deja en el historial, con sus fotos. Se guarda a mano o sola al
   descargar: ahí (`bajada`) la imagen ya está, y si esto falla solo se avisa. */
async function guardar(bajada){
  const esta = firma();
  if(esta === guardada) return guardando ? undefined : decir(bajada ? 'Listo.' : 'Ya está guardada en el historial.');
  const antes = guardada;
  guardada = esta;
  guardando++;
  decir('Guardando en el historial…');
  try{
    // se copia todo antes de esperar nada: mientras sube se puede seguir editando
    const fotos = lugares().map((_, i) => ({ ...foto(i) }));
    const envio = new FormData();
    envio.append('datos', JSON.stringify({ titulo: datos.titulo, diseno: datos.diseno,
      fotos: fotos.map(({ x, y, zoom }) => ({ x, y, zoom })) }));
    const mini = document.createElement('canvas');
    mini.width = 324; mini.height = 405;
    const k = mini.getContext('2d');
    k.imageSmoothingQuality = 'high';
    k.drawImage(lienzo, 0, 0, 324, 405);
    envio.append('mini', await aJpg(mini, 0.82), 'mini.jpg');
    for(const [i, f] of fotos.entries()){
      // la que vino del historial va tal cual: recomprimirla cada vez la gasta
      envio.append('foto' + i, f.original || await aJpg(f.img, 0.88), 'foto.jpg');
    }
    await api('', { method: 'POST', body: envio });
    decir(bajada ? 'Listo, y quedó guardada en el historial.' : 'Guardada en el historial.');
    await pintarHistorial();
  }catch(e){
    if(guardada === esta) guardada = antes;
    decir((bajada ? 'La imagen ya la tenés, pero no quedó en el historial: ' : 'No se pudo guardar: ') + e.message, true);
  }finally{ guardando--; }
}
addEventListener('beforeunload', (ev) => { if(guardando) ev.preventDefault(); });

const fecha = (iso) => new Date(iso).toLocaleString('es-CL',
  { day: 'numeric', month: 'short', year: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });

function tarjeta(p){
  const titulo = p.titulo.replaceAll('*', '').replace(/\s+/g, ' ').trim() || 'Sin titular';
  const li = document.createElement('li');
  li.innerHTML = `
    <button type="button" class="guardada"><img alt="" loading="lazy" width="324" height="405"><b></b></button>
    <small></small>
    <div class="guardada__pie"><button type="button" class="bajar">${conMenu ? 'Guardar' : 'Descargar'}</button>${p.borrable ? '<button type="button" class="borrar">Borrar</button>' : ''}</div>`;
  li.querySelector('img').src = p.mini;
  li.querySelector('b').textContent = titulo;
  li.querySelector('small').textContent = [fecha(p.creada), p.quien].filter(Boolean).join('\n');
  li.querySelector('.guardada').onclick = () => abrir(p.id);
  // sin abrirla: lo que se está armando arriba no se toca
  li.querySelector('.bajar').onclick = async (ev) => {
    const boton = ev.currentTarget;
    boton.disabled = true;
    try{
      const suLienzo = document.createElement('canvas');
      suLienzo.width = ANCHO; suLienzo.height = ALTO;
      const placa = await traer(p.id);
      dibujarSeguridad(suLienzo.getContext('2d'), placa, arte);
      await entregar(suLienzo, placa.titulo, conMenu ? 'jpg' : 'png', conMenu);
      avisoHistorial('');
    }catch(e){ avisoHistorial('No se pudo descargar: ' + e.message, true); }
    finally{ boton.disabled = false; }
  };
  li.querySelector('.borrar')?.addEventListener('click', async () => {
    if(!confirm(`¿Borrar «${titulo}» del historial? No se puede recuperar.`)) return;
    try{ await api('?id=' + p.id, { method: 'DELETE' }); await pintarHistorial(); }
    catch(e){ avisoHistorial('No se pudo borrar: ' + e.message, true); }
  });
  return li;
}

function avisoHistorial(texto, mal = false){
  $('#historial_nota').textContent = texto;
  $('#historial_nota').hidden = !texto;
  $('#historial_nota').classList.toggle('error', mal);
}

let ultima = 0;   // la más vieja que se ve, para pedir las que siguen
async function pintarHistorial(mas = false){
  try{
    // siempre con parámetro: el hosting llegó a guardarse un 404 de la
    // dirección pelada y la siguió contestando con la API ya instalada
    const { placas, hayMas } = await api('?antes=' + (mas ? ultima : 0));
    const lista = $('#historial');
    if(mas) lista.append(...placas.map(tarjeta)); else lista.replaceChildren(...placas.map(tarjeta));
    if(placas.length) ultima = placas.at(-1).id;
    $('#mas').hidden = !hayMas;
    avisoHistorial(lista.children.length ? '' : 'Todavía no hay ninguna. Acá quedan las que guardes o descargues.');
  }catch(e){ avisoHistorial('No se pudo leer el historial: ' + e.message, true); }
}
$('#mas').onclick = () => pintarHistorial(true);

/* Una placa del historial, con sus fotos ya cargadas. */
async function traer(id){
  const p = await api('?id=' + id);
  const fotos = await Promise.all(p.fotos.map(async (f) => {
    const r = await fetch(f.ruta);
    if(!r.ok) throw new Error('falta una de sus fotos en el servidor');
    const original = await r.blob();
    return { img: await leerFoto(new File([original], 'foto.jpg', { type: 'image/jpeg' })), original,
             numero: ++cuantas, x: f.x, y: f.y, zoom: f.zoom };
  }));
  return { titulo: p.titulo, diseno: p.diseno, fotos };
}

async function abrir(id){
  if(sinGuardar() && !confirm('La placa que estás armando no está guardada y se pierde. ¿Abrir la otra igual?')) return;
  avisoHistorial('Abriendo…');
  try{
    const p = await traer(id);
    datos.diseno = p.diseno;
    datos.fotos = p.fotos;
    campo.value = p.titulo;
    escribir();
    guardada = firma();
    pintarFotos();
    avisoHistorial('');
    decir('Placa abierta. Si la cambiás, se guarda como una nueva.');
    scrollTo({ top: 0, behavior: 'smooth' });
  }catch(e){ avisoHistorial('No se pudo abrir: ' + e.message, true); }
}

/* ---------- arranque ---------- */

(async () => {
  try{
    // la misma sesión del editor: sin ella, a entrar por la portada
    if(!clave()) return location.replace('index.php');
    const r = await fetch('api/sesion.php', { headers: { 'x-clave': clave() } });
    if(r.status === 401) return location.replace('index.php');
    if(!r.ok) throw new Error(`El servidor contestó ${r.status}. Probá de nuevo en un rato.`);

    const [fondo, pie, ...letras] = await Promise.all([
      cargar('assets/seguridad/fondo.png'), cargar('assets/seguridad/pie.png'),
      ...['500', '900'].map((g) => document.fonts.load(`${g} 70px "Barlow"`, 'ÁÑ')),
    ]);
    arte = { fondo, pie };
    if(letras.some((l) => !l.length)) decir('No cargó la letra Barlow: revisá la conexión y recargá la página.', true);
    try{ datos.titulo = localStorage.getItem(GUARDADO) ?? datos.titulo; }catch(e){}
    campo.value = datos.titulo;
    pintarFotos();
    pintar();
    $('main').hidden = false;
    $('#cargando').hidden = true;
    pintarHistorial();
  }catch(e){
    $('#cargando').textContent = e.message;
  }
})();
