// URL del backend. Local: http://localhost:8080 — En Render: la URL de tu Web Service
const API_URL = "https://bitacora-api-i2gl.onrender.com";
const token = new URLSearchParams(location.search).get("t") || "demo"; // el QR apunta a  ...?t=TOKEN
const $ = s => document.querySelector(s);

async function api(path, opts) {
  const r = await fetch(API_URL + path, opts);
  const data = await r.json();
  if (!r.ok) throw new Error(data.error || "Error " + r.status);
  return data;
}

const esc = s => String(s).replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const ton = s => s.series * s.reps * s.peso;
const e1rm = s => s.peso * (1 + s.reps / 30); // fórmula de Epley

async function cargar() {
  try {
    const a = await api("/api/atleta?token=" + encodeURIComponent(token));
    $("#atleta").textContent = a.nombre + (a.club ? " · " + a.club : "");
    const ses = await api("/api/sesiones?token=" + encodeURIComponent(token));
    render(ses);
  } catch (e) {
    $("#atleta").textContent = "No se pudo conectar: " + e.message + " (si es la primera vez, el servidor puede tardar ~1 min en despertar)";
  }
}

function render(ses) {
  const hace7 = Date.now() - 7 * 864e5;
  const total = ses.reduce((t, s) => t + ton(s), 0);
  const semana = ses.filter(s => new Date(s.fecha + "T00:00:00") >= hace7).reduce((t, s) => t + ton(s), 0);
  $("#tTotal").textContent = Math.round(total) + " kg";
  $("#tSemana").textContent = Math.round(semana) + " kg";
  $("#rpeProm").textContent = ses.length ? (ses.reduce((t, s) => t + s.rpe, 0) / ses.length).toFixed(1) : "–";

  const prs = {};
  ses.forEach(s => { prs[s.ejercicio] = Math.max(prs[s.ejercicio] || 0, e1rm(s)); });
  $("#prs").innerHTML = Object.entries(prs).map(([e, v]) => `<li><span>${esc(e)}</span><b>${v.toFixed(1)} kg</b></li>`).join("") || "<li>Sin registros todavía</li>";

  $("#tabla").innerHTML = ses.map(s =>
    `<tr><td>${esc(s.fecha)}</td><td>${esc(s.ejercicio)}</td><td>${s.peso}</td><td>${s.series}x${s.reps}</td><td>${s.rpe}</td></tr>`).join("");
}

$("#guardar").addEventListener("click", async () => {
  const body = { token };
  ["ejercicio", "peso", "series", "reps", "rpe"].forEach(k => body[k] = $("#" + k).value);
  try {
    await api("/api/sesiones", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) });
    $("#msg").textContent = "Guardado ✔";
    ["ejercicio", "peso", "series", "reps", "rpe"].forEach(k => $("#" + k).value = "");
    cargar();
  } catch (e) { $("#msg").textContent = "Error: " + e.message; }
});

cargar();
