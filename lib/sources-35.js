// Troisième lot de sources, choisi pour l'Ille-et-Vilaine : Directemploi, Crit, Temporis, Samsic, LIP, ADMR, employeurs bretons...
module.exports = ({ U, http, offre, contratDe, dateFr, multi, variantes, slug, depNom, depDuCP }) => {
const { ligne, texte, decode } = U;
const g = (b, re) => ligne((b.match(re) || [])[1]);
const net = h => h.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<!--[\s\S]*?-->/g, "");
const introuvable = e => { if (e.status === 404) return ""; throw e; };
const depDe = l => l && (l.dep || l.code), regDe = l => l && U.parDep.get(depDe(l))?.region;
const TRAVAIL = ["CDI", "CDD", "Intérim", "Alternance"], permis = (q, ok) => !q.contrats.length || q.contrats.some(c => ok.includes(c));
const jours = s => dateFr(s.replace(/(\d+) ?j\b/, "$1 jours")), sansLieu = q => !q.lieu && !q.quoi && !q.diplome;
const joliV = s => { const v = U.trouveVille(s); return v ? v.nom : s; };


// ---------- Directemploi : listes par département, par contrat et par secteur (50 pages au plus chacune) ----------
const DC = { CDI: "cdi", CDD: "cdd", Intérim: "interim", Stage: "stage", Alternance: "alternance", Indépendant: "freelance" };
const dePage = async (chemin, page, secteurs) => {
  const h = await http(`https://www.directemploi.com/lists-offre/${chemin}${page > 1 ? "?page=" + page : ""}`).catch(introuvable), l = [];
  if (secteurs) for (const m of h.matchAll(/lists-offre\/france-metiers-(\d+-[a-z0-9-]+)/g)) secteurs.add(m[1]);
  for (const m of h.matchAll(/data-offre="([^"]*)"/g)) {
    let o; try { o = JSON.parse(decode(m[1])).data; } catch { continue; }
    const cp = o.lieu?.code_postal || "", v = U.trouveVille(o.ville || o.lieu?.ville || "", depDuCP(cp));
    l.push(offre({ id: "de" + o.id_offre, titre: decode(o.intitule || ""), ent: decode(o.entreprise?.raison_sociale || ""), ville: v?.nom || o.ville || "", dep: depDuCP(cp) || v?.dep || "", desc: texte(o.mission || ""), contrat: contratDe(o.contrat || ""), date: o.date_creation, url: "https://www.directemploi.com/candidatOffre/" + o.id_offre, source: "Directemploi" }));
  }
  return { plus: page < 50 && h.includes(`page=${page + 1}"`) && l.length > 0, offres: l };
};
const directemploi = {
  id: "directemploi", nom: "Directemploi", utile: q => !!q.lieu, page: dePage,
  cherche: (q, cur) => multi((q.contrats.map(c => DC[c]).filter(Boolean).map(c => c + "-").concat(q.contrats.length ? [] : [""])).map(c => `${c}${slug(q.lieu.type === "ville" ? q.lieu.nom : depNom(q))}-metiers-secteurs`), cur, (c, p) => dePage(c, p))
};

