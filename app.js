// URL del backend en Render (sin barra final)
const API_URL = "https://bitacora-api-i2gl.onrender.com";

/* ---------- ICONOS (SVG propios) ---------- */
const ICONS = {
  bolt: '<path d="M13 2 4 14h7l-1 8 9-12h-7z"/>',
  grid: '<rect x="3" y="3" width="7" height="7"/><rect x="14" y="3" width="7" height="7"/><rect x="3" y="14" width="7" height="7"/><rect x="14" y="14" width="7" height="7"/>',
  dumbbell: '<path d="M6 7v10M3 9v6M18 7v10M21 9v6M6 12h12"/>',
  history: '<path d="M3 12a9 9 0 1 0 3-6.7L3 8M3 3v5h5M12 7v5l3 2"/>',
  list: '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 11v6M14 11v6"/>',
  trophy: '<path d="M8 4h8v5a4 4 0 0 1-8 0zM8 6H4v1a4 4 0 0 0 4 4M16 6h4v1a4 4 0 0 1-4 4M12 13v4M8 21h8M10 17h4"/>',
  flame: '<path d="M12 3c1 4 5 5 5 10a5 5 0 0 1-10 0c0-2 1-3 2-4 0 2 1 3 2 3 0-3-1-5 1-9z"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  timer: '<circle cx="12" cy="13" r="8"/><path d="M12 9v4l3 2M9 2h6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16zM13 7l4 4"/>',
};
const ic = (n, s = 20) => `<svg class="ic" width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${ICONS[n]}</svg>`;
document.querySelectorAll("[data-ic]").forEach(e => e.innerHTML = ic(e.dataset.ic, +e.dataset.s || 20));

let tk = localStorage.getItem("tk"), U = null, EJ = [], SECS = [], HIST = [], AV = [];
let recap = [], vals = { plan: 0, real: 0, ns: 3, reps: 5 }, rpe = 7, ejSel = "";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = f => f.split("-").reverse().join("/");
const kg = n => Number(n).toString();
const RPES = [[2, "Calent.", "#2ee6a0"], [5, "Liviano", "#5af08f"], [7, "Mod.", "#00d9f5"], [8, "Pesado", "#ff9a1f"], [10, "Máx.", "#ff5252"]];

