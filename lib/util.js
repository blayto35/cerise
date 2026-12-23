// Fonctionne sur le PC (Node) et dans le navigateur (version en ligne) : "lire" fournit les fichiers de data/
(racineGlobale => {
const creer = lire => {
const norm = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();

const ENT = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", eacute: "é", egrave: "è", ecirc: "ê", agrave: "à", acirc: "â", ccedil: "ç", ocirc: "ô", ucirc: "û", icirc: "î", rsquo: "’", hellip: "…", euro: "€", ndash: "–", mdash: "—", laquo: "«", raquo: "»", ugrave: "ù", iuml: "ï", oelig: "œ", bull: "•" };
const decode = s => (s || "").replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
  if (e[0] !== "#") return ENT[e] || ENT[e.toLowerCase()] || m;
  const n = /^#x/i.test(e) ? parseInt(e.slice(2), 16) : +e.slice(1);
  return n > 0 && n < 0x110000 ? String.fromCodePoint(n) : "";
});
// HTML -> texte simple (garde les retours à la ligne)
const texte = h => decode((h || "").replace(/<(br|\/p|\/li|\/div|\/h\d)[^>]*>/gi, "\n").replace(/<li[^>]*>/gi, "• ").replace(/<[^>]*>/g, ""))
  .replace(/[ \t\r\u00a0]+/g, " ").replace(/ ?\n ?/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
const ligne = h => texte(h).replace(/\s+/g, " ").trim();

// ---------- Lieux ----------
const communes = lire("communes.json").map(([nom, insee, dep, lat, lon, pop, cp]) => ({ nom, insee, dep, lat, lon, pop, cp, n: norm(nom) }));
const departements = lire("departements.json").map(([code, nom, region]) => ({ code, nom, region, n: norm(nom) }));
const cleVille = s => norm(s).replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte").replace(/\b(cedex|\d+ ?(er|e|eme)?|arrondissement)\b/g, "").replace(/^(la|le|les|l) /, "").replace(/\s+/g, " ").trim();
const parVille = new Map(), parDep = new Map(departements.map(d => [d.code, d])), parNomDep = new Map(departements.map(d => [d.n, d]));
for (const c of [...communes].sort((a, b) => b.pop - a.pop)) {
  const k = cleVille(c.nom);
  if (!parVille.has(k)) parVille.set(k, c);
  if (!parVille.has(c.dep + "|" + k)) parVille.set(c.dep + "|" + k, c);
}
const trouveVille = (nom, dep) => parVille.get(dep ? dep + "|" + cleVille(nom) : cleVille(nom));
const depDe = s => { const m = (s || "").match(/\((\d{2,3}|2[AB])\)/i); return m ? m[1].toUpperCase() : (parNomDep.get(norm(s)) || {}).code; };

function distance(a, b, c, d) {
  const r = Math.PI / 180, x = Math.sin((c - a) * r / 2) ** 2 + Math.cos(a * r) * Math.cos(c * r) * Math.sin((d - b) * r / 2) ** 2;
  return 12742 * Math.asin(Math.sqrt(x));
}
function chercheLieux(q) {
  const n = norm(q).replace(/\bst\b/g, "saint").replace(/\bste\b/g, "sainte");
  if (!n) return [];
  const out = [];
  for (const d of departements) if (d.n.startsWith(n) || d.code.toLowerCase() === n) out.push({ type: "dep", code: d.code, nom: d.nom, label: `${d.nom} (tout le ${d.code})`, s: d.n === n || d.code.toLowerCase() === n ? 5e5 : 2e5 });
  for (const c of communes) {
    const deb = c.n.startsWith(n) || cleVille(c.nom).startsWith(n), cp = /^\d{2,5}$/.test(n) && c.cp.startsWith(n);
    if (deb || cp) out.push({ type: "ville", ...ville(c), s: c.pop + (c.n === n ? 1e6 : 0) });
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 8).map(({ s, ...x }) => x);
}
const ville = c => ({ insee: c.insee, nom: c.nom, dep: c.dep, lat: c.lat, lon: c.lon, cp: c.cp, label: `${c.nom} (${c.cp || c.dep})` });
function plusProche(lat, lon) {
  let m, best = 1e9;
  for (const c of communes) { const d = distance(lat, lon, c.lat, c.lon); if (d < best) { best = d; m = c; } }
  return best < 40 ? { type: "ville", ...ville(m) } : null;
}
// Départements touchés par le rayon de recherche
function depsAutour(l, rayon) {
  if (!l) return null;
  if (l.type === "dep") return new Set([l.code]);
  const s = new Set([l.dep]);
  for (const c of communes) if (!s.has(c.dep) && distance(l.lat, l.lon, c.lat, c.lon) <= rayon) s.add(c.dep);
  return s;
}
// Pour les grands rayons : grandes villes voisines à interroger aussi
function villesAutour(l, rayon) {
  if (!l || l.type !== "ville") return [l];
  const pris = [l];
  if (rayon >= 30) for (const c of communes.filter(c => c.pop > 15000 && distance(l.lat, l.lon, c.lat, c.lon) <= rayon).sort((a, b) => b.pop - a.pop)) {
    if (pris.length > 3) break;
    if (pris.every(p => distance(p.lat, p.lon, c.lat, c.lon) > 22)) pris.push({ type: "ville", ...ville(c) });
  }
  return pris;
}

// ---------- Métiers (référentiel ROME) ----------
const VIDES = new Set("de du des la le les l d en et a au aux h f hf ou un une pour dans sur alternance apprentissage apprenti apprentie stage stagiaire cdi cdd interim emploi offre travail job recherche".split(" "));
const racine = t => t.replace(/s$|x$/, "").replace(/ee$/, "e").replace(/ive$/, "if").replace(/esse$/, "e").replace(/elle$/, "el").replace(/ffe$/, "f").replace(/euse$/, "eur").replace(/trice$/, "teur").replace(/iere$/, "ier").replace(/(e|i)nne$/, "$1n").replace(/e$/, "");
const jetons = s => norm(s).split(" ").filter(t => t && !VIDES.has(t)).map(racine);
const rome = lire("rome.json").map(([code, nom, app]) => ({ code, nom, app: [nom, nom, ...app] }));
const fiches = [], vocab = new Map(); // index mot -> appellations
for (const r of rome) r.app.forEach((a, i) => {
  const t = new Set(jetons(a)), k = fiches.push({ r, poids: i < 2 ? 4 : 1, n: t.size }) - 1;
  for (const x of t) { if (!vocab.has(x)) vocab.set(x, []); vocab.get(x).push(k); }
});
const memoMot = new Map();
function fichesDe(j) {
  if (!memoMot.has(j)) { const s = new Set(vocab.get(j)); if (j.length >= 5) for (const [t, l] of vocab) if (t.startsWith(j)) l.forEach(k => s.add(k)); memoMot.set(j, s); }
  return memoMot.get(j);
}
function metierVersRome(q, seuil = 0.5) {
  const js = [...new Set(jetons(q))]; if (!js.length) return [];
  const nb = new Map(); for (const j of js) for (const k of fichesDe(j)) nb.set(k, (nb.get(k) || 0) + 1);
  const parCode = new Map();
  for (const [k, n] of nb) {
    const f = fiches[k], c = n / js.length, e = parCode.get(f.r.code) || { code: f.r.code, nom: f.r.nom, couv: 0, score: 0 };
    if (c > e.couv) e.couv = c; e.score += c ** 3 * (n / f.n) * f.poids; parCode.set(f.r.code, e);
  }
  let res = [...parCode.values()]; const max = Math.max(0, ...res.map(r => r.couv));
  if (max < seuil) return [];
  res = res.filter(r => r.couv === max).sort((a, b) => b.score - a.score);
  return res.filter(r => r.score > res[0].score * 0.2).slice(0, max === 1 ? 6 : 4);
}
// Codes métier d'un titre d'annonce (les titres contiennent souvent la ville, l'horaire...)
function classeTitre(t) {
  const court = t.replace(/\([^)]*\)/g, " ").split(/ [-–|:] |,/).map(s => s.trim()).filter(s => jetons(s).length);
  for (const s of court) { const r = metierVersRome(s); if (r.length) return r.slice(0, 3).map(x => x.code); }
  return metierVersRome(t, 0.3).slice(0, 2).map(x => x.code);
}
// Même métier, autre nom : chaque ligne réunit des intitulés équivalents
const SYNONYMES = [
  "vendeur|conseiller de vente|conseiller vente|employé de vente|hôte de vente|sales associate", "caissier|hôte de caisse|hôtesse de caisse|employé de caisse|hôte caisse",
  "serveur|chef de rang|commis de salle|employé de salle", "secrétaire médical|assistant médico administratif|assistant médical|secrétaire médico social|secrétariat médical",
  "assistant administratif|agent administratif|employé administratif|secrétaire administratif|gestionnaire administratif|secrétaire assistant|office manager",
  "chargé de communication|assistant communication|responsable communication", "community manager|social media manager|community management|gestionnaire réseaux sociaux",
  "assistant ressources humaines|assistant rh|chargé rh|chargé ressources humaines|gestionnaire rh", "chargé de recrutement|recruteur|talent acquisition",
  "esthéticien|spa praticien|praticien spa|praticien bien être", "conseiller beauté|conseiller parfumerie|vendeur parfumerie|conseiller cosmétique", "commercial|business developer|chargé d affaires", "technico commercial|ingénieur commercial",
  "aide à domicile|auxiliaire de vie|assistant de vie|aide ménager", "femme de ménage|agent d entretien|agent de propreté|employé de ménage|agent de nettoyage",
  "petite enfance|crèche|auxiliaire petite enfance", "réceptionniste|agent d accueil|hôte d accueil|hôtesse d accueil|chargé d accueil", "cuisinier|chef de partie|commis de cuisine|second de cuisine",
  "graphiste|infographiste|designer graphique|graphic designer", "développeur|software engineer|ingénieur logiciel", "conseiller clientèle banque|conseiller bancaire|chargé de clientèle banque|chargé de clientèle particuliers",
  "gestionnaire locatif|gestionnaire location|assistant gestion locative", "aide soignant|soignant", "comptable|aide comptable", "visual merchandiser|visual merchandising|étalagiste", "assistant de gestion|assistant gestion|gestionnaire pme",
  "manager de rayon|chef de rayon|responsable de rayon", "employé polyvalent commerce|employé libre service|équipier polyvalent magasin|employé commercial"
].map(l => l.split("|").map(p => [...new Set(jetons(p))]));
// Un même mot, un autre métier : ces titres sont écartés
const PIEGES = { serveur: /systeme|reseau|linux|windows|informatique|virtuali|cloud|vmware|administrateur|base de donnee/, caissier: /menuisier|emballeur/, creche: /cuisin|comptab|entretien/, commercial: /(centre|espace|galerie|zone|bail|baux) commercia/, tourisme: /vehicule|chauffeur|conducteur|mecanic/, communication: /reseaux de communication/ };
const memoVar = new Map(), dansListe = (l, j) => l.some(x => x === j || (j.length >= 5 && x.startsWith(j) && x.length <= j.length + 2));
// Toutes les façons de nommer le métier demandé : [mots à trouver, mots secondaires (acceptés dans le texte)]
function facons(d) {
  if (memoVar.has(d)) return memoVar.get(d);
  const js = [...new Set(jetons(d))], out = [{ t: js, s: [] }];
  if (js.length) for (const g of SYNONYMES) {
    const p = g.filter(p => p.every(x => js.includes(x))).sort((a, b) => b.length - a.length)[0]; if (!p) continue;
    const reste = js.filter(x => !p.includes(x));
    // "vendeuse prêt-à-porter" : le métier doit être dans le titre, la spécialité peut être dans le texte
    for (const v of g) out.push({ t: v, s: reste });
  }
  memoVar.set(d, out); return out;
}
// Intitulés officiels d'un code métier, pour reconnaître un métier proche avec certitude
const parCodeApp = new Map();
const intitules = c => { if (!parCodeApp.has(c)) parCodeApp.set(c, (rome.find(r => r.code === c)?.app || []).map(a => [...new Set(jetons(a))]).filter(t => t.length)); return parCodeApp.get(c); };
// Pertinence : 2 = c'est bien le métier demandé, 1 = métier proche, 0 = hors sujet. Le texte de l'annonce ne suffit jamais à lui seul.
const memoDem = new Map(), jetonsDem = d => { let r = memoDem.get(d); if (!r) memoDem.set(d, r = { js: jetons(d), re: Object.entries(PIEGES).filter(([m]) => jetons(d).includes(racine(m))).map(x => x[1]) }); return r; };
let dernier = { titre: null }; // le même titre est souvent comparé à plusieurs diplômes de suite
function pertinence(q, o) {
  const dem = q.quoi ? [q.quoi] : q.diplome ? q.diplome.termes : []; if (!dem.length) return 2;
  if (dernier.titre !== o.titre) dernier = { titre: o.titre, nt: norm(o.titre), ti: jetons(o.titre) };
  const { nt, ti } = dernier; let de, proche = 0;
  for (const d of dem) {
    if (!jetonsDem(d).js.length) return 2;
    if (jetonsDem(d).re.some(re => re.test(nt))) continue;
    for (const f of facons(d)) if (f.t.every(j => dansListe(ti, j))) {
      if (!f.s.length) return 2;
      de ||= jetons((o.desc || "") + " " + (o.ent || ""));
      if (f.s.every(j => dansListe(ti, j) || dansListe(de, j))) return 2;
      proche = 1;
    }
  }
  if (q.diplome && !q.quoi && q.re?.test(o.titre)) return 2;
  if (proche) return 1;
  if (dem.some(d => jetonsDem(d).re.some(re => re.test(nt)))) return 0;
  const codes = q.quoi ? q.rome : q.diplome.rome;
  return codes.some(c => intitules(c).some(t => t.every(j => dansListe(ti, j)))) ? 1 : 0;
}
function suggereMetiers(q) {
  const n = norm(q); if (n.length < 2) return [];
  const vus = new Set(), out = [];
  for (const r of rome) for (const [i, a] of r.app.entries()) {
    const x = norm(a), k = x.startsWith(n) ? 2 : (" " + x).includes(" " + n) ? 1 : 0;
    if (k && !vus.has(x)) { vus.add(x); out.push({ a, s: k * 100 + (i ? 0 : 60) - a.length }); }
  }
  return out.sort((a, b) => b.s - a.s).slice(0, 7).map(o => o.a);
}
return { norm, decode, texte, ligne, communes, departements, parDep, trouveVille, depDe, distance, chercheLieux, plusProche, depsAutour, villesAutour, metierVersRome, classeTitre, pertinence, suggereMetiers, codesRome: rome.map(r => r.code) };
};
if (typeof module === "object") {
  const fs = require("fs"), path = require("path");
  module.exports = creer(f => JSON.parse(fs.readFileSync(path.join(__dirname, "../data", f), "utf8")));
} else racineGlobale.creerUtil = creer;
})(globalThis);