// ---------- Réseaux d'intérim ----------
const crit = { // aucun filtre par lieu lisible : utile seulement pour la version en ligne
  id: "crit", nom: "Crit", utile: sansLieu,
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const h = net(await http("https://www.crit-job.com/offres" + (page > 1 ? "?page=" + page : ""))), bl = h.split(/(?=<a [^>]*href="\/offres\/[0-9a-f]{8}-)/).slice(1);
    return { plus: bl.length > 0 && h.includes(`page=${page + 1}"`), offres: bl.map(b => {
      const u = b.match(/href="(\/offres\/([0-9a-f-]{36}))"/), ps = [...b.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(x => ligne(x[1])), m = (ps.find(x => /\(\d{5}\)$/.test(x)) || "").match(/^(.*) \((\d{5})\)$/), ap = re => { const i = ps.findIndex(x => re.test(x)); return i < 0 ? "" : ps[i + 1] || ""; };
      return u && m && offre({ id: "cr" + u[2], titre: g(b, /<h3[^>]*>([\s\S]*?)<\/h3>/), ent: "Crit", ville: m[1], dep: depDuCP(m[2]), desc: "", contrat: contratDe(ap(/^Contrat/)), salaire: ap(/^Salaire/) ? ap(/^Salaire/) + (/heure/.test(ps.find(x => /^Salaire/.test(x))) ? " de l'heure" : /an$/.test(ps.find(x => /^Salaire/.test(x))) ? " par an" : "") : "", date: null, url: "https://www.crit-job.com" + u[1], source: "Crit" });
    }).filter(Boolean) };
  })
};
const temporis = {
  id: "temporis", nom: "Temporis", utile: q => permis(q, TRAVAIL),
  cherche: (q, cur) => multi(q.quoi || q.diplome ? variantes({ ...q, lieu: null, contrats: [] }, 3).map(v => v.t) : [q.lieu?.type === "ville" ? q.lieu.nom : ""], cur, async (t, page) => {
    const p = new URLSearchParams(); if (t) p.set("q", t); if (page > 1) p.set("start", page);
    const bl = net(await http("https://www.temporis-franchise.fr/emplois?" + p)).split('<div class="offre ').slice(1);
    return { plus: bl.length >= 10, offres: bl.map(b => { const u = b.match(/href="(https:\/\/www\.temporis-franchise\.fr\/offres-emploi\/[^"]*?(\d+))"/), m = g(b, /class="lieu">([\s\S]*?)<\/p>/).match(/^(.*) \((\d{5})\)/); return u && m && offre({ id: "tp" + u[2], titre: g(b, /<h4>([\s\S]*?)<\/h4>/), ent: "Temporis", ville: m[1], dep: depDuCP(m[2]), desc: g(b, /class="lieu">[\s\S]*?<\/p>\s*<p\s*>([\s\S]*?)<\/p>/), contrat: contratDe([...b.matchAll(/<b>([\s\S]*?)<\/b>/g)].map(x => ligne(x[1]))[0] || ""), salaire: g(b, /Rémunération : <br\s*\/?><b>([\s\S]*?)<\/b>/), date: dateFr(g(b, /class="date">([\s\S]*?)<\/p>/)), url: u[1], source: "Temporis" }); }).filter(Boolean) };
  })
};
const samsic = {
  id: "samsic", nom: "Samsic Emploi", utile: q => q.lieu?.type === "ville" && permis(q, TRAVAIL),
  cherche: (q, cur) => multi([q.lieu ? `/${slug(q.lieu.nom)}-${q.lieu.cp}` : ""], cur, async (v, page) => {
    const h = net(await http(`https://www.samsic-emploi.fr/nos-offres${v}${page > 1 ? "?page=" + page : ""}`).catch(introuvable)), bl = h.split('<article class="offers-listing--item').slice(1), tag = (b, n) => g(b, new RegExp(`tag-${n}">\\s*(?:<span[^>]*>[^<]*</span>)?([\\s\\S]*?)</li>`));
    return { plus: bl.length > 0 && h.includes(`page=${page + 1}"`), offres: bl.map(b => { const u = b.match(/href="(\/nos-offres\/[a-z0-9]+-(\d+)-[^"]*)"/); return u && offre({ id: "sa" + u[2], titre: g(b, /<h3[^>]*>([\s\S]*?)<\/h3>/), ent: "Samsic Emploi", ville: tag(b, "city"), dep: q.lieu?.dep || "", desc: g(b, /offer-description">([\s\S]*?)<\/p>/), contrat: contratDe(tag(b, "contract")), salaire: tag(b, "salary"), date: jours(g(b, /publication-date">([\s\S]*?)<\/span>/)), url: "https://www.samsic-emploi.fr" + u[1], source: "Samsic Emploi" }); }).filter(Boolean) };
  })
};
const lip = {
  id: "lip", nom: "LIP Intérim", utile: q => q.lieu?.type === "ville" && permis(q, TRAVAIL),
  cherche: (q, cur) => multi([q.lieu ? "/" + slug(q.lieu.nom) : ""], cur, async (v, page) => {
    const bl = net(await http(`https://www.groupelip.com/emplois${v}${page > 1 ? "?page=" + page : ""}`).catch(introuvable)).split("<article").slice(1);
    return { plus: !v && bl.length > 0, offres: bl.map(b => { const u = b.match(/href="(\/emploi\/[^"]*?-(\d+))"/), sp = [...b.matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map(x => ligne(x[1])), m = (sp.find(x => /, ?\d{5}$/.test(x)) || "").match(/^(.*?), ?(\d{5})$/); return u && m && offre({ id: "li" + u[2], titre: g(b, /<h3[^>]*>([\s\S]*?)<\/h3>/), ent: "LIP Intérim", ville: joliV(m[1]), dep: depDuCP(m[2]), desc: "", contrat: contratDe(sp.find(x => /^(intérim|cdi|cdd|alternance)/i.test(x)) || ""), salaire: sp.find(x => /€/.test(x)) || "", date: dateFr(sp.find(x => /^Publié/.test(x)) || ""), url: "https://www.groupelip.com" + u[1], source: "LIP Intérim" }); }).filter(Boolean) };
  })
};
const partnaire = { // aucun filtre par lieu lisible
  id: "partnaire", nom: "Partnaire", utile: sansLieu,
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const bl = net(await http("https://www.partnaire.fr/nos-offres-d-emploi/" + (page > 1 ? `page/${page}/` : "")).catch(introuvable)).split('<article class="list-jobs__item"').slice(1);
    return { plus: bl.length > 0, offres: bl.map(b => { const u = b.match(/href="(https:\/\/www\.partnaire\.fr\/nos-offres-d-emploi\/[^"]*?(\d{4}-\d\d-\d\d)-(\d+)\/)"/); return u && offre({ id: "pn" + u[3], titre: g(b, /<h2[^>]*>([\s\S]*?)<\/h2>/), ent: "Partnaire", ville: g(b, /job-label-ville">([\s\S]*?)<\/div>/), desc: g(b, /item__description">([\s\S]*?)<\/div>/), contrat: contratDe(g(b, /job-label-contrat">([\s\S]*?)<\/div>/)), salaire: g(b, /job-label-remuneration">([\s\S]*?)<\/div>/), date: u[2], url: u[1], source: "Partnaire" }); }).filter(Boolean) };
  })
};
const interimnation = {
  id: "interimnation", nom: "Interim Nation", utile: q => (sansLieu(q) || q.lieu?.type === "ville") && permis(q, TRAVAIL),
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const p = new URLSearchParams(); if (q.lieu) p.set("lieu", q.lieu.nom); if (page > 1) p.set("page", page);
    const h = net(await http("https://recrutement.interim-nation.fr/offres?" + p)), bl = h.split("<article data-offre-id=").slice(1);
    return { plus: bl.length > 0 && h.includes(`page=${page + 1}`), offres: bl.map(b => { const u = b.match(/href="(\/(\d+x\d+)-[^"]*)"/), sp = [...b.matchAll(/<span[^>]*>([^<]*)<\/span>/g)].map(x => ligne(x[1])), m = (sp.find(x => / \d{5}$/.test(x)) || "").match(/^(.*) (\d{5})$/); return u && m && offre({ id: "nn" + u[2], titre: g(b, /<h3[^>]*>([\s\S]*?)<\/h3>/), ent: "Interim Nation", ville: m[1], dep: depDuCP(m[2]), desc: g(b, /<\/h3>\s*<p[^>]*>([\s\S]*?)<\/p>/), contrat: contratDe(sp.find(x => /^(intérim|cdi|cdd)/i.test(x)) || ""), salaire: sp.find(x => /€/.test(x)) || "", date: dateFr(sp.find(x => /^Publiée/.test(x)) || ""), url: "https://recrutement.interim-nation.fr" + u[1], source: "Interim Nation" }); }).filter(Boolean) };
  })
};

// ---------- Cabinet, étudiants, aide à domicile ----------
const michaelpage = {
  id: "michaelpage", nom: "Michael Page", utile: q => !!q.lieu,
  cherche: (q, cur) => multi([slug(depNom(q))], cur, async (d, page) => {
    const bl = net(await http(`https://www.michaelpage.fr/jobs/${d}${page > 1 ? "?page=" + (page - 1) : ""}`).catch(introuvable)).split(/(?=<div about="\/job-detail\/)/).slice(1), x = (b, c) => g(b, new RegExp(`class="${c}">([\\s\\S]*?)</div>`));
    return { plus: bl.length >= 10, offres: bl.map(b => { const u = b.match(/href="(\/job-detail\/[^"]*\/ref\/([^"]+))"/), v = x(b, "job-location"); return u && offre({ id: "mp" + u[2], titre: g(b, /<h3>([\s\S]*?)<\/h3>/), ent: "Michael Page", ville: v, dep: U.trouveVille(v, depDe(q.lieu))?.dep || "", desc: g(b, /job-summary-text">([\s\S]*?)<\/div>/), contrat: contratDe(x(b, "job-contract-type")), salaire: x(b, "job-salary"), date: null, url: "https://www.michaelpage.fr" + u[1], source: "Michael Page" }); }).filter(Boolean) };
  })
};
const studentjob = {
  id: "studentjob", nom: "StudentJob (jobs étudiants)", utile: q => q.lieu?.type === "ville",
  cherche: (q, cur) => multi([slug(q.lieu.nom)], cur, async (v, page) => {
    const h = net(await http(`https://www.studentjob.fr/offres-d-emploi/${v}${page > 1 ? "?page=" + page : ""}`).catch(introuvable)), bl = h.split("data-job-opening-title=").slice(1);
    return { plus: bl.length >= 15 && page < 6, offres: bl.map(b => { const u = b.match(/href="(\/offre\/(\d+)-[^"]*)"/), ap = i => g(b, new RegExp(`nyc-icon-${i}[^>]*></span>\\s*<span[^>]*>([\\s\\S]*?)</span>`)), l = ap("location"), w = U.trouveVille(l, q.lieu.dep) || U.trouveVille(l); return u && w && offre({ id: "sj" + u[2], titre: g(b, /<h3[^>]*>([\s\S]*?)<\/h3>/), ent: ligne((b.match(/data-job-opening-item-brand="([^"]*)"/) || [])[1]), ville: w.nom, dep: w.dep, desc: "", contrat: contratDe((b.match(/data-job-opening-employment="([^"]*)"/) || [])[1] || ""), temps: ap("time"), salaire: /€/.test(ap("euro-circle")) ? ap("euro-circle") : "", date: null, url: "https://www.studentjob.fr" + u[1], source: "StudentJob" }); }).filter(Boolean) };
  })
};
const admr = {
  id: "admr", nom: "ADMR (aide à domicile)",
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const p = new URLSearchParams(); if (q.lieu) p.set("lieu", `${depDe(q.lieu)} - ${U.parDep.get(depDe(q.lieu)).nom}`); if (page > 1) p.set("page", page - 1);
    const h = net(await http("https://www.admr.org/offre-emploi?" + p)), bl = h.split('<div class="bloc-offre">').slice(1);
    return { plus: bl.length > 0 && new RegExp(`[?&;]page=${page}"`).test(h), offres: bl.map(b => {
      const u = (b.match(/href="(\/offre-emploi\/([^"?]+))/) || []), c = [...b.matchAll(/<div class="col-sm-\d[^"]*gris">([\s\S]*?)<\/div>/g)].map(x => ligne(x[1])), t = g(b, /<a [^>]*>([\s\S]*?)<\/a>/), dep = (c[0] || "").split(" - ")[0];
      const v = t.replace(/\(.*?\)/g, "").split(/ - |- |,| à /).map(x => x.trim()).reverse().map(x => x && U.trouveVille(x, dep)).find(x => x?.dep === dep); // la commune n'est que dans le titre
      return u[1] && offre({ id: "am" + u[2], titre: t, ent: "ADMR", ville: v?.nom || "", zone: v ? "" : (c[0] || "").replace(/^\w+ - /, ""), dep, desc: "", contrat: contratDe(c[1] || ""), date: dateFr(c[2] || ""), url: "https://www.admr.org" + u[1], source: "ADMR" });
    }).filter(Boolean) };
  })
};

// ---------- Employeurs bretons : hôpitaux Saint-Thomas de Villeneuve, Eureden, Inria ----------
const BRETONS = {
  async hstv() {
    const j = await http("https://recrutement.hstv.fr/api/offers/", { json: 1 });
    return (j.offers || []).map(o => { const l = o.locations?.[0] || o; return offre({ id: "hv" + o.id, titre: o.title, ent: "Hospitalité Saint-Thomas de Villeneuve", ville: joliV(l.city || ""), dep: depDuCP(l.postal_code || ""), desc: texte(o.description || ""), contrat: contratDe(String(o.employment_type_code || "").replace(/_/g, " "), o.title), temps: /parttime/.test(o.employment_type_code) ? "Temps partiel" : "", date: (o.published_at || "").slice(0, 10) || null, url: o.careers_url, source: "Hôpitaux Saint-Thomas" }); });
  },
  async eureden() {
    const bl = net(await http("https://recrutement.eureden.com/offres-d-emploi")).split(/(?=<a [^>]*href="\/offres-d-emploi\/\d+")/).slice(1);
    return bl.map(b => { const u = b.match(/href="\/offres-d-emploi\/(\d+)"/), ti = [...b.matchAll(/title="([^"]*)"/g)].map(x => ligne(x[1])), m = (ti.find(x => /\(\d\w\)$/.test(x)) || "").match(/^(.*) \((\w+)\)$/); return m && offre({ id: "eu" + u[1], titre: g(b, /<p class="font-bold[^>]*>([\s\S]*?)<\/p>/), ent: "Eureden", ville: joliV(m[1]), dep: m[2], desc: "", contrat: contratDe((ti.find(x => /durée|altern|appren|stage|saison/i.test(x)) || "")), date: null, url: "https://recrutement.eureden.com/offres-d-emploi/" + u[1], source: "Eureden" }); }).filter(Boolean);
  },
  async inria() {
    const bl = net(await http("https://jobs.inria.fr/public/classic/fr/offres")).split('id="offre-desc-').slice(1);
    return bl.map(b => { const u = b.match(/href="(\/public\/classic\/fr\/offres\/([\d-]+))"/); return u && offre({ id: "ir" + u[2], titre: g(b, /<h2>([\s\S]*?)<\/h2>/), ent: "Inria", ville: g(b, /<b>Ville<\/b>\s*:([\s\S]*?)<\/li>/).split(/[,/]/)[0], desc: "", contrat: "", date: null, url: "https://jobs.inria.fr" + u[1], source: "Inria" }); }).filter(Boolean);
  }
};
const bretons = {
  id: "bretons", nom: "Employeurs bretons (hôpitaux Saint-Thomas, Eureden, Inria)", utile: q => !q.lieu || String(regDe(q.lieu)) === "53",
  cherche: (q, cur) => multi(Object.keys(BRETONS), cur, async k => ({ plus: false, offres: await BRETONS[k]() }))
};
return [directemploi, crit, temporis, samsic, lip, partnaire, interimnation, michaelpage, studentjob, admr, bretons];
};
