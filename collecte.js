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
  b.s = Math.round((Date.now() - debut) / 1000); // fini à (secondes)
  if (suite >= 12) console.log(`! ${sid} ne répond plus (${b.err}), on continue sans.`);
}
const parPages = (sid, q, max, code) => async () => { let c = null; for (let p = 0; p < max; p++) { const a = c && [...c], r = await S[sid].cherche({ ...vide, ...q }, c, {}).catch(async () => { await new Promise(f => setTimeout(f, 2000)); return S[sid].cherche({ ...vide, ...q }, a, {}); }); ajoute(sid, r.offres, code); if (!(c = r.suite)) break; } };
const ftTout = (s, max) => async () => { for (let o = 0; o <= max; o += 150) { const r = await ftPage(vide, s, o); ajoute("francetravail", r.offres, s.code); if (o + 150 >= r.total || !r.offres.length) break; } };

// HelloWork limite le nombre de pages par minute : une page à la fois, avec une pause, et on s'arrête s'il insiste.
// Les pages d'Ille-et-Vilaine d'abord (en suivant leurs liens « métier + ville »), le reste de la France dans le temps restant.
async function helloWork(pages35, ailleurs, minutes) {
  const S35 = /-35(\d{3})?\.html$/, vus = new Set(pages35), aLire = [...vus], fin = Date.now() + minutes * 6e4, b = bilan.hellowork = { ok: 0, ko: 0 }, dort = ms => new Promise(f => setTimeout(f, ms));
  let refus = 0, france = false, pause = 700;
  for (let i = 0; Date.now() < fin; i++) {
    if (i >= aLire.length) { if (france) break; france = true; b.pages35 = b.ok; aLire.push(...ailleurs.filter(x => !vus.has(x))); if (i >= aLire.length) break; }
    const liens = new Set();
    try { ajoute("hellowork", await S.hellowork.page(aLire[i], france ? null : liens)); b.ok++; refus = 0; }
    catch (e) { b.ko++; b.err = e.message; if (e.status === 429 || e.status === 403) { if (e.status === 403 || ++refus > 4) { console.log("! hellowork refuse, on s'arrête là."); break; } pause = Math.min(pause + 400, 2500); i--; await dort(6e4); } }
    if (!france) for (const l of liens) if (S35.test(l) && !vus.has(l)) { vus.add(l); aLire.push(l); }
    await dort(pause);
  }
  b.s = Math.round((Date.now() - debut) / 1000); b.connues35 = vus.size; b.pause = pause;
}
(async () => {
  const deps = U.departements.map(d => d.code).slice(0, ESSAI ? 3 : 999), codes = [...new Set(DIPLOMES.flatMap(d => d.rome))].slice(0, ESSAI ? 3 : 999);
  const termes = [...new Set(DIPLOMES.flatMap(d => d.termes))].slice(0, ESSAI ? 4 : 999), alt = { contrats: ["Alternance"] };
  const villes = ["Paris", "Marseille", "Lyon", "Toulouse", "Nice", "Nantes", "Montpellier", "Strasbourg", "Bordeaux", "Lille", "Rennes", "Reims", "Toulon", "Saint-Étienne", "Le Havre", "Grenoble", "Dijon", "Angers", "Nîmes", "Clermont-Ferrand", "Le Mans", "Brest", "Tours", "Amiens", "Limoges", "Annecy", "Perpignan", "Metz", "Besançon", "Orléans", "Rouen", "Mulhouse", "Caen", "Nancy", "Avignon", "Poitiers", "La Rochelle", "Pau", "Bayonne", "Valence", "Chambéry", "Troyes", "Lorient", "Quimper", "Angoulême"]
    .slice(0, ESSAI ? 2 : 99).map(v => ({ type: "ville", ...U.trouveVille(v) }));
  const regions = [...new Map(U.departements.map(d => [d.region, { type: "dep", code: d.code }])).values()].slice(0, ESSAI ? 2 : 13); // un département suffit à désigner sa région
  const phares = ["opticien", "vendeur", "assistant administratif", "secrétaire", "communication", "secrétaire médicale", "commercial", "comptable", "esthéticienne", "petite enfance"];
  // Ille-et-Vilaine : passage beaucoup plus fin, commune par commune et métier par métier
  const d35 = { type: "dep", code: "35" }, bourgs = ["Rennes", "Saint-Malo", "Fougères", "Vitré", "Redon", "Bruz", "Cesson-Sévigné", "Saint-Grégoire", "Saint-Jacques-de-la-Lande", "Chantepie", "Pacé", "Betton", "Dinard", "Montfort-sur-Meu", "Janzé", "Châteaugiron", "Bain-de-Bretagne", "Combourg", "Dol-de-Bretagne", "Liffré", "Noyal-sur-Vilaine", "Guichen", "La Guerche-de-Bretagne", "Mordelles", "Le Rheu", "Vern-sur-Seiche", "Thorigné-Fouillard", "Châteaubourg", "Saint-Méen-le-Grand", "Argentré-du-Plessis"]
    .slice(0, ESSAI ? 2 : 99).map(v => ({ type: "ville", ...U.trouveVille(v, "35") }));
  const larges = ["vendeur", "opticien", "commercial", "assistant", "secrétaire", "comptable", "communication", "marketing", "ressources humaines", "infirmier", "aide-soignant", "aide à domicile", "auxiliaire de vie", "petite enfance", "éducateur", "professeur", "animateur", "esthéticienne", "coiffeur", "pharmacie", "agent d'entretien", "hôte de caisse", "employé de rayon", "préparateur de commandes", "cariste", "chauffeur", "livreur", "logistique", "opérateur de production", "agroalimentaire", "boucher", "boulanger", "mécanicien", "maintenance", "électricien", "plombier", "maçon", "menuisier", "peintre", "soudeur", "conducteur de travaux", "technicien", "ingénieur", "développeur", "informatique", "banque", "assurance", "immobilier", "juriste", "accueil", "téléconseiller", "chargé de clientèle", "responsable", "chef de projet", "acheteur", "qualité", "laboratoire", "sécurité", "jardinier", "agricole"].slice(0, ESSAI ? 2 : 99);
  const pres = (sid, p1, p2, alternance) => [...larges.flatMap(quoi => [parPages(sid, { quoi, lieu: bourgs[0] }, p1), parPages(sid, { quoi, lieu: bourgs[1] }, 1)]), ...bourgs.flatMap(lieu => [parPages(sid, { lieu }, p2), ...(alternance ? [parPages(sid, { lieu, ...alt }, p2)] : [])])];
  const metiersHW = (await S.hellowork.metiers().catch(() => [])).slice(0, ESSAI ? 3 : 999), lieuxHW = [...villes, ...deps.map(code => ({ type: "dep", code }))].map(S.hellowork.lieu);
  await Promise.all([
    helloWork([S.hellowork.lieu(d35), ...bourgs.map(S.hellowork.lieu), ...metiersHW.map(m => `metier_${m}-departement_ille-et-vilaine-35`)].flatMap(x => [`emploi/${x}.html`, `alternance/${x}.html`]),
      [...lieuxHW, ...metiersHW.map(m => "metier_" + m)].flatMap(x => [`emploi/${x}.html`, `alternance/${x}.html`]), ESSAI ? 0.4 : 28),
    file("enseignes", [parPages("enseignes", {}, 1)], 1),
    file("smartrecruiters", [...new Set([...termes, ...larges, ...villes.map(v => v.nom), ...bourgs.map(v => v.nom)])].map(quoi => parPages("smartrecruiters", { quoi }, 1))),
    file("mistertemp", [parPages("mistertemp", { lieu: bourgs[0], rayon: 50 }, 10), parPages("mistertemp", {}, ESSAI ? 2 : 320)], 2),
    file("synergie", ["35", ...deps.filter(d => d !== "35")].map(code => parPages("synergie", { lieu: { type: "dep", code } }, 15))),
    file("interaction", [parPages("interaction", {}, ESSAI ? 2 : 130)]),
    file("startpeople", ["35", ...deps.filter(d => d !== "35")].map(code => parPages("startpeople", { lieu: { type: "dep", code } }, 12))),
    file("actual", [...new Set(["", ...larges, ...termes])].flatMap(quoi => [parPages("actual", { quoi, lieu: d35 }, 1), parPages("actual", { quoi }, 1)]).concat(regions.map(lieu => parPages("actual", { lieu }, 1)))),
    file("abalone", [parPages("abalone", {}, ESSAI ? 2 : 200)]),
    file("leclerc", [...bourgs, ...villes].map(lieu => parPages("leclerc", { lieu }, 6))),
    file("locaux35", [parPages("locaux35", { lieu: d35 }, 12)]),
    file("francetravail", [
      ...(ESSAI ? ["D1106"] : U.codesRome).map(code => ftTout({ code, dep: "35" }, 900)),   // tous les métiers en Ille-et-Vilaine
      ...codes.flatMap(code => [ftTout({ code, alt: 1 }, 900), ftTout({ code }, 900)]),   // métiers des diplômes, France entière
      ...deps.flatMap(dep => [ftTout({ dep, alt: 1 }, 900), ftTout({ dep }, 900)])          // tous métiers, par département
    ]),
    file("meteojob", [...termes.flatMap(quoi => [parPages("meteojob", { quoi, ...alt }, 4), parPages("meteojob", { quoi }, 4)]), ...villes.flatMap(lieu => [parPages("meteojob", { lieu, ...alt }, 4), parPages("meteojob", { lieu }, 6)]), ...pres("meteojob", 4, 8, 1)]),
    file("talent", [...termes.flatMap(quoi => [parPages("talent", { quoi, ...alt }, 2), parPages("talent", { quoi }, 2)]), ...villes.flatMap(lieu => [parPages("talent", { lieu, ...alt }, 2), parPages("talent", { lieu }, 2)]), ...pres("talent", 2, 3, 1)], 2),
    file("jobijoba", [...termes.flatMap(quoi => [parPages("jobijoba", { quoi, ...alt }, 1), parPages("jobijoba", { quoi }, 1)]), ...villes.flatMap(lieu => [parPages("jobijoba", { lieu, ...alt }, 1), parPages("jobijoba", { lieu }, 1), ...phares.flatMap(quoi => [parPages("jobijoba", { lieu, quoi }, 1), parPages("jobijoba", { lieu, quoi, ...alt }, 1)])]), ...pres("jobijoba", 1, 1, 1)]),
    file("acuite", ["CDI", "CDD", "Alternance", "Stage", "Indépendant"].map(c => parPages("acuite", { quoi: "opticien", contrats: [c] }, ESSAI ? 1 : 40, "J1405")), 2),
    file("servicepublic", [...termes.map(quoi => parPages("servicepublic", { quoi }, 4)), parPages("servicepublic", { contrats: ["Alternance"] }, 15), ...regions.map(lieu => parPages("servicepublic", { lieu }, 12)), ...larges.map(quoi => parPages("servicepublic", { quoi, lieu: d35 }, 4))]),
    file("randstad", [...termes.map(quoi => parPages("randstad", { quoi }, 3)), ...deps.map(code => parPages("randstad", { lieu: { type: "dep", code } }, code === "35" ? 30 : 5))]),
    file("stagefr", [...termes.map(quoi => parPages("stagefr", { quoi }, 4)), ...villes.map(lieu => parPages("stagefr", { lieu }, 3)), ...pres("stagefr", 2, 5)]),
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
