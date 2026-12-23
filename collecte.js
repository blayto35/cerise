// Construit la version en ligne dans site/ : ramasse les offres puis les range par département et par métier.
// Essai rapide : ESSAI=1 node collecte.js
process.env.SANS_CACHE = "1"; // chaque page n'est lue qu'une fois
const fs = require("fs"), path = require("path");
const U = require("./lib/util"), DIPLOMES = require("./lib/diplomes"), { sources, ftPage } = require("./lib/sources"), estEcole = require("./lib/ecoles");
const ESSAI = !!process.env.ESSAI, SORTIE = path.join(__dirname, "site"), debut = Date.now();
const S = Object.fromEntries(sources.map(s => [s.id, s])), offres = new Map(), ecoles = new Set(), bilan = {};
const vide = { quoi: "", rayon: 20, jours: 0, tri: "date", contrats: [], diplome: null, lieu: null, rome: [] };

function ajoute(sid, liste, code) {
  // La copie détache les textes de la page d'où ils viennent : sans elle, chaque offre garde toute sa page en mémoire
  for (const o of JSON.parse(JSON.stringify(liste))) {
    if (!o.titre || !/^https?:\/\//.test(o.url || "")) continue;
    if (ecoles.has(o.id)) continue;
    const d = offres.get(o.id);
    // Une école qui cherche des élèves n'est pas un employeur : écartée, sur le texte complet de l'annonce
    if (estEcole(d?.contrat === "Alternance" ? { ...o, contrat: "Alternance" } : o)) { ecoles.add(o.id); offres.delete(o.id); continue; }
    if (d) { if (code && !d.r.includes(code)) d.r.push(code); if (o.contrat === "Alternance") d.contrat = "Alternance"; continue; }
    if (sid !== "acuite" && o.date && Date.now() - new Date(o.date) > 120 * 864e5) continue; // trop vieille
    const dep = o.dep || (o.ville && U.trouveVille(o.ville)?.dep) || (o.lat != null && U.plusProche(o.lat, o.lon)?.dep) || "";
    const n = { id: o.id, titre: o.titre.slice(0, 180), sid, source: o.source, url: o.url, r: code ? [code] : U.classeTitre(o.titre) };
    for (const k of ["ent", "ville", "zone", "contrat", "salaire", "via", "partiel", "teletravail"]) if (o[k]) n[k] = o[k];
    if (dep) n.dep = dep; if (o.date) n.date = o.date.slice(0, 10); if (o.diplomes?.length) n.diplomes = o.diplomes.slice(0, 3);
    if (o.lat != null) { n.lat = +(+o.lat).toFixed(3); n.lon = +(+o.lon).toFixed(3); }
    if (o.desc) n.desc = o.desc.replace(/\s+/g, " ").slice(0, 240);
    offres.set(o.id, n);
  }
}
// Exécute les tâches d'un site, peu à la fois pour ne pas le surcharger. Abandonne si le site refuse.
async function file(sid, taches, n = 3) {
  const b = bilan[sid] ||= { ok: 0, ko: 0 }; let i = 0, suite = 0;
  await Promise.all(Array.from({ length: n }, async () => {
    while (i < taches.length && suite < 12) {
      const t = taches[i++];
      try { await t(); b.ok++; suite = 0; } catch (e) { b.ko++; suite++; b.err = e.message; await new Promise(r => setTimeout(r, 800)); }
    }
  }));
  if (suite >= 12) console.log(`! ${sid} ne répond plus (${b.err}), on continue sans.`);
}
const parPages = (sid, q, max, code) => async () => { let c = null; for (let p = 0; p < max; p++) { const r = await S[sid].cherche({ ...vide, ...q }, c, {}); ajoute(sid, r.offres, code); if (!(c = r.suite)) break; } };
const ftTout = (s, max) => async () => { for (let o = 0; o <= max; o += 150) { const r = await ftPage(vide, s, o); ajoute("francetravail", r.offres, s.code); if (o + 150 >= r.total || !r.offres.length) break; } };

(async () => {
  const deps = U.departements.map(d => d.code).slice(0, ESSAI ? 3 : 999), codes = [...new Set(DIPLOMES.flatMap(d => d.rome))].slice(0, ESSAI ? 3 : 999);
  const termes = [...new Set(DIPLOMES.flatMap(d => d.termes))].slice(0, ESSAI ? 4 : 999), alt = { contrats: ["Alternance"] };
  const villes = ["Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Montpellier", "Strasbourg", "Bordeaux", "Lille", "Rennes", "Reims", "Toulon", "Saint-Étienne", "Le Havre", "Grenoble", "Dijon", "Angers", "Nîmes", "Clermont-Ferrand", "Le Mans", "Brest", "Tours", "Amiens", "Limoges", "Annecy", "Perpignan", "Metz", "Besançon", "Orléans", "Rouen", "Mulhouse", "Caen", "Nancy", "Avignon", "Poitiers", "La Rochelle", "Pau", "Bayonne", "Valence", "Chambéry", "Troyes", "Lorient", "Quimper", "Angoulême"]
    .slice(0, ESSAI ? 2 : 99).map(v => ({ type: "ville", ...U.trouveVille(v) }));
  const regions = [...new Map(U.departements.map(d => [d.region, { type: "dep", code: d.code }])).values()].slice(0, ESSAI ? 2 : 13); // un département suffit à désigner sa région
  const phares = ["opticien", "vendeur", "assistant administratif", "secrétaire", "communication", "secrétaire médicale", "commercial", "comptable", "esthéticienne", "petite enfance"];
  await Promise.all([
    file("francetravail", [
      ...codes.flatMap(code => [ftTout({ code, alt: 1 }, 900), ftTout({ code }, 900)]),   // métiers des diplômes, France entière
      ...deps.flatMap(dep => [ftTout({ dep, alt: 1 }, 900), ftTout({ dep }, 900)])          // tous métiers, par département
    ]),
    file("meteojob", [...termes.flatMap(quoi => [parPages("meteojob", { quoi, ...alt }, 4), parPages("meteojob", { quoi }, 4)]), ...villes.flatMap(lieu => [parPages("meteojob", { lieu, ...alt }, 4), parPages("meteojob", { lieu }, 6)])]),
    file("talent", [...termes.flatMap(quoi => [parPages("talent", { quoi, ...alt }, 2), parPages("talent", { quoi }, 2)]), ...villes.flatMap(lieu => [parPages("talent", { lieu, ...alt }, 2), parPages("talent", { lieu }, 2)])], 2),
    file("jobijoba", [...termes.flatMap(quoi => [parPages("jobijoba", { quoi, ...alt }, 1), parPages("jobijoba", { quoi }, 1)]), ...villes.flatMap(lieu => [parPages("jobijoba", { lieu, ...alt }, 1), parPages("jobijoba", { lieu }, 1), ...phares.flatMap(quoi => [parPages("jobijoba", { lieu, quoi }, 1), parPages("jobijoba", { lieu, quoi, ...alt }, 1)])])]),
    file("acuite", ["CDI", "CDD", "Alternance", "Stage", "Indépendant"].map(c => parPages("acuite", { quoi: "opticien", contrats: [c] }, ESSAI ? 1 : 40, "J1405")), 2),
    file("servicepublic", [...termes.map(quoi => parPages("servicepublic", { quoi }, 4)), parPages("servicepublic", { contrats: ["Alternance"] }, 15), ...regions.map(lieu => parPages("servicepublic", { lieu }, 12))]),
    file("randstad", [...termes.map(quoi => parPages("randstad", { quoi }, 3)), ...deps.map(code => parPages("randstad", { lieu: { type: "dep", code } }, 5))]),
    file("stagefr", [...termes.map(quoi => parPages("stagefr", { quoi }, 4)), ...villes.map(lieu => parPages("stagefr", { lieu }, 3))]),
    file("lhotellerie", regions.map(lieu => parPages("lhotellerie", { lieu }, 3)), 2),
    file("iquesta", ["Alternance", "Stage", "CDI"].map(c => parPages("iquesta", { contrats: [c] }, ESSAI ? 1 : 40)).slice(0, 1), 1)
  ]);

  const l = [...offres.values()].sort((a, b) => (b.date || "").localeCompare(a.date || "")), parDep = {}, parCode = {}, src = {};
  for (const o of l) { (parDep[o.dep && U.parDep.has(o.dep) ? o.dep : "00"] ||= []).push(o); for (const c of o.r) (parCode[c] ||= []).push(o); src[o.sid] = (src[o.sid] || 0) + 1; }
  console.log(`${l.length} offres en ${Math.round((Date.now() - debut) / 1000)} s, ${ecoles.size} annonces d'écoles écartées, ${Math.round(process.memoryUsage().rss / 1e6)} Mo de mémoire`, src, bilan);
  // Mieux vaut garder la version précédente en ligne que publier un site presque vide
  if (!ESSAI && (l.length < 20000 || !src.francetravail)) { console.error("Collecte trop faible : rien n'est publié."); process.exit(1); }

  fs.rmSync(SORTIE, { recursive: true, force: true }); for (const d of ["d", "r", "data"]) fs.mkdirSync(path.join(SORTIE, d), { recursive: true });
  const ecrit = (f, o) => fs.writeFileSync(path.join(SORTIE, f), JSON.stringify(o));
  for (const [k, v] of Object.entries(parDep)) ecrit(`d/${k}.json`, v);
  for (const [k, v] of Object.entries(parCode)) ecrit(`r/${k}.json`, v);
  ecrit("index.json", { date: new Date().toISOString(), total: l.length, deps: Object.keys(parDep).sort((a, b) => parDep[b].length - parDep[a].length), codes: Object.keys(parCode), diplomes: DIPLOMES, sources: Object.keys(src).map(id => ({ id, nom: S[id].nom, n: src[id] })) });
  for (const f of fs.readdirSync("public")) fs.copyFileSync("public/" + f, path.join(SORTIE, f));
  for (const f of fs.readdirSync("data")) fs.copyFileSync("data/" + f, path.join(SORTIE, "data", f));
  for (const f of ["util.js", "moteur.js"]) fs.copyFileSync("lib/" + f, path.join(SORTIE, f));
  const v = Date.now().toString(36), h = path.join(SORTIE, "index.html");
  fs.writeFileSync(h, fs.readFileSync(h, "utf8").replace('<script src="app.js"></script>', ["util", "moteur", "enligne", "app"].map(x => `<script src="${x}.js?v=${v}"></script>`).join("\n")).replace("style.css", "style.css?v=" + v));
  process.exit(0);
})();
