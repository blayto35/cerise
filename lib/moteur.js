// Lecture de la recherche et filtrage des offres, partagés entre la version PC et la version en ligne
(racineGlobale => {
const creer = (U, DIPLOMES, estEcole) => {
const MOTS_CONTRAT = [["Alternance", /(?<!\p{L})(alternance|alternante?|apprentissage|apprentie?)(?!\p{L})/giu], ["Stage", /(?<!\p{L})(stage|stagiaire)(?!\p{L})/giu], ["CDI", /(?<!\p{L})cdi(?!\p{L})/giu], ["CDD", /(?<!\p{L})cdd(?!\p{L})/giu], ["Intérim", /(?<!\p{L})int[ée]rim(?!\p{L})/giu]].map(([c, r]) => [c, new RegExp(r.source, "iu")]);
function diplomeDe(t) {
  const n = U.norm(t), d = DIPLOMES.find(d => U.norm(d.nom) === n || U.norm(d.complet) === n); if (d) return d;
  const p = (n.match(/^(bts|bac pro|cap|bp|but|dut|licence|dcg|dscg)\b/) || [])[1]; if (!p) return null;
  const l = DIPLOMES.filter(d => new RegExp(d.re, "i").test(t)); return l.find(d => U.norm(d.nom + " " + d.complet).includes(p)) || null;
}
function requete(b) {
  const s = (x, n = 120) => typeof x === "string" ? x.trim().slice(0, n) : "", l = b.lieu;
  const q = {
    quoi: s(b.quoi), rayon: [0, 5, 10, 20, 30, 50, 100].includes(+b.rayon) ? +b.rayon : 20, jours: [1, 3, 7, 14, 31].includes(+b.jours) ? +b.jours : 0, tri: s(b.tri),
    contrats: (Array.isArray(b.contrats) ? b.contrats : []).filter(c => ["CDI", "CDD", "Alternance", "Stage", "Intérim", "Saisonnier", "Indépendant"].includes(c)),
    diplome: DIPLOMES.find(d => d.id === b.diplome) || null, lieu: null
  };
  // "alternance BTS SAM", "vendeuse CDI" : contrat et diplôme écrits dans la même case sont compris
  for (const [c, re] of MOTS_CONTRAT) if (re.test(q.quoi)) { q.quoi = q.quoi.replace(re, " ").replace(/\s+/g, " ").replace(/^(en|un|une|de) | (en|un|une|de)$/gi, "").trim(); if (!q.contrats.includes(c)) q.contrats.push(c); }
  if (q.quoi) { const d = diplomeDe(q.quoi); if (d) { q.diplome = d; q.quoi = ""; } else q.diplome = null; }
  if (l?.type === "dep" && U.parDep.has(l.code)) q.lieu = { type: "dep", code: l.code, nom: U.parDep.get(l.code).nom };
  else if (l?.type === "ville") { const c = U.communes.find(c => c.insee === l.insee); if (c) q.lieu = { type: "ville", ...c }; }
  q.rome = q.quoi ? U.metierVersRome(q.quoi).map(r => r.code) : [];
  q.deps = U.depsAutour(q.lieu, q.rayon);
  q.re = q.diplome && new RegExp(q.diplome.re, "i");
  return q;
}
// Garde ce qui correspond vraiment au lieu, au contrat et à la date
function garde(q, o) {
  if (!o.titre || !/^https?:\/\//.test(o.url || "")) return false;
  if (estEcole?.(o)) return false; // une école qui cherche des élèves, pas un employeur
  if (q.contrats.length && o.contrat && !q.contrats.includes(o.contrat)) return false;
  if (q.contrats.length && !o.contrat) { if (!q.contrats.some(c => c === "CDI" || c === "CDD")) return false; o.contratInconnu = true; }
  if (o.date && !/^Acuit/.test(o.source) && Date.now() - new Date(o.date) > 120 * 864e5) return false; // annonce sans doute déjà pourvue
  if (q.jours && !o.date) return false;
  if (q.jours && Date.now() - new Date(o.date) > (q.jours + 1) * 864e5) return false;
  if (q.lieu) {
    if (q.lieu.type === "ville" && o.lat != null) { o.km = Math.round(U.distance(q.lieu.lat, q.lieu.lon, o.lat, o.lon)); if (o.km > Math.max(q.rayon, 5) + 1) return false; }
    // lieu flou (seulement un département) : on n'accepte que celui de la ville demandée
    else if (o.dep !== (q.lieu.dep || q.lieu.code)) return false;
  }
  if (!(o.pert = U.pertinence(q, o))) return false;
  if (q.re) o.mention = q.re.test(o.titre + " " + o.desc + " " + (o.diplomes || []).join(" "));
  delete o.lat; delete o.lon;
  return true;
}
return { requete, garde };
};
if (typeof module === "object") module.exports = creer; else racineGlobale.creerMoteur = creer;
})(globalThis);