async function api(path, method = "GET", body) {
  const r = await fetch(API_URL + path, { method, headers: { "Content-Type": "application/json", ...(tk ? { Authorization: "Bearer " + tk } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && tk) salir();
  if (!r.ok) throw new Error(d.error || "Error " + r.status);
  return d;
}

/* ---------- AUTH ---------- */
function authTab(login) {
  $("#fLogin").classList.toggle("hide", !login); $("#fReg").classList.toggle("hide", login);
  $("#tLogin").classList.toggle("on", login); $("#tReg").classList.toggle("on", !login); $("#aMsg").textContent = "";
}
$("#tLogin").onclick = () => authTab(true); $("#tReg").onclick = () => authTab(false);
async function entrar(promise) {
  $("#aMsg").textContent = "Conectando… (si el servidor estaba dormido puede tardar ~1 min)";
  try { tk = (await promise).token; localStorage.setItem("tk", tk); await iniciar(); }
  catch (e) { $("#aMsg").textContent = e.message; }
}
$("#fLogin").onsubmit = e => { e.preventDefault(); entrar(api("/api/login", "POST", { usuario: $("#lUser").value, clave: $("#lPass").value })); };
$("#fReg").onsubmit = e => {
  e.preventDefault();
  const bases = {}; document.querySelectorAll(".base").forEach(i => bases[i.dataset.e] = Number(i.value || 0));
  entrar(api("/api/registro", "POST", { usuario: $("#rUser").value, clave: $("#rPass").value, nombre: $("#rNom").value, apellido: $("#rApe").value, nacimiento: $("#rNac").value, bases }));
};
function salir() { tk = null; localStorage.removeItem("tk"); recap = []; $("#app").classList.add("hide"); $("#auth").classList.remove("hide"); $("#aMsg").textContent = ""; }
$("#salir").onclick = salir;

/* ---------- DATOS ---------- */
async function cargar() {
  [U, HIST, AV] = await Promise.all([api("/api/perfil"), api("/api/historial"), api("/api/avances")]);
  EJ = U.ejercicios; SECS = U.secciones;
  if (!EJ.find(e => e.nombre === ejSel)) ejSel = EJ[0]?.nombre || "";
}
async function iniciar() { await cargar(); $("#auth").classList.add("hide"); $("#app").classList.remove("hide"); resetVals(); renderTodo(); ir("dash"); }
const ejer = n => EJ.find(e => e.nombre === n);
const esT = n => ejer(n)?.tipo === "tiempo";
const base = n => Number(ejer(n)?.base || 0);
function resetVals() { vals.ns = 3; if (esT(ejSel)) vals.plan = vals.real = 30; else { vals.plan = vals.real = base(ejSel); vals.reps = 5; } }
const desc = s => Number(s.segundos) > 0 ? `${s.nseries} × ${s.segundos} s` : `${s.nseries}×${s.reps} · ${kg(s.levantado)} kg`;
function sesiones() {
  const m = new Map();
  HIST.forEach(s => { if (!m.has(s.entreno_id)) m.set(s.entreno_id, { id: s.entreno_id, fecha: s.fecha, series: [] }); m.get(s.entreno_id).series.push(s); });
  return [...m.values()];
}
function renderTodo() { rDash(); rLog(); rHist(); rEj(); }
function ir(v) {
  ["dash", "log", "hist", "ej"].forEach(k => $("#v-" + k).classList.toggle("hide", k !== v));
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
  scrollTo(0, 0);
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => ir(b.dataset.v));

/* ---------- INICIO ---------- */
function rDash() {
  const ses = sesiones(), pesos = EJ.filter(e => e.tipo !== "tiempo"), top = [...pesos].sort((a, b) => b.base - a.base)[0];
  const ult = ses.slice(0, 5).reverse();
  const bars = Array.from({ length: 5 }, (_, i) => {
    const s = ult[i - (5 - ult.length)];
    if (!s) return `<div><i style="height:2px"></i>P-${i + 1}</div>`;
    const avg = s.series.reduce((t, x) => t + x.rpe, 0) / s.series.length;
    return `<div title="RPE ${avg.toFixed(1)}"><i style="height:${avg * 10}%"></i>${fmt(s.fecha).slice(0, 5)}</div>`;
  }).join("");
  $("#v-dash").innerHTML = `
    <h2 class="welcome">Bienvenido, <em>${esc(U.nombre)} ${esc(U.apellido)}</em></h2>
    <div class="quote">“La fuerza es un evento neural.”</div>
    <div class="stats">
      <div class="card"><small>Sesiones</small><div class="num">${ses.length}</div><small>Entrenamientos completados</small></div>
      <div class="card"><small>PR estimado</small><div class="num sal">${top ? kg(top.base) : 0}<span> KG</span></div><small>${esc(top?.nombre || "")}</small></div>
      <div class="card wide"><small>Tendencia de intensidad (RPE)</small><div class="bars">${bars}</div></div>
    </div>
    <button class="cta" onclick="ir('log')"><div><h2>Registrar entrenamiento</h2><p>Anotá series, repeticiones y esfuerzo</p></div>${ic("arrow", 30)}</button>
    <h3 class="sec">${ic("flame")} Marcas actuales</h3>
    <div class="bases">${pesos.map(e => `<div><small>${esc(e.nombre)}</small><b>${kg(e.base)}</b> <small style="display:inline">KG</small></div>`).join("")}</div>
    <h3 class="sec">${ic("trophy")} Avances</h3>
    ${AV.length ? AV.map(a => `<div class="av"><div><b>${esc(a.ejercicio)}</b><br><small>${fmt(a.fecha)}</small></div><div>${kg(a.anterior)} → <b>${kg(a.nuevo)} kg</b> <span class="up">+${kg(+(a.nuevo - a.anterior).toFixed(2))}</span></div></div>`).join("")
      : `<div class="empty">Todavía no superaste ninguna marca. ¡A entrenar!</div>`}`;
}

/* ---------- REGISTRAR ENTRENAMIENTO ---------- */
const ctr = (k, cls, t) => {
  const [a, b, f] = t ? [30, 10, 5] : [5, 2.5, 1], u = t ? "S" : "KG";
  return `<div class="ctr ${cls}"><div class="cb"><button data-k="${k}" data-d="${a}">+${a}</button><button data-k="${k}" data-d="${-a}">-${a}</button></div>
  <b id="c-${k}">${kg(vals[k])}</b><div class="cb"><button data-k="${k}" data-d="${b}">+${b}</button><button data-k="${k}" data-d="${-b}">-${b}</button></div>
  <div class="fine"><button data-k="${k}" data-d="${-f}">-${f} ${u}</button><button data-k="${k}" data-d="${f}">+${f} ${u}</button></div></div>`;
};
const stp = (k, l) => `<div class="stp"><span class="lbl">${l}</span><div><button data-k="${k}" data-d="-1">-</button><b id="c-${k}">${vals[k]}</b><button data-k="${k}" data-d="1">+</button></div></div>`;

function rLog() {
  const t = esT(ejSel), u = t ? "seg" : "kg";
  const sid = e => (SECS.find(s => s.id === e.seccion_id) ? e.seccion_id : 0), sec = ejer(ejSel) ? sid(ejer(ejSel)) : 0;
  const secs = [...SECS.filter(s => EJ.some(e => sid(e) === s.id)).map(s => [s.id, s.nombre])];
  if (EJ.some(e => sid(e) === 0)) secs.push([0, "Sin sección"]);
  const enSec = EJ.filter(e => sid(e) === sec);
  $("#v-log").innerHTML = `<h2 style="color:var(--cyl);margin-bottom:14px">Registrar entrenamiento</h2><div class="logg"><div class="card">
    <div style="display:grid;gap:12px">
      <label>Sección<select id="selS">${secs.map(s => `<option value="${s[0]}" ${s[0] === sec ? "selected" : ""}>${esc(s[1])}</option>`).join("")}</select></label>
      <label>Ejercicio<select id="sel">${enSec.map(e => `<option ${e.nombre === ejSel ? "selected" : ""}>${esc(e.nombre)}</option>`).join("")}</select></label></div>
    ${t ? `<p class="lbl" style="color:var(--sal);margin:10px 0 0">Ejercicio por tiempo</p>` : `<p class="lbl" style="color:var(--sal);margin:10px 0 0">Marca actual de 1 repetición: <span>${kg(base(ejSel))}</span> kg</p>`}
    <div class="pair"><div><span class="lbl">${t ? "Duración planificada" : "Carga planificada"} (${u})</span>${ctr("plan", "", t)}</div>
      <div><span class="lbl">${t ? "Duración real" : "Peso usado"} (${u})</span>${ctr("real", "r", t)}</div></div>
    <div class="pair">${stp("ns", "Series")}${t ? "" : stp("reps", "Repeticiones")}</div>
    <span class="lbl">Nivel de esfuerzo (RPE)</span>
    <div class="rpe">${RPES.map(r => `<button style="--c:${r[2]}" class="${r[0] === rpe ? "on" : ""}" data-r="${r[0]}"><b>${r[0]}</b><span>${r[1]}</span></button>`).join("")}</div>
    <button class="big sal" id="commit">Agregar al resumen</button></div>
    <div class="card"><h3 style="color:var(--cyl);font-size:.95rem">Resumen de sesión</h3><div id="recap" style="margin:14px 0"></div>
    <button class="big" id="fin" ${recap.length ? "" : "disabled"}>Finalizar y guardar sesión</button></div></div>`;
  $("#selS").onchange = e => { ejSel = EJ.find(x => sid(x) === +e.target.value)?.nombre || ejSel; resetVals(); rLog(); };
  $("#sel").onchange = e => { ejSel = e.target.value; resetVals(); rLog(); };
  document.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { rpe = +b.dataset.r; document.querySelectorAll("[data-r]").forEach(x => x.classList.toggle("on", x === b)); });
  $("#commit").onclick = commit; $("#fin").onclick = finalizar; rRecap();
}
function rRecap() {
  $("#recap").innerHTML = recap.length ? recap.map((s, i) => `<div class="rec"><div><b>${esc(s.ejercicio)}</b><br><small class="lbl">${desc(s)}</small></div>
    <div><span class="tag">RPE ${s.rpe}</span> ${s.pr ? '<span class="tag pr">PR</span>' : ""}</div><button class="x" data-del="${i}">${ic("trash", 18)}</button></div>`).join("")
    : `<div class="empty">Sin ejercicios en esta sesión.<br>Listo para registrar…</div>`;
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    const s = recap.splice(+b.dataset.del, 1)[0];
    if (s.pr) ejer(s.ejercicio).base = s.anterior;
    rLog(); rDash();
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-d]"); if (!b || !b.dataset.k) return;
  const k = b.dataset.k, min = (k === "ns" || k === "reps") ? 1 : 0;
  vals[k] = Math.max(min, +(vals[k] + +b.dataset.d).toFixed(2)); $("#c-" + k).textContent = kg(vals[k]);
});

