// Onglet « Mon CV » : guide en étapes, aperçu en direct, PDF fabriqué dans le navigateur (rien n'est envoyé).
{
const { esc, norm, api, toast, suggestions, trouveDip, infos } = window.OUTILS, X = window.CV_DONNEES, P = window.CV_PDF;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const VIDE = { etape: 0, but: "Alternance", cible: "", ecole: "", rythme: "", debut: "", modele: "", couleur: "", prenom: "", nom: "", tel: "", mail: "", ville: "", permis: "", lien: "", photo: "", source: "", cadre: { z: 1, x: 50, y: 30 }, forms: [{}], exps: [{}], comps: [], langues: [], interets: "", titre: "", accroche: "" };
let cv = structuredClone(VIDE); try { cv = { ...cv, ...JSON.parse(localStorage.getItem("rana.cv")) }; } catch {}
let averti = false;
function sauve() { try { localStorage.setItem("rana.cv", JSON.stringify(cv)); } catch { if (!averti) { averti = true; toast("Ton navigateur ne peut pas enregistrer le CV. Télécharge-le avant de fermer la page."); } } }

const ETAPES = ["Objectif", "Modèle", "Coordonnées", "Formation", "Expérience", "Compétences", "Présentation", "Terminer"];
const BUTS = { Alternance: "une alternance", Emploi: "un emploi", Stage: "un stage", "Job étudiant": "un job étudiant" };
const COULEURS = { bleu: ["Bleu", "#1e56a8"], marine: ["Bleu marine", "#1f3560"], petrole: ["Bleu pétrole", "#0b6174"], sapin: ["Vert sapin", "#23604a"], rose: ["Rose", "#b8255a"], prune: ["Prune", "#623a7c"], terre: ["Terre cuite", "#a3452a"], anthracite: ["Gris foncé", "#333a49"] };
const NIVEAUX = ["Notions", "Scolaire", "Intermédiaire", "Courant", "Bilingue", "Langue maternelle"];
const min1 = s => /^[A-ZÀ-Ý][a-zà-ÿ]/.test(s) ? s[0].toLowerCase() + s.slice(1) : s, liste = l => l.length > 1 ? l.slice(0, -1).join(", ") + " et " + l.at(-1) : l[0] || "", coupe = s => s ? s.split("|") : [];

/* ---------- Métier visé → conseils ---------- */
const VAGUES = new Set("de des du la le les et en un une au aux pour avec bts cap bac pro but bp titre diplome etat alternance apprentissage apprentie apprenti stage emploi job poste h f".split(" "));
const racines = s => [...new Set(norm(s).split(" ").filter(m => m.length > 1 && !VAGUES.has(m)).map(m => m.replace(/(euse|eur|rice|ere|er|ienne|ien|ive|if|ee|e|s)s?$/, "").slice(0, 7) || m))];
const ALIAS = { rh: "ressources humaines", drh: "ressources humaines", atsem: "petite enfance", asvp: "agent accueil", prepa: "preparateur", compta: "comptable", com: "communication", cm: "community manager", ash: "agent de service hospitalier" };
function trouveCible(t) {
  const ds = infos().diplomes, n = norm(t); if (!n) return null;
  let d = ds.find(x => norm(x.nom) === n), autre, m = 0;
  if (!d) {
    const q = racines(norm(t).split(" ").map(m => ALIAS[m] || m).join(" ")), note = s => { const r = racines(s), c = r.filter(x => q.includes(x)).length; return c ? 2 * c / (r.length + q.length) : 0; };
    for (const a of X.autres) for (const s of a[2].split("|")) if (note(s) > m) { m = note(s); autre = a; d = null; }
    for (const x of ds) for (const s of [x.nom, ...(x.termes || [])]) if (note(s) > m) { m = note(s); d = x; autre = null; }
    if (m < .5) d = autre = null;
  }
  if (autre) return { nom: autre[0], famille: autre[1], l: autre.slice(3) };
  return d && X.dips[d.id] ? { nom: d.nom, famille: d.famille, l: X.dips[d.id], dip: d, exact: norm(d.nom) === n } : null;
}
const memo = {};
function cible(t = cv.cible) {
  const cle = t + "|" + infos().diplomes.length; if (memo[cle]) return memo[cle];
  const c = trouveCible(t), v = { ...(c || { nom: "", famille: "general", l: ["Accueil|Travail en équipe|Organisation|Bureautique|Communication|Relation client", "Word|Excel|PowerPoint|Outlook|Canva", "Accueil et renseignement du public|Rangement et préparation de commandes|Saisie et classement de documents|Aide à l'équipe au quotidien", "mettre mon sérieux et mon envie d'apprendre au service de votre équipe"] }), connu: !!c };
  v.fam = X.familles[v.famille]; [v.faire, v.outils, v.missions] = v.l.slice(0, 3).map(coupe); v.envie = v.l[3]; return memo[cle] = v;
}
const modele = () => cv.modele || cible().fam.modele, couleur = () => cv.couleur || cible().fam.couleur;

/* ---------- Contenu du CV ---------- */
const MOIS = ["janv", "fevr", "mars", "avr", "mai", "juin", "juil", "aout", "sept", "oct", "nov", "dec"];
function rang(x) { // pour classer du plus récent au plus ancien
  const s = norm(x.fin || x.debut); if (!s) return -1; if (/cours|aujourd|actuel|present|maintenant/.test(s)) return 1e9;
  const a = s.match(/\b(?:19|20)\d\d\b/g); if (!a) return -1; const num = s.match(/\b(\d{1,2}) (?:19|20)\d\d\b/), i = MOIS.findIndex(m => s.includes(m)); return +a.at(-1) * 12 + (i >= 0 ? i : num ? num[1] - 1 : 11);
}
const rempli = x => [x.titre, x.lieu, x.detail].some(v => v?.trim());
const entrees = l => l.filter(rempli).map((x, i) => [x, i]).sort((a, b) => rang(b[0]) - rang(a[0]) || a[1] - b[1]).map(([x]) => ({ titre: x.titre?.trim(), sous: [x.lieu, x.ville].map(v => v?.trim()).filter(Boolean).join(", "), dates: [x.debut, x.fin].map(v => v?.trim()).filter(Boolean).join(" – "), lignes: (x.detail || "").split("\n").map(s => s.replace(/^[\s•*-]+/, "").trim()).filter(Boolean) }));
const tel = t => { const n = t.replace(/[\s.-]/g, ""); return /^0\d{9}$/.test(n) ? n.match(/../g).join(" ") : t.trim(); };
function dispo(t = cv.debut) { const s = t.trim(); if (!s) return ""; return /^(imm|d[eè]s|tout|maint|de suite)/i.test(s) ? "Disponible " + (/^imm|^d[eè]s/i.test(s) ? min1(s) : "immédiatement") : "Disponible à partir " + (/^le /i.test(s) ? "du " + s.slice(3) : (/^[aeiouhéâ]/i.test(s) ? "d'" : "de ") + min1(s)); }
const titreAuto = (but = cv.but, t = cv.cible) => { const c = t.trim(), C = c && c[0].toUpperCase() + c.slice(1); return but === "Emploi" ? C : [but, C].filter(Boolean).join(" · "); };
const contact = () => [["Téléphone", tel(cv.tel)], ["E-mail", cv.mail.trim()], ["Ville", cv.ville.trim()], ["Permis", cv.permis], ["En ligne", cv.lien.trim().replace(/^https?:\/\/(www\.)?|\/$/g, "")]].filter(x => x[1]);
function contenu(demo) {
  const c = cible(), ex = {}, choix = (k, vrai, faux) => { if (vrai.length || !demo) return vrai; ex[k] = 1; return faux; };
  const alt = cv.but !== "Emploi", nom = [cv.prenom, cv.nom].map(s => s.trim());
  const d = {
    prenom: nom[0], nomSeul: nom[1], titre: cv.titre.trim() || titreAuto() || (demo ? "Le métier visé" : ""), dispo: [dispo(), cv.rythme.trim(), cv.but === "Alternance" && cv.ecole.trim()].filter(Boolean).join(" · "),
    contact: choix("contact", contact(), [["Téléphone", "06 00 00 00 00"], ["E-mail", "prenom.nom@exemple.fr"], ["Ville", "Rennes"]]),
    profil: choix("profil", cv.accroche.trim(), propositions()[0]),
    forms: choix("forms", entrees(cv.forms), [{ titre: c.dip?.complet || "Ta formation", sous: "Ton école, Rennes", dates: "En cours", lignes: [] }, { titre: "Baccalauréat", sous: "Ton lycée, Rennes", dates: "2024", lignes: [] }]),
    exps: choix("exps", entrees(cv.exps), [{ titre: "Ton stage ou ton emploi", sous: "Entreprise, Rennes", dates: "2025", lignes: c.missions.slice(0, 3) }, { titre: "Une autre expérience", sous: "Entreprise, Rennes", dates: "2024", lignes: c.missions.slice(3, 5) }]),
    comps: choix("comps", cv.comps, [...c.faire.slice(0, 5), ...c.outils.slice(0, 2)]),
    langues: choix("langues", cv.langues.filter(l => l.l?.trim()), [{ l: "Anglais", n: "Intermédiaire" }]), interets: choix("interets", cv.interets.trim(), "Tes loisirs, en précisant"), photo: cv.photo, ex
  };
  if (demo && !nom.join("")) { d.prenom = "Prénom"; d.nomSeul = "Nom"; }
  d.nom = [d.prenom, d.nomSeul].filter(Boolean).join(" ");
  d.formAvant = alt || !entrees(cv.exps).length && !demo;
  return d;
}
const PERSONNE = /^(audio|fleur|secr|aide|auxi|pr[ée]para|assist|infirm|[ée]duc)/i;
function objectif(but = cv.but, t = cv.cible) {
  const c = cible(t), s = t.trim(); if (!s) return BUTS[but];
  return `${BUTS[but]} ${c.exact && !PERSONNE.test(s) ? "en " + (/^(BTS|BAC|CAP|BUT|DCG)/i.test(c.nom) ? c.nom : min1(c.nom)) : "comme " + min1(s.replace(/ ?\(.*\)/, ""))}`;
}
function propositions() {
  const c = cible(), o = objectif(), choisies = cv.comps.filter(x => c.fam.qualites.includes(x)), q = [...choisies, ...c.fam.qualites.filter(x => !choisies.includes(x))].slice(0, 3).map(min1), exp = entrees(cv.exps).find(x => x.titre && x.sous), su = cv.comps.filter(x => c.faire.includes(x)).slice(0, 3).map(min1);
  return [
    `Je recherche ${o} pour ${c.envie}. Mes points forts : ${liste(q)}.`,
    exp ? `Après une expérience comme ${min1(exp.titre)} (${exp.sous.split(",")[0]}), je souhaite ${c.envie}. Je recherche ${o} dans une équipe où m'investir.` : `Envie d'apprendre, ${liste(q.slice(0, 2))} : voilà ce que je peux apporter à votre équipe. Je recherche ${o} pour ${c.envie}.`,
    `Mon objectif : ${c.envie}. ${su.length > 1 ? `Je peux déjà m'appuyer sur ces bases : ${liste(su)}.` : "Je m'adapte vite et j'aime apprendre aux côtés d'une équipe."}`
  ];
}

/* ---------- Champs ---------- */
const champ = (k, label, o = {}) => `<div class="cc ${o.large ? "large" : ""}"><label for="cv-${k}">${label}</label><input id="cv-${k}" data-k="${k}" type="${o.type || "text"}" value="${esc(cv[k])}" placeholder="${esc(o.ph || "")}" maxlength="${o.max || 90}" autocomplete="${o.ac || "off"}">${o.aide ? `<small>${o.aide}</small>` : ""}</div>`;
const conseil = l => `<aside class="conseil"><b>Conseil${l.length > 1 ? "s" : ""}</b><ul>${l.map(x => `<li>${esc(x)}</li>`).join("")}</ul></aside>`;
const puce = (v, on, a) => `<button type="button" data-${a}="${esc(v)}" aria-pressed="${on}">${esc(v)}</button>`;
function bloc(l, i) {
  const x = cv[l][i], exp = l === "exps", id = k => `cv-${l}${i}${k}`, c = (k, label, ph, large) => `<div class="cc ${large ? "large" : ""}"><label for="${id(k)}">${label}</label><input id="${id(k)}" data-l="${l}" data-i="${i}" data-k="${k}" value="${esc(x[k])}" placeholder="${esc(ph)}" maxlength="110" autocomplete="off"></div>`;
  return `<fieldset class="bloc"><legend>${exp ? "Expérience" : "Formation"} ${i + 1}</legend><div class="grille">${exp ? c("titre", "Poste ou mission", "Stagiaire en magasin d'optique", 1) + c("lieu", "Entreprise ou association", "Nom de l'entreprise") : c("titre", "Diplôme ou formation", "BTS SAM, bac pro, brevet…", 1) + c("lieu", "École ou lycée", "Nom de l'établissement")}${c("ville", "Ville", "Rennes")}${c("debut", "Début", exp ? "juin 2025" : "2024")}${c("fin", "Fin", exp ? "août 2025, ou en cours" : "2026, ou en cours")}
  <div class="cc large"><label for="${id("detail")}">${exp ? "Ce que tu y faisais, une mission par ligne" : "Détail (facultatif) : mention, spécialité, projet"}</label><textarea id="${id("detail")}" data-l="${l}" data-i="${i}" data-k="detail" rows="${exp ? 4 : 2}" maxlength="900">${esc(x.detail)}</textarea></div></div>
  ${exp ? `<p class="mini">Idées pour ce métier, clique pour ajouter celles que tu as vraiment faites :</p><div class="puces serre" data-i="${i}">${cible().missions.map(m => puce(m, (x.detail || "").includes(m), "mission")).join("")}</div>` : ""}
  ${cv[l].length > 1 || rempli(x) ? `<button type="button" class="efface" data-retire="${l}" data-i="${i}">Retirer cette ${exp ? "expérience" : "formation"}</button>` : ""}</fieldset>`;
}

/* ---------- Étapes ---------- */
const VUES = [
  () => `<h2 tabindex="-1">Tu cherches quoi ?</h2><div class="puces" role="group" aria-label="Type de recherche">${Object.keys(BUTS).map(b => puce(b, cv.but === b, "but")).join("")}</div>
    <div class="grille"><div class="cc large rel"><label for="cv-cible">Métier ou diplôme visé</label><input id="cv-cible" data-k="cible" value="${esc(cv.cible)}" placeholder="BTS SAM, opticienne, vendeuse…" maxlength="80" role="combobox" aria-expanded="false" aria-controls="sugCv" aria-autocomplete="list" autocomplete="off"><ul class="sug" id="sugCv" role="listbox" hidden></ul></div></div>
    <div class="idcv" id="cvIdees">${["BTS OL", "BAC PRO Optique", "BTS SAM", "BTS COM", "BTS MCO", "Secrétaire médicale"].map(n => infos().diplomes.find(d => d.nom === n)).filter(Boolean).map(d => `<button type="button" class="dip f-${d.famille} ${cv.cible === d.nom ? "plein" : ""}" data-cible="${esc(d.nom)}"><i>${esc(d.type)}</i><b>${esc(d.sigle)}</b></button>`).join("")}</div>
    <div id="cvReconnu" role="status"></div>
    <div class="grille">${champ("debut", "Disponible à partir de", { ph: "septembre 2027, ou immédiatement" })}${cv.but === "Alternance" ? champ("rythme", "Rythme (facultatif)", { ph: "2 jours école, 3 jours entreprise" }) + champ("ecole", "École (facultatif)", { ph: "Nom du CFA ou du lycée", large: 1 }) : ""}</div>`,
  () => { const f = cible().fam; return `<h2 tabindex="-1">Choisis ton modèle</h2><p class="intro">${esc(f.raison)}</p><div class="modeles">${Object.entries(P.MODELES).map(([k, m]) => `<button type="button" data-modele="${k}" aria-pressed="${modele() === k}"><span class="mini-cv" data-mini="${k}"></span><b>${m.nom}</b><span>${m.quoi}</span>${f.modele === k ? '<em>Conseillé pour toi</em>' : ""}</button>`).join("")}</div>
    <h3>Couleur</h3><div class="teintes">${Object.entries(COULEURS).map(([k, [n, c]]) => `<button type="button" data-couleur="${k}" aria-pressed="${couleur() === k}" style="--c:${c}"><i></i>${n}${f.couleur === k ? " (conseillé)" : ""}</button>`).join("")}</div>`; },
  () => `<h2 tabindex="-1">Tes coordonnées</h2><div class="grille">${champ("prenom", "Prénom", { ac: "given-name", max: 40 })}${champ("nom", "Nom", { ac: "family-name", max: 40 })}${champ("tel", "Téléphone", { type: "tel", ac: "tel", ph: "06 12 34 56 78", max: 24 })}${champ("mail", "E-mail", { type: "email", ac: "email", ph: "prenom.nom@…" })}${champ("ville", "Ville", { ac: "address-level2", ph: "Rennes (35)" })}
    <div class="cc"><label for="cv-permis">Permis</label><select id="cv-permis" data-k="permis"><option value="">Ne pas l'indiquer</option>${["Permis B", "Permis B et véhicule", "Permis B en cours"].map(p => `<option ${cv.permis === p ? "selected" : ""}>${p}</option>`).join("")}</select></div>${champ("lien", "LinkedIn ou portfolio (facultatif)", { type: "url", ac: "url", large: 1 })}</div>
    <h3>Photo (facultatif)</h3><div class="photo">${cv.photo ? `<img src="${esc(cv.photo)}" alt="Ta photo" width="96" height="120" id="cvPhoto">` : ""}<div><label class="second fichier"><input type="file" accept="image/*" id="cvFichier" class="vh">${cv.photo ? "Changer de photo" : "Ajouter une photo"}</label>${cv.photo ? `<button type="button" class="efface" id="cvSansPhoto">Retirer</button>${[["z", "Zoom", 1, 3, .05], ["x", "Gauche, droite", 0, 100, 1], ["y", "Haut, bas", 0, 100, 1]].map(([k, n, a, b, s]) => `<label class="glisse">${n}<input type="range" data-cadre="${k}" min="${a}" max="${b}" step="${s}" value="${cv.cadre[k]}"></label>`).join("")}` : ""}</div></div>
    ${conseil([cible().fam.photo, "Utilise une adresse mail simple, avec ton prénom et ton nom. Ta ville suffit, pas besoin de l'adresse complète."])}`,
  () => `<h2 tabindex="-1">Tes formations</h2><p class="intro">Le classement se fait tout seul, du plus récent au plus ancien.</p>${cv.forms.map((_, i) => bloc("forms", i)).join("")}<button type="button" class="second" data-ajoute="forms">Ajouter une formation</button>
    ${conseil([cv.but === "Alternance" ? "Mets aussi la formation que tu vas commencer, avec « rentrée 2027 » comme date : le recruteur comprend tout de suite ton projet." : "Deux ou trois formations suffisent, en commençant par le plus haut diplôme.", "Si tu as le bac ou un diplôme supérieur, le brevet n'est plus utile."])}`,
  () => `<h2 tabindex="-1">Tes expériences</h2><p class="intro">Stages, petits boulots, baby-sitting, bénévolat : tout compte.</p>${cv.exps.map((_, i) => bloc("exps", i)).join("")}<button type="button" class="second" data-ajoute="exps">Ajouter une expérience</button>
    ${conseil(["Commence chaque ligne par l'action : accueil, vente, saisie, organisation.", ...cible().fam.conseils])}`,
  () => { const c = cible(), a = l => l.map(v => puce(v, cv.comps.includes(v), "comp")).join(""), miens = cv.comps.filter(v => ![...c.faire, ...c.outils, ...c.fam.qualites].includes(v)); return `<h2 tabindex="-1">Tes compétences</h2><p class="intro">Choisis seulement ce que tu sais faire : on peut t'interroger dessus en entretien. <b id="cvNb"></b></p>
    <h3>Savoir-faire${c.connu ? "" : " courants"}</h3><div class="puces serre">${a(c.faire)}</div>${c.outils.length ? `<h3>Logiciels et outils</h3><div class="puces serre">${a(c.outils)}</div>` : ""}<h3>Qualités</h3><div class="puces serre">${a(c.fam.qualites)}</div>${miens.length ? `<h3>Tes autres compétences</h3><div class="puces serre">${a(miens)}</div>` : ""}
    <form id="cvPlus" class="ajout"><div class="cc"><label for="cvAutre">Ajouter autre chose</label><input id="cvAutre" maxlength="60" autocomplete="off" placeholder="Une compétence, un logiciel, une attestation"></div><button class="second">Ajouter</button></form>
    <h3>Langues</h3>${cv.langues.map((l, i) => `<div class="langue"><div class="cc"><label for="cvl${i}">Langue</label><input id="cvl${i}" data-l="langues" data-i="${i}" data-k="l" value="${esc(l.l)}" maxlength="30" autocomplete="off"></div><div class="cc"><label for="cvn${i}">Niveau</label><select id="cvn${i}" data-l="langues" data-i="${i}" data-k="n">${NIVEAUX.map(n => `<option ${l.n === n ? "selected" : ""}>${n}</option>`).join("")}</select></div><button type="button" class="x" data-retire="langues" data-i="${i}" aria-label="Retirer cette langue">×</button></div>`).join("")}<div class="puces serre">${["Anglais", "Espagnol", "Allemand"].filter(n => !cv.langues.some(l => l.l === n)).map(n => `<button type="button" data-langue="${n}">+ ${n}</button>`).join("")}<button type="button" data-langue="">+ Autre langue</button></div>
    <h3>Centres d'intérêt</h3><div class="grille">${champ("interets", "Facultatif", { ph: "Handball en club depuis 6 ans, couture, lecture", large: 1, max: 200, aide: "Donne un détail : « handball en club » en dit plus que « sport »." })}</div>`; },
  () => `<h2 tabindex="-1">Ta présentation</h2><p class="intro">Deux ou trois phrases en haut du CV. Choisis une proposition, puis change les mots pour que ça te ressemble.</p><div class="props">${propositions().map((t, i) => `<button type="button" data-prop="${i}" aria-pressed="${cv.accroche === t}">${esc(t)}</button>`).join("")}</div>
    <div class="grille"><div class="cc large"><label for="cv-accroche">Ton texte</label><textarea id="cv-accroche" data-k="accroche" rows="5" maxlength="600">${esc(cv.accroche)}</textarea></div>${champ("titre", "Titre du CV", { ph: titreAuto(), large: 1, aide: "Écrit sous ton nom. Laisse vide pour garder le titre proposé." })}</div>
    ${conseil(["Si tu réponds à une annonce, cite le nom de l'entreprise : ça montre que tu ne l'envoies pas au hasard."])}`,
  () => { const v = verifs(); return `<h2 tabindex="-1">${v.some(x => x[2]) ? "Presque fini" : "Ton CV est prêt"}</h2>${v.length ? `<ul class="verifs">${v.map(([t, e, grave]) => `<li class="${grave ? "grave" : ""}"><span>${esc(t)}</span><button type="button" class="efface" data-va="${e}">Compléter</button></li>`).join("")}</ul>` : `<p class="intro">Tout y est. Relis-le une fois à voix haute, puis télécharge-le.</p>`}
    <button type="button" class="voir grand" data-pdf>Télécharger mon CV en PDF</button><p class="mini">Le texte du PDF reste lisible par les logiciels de recrutement. Ton CV est enregistré seulement dans ce navigateur, personne d'autre ne le voit.</p>
    <button type="button" class="efface zero" id="cvZero">Tout effacer et recommencer</button>`; }
];
function verifsContact() {
  const v = []; if (!(cv.prenom + cv.nom).trim()) v.push("Il manque ton nom."); if (!cv.tel.trim()) v.push("Il manque ton numéro de téléphone."); else if (!/^(0\d{9}|\+\d{8,14})$/.test(cv.tel.replace(/[\s.()-]/g, ""))) v.push("Ton numéro de téléphone semble incomplet.");
  if (!cv.mail.trim()) v.push("Il manque ton adresse mail."); else if (!/^[^\s@]+@[^\s@]+\.[a-z]{2,}$/i.test(cv.mail.trim())) v.push("Ton adresse mail semble mal écrite.");
  return v;
}
function verifs() {
  const v = verifsContact().map(t => [t, 2, 1]), d = contenu(false), n = cv.accroche.trim().length;
  if (!d.titre) v.push(["Indique le métier ou le diplôme visé.", 0, 1]); if (!d.forms.length) v.push(["Ajoute au moins une formation.", 3, 1]);
  if (!d.exps.length) v.push(["Ajoute une expérience, même un stage de quelques jours.", 4]); else if (d.exps.some(x => !x.lignes.length)) v.push(["Une expérience n'a pas de missions : deux ou trois lignes la rendent plus parlante.", 4]);
  if ([...d.exps, ...d.forms].some(x => !x.dates)) v.push(["Une expérience ou une formation n'a pas de date.", d.exps.some(x => !x.dates) ? 4 : 3]);
  if (d.comps.length < 4) v.push(["Choisis au moins 4 compétences.", 5]); else if (d.comps.length > 14) v.push([`Tu as ${d.comps.length} compétences : garde les 10 plus utiles.`, 5]);
  if (!n) v.push(["Ajoute une présentation de deux phrases.", 6]); else if (n > 420) v.push(["Ta présentation est longue : vise 3 lignes.", 6]);
  if (P.manque(JSON.stringify({ ...cv, photo: "", source: "" }))) v.push(["Certains signes (émojis, alphabets non latins) ne peuvent pas s'écrire dans le PDF et sont retirés.", 6]);
  if (pagesDe(false).length > 1) v.push(["Ton CV fait plus d'une page : raccourcis des missions ou retire l'expérience la moins utile.", 4]);
  return v;
}

/* ---------- Affichage ---------- */
let pret = false, attente, vueBloc = false;
const pagesDe = (demo, m = modele()) => P.composer(contenu(demo), m, COULEURS[couleur()][1]);
function apercu() {
  clearTimeout(attente); if (!pret) return; const demo = cv.etape < ETAPES.length - 1, d = contenu(demo), pages = pagesDe(demo);
  const h = pages.map((p, i) => P.svg(p, `Aperçu de ton CV, page ${i + 1}`)).join(""); $("#cvApercu").innerHTML = h; if ($("#dCv").open) $("#cvGrand").innerHTML = h;
  $("#cvLeg").textContent = Object.keys(d.ex).length ? "En pâle : des exemples, qui n'iront pas dans ton PDF." : pages.length > 1 ? `${pages.length} pages` : "Une page";
  if (cv.etape === 1) $$("[data-mini]").forEach(x => { const c = contenu(true); c.ex = c.photo ? {} : { photo: 1 }; x.innerHTML = P.svg(P.composer(c, x.dataset.mini, COULEURS[couleur()][1])[0], "Modèle"); });
}
const bientot = () => { clearTimeout(attente); attente = setTimeout(apercu, 160); };
function reconnu() {
  const c = cible(), z = $("#cvReconnu"); if (!z) return; const s = cv.cible.trim();
  z.innerHTML = !s ? "" : c.connu ? `<p class="reconnu">Conseils adaptés : <b>${esc(c.nom)}</b></p>${conseil(c.fam.conseils)}` : `<p class="reconnu">Je n'ai pas de conseils précis pour ce métier. Je te donne ceux qui marchent partout.</p>`;
  $$("#cvIdees button").forEach(b => b.classList.toggle("plein", b.dataset.cible === s));
}
const compte = () => { const z = $("#cvNb"); if (z) z.textContent = cv.comps.length ? `${cv.comps.length} choisie${cv.comps.length > 1 ? "s" : ""}, vise 6 à 10.` : ""; };
function etape(n, bouge = true) {
  cv.etape = Math.max(0, Math.min(ETAPES.length - 1, n)); sauve();
  $("#cvEtapes").innerHTML = ETAPES.map((t, i) => `<li><button type="button" data-va="${i}" ${i === cv.etape ? 'aria-current="step"' : ""} class="${i < cv.etape ? "fait" : ""}"><i>${i + 1}</i><span>${t}</span></button></li>`).join("");
  $("#cvOu").textContent = `Étape ${cv.etape + 1} sur ${ETAPES.length} : ${ETAPES[cv.etape]}`;
  $("#cvForm").innerHTML = VUES[cv.etape]();
  $("#cvAvant").hidden = !cv.etape; $("#cvApres").hidden = cv.etape === ETAPES.length - 1;
  if (cv.etape === 0) { suggestions($("#cv-cible"), $("#sugCv"), async q => [...trouveDip(q, 4).map(d => ({ v: d.nom, t: d.complet })), ...(await api("/api/metiers?q=" + encodeURIComponent(q))).map(x => ({ v: x, t: "" }))].slice(0, 7), x => x.t ? `${x.v} (diplôme) : ${x.t}` : x.v, x => { cv.cible = $("#cv-cible").value = x.v; sauve(); reconnu(); apercu(); }); reconnu(); }
  compte(); apercu();
  if (bouge) { $("#cvForm h2").focus({ preventScroll: true }); scrollTo(0, 0); }
}
const redessine = sel => { etape(cv.etape, false); if (sel) $(sel)?.focus(); };

/* ---------- Photo ---------- */
const image = src => new Promise((ok, ko) => { const i = new Image(); i.onload = () => ok(i); i.onerror = ko; i.src = src; });
function toile(w, h, f) { const c = document.createElement("canvas"); c.width = w; c.height = h; const x = c.getContext("2d"); x.fillStyle = "#fff"; x.fillRect(0, 0, w, h); x.imageSmoothingQuality = "high"; f(x); return c.toDataURL("image/jpeg", .86); }
async function cadrer() {
  const i = await image(cv.source), { z, x, y } = cv.cadre, w = Math.min(i.width, i.height * .8) / z, h = w * 1.25;
  cv.photo = toile(480, 600, c => c.drawImage(i, (i.width - w) * x / 100, (i.height - h) * y / 100, w, h, 0, 0, 480, 600)); sauve(); const v = $("#cvPhoto"); if (v) v.src = cv.photo; bientot();
}
async function prendPhoto(f) {
  if (!f) return; const u = URL.createObjectURL(f);
  try { const i = await image(u), k = Math.min(1, 1100 / Math.max(i.width, i.height)), w = Math.round(i.width * k), h = Math.round(i.height * k); cv.source = toile(w, h, c => c.drawImage(i, 0, 0, w, h)); cv.cadre = { z: 1, x: 50, y: 30 }; await cadrer(); redessine(); }
  catch { toast("Cette image ne s'ouvre pas. Essaie avec une photo JPG ou PNG."); } finally { URL.revokeObjectURL(u); }
}

/* ---------- Actions ---------- */
async function telecharger() {
  if (!pret) return toast("Le modèle se charge encore, réessaie dans un instant."); const d = contenu(false); if (!d.nom) { toast("Ajoute d'abord ton nom."); return etape(2); }
  try {
    const b = await P.pdf(pagesDe(false), `CV ${d.nom}`), a = document.createElement("a"), nom = ["CV", d.nom, cv.cible].join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
    a.href = URL.createObjectURL(b); a.download = nom + ".pdf"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); toast("CV téléchargé");
  } catch (e) { console.error(e); toast("Le PDF n'a pas pu être créé. Recharge la page et réessaie."); }
}
const zone = $("#cv");
zone.addEventListener("input", e => {
  const t = e.target, { k, l, i, cadre } = t.dataset; if (cadre) { cv.cadre[cadre] = +t.value; return cadrer(); } if (!k) return;
  if (l) cv[l][i][k] = t.value; else cv[k] = t.value; sauve(); bientot(); if (k === "cible") reconnu();
});
zone.addEventListener("change", e => { if (e.target.id === "cvFichier") prendPhoto(e.target.files[0]); });
zone.addEventListener("submit", e => { e.preventDefault(); const v = $("#cvAutre").value.trim(); if (!v) return; if (!cv.comps.includes(v)) cv.comps.push(v); redessine("#cvAutre"); });
zone.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input[data-k]") && !e.defaultPrevented) e.target.blur(); });
zone.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset;
  if (d.va) return etape(+d.va); if (b.id === "cvAvant") return etape(cv.etape - 1); if (b.id === "cvApres") return etape(cv.etape + 1);
  if (d.pdf !== undefined) return telecharger();
  if (b.id === "cvVoir") { $("#cvGrand").innerHTML = $("#cvApercu").innerHTML; return $("#dCv").showModal(); }
  if (b.id === "cvZero") { if (confirm("Effacer ton CV de ce navigateur ? Tu ne pourras pas le récupérer, et tes coordonnées disparaîtront aussi de ta lettre.")) { cv = structuredClone(VIDE); etape(0); } return; }
  if (b.id === "cvSansPhoto") { cv.photo = cv.source = ""; return redessine(); }
  if (d.but) { cv.but = d.but; return redessine(`[data-but="${d.but}"]`); }
  if (d.cible) { cv.cible = $("#cv-cible").value = d.cible; sauve(); reconnu(); return apercu(); }
  if (d.modele || d.couleur) { const k = d.modele ? "modele" : "couleur"; cv[k] = d[k]; sauve(); $$(`#cvForm [data-${k}]`).forEach(x => x.setAttribute("aria-pressed", x === b)); return apercu(); }
  if (d.ajoute) { cv[d.ajoute].push({}); return redessine(`#cv-${d.ajoute}${cv[d.ajoute].length - 1}titre`); }
  if (d.retire) { const x = cv[d.retire][d.i]; if (d.retire !== "langues" && rempli(x) && !confirm("Retirer ce bloc et ce que tu y as écrit ?")) return; cv[d.retire].splice(d.i, 1); if (!cv[d.retire].length && d.retire !== "langues") cv[d.retire].push({}); return redessine(); }
  if (d.langue !== undefined) { cv.langues.push({ l: d.langue, n: "Intermédiaire" }); return redessine(`#cvl${cv.langues.length - 1}`); }
  if (d.mission) { const i = b.parentNode.dataset.i, x = cv.exps[i], l = (x.detail || "").split("\n").filter(s => s.trim()), a = l.includes(d.mission); x.detail = (a ? l.filter(s => s !== d.mission) : [...l, d.mission]).join("\n"); $(`#cv-exps${i}detail`).value = x.detail; b.setAttribute("aria-pressed", !a); sauve(); return apercu(); }
  if (d.comp) { const a = cv.comps.includes(d.comp); cv.comps = a ? cv.comps.filter(x => x !== d.comp) : [...cv.comps, d.comp]; b.setAttribute("aria-pressed", !a); sauve(); compte(); return apercu(); }
  if (d.prop) { const t = propositions()[d.prop]; if (cv.accroche.trim() && !propositions().includes(cv.accroche) && !confirm("Remplacer le texte que tu as écrit ?")) return; cv.accroche = $("#cv-accroche").value = t; $$("[data-prop]").forEach(x => x.setAttribute("aria-pressed", x === b)); sauve(); return apercu(); }
});
async function ouvrir() {
  if (pret) return etape(cv.etape, false); // les coordonnées ont pu changer dans l'onglet Lettre
  if (vueBloc) return; vueBloc = true; $("#cvForm").innerHTML = "<p>Je prépare les modèles…</p>";
  try { await Promise.all([P.charger(), window.OUTILS.pret]); pret = true; etape(cv.etape, false); }
  catch { vueBloc = false; $("#cvForm").innerHTML = "<p>Les modèles ne se chargent pas. Vérifie ta connexion, puis reviens sur cet onglet.</p>"; }
}
window.CV_OUTILS = { cv: () => cv, sauve, cible, objectif, titreAuto, dispo, contact, entrees, verifsContact, conseil, puce, min1, liste, BUTS, COULEURS }; // partagés avec lettre.js
document.addEventListener("vue", e => e.detail === "cv" && ouvrir()); if (!zone.hidden) ouvrir();
}
