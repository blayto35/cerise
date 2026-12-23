{
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const lit = (k, d) => { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } }, met = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} };
const api = (u, o) => fetch(u, o).then(r => r.json());
const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
const CONTRATS = ["CDI", "CDD", "Alternance", "Stage", "Intérim", "Saisonnier", "Indépendant"];
const SUIVI = ["À postuler", "Candidature envoyée", "Entretien prévu", "Acceptée", "Refusée"];
const IDEES = [["Alternance BTS OL", "Opticien lunetier", { quoi: "BTS OL", contrats: ["Alternance"] }], ["Alternance BTS SAM", "Assistanat et gestion", { quoi: "BTS SAM", contrats: ["Alternance"] }], ["Alternance BTS COM", "Communication", { quoi: "BTS COM", contrats: ["Alternance"] }], ["Alternance bac pro lunetier", "Optique lunetterie", { quoi: "BAC PRO Optique", contrats: ["Alternance"] }], ["Opticienne", "Tous les contrats", { quoi: "opticienne" }], ["Vendeuse en CDI", "Boutiques et magasins", { quoi: "vendeuse", contrats: ["CDI"] }], ["Secrétaire médicale", "Cabinets et hôpitaux", { quoi: "secrétaire médicale" }], ["Toutes les offres", "Sans aucun filtre", {}]];
const COEUR = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 20.500S3 15.200 3 8.900C3 6 5.200 4 7.600 4 9.500 4 11.100 5 12 6.700 12.900 5 14.500 4 16.400 4 18.800 4 21 6 21 8.900c0 6.300-9 11.600-9 11.600Z"/></svg>';

// Les clés « cerise. » datent de l'ancien nom : les changer effacerait les offres gardées
let infos = { diplomes: [], sources: [], cles: [] }, lieu = null, fav = lit("cerise.fav", {}), vues = new Set(lit("cerise.vues", []));
let etat = null, num = 0; // recherche en cours

/* ---------- Formulaire ---------- */
$("#contrats").insertAdjacentHTML("beforeend", CONTRATS.map(c => `<label><input type="checkbox" value="${c}">${c}</label>`).join(""));
const idees = () => $("#idees").innerHTML = IDEES.map(([a, b, r], i) => { const p = r.contrats?.[0] === "Alternance" && infos.diplomes.find(d => d.nom === r.quoi); return `<button type="button" data-i="${i}">${p ? `<u class="dip plein f-${p.famille}"><i>${esc(p.type)}</i><b>${esc(p.sigle)}</b></u>Alternance` : a}<span>${b}</span></button>`; }).join("");
idees();
$("#idees").onclick = e => { const b = e.target.closest("button"); if (!b) return; const r = IDEES[b.dataset.i][2]; remplir({ rayon: $("#rayon").value, lieu, ...r }); lancer(); };
const contrats = () => $$("#contrats input:checked").map(i => i.value);
function choisirLieu(l) { lieu = l; $("#ou").value = l ? l.label : ""; $("#msgLieu").hidden = true; }
function remplir(r) {
  $("#quoi").value = r.quoi || r.diplome || ""; choisirLieu(r.lieu || null);
  $$("#contrats input").forEach(i => i.checked = (r.contrats || []).includes(i.value));
  $("#rayon").value = r.rayon ?? 20; $("#jours").value = r.jours || 0; if (r.tri) $("#tri").value = r.tri;
}
function dire(t) { $("#msgLieu").textContent = t; $("#msgLieu").hidden = !t; }