function commit() {
  if (vals.real <= 0) return;
  const ej = ejer(ejSel);
  if (ej.tipo === "tiempo") return agregar({ ejercicio: ejSel, planificado: vals.plan, levantado: 0, segundos: vals.real, nseries: vals.ns, reps: 1, rpe, pr: false });
  const est = vals.reps > 1 ? +(vals.real * (1 + vals.reps / 30)).toFixed(1) : vals.real; // 1RM estimado (Epley)
  const s = { ejercicio: ejSel, planificado: vals.plan, levantado: vals.real, segundos: 0, nseries: vals.ns, reps: vals.reps, rpe, pr: false, estimado: est };
  const b = Number(ej.base);
  if (b > 0 && est > b) {
    $("#modal").innerHTML = `<div class="mbox"><div class="mrow">${ic("flame", 34)}${ic("trophy", 34)}</div><h2>¡Nuevo récord personal!</h2>
      <div class="card" style="margin:14px 0"><h3 style="color:#fff">${esc(ejSel)}</h3><div class="num">${kg(est)} <span>KG</span></div>
      <small>${vals.reps > 1 ? `1RM estimado con ${vals.reps} reps × ${kg(vals.real)} kg` : "Levantamiento de 1 repetición"}</small><br>
      <small>Marca anterior: ${kg(b)} kg (+${kg(+(est - b).toFixed(2))} kg)</small></div>
      <small>¿Actualizar tu marca?</small><button class="big" id="mOk">Confirmar</button><button class="big" id="mNo" style="background:none;border:1px solid var(--line);color:var(--mut)">Mantener original</button></div>`;
    $("#modal").classList.remove("hide");
    $("#mOk").onclick = () => { s.pr = true; s.anterior = b; ej.base = est; agregar(s); };
    $("#mNo").onclick = () => agregar(s);
  } else agregar(s);
}
function agregar(s) { $("#modal").classList.add("hide"); recap.push(s); rLog(); rDash(); }

