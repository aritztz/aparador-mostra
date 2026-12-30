// Muestra: no envía nada. La foto vive en la memoria de esta página y desaparece al cerrarla.
const $ = s => document.querySelector(s), visor = $("#v1"), video = $("#video"), aparador = $("#aparador");
const TIPUS = ["Roba", "Calçat", "Complement"], NO = "No ho sé";
const TALLES = { Roba: ["XS", "S", "M", "L", "XL", "XXL"], "Calçat": Array.from({ length: 12 }, (_, i) => String(35 + i)) };
const TANCAT = ["01-01", "01-06", "12-25", "12-26"]; // festivos de ejemplo; también cierra el domingo
let font = aparador, zoom = 1, px = .5, py = .5, corrent = null, intent = 0, ocupat = false;
const tria = { tipus: "", talla: "", color: "El de la foto", dia: "Encara no ho sé" };

function vista(n) {
  for (const i of [1, 2, 3]) $("#v" + i).hidden = i !== n;
  scrollTo(0, 0); $(`#v${n} h1`).focus({ preventScroll: true });
  if (n === 1) colloca();
}

/* ---- Visor: lo que queda dentro del marco es lo que se guarda ---- */
const mida = () => font === video ? [video.videoWidth, video.videoHeight] : [4000, 3000];
function colloca() {
  const [w, h] = mida(); if (!w || visor.hidden) return;
  const W = visor.clientWidth, H = visor.clientHeight, m = $("#marc").getBoundingClientRect(), s = Math.max(W / w, H / h) * zoom;
  // el punto (px, py) de la imagen queda en el centro del marco, sin dejar huecos en la pantalla
  const pos = (p, mig, llarg, tot) => Math.min(0, Math.max(tot - llarg, mig - p * llarg));
  const x = pos(px, m.left + m.width / 2, w * s, W), y = pos(py, m.top + m.height / 2, h * s, H);
  Object.assign(font.style, { left: x + "px", top: y + "px", width: w * s + "px", height: h * s + "px" });
  return { s, x, y, m };
}
addEventListener("resize", colloca); video.addEventListener("resize", colloca);
document.fonts.ready.then(colloca);

function posaZoom(z) { zoom = z; for (const b of document.querySelectorAll("[data-z]")) b.setAttribute("aria-pressed", +b.dataset.z === z); colloca(); }
for (const b of document.querySelectorAll("[data-z]")) b.onclick = () => posaZoom(+b.dataset.z);

function para() { intent++; corrent?.getTracks().forEach(t => t.stop()); corrent = null; video.srcObject = null; }
function apunt(f, text) {
  font = f; video.hidden = f !== video; aparador.hidden = f !== aparador; px = py = .5;
  visor.classList.toggle("mou", f === aparador);
  $("#inici").hidden = true; $("#disparador").hidden = false; $("#estat").textContent = text; posaZoom(1);
}
const mostra = (text = "Arrossega per apuntar") => { para(); apunt(aparador, text); };
async function camera() {
  para(); const jo = intent;
  if (!navigator.mediaDevices?.getUserMedia) return mostra("Aquí no es pot obrir la càmera. Prova-ho amb l'aparador de mostra.");
  $("#obre").disabled = true; $("#estat").textContent = "Dona permís a la càmera";
  try {
    const c = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: "environment" }, width: { ideal: 1920 }, height: { ideal: 1440 } } });
    if (jo !== intent) return c.getTracks().forEach(t => t.stop());
    corrent = c; video.srcObject = c; await video.play();
    if (jo !== intent) return;
    apunt(video, "Posa-ho dins del marc");
  } catch { if (jo === intent) mostra("No s'ha pogut obrir la càmera. Prova-ho amb l'aparador de mostra."); }
  finally { $("#obre").disabled = false; }
}
$("#obre").onclick = camera; $("#prova").onclick = () => mostra();
// Al salir de la página se apaga la cámara; al volver se enciende
document.addEventListener("visibilitychange", () => { if (font !== video || visor.hidden) return; document.hidden ? para() : camera(); });

// Arrastrar el escaparate dibujado
let dit = null;
visor.addEventListener("pointerdown", e => { if (font !== aparador || $("#disparador").hidden || e.target.closest("button")) return; dit = [e.clientX, e.clientY]; visor.setPointerCapture(e.pointerId); });
visor.addEventListener("pointermove", e => {
  if (!dit) return; const { s, x, y, m } = colloca(), [w, h] = mida();
  // se parte de lo que hay en el centro ahora, para que el borde no se quede pegado
  px = (m.left + m.width / 2 - x - (e.clientX - dit[0])) / (w * s); py = (m.top + m.height / 2 - y - (e.clientY - dit[1])) / (h * s);
  dit = [e.clientX, e.clientY]; colloca();
});
for (const t of ["pointerup", "pointercancel"]) visor.addEventListener(t, () => dit = null);

