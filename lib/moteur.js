// Lecture de la recherche et filtrage des offres, partagés entre la version PC et la version en ligne
(racineGlobale => {
const creer = (U, DIPLOMES, estEcole) => {
function requete(b) {
  const s = (x, n = 120) => typeof x === "string" ? x.trim().slice(0, n) : "", l = b.lieu;
  const q = {
    quoi: s(b.quoi), rayon: [0, 5, 10, 20, 30, 50, 100].includes(+b.rayon) ? +b.rayon : 20, jours: [1, 3, 7, 14, 31].includes(+b.jours) ? +b.jours : 0, tri: s(b.tri),
    contrats: (Array.isArray(b.contrats) ? b.contrats : []).filter(c => ["CDI", "CDD", "Alternance", "Stage", "Intérim", "Saisonnier", "Indépendant"].includes(c)),
    diplome: DIPLOMES.find(d => d.id === b.diplome) || null, lieu: null
  };
  if (l?.type === "dep" && U.parDep.has(l.code)) q.lieu = { type: "dep", code: l.code, nom: U.parDep.get(l.code).nom };
  else if (l?.type === "ville") { const c = U.communes.find(c => c.insee === l.insee); if (c) q.lieu = { type: "ville", ...c }; }
  q.rome = q.quoi ? U.metierVersRome(q.quoi).map(r => r.code) : [];
  q.deps = U.depsAutour(q.lieu, q.rayon);
  q.re = q.diplome && new RegExp(q.diplome.re, "i");
  return q;
}
// Garde ce qui correspond vraiment au lieu, au contrat et à la date
const DEJA_CIBLEES = new Set(["francetravail", "ftapi", "acuite", "lba"]); // ces sources cherchent par métier exact
function garde(q, o, id) {
  if (!o.titre || !/^https?:\/\//.test(o.url || "")) return false;
  if (estEcole?.(o)) return false; // une école qui cherche des élèves, pas un employeur
  if (q.contrats.length && o.contrat && !q.contrats.includes(o.contrat)) return false;
  if (q.contrats.length && !o.contrat) o.contratInconnu = true;
  if (q.jours && o.date && Date.now() - new Date(o.date) > (q.jours + 1) * 864e5) return false;
  if (q.lieu) {
    if (q.lieu.type === "ville" && o.lat != null) { o.km = Math.round(U.distance(q.lieu.lat, q.lieu.lon, o.lat, o.lon)); if (o.km > q.rayon + 5) return false; }
    else if (o.dep && !q.deps.has(o.dep)) return false;
    else if (!o.dep && !o.ville && !o.zone) return false;
  }
  o.pert = U.pertinence(q, o);
  if (!o.pert) { if (!DEJA_CIBLEES.has(id)) return false; o.pert = 1; }
  if (q.re) o.mention = q.re.test(o.titre + " " + o.desc + " " + (o.diplomes || []).join(" "));
  delete o.lat; delete o.lon;
  return true;
}
return { requete, garde, DEJA_CIBLEES };
};
if (typeof module === "object") module.exports = creer; else racineGlobale.creerMoteur = creer;
})(globalThis);