async function finalizar() {
  $("#fin").disabled = true;
  try {
    const d = new Date(), fecha = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
    await api("/api/sesiones", "POST", { fecha, series: recap });
    recap = []; await cargar(); resetVals(); renderTodo(); ir("dash");
  } catch (e) { alert(e.message); $("#fin").disabled = false; }
}

/* ---------- HISTORIAL ---------- */
let q = "";
function rHist() {
  const ses = sesiones().filter(s => !q || fmt(s.fecha).includes(q) || s.series.some(x => x.ejercicio.toLowerCase().includes(q.toLowerCase())));
  $("#v-hist").innerHTML = `<div class="row2" style="align-items:end;justify-content:space-between;flex-wrap:wrap"><h2 style="color:var(--cyl)">Historial</h2>
    <input id="q" placeholder="Buscar ejercicio o fecha…" value="${esc(q)}" style="max-width:280px"></div><div style="margin-top:16px">
    ${ses.map(s => { const mx = Math.max(...s.series.map(x => Number(x.levantado)));
      return `<div class="hrow"><div class="hh" data-h="${s.id}"><div><h3>${fmt(s.fecha)}</h3><small class="lbl">${s.series.length} ejercicios</small></div>
      <div style="text-align:right"><small class="lbl">Carga máx.</small><b style="color:var(--sal)">${mx > 0 ? kg(mx) + " kg" : "—"}</b></div>
      <button class="x" data-ds="${s.id}">${ic("trash", 18)}</button></div>
      <div class="hb hide" id="h${s.id}">${s.series.map(x => `<div class="rec"><div><b>${esc(x.ejercicio)}</b><br><small class="lbl">${desc(x)}</small></div><div><span class="tag">RPE ${x.rpe}</span> ${x.pr ? '<span class="tag pr">PR</span>' : ""}</div></div>`).join("")}</div></div>`; }).join("") || '<div class="empty">Sin sesiones guardadas.</div>'}</div>`;
  $("#q").oninput = e => { q = e.target.value; const p = e.target.selectionStart; rHist(); const i = $("#q"); i.focus(); i.setSelectionRange(p, p); };
  document.querySelectorAll("[data-h]").forEach(h => h.onclick = ev => { if (!ev.target.closest("[data-ds]")) $("#h" + h.dataset.h).classList.toggle("hide"); });
  document.querySelectorAll("[data-ds]").forEach(b => b.onclick = async () => {
    if (!confirm("¿Eliminar esta sesión?")) return;
    await api("/api/sesiones?id=" + b.dataset.ds, "DELETE"); await cargar(); renderTodo();
  });
}

