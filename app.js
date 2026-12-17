'use strict';
(() => {
  const L = window.Logica, CLAVE = 'miplata', $ = s => document.querySelector(s);
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const MES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const x = s => String(s == null ? '' : s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
  const $$ = n => (Math.round(n) < 0 ? '−$' : '$') + L.miles(n);
  const ahora = () => L.iso(new Date());
  const corta = f => { const d = L.aFecha(f); return `${d.getDate()} ${MES[d.getMonth()].slice(0, 3)}`; };
  const larga = f => { const d = L.aFecha(f); return `${DIAS[d.getDay()]} ${d.getDate()} de ${MES[d.getMonth()]}`; };
  const cuando = f => { const n = L.diasEntre(ahora(), f); return n === 0 ? 'hoy' : n === 1 ? 'mañana' : n === -1 ? 'ayer' : n < 0 ? `hace ${-n} días` : n < 8 ? `en ${n} días` : corta(f); };
  const id = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
  const aNum = s => Number(String(s).replace(/[^\d]/g, '')) || 0;
  const LEJOS = () => L.sumarDias(ahora(), 62);

  let e = leerDisco(), pest = 'hoy', per = null, anterior = null, reloj, leidos = [], alCerrar = null;

  function leerDisco() {
    try { const t = localStorage.getItem(CLAVE); return t ? L.revisar(JSON.parse(t)) : null; } catch (err) { console.error(err); return null; }
  }
  function guardar(msg) {
    const antes = localStorage.getItem(CLAVE);
    try { localStorage.setItem(CLAVE, JSON.stringify(e)); } catch (err) { avisar('No se pudo guardar. Saca una copia en Ajustes.'); return; }
    anterior = antes; pintar(); if (msg) avisar(msg, true);
  }
  function avisar(t, deshacer) {
    const a = $('#aviso');
    a.innerHTML = `<span>${x(t)}</span>` + (deshacer && anterior ? '<button data-a="deshacer">Deshacer</button>' : '');
    a.classList.add('si'); clearTimeout(reloj); reloj = setTimeout(() => a.classList.remove('si'), 5000);
  }
  const cat = i => e.cats.find(c => c.id === i) || { nombre: 'Sin categoría', ico: '❔' };
  const bol = i => e.bolsillos.find(b => b.id === i) || { nombre: 'Bolsillo borrado', ico: '❔' };

  // ---------- pantallas ----------
  function pintar() {
    $('#menu').hidden = !e;
    if (!e) { $('#vista').innerHTML = bienvenida(); return; }
    const t = (k, i, n) => `<button data-a="ir" data-v="${k}"${pest === k ? ' aria-current="page"' : ''}><span aria-hidden="true">${i}</span>${n}</button>`;
    $('#menu').innerHTML = t('hoy', '🏠', 'Hoy') + t('pagos', '🗓️', 'Pagos') + '<button class="mas" data-a="nuevo"><span aria-hidden="true">＋</span>Anotar</button>' + t('bolsillos', '👛', 'Bolsillos') + t('presupuesto', '📊', 'Presupuesto');
    $('#vista').innerHTML = { hoy: vHoy, pagos: vPagos, bolsillos: vBolsillos, presupuesto: vPresupuesto, movs: vMovs, ajustes: vAjustes }[pest]();
  }
  const cab = (t, sub, der) => `<div class="cab"><div><h1>${t}</h1>${sub ? `<small>${sub}</small>` : ''}</div>${der || ''}</div>`;
  const VOLVER = '<button class="chico" data-a="ir" data-v="hoy">Volver</button>';
  const cargar = (t, claro) => `<label class="boton archivo ${claro ? 'claro' : ''}">${t}<input type="file" data-c="importar" accept=".json,application/json" hidden></label>`;

  const bienvenida = () => cab('Mi Plata', 'Tu plata al día, guardada solo en este celular') +
    `<section class="carta"><h2>¿Tienes un archivo de inicio o una copia?</h2><p class="suave">Cárgalo y queda todo listo.</p>${cargar('Cargar archivo')}</section>
    <section class="carta"><h2>O empieza de cero</h2><form data-f="empezar" class="abajo"><label>¿Cuánto tienes hoy en la cuenta?<input class="valor" name="v" inputmode="numeric" placeholder="$0" data-plata required></label><button class="boton claro">Empezar</button></form></section>`;

  function vHoy() {
    const hoy = ahora(), t = L.tablero(e, hoy), c = e.cuadres[e.cuadres.length - 1];
    const copia = e.movs.length > 5 && (!e.respaldo || L.diasEntre(e.respaldo, hoy) > 14);
    const total = t.porPagar.reduce((a, o) => a + o.p.v, 0);
    return cab('Hoy', larga(hoy), '<button class="redondo" data-a="ir" data-v="ajustes" aria-label="Ajustes">⚙️</button>') +
    `<form class="carta" data-f="rapido"><label for="rap" style="margin:0">Escribe o dicta lo que gastaste</label><div class="entrada"><input id="rap" name="t" placeholder="almuerzo 15.000" autocomplete="off" enterkeyhint="done" autocapitalize="off"><button class="boton">Anotar</button></div></form>
    <section class="carta"><p class="suave">Debe haber en tu cuenta</p><p class="grande">${$$(t.s.total)}</p>
      <div class="dos"><div><span class="suave">Disponible</span><br><b>${$$(t.s.disponible)}</b></div><div><span class="suave">En bolsillos</span><br><b>${$$(t.s.enBols)}</b></div></div>
      <div class="fila pie"><span class="suave">${c ? `Cuadraste con el banco: ${cuando(c.f)}` : 'Compárala con el saldo del banco'}</span><button class="chico" data-a="cuadrar">Cuadrar</button></div></section>
    <section class="carta"><p class="suave">Te queda libre ${t.prox ? `hasta el ${corta(t.corte)} (${x(t.prox.p.nombre)})` : 'para los próximos 30 días'}</p>
      <p class="medio ${t.libre < 0 ? 'mal' : ''}">${$$(t.libre)}</p><p class="suave">${t.libre >= 0 ? `Son unos ${$$(Math.floor(t.porDia / 100) * 100)} por día` : 'No te alcanza para lo que tienes por pagar y separar'}</p>
      <div class="cuenta"><div class="fila"><span>Disponible</span><span class="num">${$$(t.s.disponible)}</span></div>
      <div class="fila"><span>Por pagar</span><span class="num">−${$$(t.sumaPagar)}</span></div>
      ${t.faltaBols ? `<div class="fila"><span>Falta pasar a bolsillos</span><span class="num">−${$$(t.faltaBols)}</span></div>` : ''}</div></section>
    ${t.atrasados.length ? `<section class="carta"><h2>¿Ya te llegó?</h2><ul class="lista">${t.atrasados.map(o => itemPago(o, 'Ya llegó')).join('')}</ul></section>` : ''}
    <section class="carta"><div class="fila"><h2>Por pagar antes del ${corta(t.corte)}</h2><span class="num">${$$(total)}</span></div>
      ${t.porPagar.length ? `<ul class="lista">${t.porPagar.map(o => itemPago(o, 'Pagué')).join('')}</ul>` : '<p class="vacio">No tienes pagos antes de ese día.</p>'}</section>
    <section class="carta"><div class="fila"><h2>Últimos movimientos</h2><button class="enlace" data-a="ir" data-v="movs">Ver todos</button></div>${listaMovs(ordenados().slice(0, 5))}</section>
    ${copia ? '<div class="nota fila"><span>Saca una copia de tus datos.</span><button class="chico" data-a="exportar">Guardar copia</button></div>' : ''}`;
  }
  function itemPago(o, b) {
    const n = L.diasEntre(ahora(), o.f);
    return `<li><button class="toque crece" data-a="pagar" data-v="${x(o.id)}"><span class="crece"><b>${x(o.p.nombre)}</b><span class="linea suave ${n < 0 ? 'mal' : n <= 2 ? 'ojo' : ''}">${corta(o.f)}${n < 8 ? ' · ' + cuando(o.f) : ''}${o.p.b ? ' · del bolsillo' : ''}</span></span><span class="num">${$$(o.p.v)}</span></button><button class="chico" data-a="pagar" data-v="${x(o.id)}" aria-label="${b}: ${x(o.p.nombre)}">${b}</button></li>`;
  }

  function vPagos() {
    const hoy = ahora(), t = L.tablero(e, hoy);
    const hechos = L.ocurrencias(e, L.sumarDias(hoy, 31)).filter(o => o.hecha && L.diasEntre(o.f, hoy) < 31).reverse();
    const min = t.linea.reduce((a, o) => !a || o.queda < a.queda ? o : a, null);
    const fila = o => {
      const n = L.diasEntre(hoy, o.f), i = o.p.t === 'i';
      return `<li><button class="toque" data-a="pagar" data-v="${x(o.id)}"><span class="ico dia">${corta(o.f).replace(' ', '<br>')}</span><span class="crece"><b>${x(o.p.nombre)}</b><span class="linea suave ${n < 0 ? 'mal' : ''}">${n < 8 ? cuando(o.f) + ' · ' : ''}${o.p.b ? 'del bolsillo' : 'te quedan ' + $$(o.queda)}</span></span><span class="num ${i ? 'bien' : ''}">${i ? '+' : '−'}${$$(o.p.v)}</span></button></li>`;
    };
    return cab('Pagos', 'Lo que viene en los próximos dos meses', '<button class="chico" data-a="nuevoprog">＋ Agregar</button>') +
    `<section class="carta"><p class="suave">"Te quedan" es tu disponible después de cada fecha, sin contar los gastos del día a día.</p>
    ${min && min.queda < 0 ? `<div class="nota r">Ojo: el ${corta(min.f)} quedarías en ${$$(min.queda)}.</div>` : ''}
    ${t.linea.length ? `<ul class="lista">${t.linea.map(fila).join('')}</ul>` : '<p class="vacio">Agrega tus pagos fijos: internet el 10, datos el 22…</p>'}</section>
    <section class="carta"><h2>Recordatorios en el iPhone</h2><p class="suave" style="margin:6px 0 12px">Crea un archivo para tu Calendario: te avisa la tarde anterior y el mismo día a las 8 a. m. Si cambias un pago aquí, cámbialo también en el Calendario.</p><button class="boton claro" data-a="calendario">Crear recordatorios</button></section>
    ${hechos.length ? `<section class="carta"><h2>Ya pagaste o recibiste</h2><ul class="lista">${hechos.map(o => `<li><span class="crece"><b>✓ ${x(o.p.nombre)}</b><span class="suave">${corta(o.f)}</span></span><span class="num">${$$((e.movs.find(m => m.p === o.p.id && m.pf === o.k) || o.p).v)}</span></li>`).join('')}</ul></section>` : ''}`;
  }

  function planTxt(b) {
    const i = (b.extras || []).map(y => y.f).concat(b.aporte && b.desde ? [b.desde] : []).sort()[0];
    return [b.aporte ? `${$$(b.aporte)} al mes` : '', i ? `desde ${MES[Number(i.slice(5, 7)) - 1]}` : ''].filter(Boolean).join(' ');
  }
  function vBolsillos() {
    const t = L.tablero(e, ahora()), act = t.bols.filter(y => y.debe || y.tiene), luego = t.bols.filter(y => !y.debe && !y.tiene);
    const uno = y => {
      const p = Math.min(100, Math.max(0, y.b.meta ? y.tiene / y.b.meta * 100 : y.debe ? y.tiene / y.debe * 100 : 100));
      return `<li><button class="toque" data-a="verbol" data-v="${x(y.b.id)}"><span class="ico">${x(y.b.ico)}</span><span class="crece"><span class="fila"><b>${x(y.b.nombre)}</b><span class="num">${$$(y.tiene)}</span></span>
      <span class="linea suave">A hoy deberías tener ${$$(y.debe)}${y.b.meta && y.b.meta !== y.debe ? ` · meta ${$$(y.b.meta)}` : ''}</span>${y.falta ? `<span class="linea ojo">Te falta pasar ${$$(y.falta)}</span>` : y.debe ? '<span class="linea bien">Vas al día</span>' : ''}
      <span class="barra"><i style="width:${p}%"></i></span></span></button></li>`;
    };
    return cab('Bolsillos', 'Los mismos de tu cuenta del banco', '<button class="chico" data-a="nuevobol">＋ Agregar</button>') +
    `<section class="carta"><div class="dos"><div><span class="suave">Disponible</span><p class="medio">${$$(t.s.disponible)}</p></div><div><span class="suave">En bolsillos</span><p class="medio">${$$(t.s.enBols)}</p></div></div>
    ${t.faltaBols ? `<div class="nota">Para estar al día, pasa ${$$(t.faltaBols)} a tus bolsillos en la app del banco y anótalo aquí.</div>` : t.bols.length ? '<div class="nota v">Todos tus bolsillos están al día.</div>' : ''}</section>
    ${act.length ? `<section class="carta"><ul class="lista">${act.map(uno).join('')}</ul></section>` : ''}
    ${luego.length ? `<section class="carta"><h2>Empiezan después o ya los usaste</h2><ul class="lista">${luego.map(y => `<li><button class="toque" data-a="verbol" data-v="${x(y.b.id)}"><span class="ico">${x(y.b.ico)}</span><span class="crece"><b>${x(y.b.nombre)}</b><span class="suave">${planTxt(y.b)}</span></span></button></li>`).join('')}</ul></section>` : ''}
    ${!t.bols.length ? '<p class="vacio">Crea un bolsillo por cada cosa para la que ahorras.</p>' : ''}`;
  }

  function vPresupuesto() {
    per = per || L.periodoDe(ahora(), e.diaMes);
    const p = L.presupuesto(e, per), con = p.filas.filter(f => f.tope != null), sin = p.filas.filter(f => f.tope == null && f.va), otras = p.filas.filter(f => f.tope == null && !f.va);
    const fila = f => {
      const q = f.tope == null ? null : f.tope - f.va;
      const pie = q == null ? '<span class="linea suave">Sin tope</span>' : `<span class="linea suave">${q >= 0 ? `Te quedan ${$$(q)}` : `<span class="mal">Te pasaste ${$$(-q)}</span>`} de ${$$(f.tope)}</span><span class="barra"><i class="${q < 0 ? 'pasa' : ''}" style="width:${f.tope ? Math.min(100, f.va / f.tope * 100) : f.va ? 100 : 0}%"></i></span>`;
      return `<li><button class="toque" data-a="vercat" data-v="${x(f.c.id)}"><span class="ico">${x(f.c.ico)}</span><span class="crece"><span class="fila"><b>${x(f.c.nombre)}</b><span class="num">${$$(f.va)}</span></span>${pie}</span></button></li>`;
    };
    const lista = (l, t) => l.length ? `<section class="carta">${t ? `<h2>${t}</h2>` : ''}<ul class="lista">${l.map(fila).join('')}</ul></section>` : '';
    return cab('Presupuesto', `Del ${corta(p.desde)} al ${corta(p.hasta)}`, '<div style="display:flex;gap:8px"><button class="redondo" data-a="per" data-v="-1" aria-label="Mes anterior">‹</button><button class="redondo" data-a="per" data-v="1" aria-label="Mes siguiente">›</button></div>') +
    `<section class="carta"><div class="dos"><div><span class="suave">Has gastado</span><p class="medio">${$$(p.gastado)}</p></div><div><span class="suave">Te entró</span><p class="medio">${$$(p.entro)}</p></div></div>
    ${p.tope ? `<p class="suave abajo">En lo que tiene tope llevas ${$$(p.vaConTope)} de ${$$(p.tope)}</p><span class="barra"><i class="${p.vaConTope > p.tope ? 'pasa' : ''}" style="width:${Math.min(100, p.vaConTope / p.tope * 100)}%"></i></span>` : ''}</section>
    ${lista(con)}${lista(sin, 'Sin tope')}${lista(otras, 'Toca una para ponerle tope')}`;
  }

  const ordenados = () => e.movs.map((m, i) => [m, i]).sort((a, b) => a[0].f < b[0].f ? 1 : a[0].f > b[0].f ? -1 : b[1] - a[1]).map(y => y[0]);
  function listaMovs(l) {
    if (!l.length) return '<p class="vacio">Nada por aquí todavía.</p>';
    return `<ul class="lista">${l.map(m => {
      const entra = m.t === 'i', mueve = m.t === 'b' || m.t === 's', ic = entra ? '💵' : mueve ? bol(m.b).ico : cat(m.c).ico;
      const sub = mueve ? (m.t === 'b' ? 'Pasado a bolsillo' : 'Sacado del bolsillo') : entra ? 'Ingreso' : cat(m.c).nombre + (m.t === 'u' ? ` · de ${bol(m.b).nombre}` : '');
      return `<li><button class="toque" data-a="vermov" data-v="${x(m.id)}"><span class="ico">${x(ic)}</span><span class="crece"><b>${x(m.n || (entra ? 'Ingreso' : mueve ? bol(m.b).nombre : cat(m.c).nombre))}</b><span class="linea suave">${corta(m.f)} · ${x(sub)}</span></span><span class="num ${entra ? 'bien' : mueve ? 'suave' : ''}">${entra ? '+' : mueve ? '' : '−'}${$$(m.v)}</span></button></li>`;
    }).join('')}</ul>`;
  }
  const vMovs = () => cab('Movimientos', `${e.movs.length} anotados`, VOLVER) + `<section class="carta"><input type="search" placeholder="Buscar" data-c="buscar" aria-label="Buscar movimientos"><div id="res">${listaMovs(ordenados().slice(0, 200))}</div></section>`;

  const vAjustes = () => cab('Ajustes', '', VOLVER) +
    `<section class="carta"><h2>Copia de seguridad</h2><p class="suave" style="margin:6px 0 12px">Tus datos viven solo en este celular. Si borras la app o cambias de iPhone, sin una copia se pierden. ${e.respaldo ? `Última copia: ${corta(e.respaldo)}.` : 'Aún no has hecho ninguna.'}</p>
    <button class="boton" data-a="exportar">Guardar copia</button>${cargar('Cargar una copia', true)}</section>
    <section class="carta"><h2>Tu mes</h2><form data-f="mes" class="abajo"><label>El presupuesto arranca cada mes el día<input name="d" type="number" inputmode="numeric" min="1" max="28" value="${e.diaMes}" required></label><button class="boton claro">Guardar</button></form></section>
    <section class="carta"><h2>Privacidad</h2><p class="suave">La app no tiene cuenta, no manda tus datos a internet y no usa Claude. Cualquiera que abra tu iPhone desbloqueado puede verla.</p></section>
    <button class="boton peligro" data-a="borrartodo">Borrar todos los datos</button>`;

  // ---------- hojas que suben desde abajo ----------
  function hoja(titulo, cuerpo) {
    alCerrar = alCerrar || document.activeElement; const h = $('#hoja');
    h.innerHTML = `<div role="dialog" aria-modal="true" aria-label="${x(titulo)}"><div class="cab"><h2>${x(titulo)}</h2><button class="redondo" data-a="cerrar" aria-label="Cerrar">✕</button></div>${cuerpo}</div>`;
    h.hidden = false; document.body.style.overflow = 'hidden';
    (h.querySelector('[data-foco]') || h.querySelector('.cab button')).focus();
  }
  function cerrar() {
    $('#hoja').hidden = true; $('#hoja').innerHTML = ''; document.body.style.overflow = '';
    if (alCerrar && alCerrar.isConnected) alCerrar.focus({ preventScroll: true }); alCerrar = null;
  }
  const fichas = (n, l, v) => `<div class="fichas" role="group">${l.map(o => `<button type="button" class="ficha" data-a="ficha" data-n="${n}" data-v="${x(o[0])}" aria-pressed="${o[0] === v}">${x(o[1])}</button>`).join('')}<input type="hidden" name="${n}" value="${x(v || '')}"></div>`;
  const fCats = (v, n) => fichas(n || 'c', e.cats.map(c => [c.id, c.ico + ' ' + c.nombre]), v);
  const plata = (n, v, et, foco) => `<label>${et}<input class="valor" name="${n}" inputmode="numeric" data-plata placeholder="$0" autocomplete="off" value="${v ? '$' + L.miles(v) : ''}" required ${foco ? 'data-foco' : ''}></label>`;
  const opcBol = (v, vacio) => `<option value="">${vacio}</option>` + e.bolsillos.map(b => `<option value="${x(b.id)}"${b.id === v ? ' selected' : ''}>${x(b.ico + ' ' + b.nombre)}</option>`).join('');
  const fFecha = (v, n) => `<label>Fecha<input type="date" name="${n || 'f'}" value="${v}" required></label>`;
  const borrar = (a, v) => `<button class="boton peligro abajo" data-a="${a}" data-v="${x(v)}">Borrar</button>`;

  function hMov(m) {
    const nuevo = !m; m = m || { t: 'g', f: ahora(), v: 0 };
    if (m.t === 'b' || m.t === 's') return hoja(m.t === 'b' ? 'Pasado a bolsillo' : 'Sacado del bolsillo', `<form data-f="mov" data-id="${x(m.id)}"><input type="hidden" name="t" value="${m.t}">${plata('v', m.v, 'Valor')}<label>Bolsillo<select name="b" required>${opcBol(m.b, 'Escoge')}</select></label>${fFecha(m.f)}<button class="boton">Guardar</button></form>${borrar('borrarmov', m.id)}`);
    hoja(nuevo ? 'Anotar' : 'Editar movimiento', `<form data-f="mov" data-id="${x(m.id || '')}">${fichas('t', [['g', 'Gasto'], ['i', 'Ingreso']], m.t === 'i' ? 'i' : 'g')}${plata('v', m.v, 'Valor', nuevo)}
      <label>¿Qué fue? (opcional)<input name="n" value="${x(m.n || '')}" autocomplete="off" placeholder="Almuerzo"></label><div data-sol="g" ${m.t === 'i' ? 'hidden' : ''}>${fCats(m.c)}
      <label>Salió de<select name="b">${opcBol(m.b, 'Disponible')}</select></label></div>${fFecha(m.f)}<button class="boton">Guardar</button></form>${nuevo ? '' : borrar('borrarmov', m.id)}`);
  }
  function hRapido(l) {
    leidos = l;
    hoja(l.length > 1 ? `¿Guardo estos ${l.length}?` : '¿Está bien?', `<form data-f="rapidook">${l.map((r, i) => `<div class="leido"><div class="fila" style="margin-bottom:8px"><b style="font-size:18px">${x(r.n || 'Sin nombre')}</b><span class="medio ${r.t === 'i' ? 'bien' : ''}">${r.t === 'i' ? '+' : ''}${$$(r.v)}</span></div>${r.p ? `<div class="nota v" style="margin:0 0 10px">Queda como pagado: ${x(r.pn)}</div>` : ''}${r.t === 'i' ? '<p class="suave">Ingreso</p>' : fCats(r.c, 'c' + i)}</div>`).join('')}${fFecha(ahora())}<button class="boton" data-foco>Guardar</button></form>`);
  }
  function hPagar(oid) {
    const o = L.ocurrencias(e, LEJOS()).find(y => y.id === oid); if (!o) return; const i = o.p.t === 'i';
    hoja(o.p.nombre, `<p class="suave">${i ? 'Lo esperas' : 'Vence'} el ${larga(o.f)}.${o.p.b ? ` Sale del bolsillo "${x(bol(o.p.b).nombre)}": primero pásalo a disponible en la app del banco.` : ''}</p><form data-f="pagar" data-id="${x(oid)}">${plata('v', o.p.v, i ? '¿Cuánto llegó?' : '¿Cuánto pagaste?')}${fFecha(ahora())}<button class="boton">${i ? 'Ya llegó' : 'Ya lo pagué'}</button></form>
      <div class="dos abajo"><button class="boton claro" data-a="verprog" data-v="${x(o.p.id)}">Editar</button><button class="boton claro" data-a="saltar" data-v="${x(oid)}">Esta vez no va</button></div>`);
  }
  function hProg(p) {
    const nuevo = !p; p = p || { t: 'g', rep: 'mes', dia: 10, v: 0 };
    hoja(nuevo ? 'Nuevo pago o ingreso' : 'Editar', `<form data-f="prog" data-id="${x(p.id || '')}">${fichas('t', [['g', 'Pago'], ['i', 'Ingreso']], p.t)}<label>Nombre<input name="nombre" value="${x(p.nombre || '')}" required placeholder="Internet" autocomplete="off"></label>${plata('v', p.v, 'Valor')}
      ${fichas('rep', [['mes', 'Cada mes'], ['una', 'Una sola vez']], p.rep)}<div data-sol2="mes" ${p.rep === 'una' ? 'hidden' : ''}><label>Día del mes<input name="dia" type="number" inputmode="numeric" min="1" max="31" value="${p.dia || 10}"></label></div><div data-sol2="una" ${p.rep === 'una' ? '' : 'hidden'}>${fFecha(p.f || ahora())}</div>
      <div data-sol="g" ${p.t === 'i' ? 'hidden' : ''}>${fCats(p.c)}<label>Sale de<select name="b">${opcBol(p.b, 'Disponible')}</select></label></div><button class="boton">Guardar</button></form>${nuevo ? '' : borrar('borrarprog', p.id)}`);
  }
  function hBol(i) {
    const y = L.bolsillosHoy(e, ahora()).find(z => z.b.id === i), b = y.b;
    const c = /regalo|famil/i.test(b.nombre) ? 'regalos' : /pareja|salida/i.test(b.nombre) ? 'salidas' : 'otros';
    hoja(`${b.ico} ${b.nombre}`, `<p class="medio">${$$(y.tiene)}</p><p class="suave">A hoy deberías tener ${$$(y.debe)}${b.meta ? ` · meta ${$$(b.meta)}` : ''}${b.aporte ? ` · ${planTxt(b)}` : ''}</p>
      <form data-f="bolmov" data-id="${x(i)}">${fichas('t', [['b', 'Guardar'], ['u', 'Gastar'], ['s', 'Sacar']], 'b')}${plata('v', y.falta, 'Valor')}<div data-sol="u" hidden><label>¿En qué?<input name="n" autocomplete="off" placeholder="Regalo"></label>${fCats(c)}</div><button class="boton">Anotar</button></form>
      <button class="boton claro abajo" data-a="editarbol" data-v="${x(i)}">Editar bolsillo</button>`);
  }
  function hBolEd(b) {
    const nuevo = !b; b = b || { ico: '👛' };
    hoja(nuevo ? 'Nuevo bolsillo' : 'Editar bolsillo', `<form data-f="bol" data-id="${x(b.id || '')}"><div style="display:grid;grid-template-columns:76px 1fr;gap:10px"><label>Ícono<input name="ico" value="${x(b.ico)}" maxlength="8"></label><label>Nombre<input name="nombre" value="${x(b.nombre || '')}" required autocomplete="off"></label></div>
      <label>Meta (opcional)<input name="meta" inputmode="numeric" data-plata value="${b.meta ? '$' + L.miles(b.meta) : ''}"></label><label>¿Cuánto guardas cada mes?<input name="aporte" inputmode="numeric" data-plata value="${b.aporte ? '$' + L.miles(b.aporte) : ''}"></label>
      <div class="dos"><label>Desde<input type="date" name="desde" value="${b.desde || ahora()}"></label><label>Día del mes<input type="number" inputmode="numeric" name="dia" min="1" max="31" value="${b.dia || 30}"></label></div>
      ${(b.extras || []).length ? `<p class="suave">Además tiene planeado: ${b.extras.map(y => `${$$(y.v)} el ${corta(y.f)} de ${y.f.slice(0, 4)}`).join(', ')}.</p>` : ''}<button class="boton">Guardar</button></form>${nuevo ? '' : borrar('borrarbol', b.id)}`);
  }
  function hCat(i) {
    const c = cat(i), t = L.topeDe(c, per), solo = c.topes && c.topes[per] != null, r = L.rangoPeriodo(per, e.diaMes);
    hoja(`${c.ico} ${c.nombre}`, `<form data-f="cat" data-id="${x(i)}"><label>Tope del mes (vacío = sin tope)<input class="valor" name="v" inputmode="numeric" data-plata placeholder="Sin tope" value="${t == null ? '' : '$' + L.miles(t)}"></label><label class="marca"><input type="checkbox" name="solo" ${solo ? 'checked' : ''}> Solo para este mes</label><button class="boton">Guardar</button></form>
      <h2 style="margin-top:18px">Este mes</h2>${listaMovs(ordenados().filter(m => m.c === i && (m.t === 'g' || m.t === 'u') && m.f >= r.desde && m.f <= r.hasta))}`);
  }
  const hCuadrar = () => hoja('Cuadrar con el banco', `<p class="suave">Mira en la app del banco el saldo total, con los bolsillos incluidos. Según tus registros debe haber ${$$(L.saldos(e, ahora()).total)}.</p><form data-f="cuadrar">${plata('v', 0, '¿Cuánto dice el banco?', true)}<button class="boton">Comparar</button></form>`);

  // ---------- botones ----------
  const A = {
    ir: v => { pest = v; per = null; pintar(); window.scrollTo(0, 0); $('#vista').focus({ preventScroll: true }); },
    cerrar, nuevo: () => hMov(), cuadrar: hCuadrar, pagar: hPagar, nuevoprog: () => hProg(), nuevobol: () => hBolEd(), verbol: hBol, vercat: hCat,
    verprog: v => hProg(e.prog.find(p => p.id === v)), editarbol: v => hBolEd(bol(v)), vermov: v => hMov(e.movs.find(m => m.id === v)),
    per: v => { per = L.mesMas(per, Number(v)); pintar(); },
    ficha: (v, b) => {
      const g = b.parentElement, f = b.closest('form');
      g.querySelectorAll('.ficha').forEach(y => y.setAttribute('aria-pressed', y === b)); g.querySelector('input').value = v;
      if (b.dataset.n === 't') f.querySelectorAll('[data-sol]').forEach(s => { s.hidden = s.dataset.sol !== v; });
      if (b.dataset.n === 'rep') f.querySelectorAll('[data-sol2]').forEach(s => { s.hidden = s.dataset.sol2 !== v; });
    },
    deshacer: () => { if (!anterior) return; localStorage.setItem(CLAVE, anterior); anterior = null; e = leerDisco(); pintar(); avisar('Listo, lo deshice'); },
    borrarmov: v => { e.movs = e.movs.filter(m => m.id !== v); cerrar(); guardar('Movimiento borrado'); },
    borrarprog: v => { e.prog = e.prog.filter(p => p.id !== v); cerrar(); guardar('Borrado'); },
    borrarbol: v => {
      if (Math.round(L.saldos(e, '9999-12-31').bols[v] || 0) !== 0) return avisar('Primero saca la plata de este bolsillo.');
      e.prog.forEach(p => { if (p.b === v) delete p.b; }); e.bolsillos = e.bolsillos.filter(b => b.id !== v); cerrar(); guardar('Bolsillo borrado');
    },
    saltar: v => { e.saltos.push(v); cerrar(); guardar('Listo, esta vez no se cuenta'); },
    exportar: async () => {
      if (!await compartir(`mi-plata-${ahora()}.json`, JSON.stringify(e), 'application/json')) return;
      e.respaldo = ahora(); localStorage.setItem(CLAVE, JSON.stringify(e)); pintar(); avisar('Copia creada');
    },
    calendario: () => compartir('recordatorios-pagos.ics', L.calendario(e, ahora(), true), 'text/calendar'),
    ajustar: v => { const d = Number(v); e.movs.push({ id: id(), f: ahora(), t: d > 0 ? 'i' : 'g', v: Math.abs(d), c: d > 0 ? null : 'otros', n: 'Sin identificar' }); e.cuadres.push({ f: ahora(), dif: d }); cerrar(); guardar('Cuenta cuadrada'); },
    borrartodo: () => hoja('¿Borrar todo?', '<p style="margin-bottom:14px">Se borran tus movimientos, pagos y bolsillos de este celular. Sin una copia no se pueden recuperar.</p><button class="boton peligro" data-a="borrarya">Sí, borrar todo</button><button class="boton claro abajo" data-a="cerrar">No, volver</button>'),
    borrarya: () => { localStorage.removeItem(CLAVE); e = null; anterior = null; pest = 'hoy'; cerrar(); pintar(); }
  };
  async function compartir(nombre, texto, tipo) {
    const f = new File([texto], nombre, { type: tipo });
    if (/iPhone|iPad|Android/.test(navigator.userAgent) && navigator.canShare && navigator.canShare({ files: [f] })) {
      try { await navigator.share({ files: [f] }); return true; } catch (err) { if (err.name === 'AbortError') return false; }
    }
    const a = document.createElement('a'), u = URL.createObjectURL(f); a.href = u; a.download = nombre; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 30000);
    return true;
  }

  // ---------- formularios ----------
  const F = {
    empezar: d => { e = L.nuevo(ahora()); e.inicio.saldo = aNum(d.v); guardar(); },
    rapido: (d, f) => {
      const l = L.leer(d.t, e, ahora());
      if (!l.length) { f.t.focus(); return avisar(d.t.trim() ? 'Escribe también el valor: almuerzo 15.000' : 'Escribe qué gastaste y cuánto'); }
      hRapido(l);
    },
    rapidook: d => {
      const n = leidos.length;
      leidos.forEach((r, i) => {
        const m = { id: id(), f: d.f, t: r.t, v: r.v, c: r.t === 'i' ? null : d['c' + i] || 'otros', n: r.n };
        if (r.p) { m.p = r.p; m.pf = r.pf; } if (r.b) m.b = r.b; e.movs.push(m);
      });
      cerrar(); guardar(n > 1 ? `Guardé ${n} movimientos` : 'Guardado');
    },
    mov: (d, f) => {
      const v = aNum(d.v); if (!v) return avisar('Falta el valor');
      let m = e.movs.find(y => y.id === f.dataset.id); const viejo = !!m; if (!m) m = { id: id() };
      const t = d.t === 'g' && d.b ? 'u' : d.t, n = d.n == null ? m.n || '' : d.n.trim();
      const c = t === 'g' || t === 'u' ? d.c || L.adivinar(n, e) || 'otros' : null;
      Object.assign(m, { t, v, f: d.f, n, c }); if (t === 'g' || t === 'i') delete m.b; else m.b = d.b;
      if (!viejo) e.movs.push(m); cerrar(); guardar(viejo ? 'Cambio guardado' : 'Guardado');
    },
    pagar: (d, f) => {
      const o = L.ocurrencias(e, LEJOS()).find(y => y.id === f.dataset.id), v = aNum(d.v); if (!o || !v) return avisar('Falta el valor');
      const i = o.p.t === 'i', m = { id: id(), f: d.f, t: i ? 'i' : o.p.b ? 'u' : 'g', v, c: i ? null : o.p.c || 'otros', n: o.p.nombre, p: o.p.id, pf: o.k };
      if (m.t === 'u') m.b = o.p.b; e.movs.push(m); cerrar(); guardar(i ? 'Ingreso anotado' : 'Pago anotado');
    },
    prog: (d, f) => {
      const v = aNum(d.v), nombre = d.nombre.trim(); if (!v || !nombre) return avisar('Falta el nombre o el valor');
      let p = e.prog.find(y => y.id === f.dataset.id);
      const c = { nombre, t: d.t, v, rep: d.rep, c: d.t === 'i' ? null : d.c || L.adivinar(nombre, e) || 'otros' };
      if (d.rep === 'mes') { c.dia = Number(d.dia); if (!(c.dia >= 1 && c.dia <= 31)) return avisar('El día va de 1 a 31'); c.desde = p && p.rep === 'mes' ? p.desde : ahora(); }
      else { if (!d.f) return avisar('Falta la fecha'); c.f = d.f; }
      if (!p) { p = { id: id() }; e.prog.push(p); }
      delete p.b; delete p.f; Object.assign(p, c); if (d.t === 'g' && d.b) p.b = d.b; cerrar(); guardar('Guardado');
    },
    bolmov: (d, f) => {
      const v = aNum(d.v), b = f.dataset.id, s = L.saldos(e, ahora()); if (!v) return avisar('Falta el valor');
      if (d.t !== 'b' && v > (s.bols[b] || 0)) return avisar(`En ese bolsillo solo hay ${$$(s.bols[b] || 0)}`);
      if (d.t === 'b' && v > s.disponible) return avisar(`Solo tienes ${$$(s.disponible)} disponibles`);
      const m = { id: id(), f: ahora(), t: d.t, v, b, n: d.t === 'u' ? (d.n || '').trim() : '' }; if (d.t === 'u') m.c = d.c || 'otros';
      e.movs.push(m); cerrar(); guardar(d.t === 'b' ? 'Guardado en el bolsillo' : 'Anotado');
    },
    bol: (d, f) => {
      const nombre = d.nombre.trim(); if (!nombre) return avisar('Falta el nombre');
      let b = e.bolsillos.find(y => y.id === f.dataset.id); if (!b) { b = { id: id(), extras: [] }; e.bolsillos.push(b); }
      const ap = aNum(d.aporte);
      Object.assign(b, { nombre, ico: d.ico.trim() || '👛', meta: aNum(d.meta) || null, aporte: ap, desde: ap ? d.desde || ahora() : b.desde || null, dia: Math.min(31, Math.max(1, Number(d.dia) || 30)) }); cerrar(); guardar('Guardado');
    },
    cat: (d, f) => {
      const c = cat(f.dataset.id), v = d.v.trim() === '' ? null : aNum(d.v); c.topes = c.topes || {}; delete c.topes[per];
      if (d.solo) { if (v != null) c.topes[per] = v; } else c.tope = v; cerrar(); guardar('Tope guardado');
    },
    mes: d => { e.diaMes = Math.min(28, Math.max(1, Number(d.d) || 1)); per = null; guardar('Guardado'); },
    cuadrar: d => {
      const dif = aNum(d.v) - Math.round(L.saldos(e, ahora()).total);
      if (!dif) { e.cuadres.push({ f: ahora(), dif: 0 }); cerrar(); guardar(); return avisar('¡Cuadrado! Coincide con el banco.'); }
      hoja(dif < 0 ? `Faltan ${$$(-dif)}` : `Sobran ${$$(dif)}`, `<p style="margin-bottom:14px">${dif < 0 ? 'En el banco hay menos de lo que dicen tus registros. Seguramente se te pasó anotar un gasto.' : 'En el banco hay más de lo que dicen tus registros. Puede ser un ingreso sin anotar o un gasto anotado dos veces.'}</p><button class="boton" data-a="nuevo">Anotar lo que faltó</button><button class="boton claro abajo" data-a="ajustar" data-v="${dif}">No sé qué fue: cuadrar así</button>`);
    }
  };

  document.addEventListener('click', ev => {
    if (ev.target.id === 'hoja') return cerrar();
    const b = ev.target.closest('[data-a]'); if (b && A[b.dataset.a]) { ev.preventDefault(); A[b.dataset.a](b.dataset.v, b); }
  });
  document.addEventListener('submit', ev => { const f = ev.target.closest('[data-f]'); if (!f) return; ev.preventDefault(); F[f.dataset.f](Object.fromEntries(new FormData(f)), f); });
  document.addEventListener('keydown', ev => {
    if ($('#hoja').hidden) return; if (ev.key === 'Escape') return cerrar(); if (ev.key !== 'Tab') return;
    const l = [...$('#hoja').querySelectorAll('button,input:not([type=hidden]),select')].filter(n => n.offsetParent), p = l[0], u = l[l.length - 1];
    if (ev.shiftKey && document.activeElement === p) { ev.preventDefault(); u.focus(); } else if (!ev.shiftKey && document.activeElement === u) { ev.preventDefault(); p.focus(); }
  });
  document.addEventListener('input', ev => {
    const t = ev.target; if ('plata' in t.dataset) t.value = /\d/.test(t.value) ? '$' + L.miles(aNum(t.value)) : '';
    if (t.dataset.c === 'buscar') { const q = L.sinTildes(t.value); $('#res').innerHTML = listaMovs(ordenados().filter(m => L.sinTildes([m.n, m.c && cat(m.c).nombre, m.b && bol(m.b).nombre, m.v].join(' ')).includes(q)).slice(0, 200)); }
  });
  document.addEventListener('change', async ev => {
    if (ev.target.dataset.c !== 'importar' || !ev.target.files[0]) return; const arch = ev.target.files[0];
    try {
      const n = L.revisar(JSON.parse(await arch.text())), msg = `Listo: ${n.movs.length} movimientos cargados`;
      const poner = () => { e = n; pest = 'hoy'; guardar(msg); if (navigator.storage && navigator.storage.persist) navigator.storage.persist(); };
      if (!e) return poner();
      A.reemplazar = () => { cerrar(); poner(); };
      hoja('¿Reemplazar tus datos?', `<p style="margin-bottom:14px">El archivo tiene ${n.movs.length} movimientos y reemplaza los ${e.movs.length} que tienes ahora en el celular.</p><button class="boton" data-a="reemplazar">Sí, reemplazar</button><button class="boton claro abajo" data-a="cerrar">No, volver</button>`);
    } catch (err) { avisar(err instanceof SyntaxError ? 'Ese archivo no se puede leer.' : err.message); } finally { ev.target.value = ''; }
  });
  let dia = ahora();
  document.addEventListener('visibilitychange', () => { if (!document.hidden && dia !== ahora() && $('#hoja').hidden) { dia = ahora(); per = null; pintar(); } });
  window.addEventListener('storage', ev => { if (ev.key === CLAVE) { e = leerDisco(); pintar(); } });
  pintar();
  if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
})();
