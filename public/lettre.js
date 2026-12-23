// Onglet « Lettre de motivation » : guide en étapes, phrases proposées, aperçu et PDF. Les coordonnées sont celles du CV.
{
const { esc, norm, api, toast, suggestions, trouveDip, infos, gardees } = window.OUTILS, C = window.CV_OUTILS, P = window.CV_PDF, R = window.LETTRE_DONNEES, { conseil, puce, min1, liste } = C;
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
// null : on suit ce qui est écrit dans le CV tant que rien d'autre n'est choisi ici
const VIDE = { etape: 0, but: null, cible: null, debut: null, rythme: null, ecole: null, modele: "", couleur: "", reponse: "annonce", ent: "", civ: "", contact: "", adresse: "", poste: "", source: "", ref: "", objet: "", situation: "", atouts: null, exp: null, raisons: null, detail: "", poli: 0, choix: {}, textes: {}, ancienne: "" };
let l = structuredClone(VIDE); try { l = { ...l, ...JSON.parse(localStorage.getItem("rana.lettre")) }; } catch {}
let averti = false;
function sauve() { try { localStorage.setItem("rana.lettre", JSON.stringify(l)); } catch { if (!averti) { averti = true; toast("Ton navigateur ne peut pas enregistrer la lettre. Télécharge-la avant de fermer la page."); } } }

const ETAPES = ["Objectif", "Entreprise", "Modèle", "Coordonnées", "Introduction", "Atouts", "Motivation", "Conclusion", "Terminer"];
const PARAS = { intro: 4, atouts: 5, motiv: 6, fin: 7 }, IDENTITE = ["prenom", "nom", "tel", "mail", "ville", "lien"];
const val = k => l[k] ?? C.cv()[k], cible = () => C.cible(val("cible")), objectif = () => C.objectif(val("but"), val("cible")), conseils = () => R[cible().famille] || R.general;
const modele = () => l.modele || C.cv().modele || cible().fam.modele, couleur = () => l.couleur || C.cv().couleur || cible().fam.couleur;
const net = s => (s || "").trim().replace(/[\s.;,]+$/, ""), maj1 = s => s && s[0].toUpperCase() + s.slice(1), voyelle = s => /^[aeiouyàâéèêëîïôûœ]/i.test(s);

/* ---------- Phrases proposées ---------- */
// « conseiller et progresser » → « de conseiller et de progresser »
const deFaire = s => (voyelle(s) ? "d'" : "de ") + s.replace(/(, | et )(?=((?:bien |leur )?[a-zà-ÿ]+(?:er|ir|re)) )/gi, (t, a, v) => a + (voyelle(v) ? "d'" : "de "));
const QUALITES = new Set(Object.values(window.CV_DONNEES.familles).flatMap(f => f.qualites));
// « chez Krys », mais « à la Mairie de Rennes », « au Cabinet Martin », « à l'Agence du Centre »
function chez() {
  const e = l.ent.trim(), m = norm(e).split(" ")[0]; if (!e) return "dans votre entreprise";
  if (/^(mairie|clinique|pharmacie|boulangerie|patisserie|boutique|banque|ville|residence|librairie|creche|societe|fondation|region|caisse|parfumerie|bijouterie|brasserie|cooperative)$/.test(m)) return "à la " + e;
  if (/^(agence|association|ecole|hopital|hotel|institut|ehpad|entreprise|atelier|universite)$/.test(m)) return "à l'" + e;
  if (/^(cabinet|centre|chu|ch|salon|groupe|garage|restaurant|lycee|college|magasin|departement|conseil|laboratoire|musee|theatre|camping|cfa)$/.test(m)) return "au " + e;
  return "chez " + e;
}
const civilite = () => l.civ || "Madame, Monsieur";
const exp = () => { if (l.exp) return l.exp; const x = C.entrees(C.cv().exps).find(x => x.titre); return x ? { poste: x.titre, lieu: x.sous.split(",")[0], fait: x.lignes.slice(0, 4).join("\n") } : {}; };
const atouts = () => l.atouts || C.cv().comps.slice(0, 6), raisons = () => l.raisons || [];
const poste = () => net(l.poste).replace(/[«»"]/g, "").trim();
function propositions(k) {
  const c = cible(), o = objectif(), ici = chez();
  if (k === "intro") {
    const s = net(l.situation).replace(/^(je suis|actuellement)\s+/i, ""), je = s ? `Actuellement ${min1(s)}, je` : "Je", offre = `votre offre${poste() ? ` « ${poste()} »` : ""}${net(l.source) ? `, publiée sur ${net(l.source)}` : ""}`, v = net(l.source) ? "," : "";
    return l.reponse === "annonce" ? [
      `${maj1(offre)}${v} a retenu toute mon attention. ${je} recherche ${o} pour ${c.envie}.`,
      `Je souhaite ${c.envie}. C'est pourquoi je réponds à ${offre}. ${s ? `Actuellement ${min1(s)}, je` : "Je"} vous adresse ma candidature pour ${o}.`,
      `Je vous propose ma candidature pour ${o} ${ici}, en réponse à ${offre}. ${s ? `Je suis actuellement ${min1(s)}, et mon` : "Mon"} objectif est clair : ${c.envie}.`
    ] : [
      `${je} recherche ${o} pour ${c.envie}. Votre entreprise correspond à ce que je cherche, et je vous adresse donc ma candidature spontanée.`,
      `Je souhaite ${c.envie}, et c'est ${ici} que j'aimerais le faire. ${s ? `Actuellement ${min1(s)}, je` : "Je"} vous adresse ma candidature spontanée pour ${o}.`,
      `Avez-vous une place dans votre équipe pour ${o} ? ${s ? `Actuellement ${min1(s)}, je` : "Je"} souhaite vraiment vous rejoindre, et je vous adresse ma candidature spontanée.`
    ];
  }
  if (k === "atouts") {
    const a = atouts(), q0 = a.filter(x => QUALITES.has(x)), q = liste((q0.length ? q0 : c.fam.qualites).slice(0, 3).map(min1)), un = q0.length === 1, forts = un ? "Mon point fort" : "Mes points forts", su = liste(a.filter(x => !QUALITES.has(x)).slice(0, 4).map(min1));
    const e = exp(), p = net(e.poste) && `${min1(net(e.poste))}${net(e.lieu) ? ` (${net(e.lieu)})` : ""}`, fait = liste((e.fait || "").split("\n").map(x => min1(net(x.replace(/^[\s•*-]+/, "")))).filter(Boolean).slice(0, 4));
    return [
      p ? `Mon expérience comme ${p} m'a donné des bases concrètes${fait ? ` : ${fait}` : ""}. ${forts} : ${q}.` : `${forts} : ${q}. ${su ? `J'ai aussi des bases utiles pour ce métier : ${su}.` : "Je m'adapte vite et j'aime apprendre aux côtés d'une équipe."}`,
      su ? `Je peux vous apporter des compétences directement utiles : ${su}.${p ? ` J'ai déjà une expérience comme ${p}.` : ""} J'y ajoute ${un ? "une qualité importante" : "des qualités importantes"} pour ce métier : ${q}.` : `${p ? `J'ai déjà une expérience comme ${p}. ` : "Je découvre encore ce métier. "}Pour progresser vite, je m'appuie sur ${un ? "une vraie qualité" : "mes qualités"} : ${q}.`,
      `${p ? `Comme ${p}, j'ai appris à tenir mes engagements et à trouver ma place dans une équipe.` : "Je n'ai pas encore beaucoup d'expérience, mais j'ai une vraie envie d'apprendre."} ${su ? `Je veux maintenant aller plus loin dans ce que je sais déjà faire : ${su}. ` : ""}${un ? "Ma principale qualité" : "Vous pourrez compter sur mes qualités"} : ${q}.`
    ];
  }
  if (k === "motiv") {
    let d = net(l.detail).replace(/^(j'ai remarqué )?(que |qu['’])/i, ""); if (/^(vous|votre|vos|le|la|les|l['’]|il|elle|on|un|une)\b/i.test(d)) d = d[0].toLowerCase() + d.slice(1);
    const vu = d ? `J'ai remarqué qu${voyelle(d) ? "'" : "e "}${d}. ` : "", r = liste((raisons().length ? raisons() : conseils().raisons.slice(0, 2)).slice(0, 3)), dit = (texte("intro") || c.envie).includes(c.envie); // l'introduction dit déjà ce projet : on ne le répète pas
    return [
      `${vu}Ce qui m'attire ${ici} : ${r}. ${dit ? "J'aimerais apprendre à vos côtés et prendre peu à peu des responsabilités." : `Rejoindre votre équipe serait l'occasion ${deFaire(c.envie)}.`}`,
      `${vu}Si je m'adresse à vous, c'est pour des raisons précises : ${r}. Je veux m'investir ${ici} et vous être utile dès les premières semaines.`,
      `${vu}${maj1(C.BUTS[val("but")])} ${ici} me permettrait ${dit ? "de progresser sur le terrain et de vous montrer mon sérieux" : deFaire(c.envie)}. J'y retrouverais ce qui compte pour moi : ${r}.`
    ];
  }
  const ec = val("but") === "Alternance", plus = [ec && net(val("rythme")) && `rythme : ${net(val("rythme"))}`, ec && net(val("ecole")) && `école : ${net(val("ecole"))}`].filter(Boolean).join(" ; "), dis = C.dispo(val("debut")), d = dis ? `Je suis ${min1(net(dis))}${plus ? ` (${plus})` : ""}. ` : plus ? `Voici l'organisation de ma formation : ${plus}. ` : "";
  return [
    `${d}J'aimerais beaucoup vous rencontrer pour vous parler de mon projet et répondre à vos questions.`,
    `${d}Mon CV, joint à cette lettre, détaille mon parcours. Je reste à votre disposition pour un entretien, au moment qui vous convient.`,
    `${d}Je vous propose d'en parler de vive voix, par téléphone ou dans vos locaux. Je peux aussi venir une journée pour découvrir l'équipe et vous montrer ma motivation.`
  ];
}
const POLIS = () => [`Je vous prie d'agréer, ${civilite()}, mes salutations distinguées.`, `Dans l'attente de votre réponse, je vous adresse, ${civilite()}, mes salutations respectueuses.`, "Je vous remercie pour votre attention. Bien cordialement,"];
// Une proposition choisie suit les changements (entreprise, métier…) ; un texte retouché à la main ne bouge plus
const texte = k => Number.isInteger(l.choix[k]) ? propositions(k)[l.choix[k]] : l.textes[k] || "";

/* ---------- Contenu de la lettre ---------- */
function objetAuto() { const r = net(l.ref) ? ` (réf. ${net(l.ref)})` : ""; return l.reponse === "annonce" ? (poste() ? `Candidature au poste « ${poste()} »` : `Candidature pour ${objectif()}`) + r : `Candidature spontanée pour ${objectif()}`; }
function dateLettre() { const d = new Date(), v = C.cv().ville.replace(/\s*\(?\b\d[\dAB]\d{0,3}\b\)?/g, "").trim(), j = `${d.getDate() === 1 ? "1er" : d.getDate()} ${d.toLocaleDateString("fr-FR", { month: "long", year: "numeric" })}`; return v ? `${v}, le ${j}` : `Le ${j}`; }
function contenu(demo) {
  const cv = C.cv(), ex = {}, nom = [cv.prenom, cv.nom].map(s => s.trim()), choix = (k, vrai, faux) => { if (vrai.length || !demo) return vrai; ex[k] = 1; return faux; };
  if (demo && !nom.join("")) nom.splice(0, 2, "Prénom", "Nom");
  return {
    prenom: nom[0], nomSeul: nom[1], nom: nom.filter(Boolean).join(" "), titre: C.titreAuto(val("but"), val("cible")) || (demo ? "Le métier visé" : ""), ex,
    contact: choix("contact", C.contact().filter(x => x[0] !== "Permis"), [["Téléphone", "06 00 00 00 00"], ["E-mail", "prenom.nom@exemple.fr"], ["Ville", "Rennes"]]),
    dest: choix("dest", [l.ent.trim(), l.contact.trim() && `À l'attention de ${[l.civ, l.contact.trim()].filter(Boolean).join(" ")}`, ...l.adresse.split("\n").map(s => s.trim())].filter(Boolean), ["Nom de l'entreprise", "Son adresse"]),
    date: dateLettre(), objet: l.objet.trim() || objetAuto(), salut: civilite() + ",", poli: POLIS()[l.poli],
    paras: Object.keys(PARAS).flatMap(k => choix(k, texte(k).split(/\n+/).filter(s => s.trim()), [propositions(k)[0]]).map(t => [k, t]))
  };
}

/* ---------- Champs ---------- */
const champ = (k, label, o = {}) => { const v = o.v ?? val(k) ?? "", a = `id="lt-${k}" data-k="${k}" placeholder="${esc(o.ph || "")}" maxlength="${o.max || 90}" autocomplete="${o.ac || "off"}"`; return `<div class="cc ${o.large ? "large" : ""}"><label for="lt-${k}">${label}</label>${o.lignes ? `<textarea ${a} rows="${o.lignes}">${esc(v)}</textarea>` : `<input ${a} type="${o.type || "text"}" value="${esc(v)}">`}${o.aide ? `<small>${o.aide}</small>` : ""}</div>`; };
const props = k => propositions(k).map((t, i) => `<button type="button" data-prop="${i}" aria-pressed="${l.choix[k] === i}">${esc(t)}</button>`).join("");
const redaction = k => `<h3>Choisis une proposition</h3><div class="props" id="ltProps">${props(k)}</div><div class="grille"><div class="cc large"><label for="lt-texte">Ton texte</label><textarea id="lt-texte" data-texte="${k}" rows="6" maxlength="1200">${esc(texte(k))}</textarea><small>Change les mots pour que ça te ressemble : un recruteur repère vite les phrases toutes faites.</small></div></div>`;

/* ---------- Étapes ---------- */
const VUES = [
  () => `<h2 tabindex="-1">Tu postules pour quoi ?</h2>${C.cv().cible && l.cible === null ? '<p class="intro">J\'ai repris ce que tu as mis dans ton CV. Tu peux le changer ici sans modifier ton CV.</p>' : ""}<div class="puces" role="group" aria-label="Type de recherche">${Object.keys(C.BUTS).map(b => puce(b, val("but") === b, "but")).join("")}</div>
    <div class="grille"><div class="cc large rel"><label for="lt-cible">Métier ou diplôme visé</label><input id="lt-cible" data-k="cible" value="${esc(val("cible"))}" placeholder="BTS SAM, opticienne, vendeuse…" maxlength="80" role="combobox" aria-expanded="false" aria-controls="sugLt" aria-autocomplete="list" autocomplete="off"><ul class="sug" id="sugLt" role="listbox" hidden></ul></div></div>
    <div id="ltReconnu" role="status"></div>
    <div class="grille">${champ("debut", "Disponible à partir de", { ph: "septembre 2027, ou immédiatement" })}${val("but") === "Alternance" ? champ("rythme", "Rythme (facultatif)", { ph: "2 jours école, 3 jours entreprise" }) + champ("ecole", "École (facultatif)", { ph: "Nom du CFA ou du lycée", large: 1 }) : ""}</div>`,
  () => { const g = gardees().filter(o => o.ent).slice(0, 6); return `<h2 tabindex="-1">À qui écris-tu ?</h2><p class="intro">Une lettre s'écrit pour une seule entreprise.</p>
    ${g.length ? `<h3>Une de tes offres gardées ?</h3><div class="puces serre offres">${g.map(o => `<button type="button" data-offre="${esc(o.id)}" aria-pressed="${l.ent === o.ent && l.poste === titreOffre(o)}">${esc(o.ent)} : ${esc(titreOffre(o))}</button>`).join("")}</div>` : ""}
    <div class="puces" role="group" aria-label="Type de candidature"><button type="button" data-reponse="annonce" aria-pressed="${l.reponse === "annonce"}">Je réponds à une annonce</button><button type="button" data-reponse="spontanee" aria-pressed="${l.reponse !== "annonce"}">Candidature spontanée</button></div>
    <div class="grille">${champ("ent", "Entreprise", { ph: "Nom de l'entreprise", large: 1 })}${l.reponse === "annonce" ? champ("poste", "Titre de l'annonce", { ph: "Assistante administrative en alternance", large: 1, max: 110 }) + champ("source", "Vue sur (facultatif)", { ph: "Indeed, LinkedIn…", max: 40 }) + champ("ref", "Référence (facultatif)", { ph: "Numéro de l'offre", max: 40 }) : ""}
    <div class="cc"><label for="lt-civ">Tu t'adresses à</label><select id="lt-civ" data-k="civ"><option value="">Je ne sais pas</option>${["Madame", "Monsieur"].map(x => `<option ${l.civ === x ? "selected" : ""}>${x}</option>`).join("")}</select></div>${champ("contact", "Son nom (facultatif)", { ph: "Nom du recruteur ou du responsable", max: 60 })}
    ${champ("adresse", "Adresse de l'entreprise (facultatif)", { ph: "12 rue de Nemours\n35000 Rennes", lignes: 2, large: 1, max: 160 })}</div>
    ${conseil(["Cherche le nom du responsable sur le site de l'entreprise, LinkedIn ou par téléphone : ta lettre a plus de chances d'arriver à la bonne personne."])}`; },
  () => { const cv = C.cv(), m = cv.modele || cible().fam.modele, t = cv.couleur || cible().fam.couleur; return `<h2 tabindex="-1">Choisis ton modèle</h2><p class="intro">Garde le même modèle et la même couleur que ton CV : les deux documents iront ensemble.</p><div class="modeles">${Object.entries(P.MODELES).map(([k, x]) => `<button type="button" data-modele="${k}" aria-pressed="${modele() === k}"><span class="mini-cv" data-mini="${k}"></span><b>${x.nom}</b>${m === k ? "<em>Comme ton CV</em>" : ""}</button>`).join("")}</div>
    <h3>Couleur</h3><div class="teintes">${Object.entries(C.COULEURS).map(([k, [n, c]]) => `<button type="button" data-couleur="${k}" aria-pressed="${couleur() === k}" style="--c:${c}"><i></i>${n}${t === k ? " (comme ton CV)" : ""}</button>`).join("")}</div>`; },
  () => `<h2 tabindex="-1">Tes coordonnées</h2><p class="intro">Ce sont les mêmes que dans ton CV : si tu les changes ici, elles changent aussi là-bas.</p><div class="grille">${champ("prenom", "Prénom", { ac: "given-name", max: 40 })}${champ("nom", "Nom", { ac: "family-name", max: 40 })}${champ("tel", "Téléphone", { type: "tel", ac: "tel", ph: "06 12 34 56 78", max: 24 })}${champ("mail", "E-mail", { type: "email", ac: "email", ph: "prenom.nom@…" })}${champ("ville", "Ville", { ac: "address-level2", ph: "Rennes (35)" })}${champ("lien", "LinkedIn ou portfolio (facultatif)", { type: "url", ac: "url" })}</div>`,
  () => `<h2 tabindex="-1">L'introduction</h2><p class="intro">En deux phrases : qui tu es et ce que tu cherches.</p><div class="grille">${champ("situation", "Ta situation aujourd'hui (facultatif)", { ph: "en terminale bac pro, en première année de BTS, en reconversion", large: 1, aide: "À lire après « Je suis actuellement… »" })}</div>${redaction("intro")}
    ${conseil(["Va droit au but : le recruteur doit comprendre ta demande dès la première phrase."])}`,
  () => { const c = cible(), a = atouts(), e = exp(), b = x => x.map(v => puce(v, a.includes(v), "atout")).join(""), xs = C.entrees(C.cv().exps).filter(x => x.titre), autres = a.filter(v => ![...c.faire, ...c.outils, ...c.fam.qualites].includes(v)); return `<h2 tabindex="-1">Tes atouts</h2><p class="intro">Choisis 2 ou 3 savoir-faire et 2 ou 3 qualités, ceux qui comptent le plus pour ce poste. Seulement ce qui est vrai : on peut t'interroger dessus.</p>
    <h3>Savoir-faire</h3><div class="puces serre">${b([...c.faire, ...c.outils, ...autres.filter(v => !QUALITES.has(v))])}</div><h3>Qualités</h3><div class="puces serre">${b([...c.fam.qualites, ...autres.filter(v => QUALITES.has(v))])}</div>
    <h3>Une expérience à raconter (facultatif)</h3>${xs.length ? `<div class="puces serre">${xs.map((x, i) => `<button type="button" data-exp="${i}" aria-pressed="${e.poste === x.titre}">${esc(x.titre)}</button>`).join("")}</div>` : ""}
    <div class="grille">${champ("poste-e", "Ton poste", { v: e.poste || "", ph: "Vendeuse, stagiaire en magasin d'optique" })}${champ("lieu-e", "Entreprise ou association", { v: e.lieu || "", ph: "Nom de l'entreprise" })}${champ("fait-e", "Ce que tu y faisais, une mission par ligne", { v: e.fait || "", lignes: 3, large: 1, max: 500 })}</div>
    <p class="mini">Idées pour ce métier, clique pour ajouter celles que tu as vraiment faites :</p><div class="puces serre">${c.missions.map(m => puce(m, (e.fait || "").split("\n").includes(m), "mission")).join("")}</div>${redaction("atouts")}
    ${conseil(["Ne recopie pas ton CV : choisis un seul exemple et explique ce qu'il t'a appris."])}`; },
  () => `<h2 tabindex="-1">Pourquoi cette entreprise ?</h2><p class="intro">C'est ce passage qui montre que ta lettre est écrite pour eux.</p><div class="grille">${champ("detail", "Complète : « J'ai remarqué que… »", { ph: "vous venez d'ouvrir un magasin à Cesson-Sévigné", large: 1, max: 200, aide: "Un fait précis et vrai, trouvé sur leur site, leur Instagram ou en passant sur place." })}</div>
    <h3>Ce qui t'attire chez eux</h3><div class="puces serre">${conseils().raisons.map(r => `<button type="button" data-raison="${esc(r)}" aria-pressed="${raisons().includes(r)}">${esc(maj1(r))}</button>`).join("")}</div>${redaction("motiv")}${conseil(conseils().conseils)}`,
  () => `<h2 tabindex="-1">La conclusion</h2><p class="intro">Donne ta disponibilité et propose une rencontre.</p>${redaction("fin")}
    <h3>Formule de politesse</h3><div class="props">${POLIS().map((t, i) => `<button type="button" data-poli="${i}" aria-pressed="${l.poli === i}">${esc(t)}</button>`).join("")}</div>
    <div class="grille">${champ("objet", "Objet de la lettre", { ph: objetAuto(), large: 1, max: 140, aide: "Laisse vide pour garder l'objet proposé." })}</div>`,
  () => { const v = verifs(); return `<h2 tabindex="-1">${v.some(x => x[2]) ? "Presque fini" : "Ta lettre est prête"}</h2>${v.length ? `<ul class="verifs">${v.map(([t, e, grave]) => `<li class="${grave ? "grave" : ""}"><span>${esc(t)}</span><button type="button" class="efface" data-va="${e}">${grave ? "Compléter" : "Revoir"}</button></li>`).join("")}</ul>` : '<p class="intro">Tout y est. Relis-la une fois à voix haute, puis télécharge-la.</p>'}
    <button type="button" class="voir grand" data-pdf>Télécharger ma lettre en PDF</button><div class="suite"><button type="button" class="second" id="ltCopie">Copier le texte</button><button type="button" class="second" id="ltAutre">Écrire à une autre entreprise</button></div>
    <p class="mini">« Copier le texte » sert pour un mail ou un formulaire en ligne. Ta lettre est enregistrée seulement dans ce navigateur, personne d'autre ne la voit.</p>
    <button type="button" class="efface zero" id="ltZero">Tout effacer et recommencer</button>`; }
];
function verifs() {
  const v = C.verifsContact().map(t => [t, 3, 1]), t = Object.keys(PARAS).map(texte).join(" "), n = norm(t), e = norm(l.ent), a = norm(l.ancienne), noms = { intro: "l'introduction", atouts: "le passage sur tes atouts", motiv: "le passage sur l'entreprise", fin: "la conclusion" };
  if (!val("cible").trim()) v.push(["Indique le métier ou le diplôme visé.", 0, 1]); if (!e) v.push(["Il manque le nom de l'entreprise.", 1, 1]);
  for (const [k, i] of Object.entries(PARAS)) if (!texte(k).trim()) v.push([`Il manque ${noms[k]}.`, i, 1]);
  if (a && a !== e) { const ou = Object.keys(PARAS).find(k => ` ${norm(texte(k))} `.includes(` ${a} `)); if (ou) v.push([`Ta lettre parle encore de « ${l.ancienne} ».`, PARAS[ou], 1]); else if (` ${norm(l.objet)} `.includes(` ${a} `)) v.push([`L'objet parle encore de « ${l.ancienne} ».`, 7, 1]); }
  if (l.reponse === "annonce" && !poste()) v.push(["Ajoute le titre de l'annonce.", 1]);
  if (e && texte("motiv").trim() && !n.includes(e)) v.push([`Cite « ${l.ent.trim()} » dans le texte : la lettre paraîtra écrite pour eux.`, 6]);
  if (Number.isInteger(l.choix.motiv) && !net(l.detail)) v.push(["Ajoute un détail précis sur l'entreprise, c'est ce qui fait la différence.", 6]);
  if (t.length > 1900) v.push(["Ta lettre est longue : une demi-page de texte suffit.", 5]);
  if (P.manque(JSON.stringify(contenu(false)))) v.push(["Certains signes (émojis, alphabets non latins) ne peuvent pas s'écrire dans le PDF et sont retirés.", 4]);
  if (pagesDe(false).length > 1) v.push(["Ta lettre dépasse une page : raccourcis un passage.", 5]);
  return v;
}

/* ---------- Affichage ---------- */
let pret = false, enCours = false, attente;
const pagesDe = (demo, m = modele()) => P.composer(contenu(demo), m, C.COULEURS[couleur()][1], true);
function apercu() {
  clearTimeout(attente); if (!pret) return; const demo = l.etape < ETAPES.length - 1, pages = pagesDe(demo), h = pages.map((p, i) => P.svg(p, `Aperçu de ta lettre, page ${i + 1}`)).join("");
  $("#ltApercu").innerHTML = h; $("#ltLeg").textContent = Object.keys(contenu(demo).ex).length ? "En pâle : des exemples, qui n'iront pas dans ton PDF." : pages.length > 1 ? `${pages.length} pages` : "Une page";
  if (l.etape === 2) $$("#ltForm [data-mini]").forEach(x => x.innerHTML = P.svg(pagesDe(true, x.dataset.mini)[0], "Modèle"));
}
const bientot = () => { clearTimeout(attente); attente = setTimeout(apercu, 160); };
const paraActif = () => Object.keys(PARAS).find(k => PARAS[k] === l.etape);
function rafraichit() { const k = paraActif(); if (!k) return; $("#ltProps").innerHTML = props(k); if (Number.isInteger(l.choix[k])) $("#lt-texte").value = texte(k); }
function reconnu() { const z = $("#ltReconnu"); if (!z) return; const c = cible(); z.innerHTML = !val("cible").trim() ? "" : c.connu ? `<p class="reconnu">Conseils adaptés : <b>${esc(c.nom)}</b></p>${conseil(conseils().conseils)}` : '<p class="reconnu">Je n\'ai pas de conseils précis pour ce métier. Je te donne ceux qui marchent partout.</p>'; }
function etape(n, bouge = true) {
  l.etape = Math.max(0, Math.min(ETAPES.length - 1, n)); sauve();
  $("#ltEtapes").innerHTML = ETAPES.map((t, i) => `<li><button type="button" data-va="${i}" ${i === l.etape ? 'aria-current="step"' : ""} class="${i < l.etape ? "fait" : ""}"><i>${i + 1}</i><span>${t}</span></button></li>`).join("");
  $("#ltOu").textContent = `Étape ${l.etape + 1} sur ${ETAPES.length} : ${ETAPES[l.etape]}`; $("#ltForm").innerHTML = VUES[l.etape]();
  $("#ltAvant").hidden = !l.etape; $("#ltApres").hidden = l.etape === ETAPES.length - 1;
  if (l.etape === 0) { suggestions($("#lt-cible"), $("#sugLt"), async q => [...trouveDip(q, 4).map(d => ({ v: d.nom, t: d.complet })), ...(await api("/api/metiers?q=" + encodeURIComponent(q))).map(x => ({ v: x, t: "" }))].slice(0, 7), x => x.t ? `${x.v} (diplôme) : ${x.t}` : x.v, x => { l.cible = $("#lt-cible").value = x.v; l.raisons = null; sauve(); reconnu(); apercu(); }); reconnu(); }
  apercu(); if (bouge) { $("#ltForm h2").focus({ preventScroll: true }); scrollTo(0, 0); }
}
const redessine = sel => { etape(l.etape, false); if (sel) $(sel)?.focus(); };

/* ---------- Actions ---------- */
const titreOffre = o => o.titre.replace(/\s*[([]?\b[hf]\s*\/\s*[hf](\s*\/\s*x)?\b[)\]]?/gi, "").replace(/[\s,–-]+$/, "").trim().slice(0, 110);
function changeEnt(o) { if (l.ent.trim() && norm(l.ent) !== norm(o.ent)) l.ancienne = l.ent.trim(); Object.assign(l, { contact: "", civ: "", adresse: "", poste: "", source: "", ref: "", objet: "", detail: "", raisons: null }, o); }
function prendOffre(o) {
  const t = titreOffre(o), dip = o.dips?.length === 1 && infos().diplomes.find(d => d.id === o.dips[0]);
  changeEnt({ ent: o.ent, poste: t, source: o.source || "", adresse: o.ville || "", reponse: "annonce" });
  if (o.contrat === "Alternance") { l.but = "Alternance"; if (dip) l.cible = dip.nom; } else if (o.contrat) { l.but = o.contrat === "Stage" ? "Stage" : "Emploi"; if (l.but === "Emploi") l.cible = t.slice(0, 80); }
  redessine(); toast("Lettre adaptée à cette offre");
}
async function telecharger() {
  if (!pret) return toast("Le modèle se charge encore, réessaie dans un instant."); const d = contenu(false); if (!d.nom) { toast("Ajoute d'abord ton nom."); return etape(3); }
  if (!d.paras.length) { toast("Choisis d'abord tes phrases."); return etape(4); }
  try {
    const b = await P.pdf(pagesDe(false), `Lettre de motivation ${d.nom}`), a = document.createElement("a"), nom = ["Lettre", d.nom, l.ent].join(" ").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80);
    a.href = URL.createObjectURL(b); a.download = nom + ".pdf"; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 6e4); toast("Lettre téléchargée");
  } catch (e) { console.error(e); toast("Le PDF n'a pas pu être créé. Recharge la page et réessaie."); }
}
async function copier() { const d = contenu(false); try { await navigator.clipboard.writeText([d.salut, ...d.paras.map(x => x[1]), d.poli, d.nom].filter(Boolean).join("\n\n")); toast("Texte copié"); } catch { toast("La copie est bloquée par ton navigateur."); } }
const zone = $("#lettre");
zone.addEventListener("input", e => {
  const { k, texte: t } = e.target.dataset, v = e.target.value;
  if (t) { delete l.choix[t]; l.textes[t] = v; $$("#ltProps button").forEach(b => b.setAttribute("aria-pressed", false)); sauve(); return bientot(); }
  if (!k) return; if (IDENTITE.includes(k)) { C.cv()[k] = v; C.sauve(); return bientot(); }
  if (k.endsWith("-e")) l.exp = { ...exp(), [k.slice(0, -2)]: v }; else l[k] = v;
  if (k === "cible") { l.raisons = null; reconnu(); } sauve(); rafraichit(); bientot();
});
zone.addEventListener("keydown", e => { if (e.key === "Enter" && e.target.matches("input[data-k]") && !e.defaultPrevented) e.target.blur(); });
zone.addEventListener("click", e => {
  const b = e.target.closest("button"); if (!b) return; const d = b.dataset, on = b.getAttribute("aria-pressed") === "true", suit = () => { b.setAttribute("aria-pressed", !on); sauve(); rafraichit(); apercu(); };
  if (d.va) return etape(+d.va); if (b.id === "ltAvant") return etape(l.etape - 1); if (b.id === "ltApres") return etape(l.etape + 1);
  if (d.pdf !== undefined) return telecharger(); if (b.id === "ltCopie") return copier();
  if (b.id === "ltVoir") { $("#cvGrand").innerHTML = $("#ltApercu").innerHTML; return $("#dCv").showModal(); }
  if (b.id === "ltAutre") { changeEnt({ ent: "" }); return etape(1); }
  if (b.id === "ltZero") { if (confirm("Effacer ta lettre de ce navigateur ? Tu ne pourras pas la récupérer. Ton CV ne change pas.")) { l = structuredClone(VIDE); etape(0); } return; }
  if (d.but) { l.but = d.but; return redessine(`#ltForm [data-but="${d.but}"]`); }
  if (d.reponse) { l.reponse = d.reponse; return redessine(`[data-reponse="${d.reponse}"]`); }
  if (d.offre) { const o = gardees().find(o => o.id === d.offre); return o && prendOffre(o); }
  if (d.modele || d.couleur) { const k = d.modele ? "modele" : "couleur"; l[k] = d[k]; sauve(); $$(`#ltForm [data-${k}]`).forEach(x => x.setAttribute("aria-pressed", x === b)); return apercu(); }
  if (d.atout) { l.atouts = on ? atouts().filter(x => x !== d.atout) : [...atouts(), d.atout]; return suit(); }
  if (d.raison) { l.raisons = on ? raisons().filter(x => x !== d.raison) : [...raisons(), d.raison]; return suit(); }
  if (d.exp) { const x = C.entrees(C.cv().exps).filter(x => x.titre)[d.exp]; l.exp = on ? {} : { poste: x.titre, lieu: x.sous.split(",")[0], fait: x.lignes.slice(0, 4).join("\n") }; return redessine(`[data-exp="${d.exp}"]`); }
  if (d.mission) { const x = exp(), m = (x.fait || "").split("\n").filter(s => s.trim()); l.exp = { ...x, fait: (on ? m.filter(s => s !== d.mission) : [...m, d.mission]).join("\n") }; $("#lt-fait-e").value = l.exp.fait; return suit(); }
  if (d.poli) { l.poli = +d.poli; $$("#ltForm [data-poli]").forEach(x => x.setAttribute("aria-pressed", x === b)); sauve(); return apercu(); }
  if (d.prop) { const k = paraActif(); if (!Number.isInteger(l.choix[k]) && texte(k).trim() && !confirm("Remplacer le texte que tu as écrit ?")) return; l.choix[k] = +d.prop; sauve(); rafraichit(); $(`#ltProps [data-prop="${d.prop}"]`).focus(); return apercu(); }
});
async function ouvrir() {
  if (pret) return etape(l.etape, false); // le CV ou les offres gardées ont pu changer
  if (enCours) return; enCours = true; $("#ltForm").innerHTML = "<p>Je prépare les modèles…</p>";
  try { await Promise.all([P.charger(), window.OUTILS.pret]); pret = true; etape(l.etape, false); }
  catch (e) { console.error(e); $("#ltForm").innerHTML = "<p>Les modèles ne se chargent pas. Vérifie ta connexion, puis reviens sur cet onglet.</p>"; } finally { enCours = false; }
}
document.addEventListener("vue", e => e.detail === "lettre" && ouvrir()); if (!zone.hidden) ouvrir();
}
