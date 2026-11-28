// URL del backend en Render (sin barra final)
const API_URL = "https://bitacora-api-i2gl.onrender.com";

let tk = localStorage.getItem("tk"), U = null, EJ = [], HIST = [], AV = [];
let recap = [], vals = { plan: 0, real: 0 }, rpe = 7, ejSel = "";
const $ = s => document.querySelector(s);
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = f => f.split("-").reverse().join("/");
const kg = n => Number(n).toString();
const RPES = [[2, "Calent.", "Esfuerzo mínimo", "#2ee6a0"], [5, "Liviano", "Fácil, rápido", "#5af08f"], [7, "Mod.", "Carga sólida", "#00d9f5"], [8, "Pesado", "Serie dura", "#ff9a1f"], [10, "Máx.", "Límite absoluto", "#ff5252"]];

async function api(path, method = "GET", body) {
  const r = await fetch(API_URL + path, { method, headers: { "Content-Type": "application/json", ...(tk ? { Authorization: "Bearer " + tk } : {}) }, body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  if (r.status === 401 && tk) { salir(); }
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
  EJ = U.ejercicios;
  if (!EJ.find(e => e.nombre === ejSel)) ejSel = EJ[0]?.nombre || "";
}
async function iniciar() {
  await cargar();
  $("#auth").classList.add("hide"); $("#app").classList.remove("hide");
  resetVals(); renderTodo(); ir("dash");
}
const base = n => Number(EJ.find(e => e.nombre === n)?.base || 0);
function resetVals() { vals.plan = vals.real = base(ejSel); }
function sesiones() {
  const m = new Map();
  HIST.forEach(s => { if (!m.has(s.entreno_id)) m.set(s.entreno_id, { id: s.entreno_id, fecha: s.fecha, series: [] }); m.get(s.entreno_id).series.push(s); });
  return [...m.values()];
}
function renderTodo() { rDash(); rLog(); rHist(); rEj(); }

/* ---------- NAV ---------- */
function ir(v) {
  ["dash", "log", "hist", "ej"].forEach(k => $("#v-" + k).classList.toggle("hide", k !== v));
  document.querySelectorAll("nav button").forEach(b => b.classList.toggle("on", b.dataset.v === v));
  scrollTo(0, 0);
}
document.querySelectorAll("nav button").forEach(b => b.onclick = () => ir(b.dataset.v));

/* ---------- DASHBOARD ---------- */
function rDash() {
  const ses = sesiones(), top = [...EJ].sort((a, b) => b.base - a.base)[0];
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
    <button class="cta" onclick="ir('log')"><div><h2>Iniciar sesión ▶</h2><p>Registrá tu entrenamiento con pesas</p></div><h2>→</h2></button>
    <h3 class="sec">🔥 Marcas actuales</h3>
    <div class="bases">${EJ.map(e => `<div><small>${esc(e.nombre)}</small><b>${kg(e.base)}</b> <small style="display:inline">KG</small></div>`).join("")}</div>
    <h3 class="sec">🏆 Avances</h3>
    ${AV.length ? AV.map(a => `<div class="av"><div><b>${esc(a.ejercicio)}</b><br><small>${fmt(a.fecha)}</small></div><div>${kg(a.anterior)} → <b>${kg(a.nuevo)} kg</b> <span class="up">+${kg(+(a.nuevo - a.anterior).toFixed(2))}</span></div></div>`).join("")
      : `<div class="empty">Todavía no superaste ninguna marca. ¡A entrenar!</div>`}`;
}

/* ---------- LOG ---------- */
const ctr = (k, cls) => `<div class="ctr ${cls}">
  <div class="cb"><button data-k="${k}" data-d="5">+5</button><button data-k="${k}" data-d="-5">-5</button></div>
  <b id="c-${k}">${kg(vals[k])}</b>
  <div class="cb"><button data-k="${k}" data-d="2.5">+2.5</button><button data-k="${k}" data-d="-2.5">-2.5</button></div>
  <div class="fine"><button data-k="${k}" data-d="-1">-1 KG</button><button data-k="${k}" data-d="1">+1 KG</button></div></div>`;

function rLog() {
  $("#v-log").innerHTML = `<div class="logg"><div class="card">
    <label>Ejercicio<select id="sel">${EJ.map(e => `<option ${e.nombre === ejSel ? "selected" : ""}>${esc(e.nombre)}</option>`).join("")}</select></label>
    <p class="lbl" style="color:var(--sal);margin:10px 0 0">Marca actual de 1 repetición: <span id="bs">${kg(base(ejSel))}</span> kg</p>
    <div class="pair"><div><span class="lbl">Carga planificada (kg)</span>${ctr("plan", "")}</div><div><span class="lbl">Peso levantado (kg)</span>${ctr("real", "r")}</div></div>
    <span class="lbl">Nivel de esfuerzo (RPE)</span>
    <div class="rpe">${RPES.map(r => `<button style="--c:${r[3]}" class="${r[0] === rpe ? "on" : ""}" data-r="${r[0]}"><b>${r[0]}</b><span>${r[1]}</span></button>`).join("")}</div>
    <button class="big sal" id="commit">Registrar serie</button></div>
    <div class="card"><h3 style="color:var(--cyl);font-size:.95rem">Resumen de sesión</h3><div id="recap" style="margin:14px 0"></div>
    <button class="big" id="fin" ${recap.length ? "" : "disabled"}>Finalizar y guardar sesión</button></div></div>`;
  $("#sel").onchange = e => { ejSel = e.target.value; resetVals(); rLog(); };
  document.querySelectorAll("[data-r]").forEach(b => b.onclick = () => { rpe = +b.dataset.r; document.querySelectorAll("[data-r]").forEach(x => x.classList.toggle("on", x === b)); });
  $("#commit").onclick = commit; $("#fin").onclick = finalizar; rRecap();
}
function rRecap() {
  $("#recap").innerHTML = recap.length ? recap.map((s, i) => `<div class="rec"><div><b>${esc(s.ejercicio)}</b><br><small class="lbl">Plan ${kg(s.planificado)} kg</small></div>
    <div><b style="color:var(--cy)">${kg(s.levantado)} kg</b> <span class="tag">RPE ${s.rpe}</span> ${s.pr ? '<span class="tag pr">PR</span>' : ""}</div><button class="x" data-del="${i}">🗑</button></div>`).join("")
    : `<div class="empty">Sin series en esta sesión.<br>Listo para registrar…</div>`;
  document.querySelectorAll("[data-del]").forEach(b => b.onclick = () => {
    const s = recap.splice(+b.dataset.del, 1)[0];
    if (s.pr) EJ.find(e => e.nombre === s.ejercicio).base = s.anterior;
    rLog(); rDash();
  });
}
document.addEventListener("click", e => {
  const b = e.target.closest("[data-d]"); if (!b) return;
  const k = b.dataset.k; vals[k] = Math.max(0, +(vals[k] + +b.dataset.d).toFixed(2)); $("#c-" + k).textContent = kg(vals[k]);
});

function commit() {
  if (vals.real <= 0) return;
  const s = { ejercicio: ejSel, planificado: vals.plan, levantado: vals.real, rpe, pr: false };
  const ej = EJ.find(e => e.nombre === ejSel), b = Number(ej.base);
  if (b > 0 && vals.real > b) {
    $("#modal").innerHTML = `<div class="mbox"><div style="font-size:2rem">🔥🏆🏅</div><h2>¡Nuevo récord personal!</h2>
      <div class="card" style="margin:14px 0"><h3 style="color:#fff">${esc(ejSel)}</h3><div class="num">${kg(vals.real)} <span>KG</span></div>
      <small>Marca anterior: ${kg(b)} kg (+${kg(+(vals.real - b).toFixed(2))} kg)</small></div>
      <small>¿Actualizar tu marca?</small><button class="big" id="mOk">Confirmar</button><button class="big" id="mNo" style="background:none;border:1px solid var(--line);color:var(--mut)">Mantener original</button></div>`;
    $("#modal").classList.remove("hide");
    $("#mOk").onclick = () => { s.pr = true; s.anterior = b; ej.base = vals.real; agregar(s); };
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
    ${ses.map(s => `<div class="hrow"><div class="hh" data-h="${s.id}"><div><h3>${fmt(s.fecha)}</h3><small class="lbl">${s.series.length} series</small></div>
      <div style="text-align:right"><small class="lbl">Carga máx.</small><b style="color:var(--sal)">${kg(Math.max(...s.series.map(x => x.levantado)))} kg</b></div>
      <button class="x" data-ds="${s.id}">🗑</button></div>
      <div class="hb hide" id="h${s.id}">${s.series.map(x => `<div class="rec"><b>${esc(x.ejercicio)}</b><div>${kg(x.levantado)} kg <span class="tag">RPE ${x.rpe}</span> ${x.pr ? '<span class="tag pr">PR</span>' : ""}</div></div>`).join("")}</div></div>`).join("") || '<div class="empty">Sin sesiones guardadas.</div>'}</div>`;
  $("#q").oninput = e => { q = e.target.value; const p = e.target.selectionStart; rHist(); const i = $("#q"); i.focus(); i.setSelectionRange(p, p); };
  document.querySelectorAll("[data-h]").forEach(h => h.onclick = ev => { if (!ev.target.closest("[data-ds]")) $("#h" + h.dataset.h).classList.toggle("hide"); });
  document.querySelectorAll("[data-ds]").forEach(b => b.onclick = async () => {
    if (!confirm("¿Eliminar esta sesión?")) return;
    await api("/api/sesiones?id=" + b.dataset.ds, "DELETE"); await cargar(); renderTodo();
  });
}

/* ---------- EJERCICIOS ---------- */
function rEj() {
  $("#v-ej").innerHTML = `<h2 style="color:var(--cyl)">Base de ejercicios</h2><p class="lbl" style="margin:6px 0 16px">Definí tus movimientos y su marca de 1 repetición</p>
    <div class="row2"><input id="nEj" placeholder="Ej: Press militar, Peso muerto…"><input id="nBs" type="number" min="0" step="0.5" placeholder="1RM kg" style="max-width:110px"><button class="big" id="addEj" style="padding:0 18px">+</button></div>
    <p class="msg" id="eMsg"></p>
    <div class="exg">${EJ.map(e => `<div class="rec"><div><b>${esc(e.nombre)}</b> ${e.estandar ? '<span class="tag">STANDARD</span>' : ""}<br><small class="lbl">${kg(e.base)} kg</small></div>
      ${e.estandar ? "" : `<button class="x" data-de="${e.id}">🗑</button>`}</div>`).join("")}</div>`;
  $("#addEj").onclick = async () => {
    try { await api("/api/ejercicios", "POST", { nombre: $("#nEj").value, base: $("#nBs").value }); await cargar(); renderTodo(); ir("ej"); }
    catch (e) { $("#eMsg").textContent = e.message; }
  };
  document.querySelectorAll("[data-de]").forEach(b => b.onclick = async () => { await api("/api/ejercicios?id=" + b.dataset.de, "DELETE"); await cargar(); renderTodo(); ir("ej"); });
}

if (tk) iniciar().catch(() => salir());