/* ---- Foto ---- */
function retalla(img, sx, sy, sw, sh) {
  const k = Math.min(1, 1400 / Math.max(sw, sh)), c = document.createElement("canvas");
  c.width = Math.round(sw * k); c.height = Math.round(sh * k);
  c.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, c.width, c.height);
  return c.toDataURL("image/jpeg", .85);
}
async function posaFoto(url) {
  $("#feta").src = $("#enviada").src = url; await $("#feta").decode();
  for (const q of ["#marca", "#marca2"]) $(q).hidden = true; // sin círculo hasta que toque una pieza
  para(); vista(2);
}
$("#dispara").onclick = async () => {
  if (ocupat) return; ocupat = true;
  try {
    const { s, x, y, m } = colloca(), url = retalla(font, (m.left - x) / s, (m.top - y) / s, m.width / s, m.height / s);
    visor.classList.add("enfoca"); await new Promise(r => setTimeout(r, 380));
    await posaFoto(url);
  } catch { $("#estat").textContent = "La foto no ha sortit. Torna-ho a provar."; }
  visor.classList.remove("enfoca"); ocupat = false;
};
$("#tria").onclick = () => $("#fitxer").click();
$("#fitxer").onchange = async e => {
  const f = e.target.files[0]; e.target.value = ""; if (!f) return;
  const u = URL.createObjectURL(f), i = new Image(); i.src = u;
  try { await i.decode(); await posaFoto(retalla(i, 0, 0, i.naturalWidth, i.naturalHeight)); }
  catch { $("#estat").textContent = "Aquesta foto no es pot obrir. Prova'n una altra."; }
  URL.revokeObjectURL(u);
};
const repeteix = () => { const cam = font === video; vista(1); cam ? camera() : colloca(); };
$("#repeteix").onclick = repeteix;

function marca(x, y) { for (const q of ["#marca", "#marca2"]) $(q).hidden = false, Object.assign($(q).style, { left: x + "%", top: y + "%" }); }
$("#foto").onclick = e => { const r = $("#foto").getBoundingClientRect(); marca((e.clientX - r.left) / r.width * 100, (e.clientY - r.top) / r.height * 100); };

/* ---- Especificaciones ---- */
function opcions(id, llista) {
  $("#" + id).replaceChildren(...llista.map(t => {
    const b = document.createElement("button"); b.type = "button"; b.textContent = t; b.setAttribute("aria-pressed", tria[id] === t);
    if (id === "talla" && t === NO) b.className = "ample";
    b.onclick = () => {
      tria[id] = t; $("#error").textContent = "";
      for (const o of $("#" + id).children) o.setAttribute("aria-pressed", o === b);
      if (id === "tipus") { tria.talla = ""; $("#camp-talla").hidden = !TALLES[t]; if (TALLES[t]) opcions("talla", [...TALLES[t], NO]); }
      if (id === "color") { $("#altre").hidden = t !== "Un altre"; if (t === "Un altre") $("#altre").focus(); }
    };
    return b;
  }));
}
function dies() {
  const r = [], d = new Date();
  while (r.length < 3) {
    d.setDate(d.getDate() + 1);
    const md = String(d.getMonth() + 1).padStart(2, "0") + "-" + String(d.getDate()).padStart(2, "0");
    if (d.getDay() && !TANCAT.includes(md)) r.push(d.toLocaleDateString("ca", { weekday: "long", day: "numeric", month: "long" }));
  }
  return r;
}
opcions("tipus", TIPUS); opcions("color", ["El de la foto", "Un altre"]); opcions("dia", [...dies(), tria.dia]);

$("#dades").onsubmit = e => {
  e.preventDefault(); const v = q => $(q).value.trim();
  const falla = (t, q) => { $("#error").textContent = t; $(q).focus(); };
  if (!tria.tipus) return falla("Digues què és: roba, calçat o complement.", "#tipus button");
  if (TALLES[tria.tipus] && !tria.talla) return falla("Tria la talla. Si no la saps, marca «No ho sé».", "#talla button");
  if (tria.color === "Un altre" && !v("#altre")) return falla("Escriu quin color vols.", "#altre");
  if (!v("#nom")) return falla("Escriu el teu nom.", "#nom");
  $("#error").textContent = "";
  $("#missatge").textContent = ["Hola! Em podeu guardar això de l'aparador?", "",
    "Què és: " + tria.tipus, tria.talla ? "Talla: " + tria.talla : null,
    "Color: " + (tria.color === "Un altre" ? v("#altre") : "el de la foto"),
    "Passaré: " + (tria.dia.startsWith("Encara") ? "encara no ho sé" : tria.dia),
    v("#nota") ? "Nota: " + v("#nota") : null, "Nom: " + v("#nom")].filter(t => t !== null).join("\n");
  vista(3);
};
$("#canvia").onclick = () => vista(2);
$("#torna").onclick = repeteix;
aparador.src = APARADOR; colloca();
