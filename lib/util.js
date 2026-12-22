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
const racine = t => t.replace(/s$|x$/, "").replace(/euse$/, "eur").replace(/trice$/, "teur").replace(/iere$/, "ier").replace(/(e|i)nne$/, "$1n").replace(/e$/, "");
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
  return res.filter(r => r.score > res[0].score * 0.08).slice(0, max === 1 ? 12 : 5);
}
// Codes métier d'un titre d'annonce (les titres contiennent souvent la ville, l'horaire...)
function classeTitre(t) {
  const court = t.replace(/\([^)]*\)/g, " ").split(/ [-–|:] |,/).map(s => s.trim()).filter(s => jetons(s).length);
  for (const s of court) { const r = metierVersRome(s); if (r.length) return r.slice(0, 3).map(x => x.code); }
  return metierVersRome(t, 0.3).slice(0, 2).map(x => x.code);
}
// Pertinence d'une annonce : 2 = métier dans le titre, 1 = métier voisin ou cité dans le texte, 0 = hors sujet
const memoRome = new Map();
function pertinence(q, o) {
  const dem = q.quoi ? [q.quoi] : q.diplome ? q.diplome.termes : []; if (!dem.length) return 1;
  const ti = jetons(o.titre), de = new Set(jetons(o.desc)); let max = 0;
  const la = (l, j) => l.some(x => x === j || (j.length >= 5 && x.startsWith(j)));
  for (const d of dem) {
    const js = jetons(d); if (!js.length) return 1;
    if (js.every(j => la(ti, j))) return 2;
    if (js.every(j => la(ti, j) || de.has(j))) max = 1;
  }
  if (max) return max;
  if (!o.r && !memoRome.has(o.titre)) { if (memoRome.size > 5000) memoRome.clear(); memoRome.set(o.titre, classeTitre(o.titre)); }
  const codes = q.quoi ? q.rome : q.diplome.rome;
  return (o.r || memoRome.get(o.titre)).some(c => codes.includes(c)) ? 1 : 0;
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