function suggestions(inp, ul, cherche, rendu, choix) {
  let items = [], k = -1, t, n = 0;
  const ferme = () => { ul.hidden = true; inp.setAttribute("aria-expanded", false); inp.removeAttribute("aria-activedescendant"); k = -1; n++; };
  const marque = () => [...ul.children].forEach((li, i) => { li.setAttribute("aria-selected", i === k); if (i === k) { inp.setAttribute("aria-activedescendant", li.id); li.scrollIntoView({ block: "nearest" }); } });
  const prend = i => { choix(items[i]); ferme(); };
  inp.addEventListener("input", () => { clearTimeout(t); t = setTimeout(async () => {
    const q = inp.value.trim(), moi = ++n; if (q.length < 2) return ferme();
    const r = await cherche(q).catch(() => []); if (moi !== n || document.activeElement !== inp) return;
    items = r; k = -1; ul.innerHTML = r.map((x, i) => `<li role="option" id="${ul.id}${i}" aria-selected="false">${esc(rendu(x))}</li>`).join("");
    ul.hidden = !r.length; inp.setAttribute("aria-expanded", !!r.length);
  }, 130); });
  inp.addEventListener("keydown", e => {
    if (ul.hidden) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); k = (k + (e.key === "ArrowDown" ? 1 : -1) + items.length) % items.length; marque(); }
    else if (e.key === "Enter" && k >= 0) { e.preventDefault(); prend(k); } else if (e.key === "Escape") ferme();
  });
  ul.addEventListener("mousedown", e => { e.preventDefault(); const li = e.target.closest("li"); if (li) prend([...ul.children].indexOf(li)); });
  inp.addEventListener("blur", () => { clearTimeout(t); ferme(); });
}
// Une seule case pour les métiers et les diplômes
const trouveDip = (q, n) => { const m = norm(q).split(" ").filter(Boolean); const deb = d => norm(d.nom).startsWith(norm(q)); return infos.diplomes.filter(d => m.every(x => (" " + norm(`${d.nom} ${d.complet}`)).includes(" " + x))).sort((a, b) => deb(b) - deb(a)).slice(0, n); };
suggestions($("#quoi"), $("#sugQuoi"), async q => [...trouveDip(q, 4).map(d => ({ v: d.nom, t: d.complet })), ...(await api("/api/metiers?q=" + encodeURIComponent(q))).map(x => ({ v: x.split(" / ").pop().length > 3 && x.split(" / ").length === 2 && !/ /.test(x.split(" / ")[0]) ? x.split(" / ")[1] : x, t: "" }))].slice(0, 8), x => x.t ? `${x.v} (diplôme) : ${x.t}` : x.v, x => { $("#quoi").value = x.v; });
suggestions($("#ou"), $("#sugOu"), q => api("/api/lieux?q=" + encodeURIComponent(q)), x => x.label, choisirLieu);
$("#ou").addEventListener("input", () => lieu = null);
$("#ici").onclick = () => {
  if (!navigator.geolocation) return dire("Ton navigateur ne sait pas donner ta position. Écris ta ville à la place.");
  dire("Je cherche ta position…");
  navigator.geolocation.getCurrentPosition(async p => {
    const l = await api(`/api/ici?lat=${p.coords.latitude}&lon=${p.coords.longitude}`).catch(() => null);
    if (l) { choisirLieu(l); lancer(); } else dire("Je n'ai pas trouvé de ville française près de toi. Écris ta ville à la place.");
  }, e => dire(e.code === 1 ? "La position est bloquée. Autorise-la avec l'icône à gauche de l'adresse du site, ou écris ta ville." : "Position introuvable pour le moment. Écris ta ville à la place."), { timeout: 12000, maximumAge: 6e5 });
};
$("#form").onsubmit = e => { e.preventDefault(); lancer(); };
$("#contrats").onchange = $("#rayon").onchange = $("#jours").onchange = () => etat && lancer();