/* ---------- EJERCICIOS Y SECCIONES ---------- */
async function accion(fn) { try { await fn(); await cargar(); resetVals(); renderTodo(); ir("ej"); } catch (e) { alert(e.message); } }
function rEj() {
  $("#v-ej").innerHTML = `<h2 style="color:var(--cyl)">Base de ejercicios</h2><p class="lbl" style="margin:6px 0 16px">Organizá tus ejercicios por secciones</p>
    <h3 class="sec">Secciones</h3>
    <div class="row2"><input id="nSec" placeholder="Ej: Potencia, Pierna, Elongación…"><button class="big" id="addSec" style="padding:0 18px">${ic("plus")}</button></div>
    <div class="chips">${SECS.map(s => `<div class="chip">${esc(s.nombre)}<button class="x" data-rs="${s.id}" title="Renombrar">${ic("edit", 16)}</button><button class="x" data-xs="${s.id}" title="Eliminar">${ic("trash", 16)}</button></div>`).join("") || '<span class="empty">Todavía no hay secciones</span>'}</div>
    <h3 class="sec">Agregar ejercicio</h3>
    ${SECS.length ? `<div class="frm"><label>Nombre<input id="nEj" placeholder="Ej: Peso muerto"></label>
      <label>Sección<select id="nSc">${SECS.map(s => `<option value="${s.id}">${esc(s.nombre)}</option>`).join("")}</select></label>
      <label>Tipo<select id="nTp"><option value="peso">Con peso (kg)</option><option value="tiempo">Por tiempo (seg)</option></select></label>
      <label id="lBs">1RM (kg)<input id="nBs" type="number" min="0" step="0.5" placeholder="0"></label>
      <button class="big" id="addEj" style="padding:14px">Agregar</button></div>` : '<p class="msg">Creá una sección antes de agregar ejercicios.</p>'}
    ${SECS.map(s => `<h3 class="sec">${esc(s.nombre)}</h3><div class="exg" style="margin-top:0">${EJ.filter(e => e.seccion_id === s.id).map(e => `<div class="rec"><div><b>${esc(e.nombre)}</b> ${e.estandar ? '<span class="tag">ESTÁNDAR</span>' : ""}${e.tipo === "tiempo" ? '<span class="tag">TIEMPO</span>' : ""}<br><small class="lbl">${e.tipo === "tiempo" ? "Por tiempo" : kg(e.base) + " kg"}</small></div>
      ${e.estandar ? "" : `<button class="x" data-de="${e.id}">${ic("trash", 18)}</button>`}</div>`).join("") || '<span class="empty" style="padding:0">Sin ejercicios</span>'}</div>`).join("")}`;
  $("#addSec").onclick = () => accion(() => api("/api/secciones", "POST", { nombre: $("#nSec").value }));
  document.querySelectorAll("[data-rs]").forEach(b => b.onclick = () => {
    const s = SECS.find(x => x.id == b.dataset.rs), n = prompt("Nuevo nombre de la sección:", s.nombre);
    if (n && n.trim()) accion(() => api("/api/secciones?id=" + s.id, "PUT", { nombre: n }));
  });
  document.querySelectorAll("[data-xs]").forEach(b => b.onclick = () => { if (confirm("¿Eliminar esta sección?")) accion(() => api("/api/secciones?id=" + b.dataset.xs, "DELETE")); });
  if ($("#nTp")) {
    $("#nTp").onchange = e => $("#lBs").classList.toggle("hide", e.target.value === "tiempo");
    $("#addEj").onclick = () => accion(() => api("/api/ejercicios", "POST", { nombre: $("#nEj").value, seccion_id: $("#nSc").value, tipo: $("#nTp").value, base: $("#nBs").value }));
  }
  document.querySelectorAll("[data-de]").forEach(b => b.onclick = () => accion(() => api("/api/ejercicios?id=" + b.dataset.de, "DELETE")));
}

if (tk) iniciar().catch(() => salir());
