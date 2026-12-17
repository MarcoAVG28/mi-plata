// Mi Plata: todas las cuentas. No toca la pantalla ni la red, por eso se puede probar sola.
(function (raiz, fabrica) {
  if (typeof module === 'object' && module.exports) module.exports = fabrica();
  else raiz.Logica = fabrica();
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  // ---------- fechas (texto AAAA-MM-DD, hora local) ----------
  const dos = n => String(n).padStart(2, '0');
  const iso = d => `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`;
  const aFecha = s => { const [a, m, d] = s.split('-').map(Number); return new Date(a, m - 1, d, 12); };
  const sumarDias = (s, n) => { const d = aFecha(s); d.setDate(d.getDate() + n); return iso(d); };
  const diasEntre = (a, b) => Math.round((aFecha(b) - aFecha(a)) / 864e5);
  const ultimoDia = (a, m) => new Date(a, m, 0).getDate();
  const enMes = (mes, dia) => { const [a, m] = mes.split('-').map(Number); return `${mes}-${dos(Math.min(dia, ultimoDia(a, m)))}`; };
  const mesMas = (mes, n) => { const [a, m] = mes.split('-').map(Number); const d = new Date(a, m - 1 + n, 1); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}`; };
  const periodoDe = (f, diaMes) => Number(f.slice(8)) >= diaMes ? f.slice(0, 7) : mesMas(f.slice(0, 7), -1);
  const rangoPeriodo = (per, diaMes) => ({ desde: enMes(per, diaMes), hasta: sumarDias(enMes(mesMas(per, 1), diaMes), -1) });

  const sinTildes = s => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  // ---------- saldos ----------
  // tipos: g gasto · i ingreso · b pasar a bolsillo · s sacar del bolsillo a disponible · u gasto pagado con un bolsillo
  function saldos(e, hoy) {
    let total = e.inicio.saldo; const bols = {}; let enBols = 0;
    for (const b of e.bolsillos) bols[b.id] = 0;
    for (const m of e.movs) {
      if (m.f > hoy || m.f < e.inicio.fecha) continue;
      if (m.t === 'i') total += m.v;
      else if (m.t === 'g') total -= m.v;
      else if (m.t === 'u') { total -= m.v; bols[m.b] = (bols[m.b] || 0) - m.v; }
      else if (m.t === 'b') bols[m.b] = (bols[m.b] || 0) + m.v;
      else if (m.t === 's') bols[m.b] = (bols[m.b] || 0) - m.v;
    }
    for (const k in bols) enBols += bols[k];
    return { total, bols, enBols, disponible: total - enBols };
  }

  // Cuánto debería haber en un bolsillo a una fecha, según lo planeado y menos lo que ya se gastó de él.
  function esperado(e, b, hoy) {
    let x = 0;
    for (const y of b.extras || []) if (y.f <= hoy) x += y.v;
    if (b.aporte && b.desde) {
      for (let mes = b.desde.slice(0, 7), i = 0; i < 600; mes = mesMas(mes, 1), i++) {
        const f = enMes(mes, b.dia || 30);
        if (f > hoy || (b.hasta && f > b.hasta)) break;
        if (f >= b.desde) x += b.aporte;
      }
    }
    if (b.meta) x = Math.min(x, b.meta);
    for (const m of e.movs) if (m.t === 'u' && m.b === b.id && m.f <= hoy) x -= m.v;
    return Math.max(0, x);
  }
  function bolsillosHoy(e, hoy) {
    const s = saldos(e, hoy);
    return e.bolsillos.map(b => { const tiene = s.bols[b.id] || 0, debe = esperado(e, b, hoy); return { b, tiene, debe, falta: Math.max(0, debe - tiene) }; });
  }

  // ---------- pagos e ingresos programados ----------
  function ocurrencias(e, hasta) {
    const hechas = new Set(e.movs.filter(m => m.p).map(m => m.p + '|' + m.pf));
    const salto = new Set(e.saltos || []); const r = [];
    for (const p of e.prog) {
      const pon = f => { const k = p.rep === 'mes' ? f.slice(0, 7) : f, id = p.id + '|' + k; r.push({ p, f, k, id, hecha: hechas.has(id), saltada: salto.has(id) }); };
      if (p.rep === 'una') { if (p.f <= hasta) pon(p.f); continue; }
      for (let mes = p.desde.slice(0, 7), i = 0; i < 600; mes = mesMas(mes, 1), i++) {
        const f = enMes(mes, p.dia);
        if (f > hasta || (p.hasta && f > p.hasta)) break;
        if (f >= p.desde) pon(f);
      }
    }
    return r.sort((a, b) => a.f < b.f ? -1 : a.f > b.f ? 1 : (a.p.t === 'i' ? 0 : 1) - (b.p.t === 'i' ? 0 : 1));
  }
  const pendientes = (e, hasta) => ocurrencias(e, hasta).filter(o => !o.hecha && !o.saltada);

  // El tablero de hoy: qué debe haber, qué falta pagar y qué queda libre hasta el próximo ingreso.
  function tablero(e, hoy) {
    const s = saldos(e, hoy), pend = pendientes(e, sumarDias(hoy, 62));
    const prox = pend.find(o => o.p.t === 'i' && o.f > hoy) || null;
    const atrasados = pend.filter(o => o.p.t === 'i' && o.f <= hoy);
    const corte = prox ? prox.f : sumarDias(hoy, 30);
    const porPagar = pend.filter(o => o.p.t === 'g' && o.f < corte);
    const sumaPagar = porPagar.filter(o => !o.p.b).reduce((a, o) => a + o.p.v, 0);
    const bols = bolsillosHoy(e, hoy), faltaBols = bols.reduce((a, x) => a + x.falta, 0);
    const libre = s.disponible - sumaPagar - faltaBols, dias = Math.max(1, diasEntre(hoy, corte));
    let acum = s.disponible - faltaBols;
    const linea = pend.map(o => { if (o.p.t === 'i') acum += o.p.v; else if (!o.p.b) acum -= o.p.v; return Object.assign({ queda: acum }, o); });
    return { s, prox, corte, atrasados, porPagar, sumaPagar, bols, faltaBols, libre, dias, porDia: Math.max(0, libre / dias), linea };
  }

  // ---------- presupuesto ----------
  const topeDe = (c, per) => c.topes && c.topes[per] != null ? c.topes[per] : (c.tope == null ? null : c.tope);
  function presupuesto(e, per) {
    const { desde, hasta } = rangoPeriodo(per, e.diaMes), suma = {}; let entro = 0, guardado = 0;
    for (const m of e.movs) {
      if (m.f < desde || m.f > hasta) continue;
      if (m.t === 'g' || m.t === 'u') suma[m.c] = (suma[m.c] || 0) + m.v;
      else if (m.t === 'i') entro += m.v; else if (m.t === 'b') guardado += m.v; else if (m.t === 's') guardado -= m.v;
    }
    const filas = e.cats.map(c => ({ c, va: suma[c.id] || 0, tope: topeDe(c, per) }));
    const conTope = filas.filter(f => f.tope != null);
    return { desde, hasta, filas, entro, guardado, gastado: filas.reduce((a, f) => a + f.va, 0),
      tope: conTope.reduce((a, f) => a + f.tope, 0), vaConTope: conTope.reduce((a, f) => a + f.va, 0) };
  }

  // ---------- leer "almuerzo 15.000 y gasolina 20 mil" ----------
  const RE_VALOR = /\$?\s*(\d{1,3}(?:[.,]\d{3})+(?!\d)|\d+(?:[.,]\d{1,2})?(?![\d.,]*\d))\s*(millones|millon|mil|lucas|k)?(?![a-z0-9])/g;
  const RUIDO = /^(?:\s|[,.;:+-]|(?:y|e|gaste|pague|compre|me|en|de|del|por|pesos|fueron|con|un|una|la|el|los|las)\b)+/;
  const RUIDO_FIN = /(?:\s|[,.;:$+-]|\b(?:y|e|por|de|en|pesos|fueron|con|gaste|pague|a)\b)+$/;
  const ES_INGRESO = /\b(me pagaron|me pago|recibi|me llego|llego|ingreso|me consignaron|me consigno|me devolvieron|me devolvio|me transfirieron|me dieron|nomina|quincena|prima|sueldo|salario)\b/;
  function leer(texto, e, hoy) {
    const plano = sinTildes(texto).replace(/\n/g, ' , '), original = (texto || '').normalize('NFC').replace(/\n/g, ' , ');
    const iguales = plano.length === original.length; let v = [], m; RE_VALOR.lastIndex = 0;
    while ((m = RE_VALOR.exec(plano))) {
      const agrupado = /[.,]\d{3}/.test(m[1]); let n = agrupado ? Number(m[1].replace(/[.,]/g, '')) : Number(m[1].replace(',', '.'));
      const suf = m[2]; if (suf) n *= /^millon/.test(suf) ? 1e6 : (agrupado ? 1 : 1e3);
      v.push({ n, fuerte: !!suf || agrupado || n >= 1000, a: m.index, z: m.index + m[0].length });
    }
    if (v.some(x => x.fuerte)) v = v.filter(x => x.fuerte); else v.forEach(x => { x.n *= 1000; });
    v = v.filter(x => x.n > 0); if (!v.length) return [];
    const limpiar = (a, z) => {
      let p = plano.slice(a, z), o = iguales ? original.slice(a, z) : p;
      const i = (p.match(RUIDO) || [''])[0].length; p = p.slice(i); o = o.slice(i);
      const f = (p.match(RUIDO_FIN) || [''])[0].length; return { o: o.slice(0, o.length - f).trim(), crudo: plano.slice(a, z) };
    };
    const antes = limpiar(0, v[0].a).o !== '';
    return v.map((x, i) => {
      const t = antes ? limpiar(i ? v[i - 1].z : 0, x.a) : limpiar(x.z, i + 1 < v.length ? v[i + 1].a : plano.length);
      const todo = sinTildes(t.crudo), n = t.o ? t.o[0].toUpperCase() + t.o.slice(1) : '', ing = ES_INGRESO.test(todo);
      const r = { v: Math.round(x.n), n, t: ing ? 'i' : 'g', c: ing ? null : adivinar(todo, e) };
      const o = e && hoy ? casarPago(todo, r.t, e, hoy) : null;
      if (o) { r.p = o.p.id; r.pf = o.k; r.pn = o.p.nombre; if (r.t === 'g') r.c = o.p.c || r.c; if (o.p.b) { r.t = 'u'; r.b = o.p.b; } }
      return r;
    });
  }
  const palabras = s => sinTildes(s).split(/[^a-z0-9ñ]+/).filter(w => w.length > 2 && !/^(los|las|del|con|para|por|una|pago|fin|mes|mi)$/.test(w));
  function adivinar(texto, e) {
    if (!e) return null; const w = palabras(texto); if (!w.length) return null;
    const puntos = {}; // primero lo que ya has registrado; después, las palabras clave
    for (const m of e.movs) if (m.c && m.n && (m.t === 'g' || m.t === 'u')) for (const x of palabras(m.n)) if (w.includes(x)) puntos[m.c] = (puntos[m.c] || 0) + 1;
    for (const c of e.cats) for (const k of [...(c.claves || []), ...palabras(c.nombre)]) if (w.some(x => x === k || (k.length > 4 && x.startsWith(k)))) puntos[c.id] = (puntos[c.id] || 0) + 3;
    const g = Object.entries(puntos).sort((a, b) => b[1] - a[1])[0];
    return g && e.cats.some(c => c.id === g[0]) ? g[0] : null;
  }
  function casarPago(texto, tipo, e, hoy) {
    const w = palabras(texto); if (!w.length) return null;
    return pendientes(e, sumarDias(hoy, 12)).find(o => (o.p.t === 'i') === (tipo === 'i') && palabras(o.p.nombre).length > 0 && palabras(o.p.nombre).some(x => w.includes(x) && x.length > 2) && palabras(o.p.nombre).every(x => w.includes(x) || palabras(o.p.nombre).length > 1 && w.includes(palabras(o.p.nombre)[0]))) || null;
  }

  // ---------- recordatorios para el calendario del iPhone ----------
  function calendario(e, hoy, conValor) {
    const esc = s => String(s).replace(/([\;,])/g, '\\$1'), l = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mi Plata//ES', 'CALSCALE:GREGORIAN', 'X-WR-CALNAME:Pagos'];
    const sello = hoy.replace(/-/g, '') + 'T120000Z';
    for (const p of e.prog) {
      if (p.t !== 'g') continue; let f, regla = null;
      if (p.rep === 'una') { if (p.f < hoy) continue; f = p.f; }
      else {
        let mes = (p.desde > hoy ? p.desde : hoy).slice(0, 7); f = enMes(mes, p.dia);
        if (f < hoy || f < p.desde) f = enMes(mesMas(mes, 1), p.dia);
        if (p.hasta && f > p.hasta) continue;
        regla = 'FREQ=MONTHLY;' + (p.dia > 28 ? `BYMONTHDAY=${Array.from({ length: p.dia - 27 }, (_, i) => 28 + i).join(',')};BYSETPOS=-1` : `BYMONTHDAY=${p.dia}`) + (p.hasta ? `;UNTIL=${p.hasta.replace(/-/g, '')}T235900` : '');
      }
      const d = f.replace(/-/g, ''), t = 'Pagar ' + p.nombre + (conValor ? ' $' + miles(p.v) : '');
      l.push('BEGIN:VEVENT', `UID:${p.id}@mi-plata`, `DTSTAMP:${sello}`, `DTSTART:${d}T080000`, `DTEND:${d}T081500`, `SUMMARY:${esc(t)}`);
      if (regla) l.push('RRULE:' + regla);
      l.push('BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc(t)}`, 'TRIGGER:PT0M', 'END:VALARM',
        'BEGIN:VALARM', 'ACTION:DISPLAY', `DESCRIPTION:${esc('Mañana: ' + t)}`, 'TRIGGER:-PT14H', 'END:VALARM', 'END:VEVENT');
    }
    l.push('END:VCALENDAR'); return l.join('\r\n') + '\r\n';
  }
  const miles = n => Math.round(Math.abs(n)).toString().replace(/\B(?=(\d{3})+(?!\d))/g, '.');

  // ---------- estado vacío y revisión de un archivo importado ----------
  function nuevo(hoy) {
    const c = (id, nombre, ico, claves) => ({ id, nombre, ico, tope: null, claves: claves.split(' ') });
    return { v: 1, inicio: { fecha: hoy, saldo: 0 }, diaMes: 1, movs: [], bolsillos: [], prog: [], saltos: [], cuadres: [], respaldo: null, cats: [
      c('mercado', 'Mercado y comida', '🛒', 'mercado huevos carne pollo pescado verduras frutas tienda supermercado surtifamiliar ara tomate arroz leche pan'),
      c('salidas', 'Salidas y comer fuera', '🍽️', 'almuerzo desayuno cena comida restaurante pizza hamburguesa helado cafe cerveza cine salida invitacion domicilio chuleta empanada ensalada jugo'),
      c('transporte', 'Transporte', '🛵', 'gasolina bus taxi peaje uber parqueadero moto pasaje tanqueada'),
      c('vivienda', 'Arriendo y servicios', '🏠', 'arriendo servicios energia agua gas luz'),
      c('cuidado', 'Gimnasio y peluquería', '💪', 'gimnasio gym peluqueria barberia corte crossfit'),
      c('suscripciones', 'Internet y suscripciones', '📱', 'internet wifi claude datos icloud youtube netflix spotify celular recarga'),
      c('regalos', 'Familia y regalos', '🎁', 'regalo regalos mama papa hermana sobrino abuela cumpleanos navidad locion'),
      c('ropa', 'Ropa', '👕', 'ropa camisa camiseta pantalon jean zapatos tenis medias boxer chaqueta'),
      c('gustos', 'Gustos', '✨', 'gusto antojo juego videojuego cadena perfume dulces'),
      c('salud', 'Salud', '💊', 'medicina drogueria farmacia medico cita examen creatina odontologo'),
      c('deudas', 'Deudas', '💳', 'deuda cuota tarjeta prestamo credito nu'),
      c('otros', 'Otros', '📦', 'otro varios')] };
  }
  function revisar(x) {
    const mal = m => { throw new Error(m); }, F = /^\d{4}-\d{2}-\d{2}$/, num = n => typeof n === 'number' && isFinite(n);
    if (!x || x.v !== 1 || !x.inicio || !F.test(x.inicio.fecha) || !num(x.inicio.saldo)) mal('Este archivo no es una copia de Mi Plata.');
    for (const k of ['movs', 'bolsillos', 'prog', 'cats']) if (!Array.isArray(x[k])) mal('Al archivo le falta la parte "' + k + '".');
    for (const m of x.movs) if (!F.test(m.f) || !num(m.v) || !'gibsu'.includes(m.t)) mal('Hay un movimiento dañado en el archivo.');
    for (const p of x.prog) if (!num(p.v) || (p.rep === 'una' ? !F.test(p.f) : !(num(p.dia) && F.test(p.desde)))) mal('Hay un pago dañado en el archivo.');
    for (const b of x.bolsillos) if (!b.id || !b.nombre) mal('Hay un bolsillo dañado en el archivo.');
    x.saltos = x.saltos || []; x.cuadres = x.cuadres || []; x.diaMes = Math.min(28, Math.max(1, x.diaMes || 1)); return x;
  }
  return { iso, aFecha, sumarDias, diasEntre, enMes, mesMas, periodoDe, rangoPeriodo, saldos, esperado, bolsillosHoy, ocurrencias, pendientes, tablero, presupuesto, topeDe, leer, adivinar, calendario, miles, nuevo, revisar, sinTildes };
});