/* ---------- Diplômes ---------- */
function listeDip() {
  const q = norm($("#qDip").value).split(" ").filter(Boolean), l = infos.diplomes.filter(d => q.every(m => norm(`${d.nom} ${d.complet} ${d.groupe}`).includes(m))), g = {};
  l.forEach(d => (g[d.groupe] ||= []).push(d));
  $("#listeDip").innerHTML = Object.entries(g).map(([n, ds]) => `<h3>${esc(n)}</h3><div class="dips">${ds.map(d => `<button type="button" data-d="${esc(d.id)}" aria-pressed="${$("#quoi").value === d.nom}"><u class="dip plein f-${esc(d.famille)}"><i>${esc(d.type)}</i><b>${esc(d.sigle)}</b></u><span>${esc(d.complet)}</span></button>`).join("")}</div>`).join("")
    || `<p class="desc">Ce diplôme n'est pas dans la liste. Écris plutôt le métier visé dans « Métier ou diplôme ».</p>`;
}
$("#btnDip").onclick = () => { $("#qDip").value = ""; listeDip(); $("#dDip").showModal(); };
$("#qDip").oninput = listeDip;
$("#listeDip").onclick = e => { const b = e.target.closest("[data-d]"); if (!b) return; $("#quoi").value = b.dataset.d; $("#dDip").close(); lancer(); };

/* ---------- Recherche ---------- */
const cle = o => !o.ent ? o.id : [norm(o.titre.replace(/\(?\b[hf]\s*\/\s*[hf]x?\b\)?/gi, "")), norm(o.ent), norm(o.ville || o.zone).replace(/ \d.*/, "")].join("|");
async function lancer(fond) { // fond : recherche reprise à l'ouverture, sans quitter l'onglet affiché
  if (document.activeElement?.closest("#form")) document.activeElement.blur(); // ferme les suggestions et le clavier du téléphone
  const txt = $("#ou").value.trim();
  if (txt && !lieu) { const l = (await api("/api/lieux?q=" + encodeURIComponent(txt)).catch(() => []))[0]; if (!l) return dire(`Je ne connais pas « ${txt} ». Essaie le code postal ou une ville proche.`); choisirLieu(l); }
  dire("");
  const q = { quoi: $("#quoi").value.trim(), lieu, rayon: +$("#rayon").value, jours: +$("#jours").value, contrats: contrats(), diplome: "", tri: $("#tri").value === "date" ? "date" : "pert" };
  met("cerise.q", { ...q, tri: $("#tri").value });
  etat?.stop.abort();
  etat = { n: ++num, q, stop: new AbortController(), offres: new Map(), montrees: [], src: {}, suites: null, charge: false, tours: 0, proches: false, dip: "" };
  $("#lRayon").hidden = lieu?.type !== "ville"; // la distance n'a de sens qu'autour d'une ville
  $("#accueil").hidden = true; $("#resultats").hidden = false; $("#liste").innerHTML = "";
  liens(q); if (!fond) vue("chercher"); charger();
}
async function charger() {
  const s = etat; if (!s || s.charge || (s.suites && !Object.keys(s.suites).length)) return;
  s.charge = true; const premier = !s.suites, envoi = s.suites; s.suites = {}; bilan();
  try {
    const r = await fetch("/api/recherche", { method: "POST", signal: s.stop.signal, headers: { "content-type": "application/json" }, body: JSON.stringify({ ...s.q, ...(envoi && { suites: envoi }) }) });
    const lec = r.body.pipeThrough(new TextDecoderStream()).getReader(); let tampon = "";
    for (;;) {
      const { value, done } = await lec.read(); if (done || s !== etat) break;
      tampon += value; const lignes = tampon.split("\n"); tampon = lignes.pop();
      for (const l of lignes) if (l) {
        const m = JSON.parse(l);
        if (m.debut) { if (premier && m.compris) comprendre(m.compris); m.debut.forEach(id => s.src[id] ||= { n: 0, total: 0, attente: 1 }); m.debut.forEach(id => s.src[id].attente = 1); }
        else {
          const x = s.src[m.source]; x.attente = 0; x.err = m.erreur; x.total = m.source === "francetravail" ? x.total + (m.total || 0) : Math.max(x.total, m.total || 0); if (m.suite) s.suites[m.source] = m.suite;
          for (const o of m.offres) { const k = cle(o), d = s.offres.get(k); if (!d) { s.offres.set(k, o); x.n++; } else if (d.source !== o.source) (d.aussi ||= {})[o.source] = o.url; }
        }
        if (premier && scrollY < 500) { s.montrees = []; $("#liste").innerHTML = ""; montrer(24); } else bilan();
      }
    }
  } catch (e) { if (e.name !== "AbortError" && s === etat) { s.panne = true; } }
  if (s !== etat) return;
  s.charge = false; const avant = s.montrees.length;
  if (premier && scrollY < 500) { s.montrees = []; $("#liste").innerHTML = ""; montrer(24); } else montrer(24);
  // rien de nouveau à afficher (filtres serrés) : on continue tout seul quelques tours
  if (s.montrees.length <= avant && !premier || s.montrees.length < 12) { if (++s.tours < 6 && Object.keys(s.suites).length) return charger(); } 
  s.tours = 0; bilan();
}
// Le moteur a reconnu un contrat ou un diplôme dans le texte : le formulaire le montre
function comprendre(c) {
  Object.assign(etat.q, c); $("#quoi").value = c.quoi || c.diplome; $$("#contrats input").forEach(i => i.checked = c.contrats.includes(i.value));
  met("cerise.q", { ...etat.q, tri: $("#tri").value }); liens(etat.q);
}
const TRIS = {
  pert: (a, b) => b.pert - a.pert || (b.mention || 0) - (a.mention || 0) || !!a.contratInconnu - !!b.contratInconnu || jour(b) - jour(a) || (a.km ?? 99) - (b.km ?? 99),
  date: (a, b) => (b.date || "").localeCompare(a.date || ""), km: (a, b) => (a.km ?? 999) - (b.km ?? 999) || (b.date || "").localeCompare(a.date || "")
};
const jour = o => o.date ? Math.floor(Date.parse(o.date) / 2592e5) : 0;
const coche = o => (!$("#fPartiel").checked || o.partiel) && (!$("#fTele").checked || o.teletravail);
const visible = o => (o.pert > 1 || etat.proches) && coche(o), passe = o => visible(o) && (!etat.dip || !!o.dips?.includes(etat.dip)), voisines = () => etat.proches ? 0 : [...etat.offres.values()].filter(o => o.pert < 2 && coche(o)).length;
function reste() { const d = new Set(etat.montrees); return [...etat.offres.values()].filter(o => !d.has(o) && passe(o)); }
function montrer(n) { const l = reste().sort(TRIS[$("#tri").value]).slice(0, n); etat.montrees.push(...l); $("#liste").insertAdjacentHTML("beforeend", l.map(o => carte(o)).join("")); bilan(); }
function refaire() { if (!etat) return; etat.montrees = []; $("#liste").innerHTML = ""; montrer(24); if (etat.montrees.length < 12) charger(); }
$("#tri").onchange = () => { met("cerise.q", { ...lit("cerise.q", {}), tri: $("#tri").value }); if (etat && ($("#tri").value === "date") !== (etat.q.tri === "date")) lancer(); else refaire(); };
$("#fPartiel").onchange = $("#fTele").onchange = refaire;

const nb = n => n.toLocaleString("fr-FR");
function bilan() {
  const s = etat, dispo = [...s.offres.values()].filter(passe).length, attend = Object.values(s.src).some(x => x.attente), encore = Object.keys(s.suites || {}).length > 0, d = infos.diplomes.find(x => x.id === s.q.diplome);
  $("#compte").textContent = s.panne ? "Le site ne répond plus" : !dispo && s.charge ? "Je cherche…" : !dispo ? "Aucune offre" : `${nb(dispo)} offre${dispo > 1 ? "s" : ""}${encore ? " pour l'instant" : ""}`;
  $("#sousCompte").textContent = [s.q.quoi || (d && d.complet) || "Tous les métiers", s.q.lieu ? s.q.lieu.nom + (s.q.lieu.type === "ville" && s.q.rayon ? ` et ${s.q.rayon} km autour` : "") : "toute la France", s.q.contrats.join(", ")].filter(Boolean).join(" · ") + (window.RANA?.date && !s.charge ? ` · mis à jour ${maj()}` : "");
  const lus = infos.sources.filter(x => s.src[x.id]); $("#nbSites").textContent = `${lus.length} sites consultés`;
  $("#etats").innerHTML = lus.map(x => { const y = s.src[x.id]; return `<span class="${y.err ? "ko" : ""}">${esc(x.nom)} <b>${y.err ? "indisponible" : y.attente && !y.n ? "…" : nb(y.n)}</b></span>`; }).join("");
  filtreDip();
  const v = voisines(), bv = v ? `<button type="button" id="proches">Voir aussi ${nb(v)} offre${v > 1 ? "s" : ""} de métiers proches</button>` : "";
  const f = $("#fin");
  if (s.panne) f.innerHTML = window.RANA ? "<p>Vérifie ta connexion internet, puis relance la recherche.</p>" : "<p>Vérifie que la fenêtre noire « Rana » est toujours ouverte, puis relance la recherche.</p>";
  else if (s.charge) f.textContent = attend && !dispo ? "Les sites répondent un par un…" : "D'autres offres arrivent…";
  else if (!dispo && !encore) { f.innerHTML = bv; $("#liste").innerHTML = `<li class="vide"><h3>Rien pour cette recherche</h3><p>${s.q.lieu && s.q.lieu.type === "ville" && s.q.rayon < 50 ? "Augmente la distance à 50 km, " : ""}retire un filtre, ou essaie un mot plus simple. Tu peux aussi ouvrir la même recherche sur Indeed et LinkedIn juste en dessous.</p></li>`; }
  else if (reste().length || encore) f.innerHTML = '<button type="button" id="plus">Voir plus d\'offres</button> ' + bv;
  else f.innerHTML = "<p>Tu as tout vu pour cette recherche.</p>" + bv;
}
// Pastilles au-dessus des résultats : combien d'offres d'alternance pour chaque diplôme
function filtreDip() {
  const s = etat, n = {}; if (!s.q.diplome) for (const o of s.offres.values()) if (visible(o)) for (const d of o.dips || []) n[d] = (n[d] || 0) + 1;
  const l = Object.keys(n).sort((a, b) => n[b] - n[a]), z = $("#filtreDip"); z.hidden = l.length < 2 && !s.dip; if (z.hidden) return;
  const ouvert = z.dataset.tout === "1", montre = ouvert ? l : l.slice(0, 8); if (s.dip && !montre.includes(s.dip)) montre.push(s.dip);
  z.innerHTML = `<span>Alternance, par diplôme</span>${montre.map(d => pastille(d, true, n[d] || 0)).join("")}${l.length > 8 ? `<button type="button" class="efface" data-tout>${ouvert ? "Moins" : `${l.length - 8} autres`}</button>` : ""}`;
}
$("#filtreDip").onclick = e => { const b = e.target.closest("button"); if (!b) return; if (b.dataset.tout !== undefined) { $("#filtreDip").dataset.tout = $("#filtreDip").dataset.tout === "1" ? "" : "1"; return filtreDip(); } etat.dip = etat.dip === b.dataset.dip ? "" : b.dataset.dip; refaire(); };
$("#fin").onclick = e => { if (e.target.id === "plus") suite(); if (e.target.id === "proches") { etat.proches = true; $("#liste .vide")?.remove(); montrer(24); } };
function suite() { if (!etat || etat.charge || $("#chercher").hidden) return; if (reste().length) montrer(24); if (reste().length < 24) charger(); }
const guette = new IntersectionObserver(e => e[0].isIntersecting && etat?.montrees.length && suite(), { rootMargin: "700px" }); guette.observe($("#fin"));

/* ---------- Cartes ---------- */
function quand(d) { if (!d) return ""; const a = new Date(d), b = new Date(); a.setHours(0, 0, 0, 0); b.setHours(0, 0, 0, 0); const j = Math.round((b - a) / 864e5); return j <= 0 ? "Aujourd'hui" : j === 1 ? "Hier" : j < 31 ? `Il y a ${j} jours` : `Il y a ${Math.round(j / 30)} mois`; }
const lien = u => /^https?:\/\//.test(u) ? esc(u) : "#";
// Pastille d'un diplôme : type + sigle, couleur de sa famille. Pleine si l'annonce le demande, claire s'il est déduit du métier.
function pastille(id, plein, n) {
  const d = infos.diplomes.find(x => x.id === id); if (!d) return "";
  const c = `<i>${esc(d.type)}</i><b>${esc(d.sigle)}</b>`, k = `dip f-${esc(d.famille)} ${plein ? "plein" : ""}`;
  return n === undefined ? `<button type="button" class="${k}" data-a="dip" data-dip="${esc(id)}" title="${esc(d.complet)}. Voir toutes les alternances pour ce diplôme.">${c}</button>` : `<button type="button" class="${k}" data-dip="${esc(id)}" aria-pressed="${etat.dip === id}" title="${esc(d.complet)}">${c}<em>${nb(n)}</em></button>`;
}
const NIV = { CAP: "un CAP", BTS: "un BTS", "BAC PRO": "un bac pro", BUT: "un BUT", LICENCE: "une licence ou un bachelor", MASTER: "un master", "TITRE PRO": "un titre pro" };
function diplome(o) {
  if (o.contrat !== "Alternance" || !o.dips) return "";
  const niv = o.dipType && NIV[o.dipType];
  if (!o.dips.length) return `<p class="dipl vide-d">${niv ? `L'annonce demande ${niv}` : "Diplôme non précisé"}</p>`;
  return `<div class="dipl"><span>${o.dipSur ? "Diplôme demandé" : niv ? `Demande ${niv}, correspond à` : "Correspond à"}</span>${o.dips.map(d => pastille(d, o.dipSur)).join("")}</div>`;
}
function tags(o) {
  const d = infos.diplomes.find(x => x.id === etat?.q.diplome);
  return `${diplome(o)}<div class="tags">${o.contrat ? `<span class="tag c">${esc(o.contrat)}</span>` : o.contratInconnu ? '<span class="tag">Contrat à vérifier</span>' : ""}${o.pert === 1 ? '<span class="tag">Métier proche</span>' : ""}${o.mention && d && !o.dips ? `<span class="tag m">Cite ${esc(d.nom)}</span>` : ""}${o.partiel ? '<span class="tag">Temps partiel</span>' : ""}${o.teletravail ? '<span class="tag">Télétravail</span>' : ""}${o.salaire ? `<span class="tag">${esc(o.salaire.slice(0, 60))}</span>` : ""}${(o.dips?.length ? [] : o.diplomes || []).slice(0, 2).map(x => `<span class="tag">${esc(x.slice(0, 50))}</span>`).join("")}</div>`;
}
const lieuDe = o => [o.ville || o.zone, o.km > 0 ? `à ${o.km} km` : ""].filter(Boolean).join(", ");
const origine = o => esc(o.source) + (o.via ? ` via ${esc(o.via)}` : "") + (o.aussi ? `, aussi sur ${Object.keys(o.aussi).map(esc).join(", ")}` : "");
function carte(o, suivi) {
  return `<li class="offre ${vues.has(o.id) && !suivi ? "vue" : ""}" data-id="${esc(o.id)}"><div class="l1"><h3><button type="button" data-a="lire">${esc(o.titre)}</button></h3><button type="button" class="coeur" data-a="coeur" aria-pressed="${!!fav[o.id]}" aria-label="Garder cette offre">${COEUR}</button></div>
  <p class="qui">${esc([o.ent || (o.contrat === "Alternance" && "Entreprise non précisée"), lieuDe(o)].filter(Boolean).join(" · "))}</p>${tags(o)}
  ${suivi ? `<div class="suivi"><label class="vh" for="s${esc(o.id)}">Où en es-tu ?</label><select id="s${esc(o.id)}" data-a="suivi">${SUIVI.map(x => `<option ${x === o.suivi ? "selected" : ""}>${x}</option>`).join("")}</select><label class="vh" for="n${esc(o.id)}">Note</label><textarea id="n${esc(o.id)}" data-a="note" rows="2" placeholder="Une note : contact, date d'entretien…">${esc(o.note)}</textarea></div>` : ""}
  <div class="bas"><span>${[quand(o.date), origine(o)].filter(Boolean).join(" · ")}</span><button type="button" class="voir" data-a="lire">Voir l'offre</button></div></li>`;
}
const trouve = id => fav[id] || (etat && [...etat.offres.values()].find(o => o.id === id));
function vu(id) { vues.add(id); met("cerise.vues", [...vues].slice(-3000)); $$(`#liste [data-id="${CSS.escape(id)}"]`).forEach(x => x.classList.add("vue")); }
function basculer(id) {
  if (fav[id]) { const o = fav[id]; if (o.note && !confirm("Retirer cette offre et ta note ?")) return; delete fav[id]; toast("Offre retirée"); }
  else { const o = trouve(id); if (!o) return; fav[id] = { ...o, desc: o.desc.slice(0, 3000), suivi: SUIVI[0], note: "", garde: Date.now() }; toast("Offre gardée dans « Mes offres »"); }
  sauve(); $$(`[data-id="${CSS.escape(id)}"] .coeur`).forEach(b => b.setAttribute("aria-pressed", !!fav[id])); if (!$("#mesoffres").hidden) favoris();
}
function sauve() { met("cerise.fav", fav); const n = Object.keys(fav).length; $("#nbFav").textContent = n; $("#nbFav").hidden = !n; }
function clic(e) {
  const b = e.target.closest("[data-a]"), id = e.target.closest("[data-id]")?.dataset.id; if (!b || !id) return;
  if (b.dataset.a === "coeur") basculer(id); else if (b.dataset.a === "dip") chercheDip(b.dataset.dip); else if (b.dataset.a === "lire") lire(id);
}
$("#liste").onclick = $("#listeFav").onclick = clic; $("#liste").onauxclick = clic;
function chercheDip(d) { $("#dOffre").close(); remplir({ quoi: d, contrats: ["Alternance"], lieu, rayon: $("#rayon").value, jours: +$("#jours").value }); lancer(); scrollTo(0, 0); }
$("#dOffre").addEventListener("click", e => { const b = e.target.closest('[data-a="dip"]'); if (b) chercheDip(b.dataset.dip); });
async function lire(id) {
  const o = trouve(id), d = $("#dOffre"); if (!o) return; vu(id);
  const court = o.desc.length < 500;
  d.innerHTML = `<div class="dt" data-id="${esc(id)}"><h2 id="tOffre">${esc(o.titre)}</h2><button type="button" class="x" data-ferme aria-label="Fermer">×</button></div><p class="qui" style="margin:8px 0 12px">${esc([o.ent || (o.contrat === "Alternance" && "Entreprise non précisée"), lieuDe(o), quand(o.date)].filter(Boolean).join(" · "))}</p>${tags(o)}
    <p class="desc" id="plusInfo" hidden></p><p class="desc">${esc(o.desc || "Le détail est sur le site d'origine.")}${court && o.desc ? "\n\nCeci est un extrait. L'annonce complète est sur le site d'origine." : ""}</p>
    <div class="actions" data-id="${esc(id)}"><a class="voir" href="${lien(o.url)}" target="_blank" rel="noopener noreferrer">Voir et postuler sur ${esc(o.source)}</a>${Object.entries(o.aussi || {}).map(([s, u]) => `<a class="voir" href="${lien(u)}" target="_blank" rel="noopener noreferrer">${esc(s)}</a>`).join("")}<button type="button" class="second" id="gOffre">${fav[id] ? "Retirer de mes offres" : "Garder l'offre"}</button></div>`;
  $("#gOffre").onclick = e => { basculer(id); e.target.textContent = fav[id] ? "Retirer de mes offres" : "Garder l'offre"; };
  d.showModal(); d.scrollTop = 0;
  if (o.ref) { const r = await api("/api/detail?id=" + encodeURIComponent(o.ref)).catch(() => null); if (r?.resume && d.open && $("#dOffre [data-id]")?.dataset.id === id) { $("#plusInfo").textContent = r.resume; $("#plusInfo").hidden = false; } }
}

/* ---------- Mes offres ---------- */
let filtre = "";
function favoris() {
  const l = Object.values(fav).sort((a, b) => b.garde - a.garde), n = s => l.filter(o => o.suivi === s).length;
  $("#filtreSuivi").innerHTML = l.length ? ["", ...SUIVI].filter(s => !s || n(s)).map(s => `<button type="button" data-s="${s}" aria-pressed="${filtre === s}">${s || "Toutes"} (${s ? n(s) : l.length})</button>`).join("") : "";
  const v = l.filter(o => !filtre || o.suivi === filtre);
  $("#listeFav").style.marginTop = "20px"; $("#listeFav").innerHTML = v.map(o => carte(o, true)).join("") || `<li class="vide"><h3>${l.length ? "Rien ici" : "Aucune offre gardée"}</h3><p>${l.length ? "Choisis un autre statut." : "Clique sur le cœur d'une offre pour la retrouver ici et suivre ta candidature."}</p></li>`;
}
$("#filtreSuivi").onclick = e => { const b = e.target.closest("button"); if (b) { filtre = b.dataset.s; favoris(); } };
$("#listeFav").addEventListener("input", e => { const id = e.target.closest("[data-id]")?.dataset.id; if (!fav[id]) return; if (e.target.dataset.a === "note") fav[id].note = e.target.value; if (e.target.dataset.a === "suivi") { fav[id].suivi = e.target.value; if (filtre && n0(filtre) === 0) filtre = ""; sauve(); return favoris(); } sauve(); });
const n0 = s => Object.values(fav).filter(o => o.suivi === s).length;
function vue(v) { $$("main").forEach(m => m.hidden = m.id !== v); history.replaceState(null, "", ["cv", "lettre"].includes(v) ? "#" + v : location.pathname + location.search); $$("nav [data-vue]").forEach(b => b.dataset.vue === v ? b.setAttribute("aria-current", "page") : b.removeAttribute("aria-current")); if (v === "mesoffres") favoris(); document.dispatchEvent(new CustomEvent("vue", { detail: v })); }
$$("nav [data-vue]").forEach(b => b.onclick = () => { vue(b.dataset.vue); scrollTo(0, 0); });

/* ---------- Autres sites ---------- */
function liens(q) {
  const d = infos.diplomes.find(x => x.id === q.diplome), alt = q.contrats.length === 1 && ["Alternance", "Stage"].includes(q.contrats[0]) ? q.contrats[0].toLowerCase() : "", w = [q.quoi || (d ? d.nom : ""), alt].filter(Boolean).join(" "), l = q.lieu?.nom || "", e = encodeURIComponent, L = l || "France";
  const S = [["Indeed", `https://fr.indeed.com/jobs?q=${e(w)}&l=${e(L)}${q.lieu?.type === "ville" ? "&radius=" + q.rayon : ""}`], ["LinkedIn", `https://www.linkedin.com/jobs/search/?keywords=${e(w)}&location=${e(l ? l + ", France" : "France")}`], ["HelloWork", `https://www.hellowork.com/fr-fr/emploi/recherche.html?k=${e(w)}&l=${e(l)}`], ["Google Emploi", `https://www.google.com/search?udm=8&q=${e(`emploi ${w} ${L}`)}`], ["FashionJobs (mode, optique)", `https://fr.fashionjobs.com/s/?keyword=${e(q.quoi || (d ? d.termes?.[0] || d.nom : ""))}`], ["Welcome to the Jungle", `https://www.welcometothejungle.com/fr/jobs?query=${e(w)}${l ? "&aroundQuery=" + e(l) : ""}`], ["Apec (cadres)", `https://www.apec.fr/candidat/recherche-emploi.html/emploi?motsCles=${e(w)}`], ["Leboncoin", `https://www.leboncoin.fr/recherche?category=33&text=${e(w)}`], ["Option Carrière", `https://www.optioncarriere.com/emploi?s=${e(w)}&l=${e(l)}`], ["Adzuna", `https://www.adzuna.fr/search?q=${e(w)}&w=${e(l)}`], ["Jooble", `https://fr.jooble.org/SearchResult?ukw=${e(w)}&rgns=${e(l)}`], ["Service public", w ? `https://choisirleservicepublic.gouv.fr/nos-offres/filtres/mot-cles/${e(w)}/` : "https://choisirleservicepublic.gouv.fr/nos-offres/"], ["La bonne alternance", "https://labonnealternance.apprentissage.beta.gouv.fr/"]];
  const a = S.map(([n, u]) => `<a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}</a>`);
  $("#liens").innerHTML = a.slice(0, 4).join(""); $("#liensTous").innerHTML = a.join("");
}

$("#btnAutres").onclick = () => $("#dAutres").showModal();

const maj = () => { const d = new Date(RANA.date); return `le ${d.toLocaleDateString("fr-FR", { day: "numeric", month: "long" })} à ${d.toLocaleTimeString("fr-FR", { hour: "2-digit", minute: "2-digit" })}`; };

/* ---------- Sources et clés ---------- */
const AIDE = {
  jsearch: ["Ajoute des offres LinkedIn, Indeed et autres, trouvées par Google Emploi. Le forfait gratuit a un nombre de recherches limité par mois.", "https://rapidapi.com/letscrape-6bRBa3QguO5/api/jsearch", { jsearch: "Clé RapidAPI" }],
  ftapi: ["Permet de chercher par mot-clé libre (une marque, une compétence) et donne la description complète.", "https://francetravail.io/", { ft_id: "Identifiant client", ft_secret: "Clé secrète" }],
  lba: ["Les offres d'apprentissage du service public, avec le diplôme visé.", "https://api.apprentissage.beta.gouv.fr/", { lba: "Jeton d'accès" }],
  adzuna: ["Un grand moteur qui réunit des milliers de sites.", "https://developer.adzuna.com/", { adzuna_id: "Application ID", adzuna_key: "Application Key" }],
  jooble: ["Un autre grand moteur d'offres.", "https://fr.jooble.org/api/about", { jooble: "Clé API" }]
};
function pageSources() {
  const libres = infos.sources.filter(s => !s.cles.length), cles = Object.keys(AIDE).map(id => infos.sources.find(s => s.id === id)).filter(Boolean);
  $("#contenuSrc").innerHTML = `${window.RANA ? `<p class="desc">${nb(RANA.total)} offres ramassées ${maj()}. Un robot les renouvelle deux fois par jour.</p>` : "<h3>Déjà actives</h3>"}${libres.map(s => `<div class="src"><b>${esc(s.nom)}</b><span class="on">${s.n ? nb(s.n) + " offres" : "Active"}</span></div>`).join("")}
    ${cles.length ? "<h3>À ajouter avec une clé gratuite</h3>" : ""}<p ${cles.length ? "" : "hidden"}>Facultatif. Crée un compte sur le site indiqué, copie la clé et colle-la ici une seule fois.</p>${cles.map(s => { const [t, u, c] = AIDE[s.id]; return `<div class="src"><b>${esc(s.nom)}</b>${s.active ? '<span class="on">Active</span>' : "<span>Sans clé</span>"}<p>${t} <a href="${u}" target="_blank" rel="noopener noreferrer">Obtenir la clé</a></p><form data-s="${s.id}">${Object.entries(c).map(([k, n]) => `<label for="k${k}">${n}</label><input id="k${k}" name="${k}" type="password" autocomplete="off" placeholder="${infos.cles.includes(k) ? "Enregistrée" : "Colle la clé ici"}">`).join("")}<button class="second">Enregistrer</button> ${s.active ? '<button class="efface" type="button" data-eff>Supprimer la clé</button>' : ""}</form></div>`; }).join("")}`;
}
async function envoieCles(f, eff) {
  const b = Object.fromEntries([...f.querySelectorAll("input")].map(i => [i.name, eff ? "" : i.value])); if (!eff && !Object.values(b).some(Boolean)) return;
  await api("/api/cles", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ ...b, effacer: !!eff }) });
  infos = await api("/api/infos"); pageSources(); toast(eff ? "Clé supprimée" : "Clé enregistrée, elle servira dès la prochaine recherche");
}
$("#btnSources").onclick = () => { pageSources(); $("#dSrc").showModal(); };
$("#contenuSrc").onsubmit = e => { e.preventDefault(); envoieCles(e.target); };
$("#contenuSrc").onclick = e => e.target.dataset.eff !== undefined && envoieCles(e.target.closest("form"), true);

$$("dialog").forEach(d => d.onclick = e => { if (e.target === d || e.target.closest("[data-ferme]")) d.close(); });
let tt; function toast(t) { const x = $("#toast"); x.textContent = t; x.hidden = false; clearTimeout(tt); tt = setTimeout(() => x.hidden = true, 2600); }

sauve(); if (["#cv", "#lettre"].includes(location.hash)) vue(location.hash.slice(1));
const pret = api("/api/infos").then(i => { infos = i; idees(); const q = lit("cerise.q", null); if (q) { remplir(q); lancer(true); } });
window.OUTILS = { esc, norm, api, toast, suggestions, trouveDip, pret, infos: () => infos, gardees: () => Object.values(fav).sort((a, b) => b.garde - a.garde) }; // partagés avec cv.js et lettre.js
}
