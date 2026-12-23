// Sources ajoutées : HelloWork, enseignes, intérim, employeurs d'Ille-et-Vilaine. Même format que lib/sources.js.
module.exports = ({ U, http, offre, contratDe, dateFr, multi, variantes, slug, depNom, regionDe, depDuCP, tableau }) => {
const { texte, ligne, decode, norm } = U;
const g = (b, re) => ligne((b.match(re) || [])[1]);
const joli = s => s && s === s.toUpperCase() ? s.toLowerCase().replace(/(^|[ '’-])\p{L}/gu, x => x.toUpperCase()).replace(/ H\/F/i, " H/F") : s;
const depDe = l => l && (l.dep || l.code), regDe = l => l && U.parDep.get(depDe(l))?.region;
const enLigne = (q, ok) => !q.contrats.length || q.contrats.some(c => ok.includes(c));
const introuvable = e => { if (e.status === 404) return ""; throw e; }; // page inexistante = aucune offre
const net = h => h.replace(/<svg[\s\S]*?<\/svg>/g, "").replace(/<!--[\s\S]*?-->/g, "");
const TOUT = ["CDI", "CDD", "Intérim", "Alternance"];

// ---------- HelloWork : pages publiques par métier et par lieu (le moteur de recherche, lui, est interdit aux robots) ----------
const hwLit = (h, alt) => h.split('data-id-storage-target="item"').slice(1).map(b => {
  const a = b.match(/href="(\/fr-fr\/emplois\/(\d+)\.html)"/); if (!a) return null;
  const lieu = g(b, /data-cy="localisationCard"[^>]*>([\s\S]*?)<\/div>/), m = lieu.match(/^(.*?) - (\w{2,3})$/);
  const t = b.match(/<h3[^>]*>([\s\S]*?)<\/h3>/)?.[1] || "", tags = [...b.matchAll(/<div class="readonly[^>]*>([\s\S]*?)<\/div>/g)].map(x => ligne(x[1]));
  return offre({
    id: "hw" + a[2], titre: g(t, /<span[^>]*>([\s\S]*?)<\/span>/), ent: ligne((t.split("</span>")[1] || "")), ville: (m ? m[1] : lieu).replace(/ \d+(er|e|ème)?$/i, ""), dep: m ? m[2] : "", desc: "",
    contrat: alt ? "Alternance" : contratDe(g(b, /data-cy="contractCard"[^>]*>([\s\S]*?)<\/div>/)), salaire: tags.find(x => /€/.test(x)) || "", date: dateFr(g(b, />\s*((?:il y a|hier|aujourd)[^<]*)</i)), url: "https://www.hellowork.com" + a[1], source: "HelloWork"
  });
}).filter(o => o?.titre);
const hwPage = async (ch, liens) => {
  const h = await http("https://www.hellowork.com/fr-fr/" + ch).catch(introuvable);
  if (liens) for (const m of h.matchAll(/\/fr-fr\/((?:emploi|alternance)\/[a-z0-9_-]+\.html)/g)) liens.add(m[1]);
  return hwLit(h, ch.startsWith("alternance"));
};
const hwSlug = t => slug(t.replace(/ante\b/gi, "ant").replace(/tive\b/gi, "tif")); // leurs pages sont au masculin
const hwLieu = l => !l ? "" : l.type === "ville" ? `ville_${slug(l.nom)}-${l.cp}` : `departement_${slug(U.parDep.get(l.code).nom)}-${l.code.toLowerCase()}`;
const hellowork = {
  id: "hellowork", nom: "HelloWork",
  utile: q => !!(q.quoi || q.diplome || q.lieu), page: hwPage, lieu: hwLieu,
  async metiers() { const h = await http("https://www.hellowork.com/fr-fr/emploi/index-categorie.html"); return [...new Set([...h.matchAll(/\/fr-fr\/emploi\/metier_([a-z0-9-]+)\.html/g)].map(m => m[1]))]; },
  cherche(q, cur) {
    const termes = [...new Set(variantes({ ...q, lieu: null, contrats: [] }, 5).map(v => hwSlug(v.t)))], dep = q.lieu && { type: "dep", code: depDe(q.lieu) }, lieux = q.lieu ? [...new Set([hwLieu(q.lieu), hwLieu(dep)])] : [""];
    const alt = q.contrats.includes("Alternance"), bases = [...(alt ? ["alternance"] : []), ...(!alt || q.contrats.length > 1 ? ["emploi"] : [])];
    const ch = bases.flatMap(b => termes.flatMap(t => lieux.map(l => { const f = [t && "metier_" + t, l].filter(Boolean).join("-"); return f && `${b}/${f}.html`; }))).filter(Boolean);
    return multi(ch, cur, async c => ({ plus: false, offres: await hwPage(c) }));
  }
};

// ---------- Enseignes : chacune publie le plan de ses annonces (titre, code postal et ville sont dans l'adresse) ----------
const ENSEIGNES = { "recrutement.krys-group.com": "Krys", "emploi.groupement-optic2000.fr": "Optic 2000", "recrutement.afflelou.com": "Afflelou", "joinus.decathlon.fr": "Decathlon", "recrutement.monoprix.fr": "Monoprix", "recrutement.century21.fr": "Century 21", "jobs.samsic.com": "Samsic", "recrutement.citya.com": "Citya Immobilier", "recrutement.foncia.com": "Foncia", "careers.groupe-legendre.com": "Groupe Legendre", "recrutement.cooperl.com": "Cooperl", "recrutement.speedy.fr": "Speedy", "recrutement.midas.fr": "Midas", "recrutement.harmonie-mutuelle.fr": "Harmonie Mutuelle", "jobs.bridor.com": "Bridor", "recrutement.groupeleduff.com": "Groupe Le Duff", "recrutement.lpcr.fr": "Les Petits Chaperons Rouges" };
function deSlug(s) { // "opticien-diplome-hf-cdd-38550-le-peage-de-roussillon"
  const m = s.match(/^(.*)-(\d{5})-([a-z0-9-]+)$/); if (!m) return null;
  let t = m[1].replace(/-/g, " ").replace(/ (?:h f|f h|hf|fh)(?: ?x)?(?= |$)/, " H/F").replace(/\b(cdi|cdd)\b/g, x => x.toUpperCase());
  return { titre: t[0].toUpperCase() + t.slice(1), cp: m[2], ville: m[3].replace(/-/g, " ") };
}
const enseignes = {
  id: "enseignes", nom: "Enseignes (Krys, Optic 2000, Afflelou, Decathlon…)",
  cherche(q, cur) {
    return multi(Object.keys(ENSEIGNES), cur, async d => {
      const h = await http(`https://${d}/sitemap.xml`);
      return { plus: false, offres: h.split("<url>").slice(1).map(b => {
        const u = (b.match(/<loc>([^<]*\/fr\/annonce\/(\d+)-([^<]*))</) || []), x = u[3] && deSlug(u[3]); if (!x) return null;
        const v = U.trouveVille(x.ville, depDuCP(x.cp));
        return offre({ id: "en" + u[2], titre: x.titre, ent: ENSEIGNES[d], ville: v?.nom || joli(x.ville.toUpperCase()), dep: depDuCP(x.cp), desc: "", contrat: contratDe(x.titre), date: (b.match(/<lastmod>([^<]*)/) || [])[1] || null, url: decode(u[1]), source: ENSEIGNES[d] });
      }).filter(Boolean) };
    });
  }
};

// ---------- SmartRecruiters : annonces de centaines d'employeurs (Intermarché, Sopra Steria…) ----------
const smartrecruiters = {
  id: "smartrecruiters", nom: "SmartRecruiters (centaines d'employeurs)",
  utile: q => !!(q.quoi || q.diplome || q.lieu),
  cherche(q, cur) {
    const mots = variantes({ ...q, lieu: null, contrats: [] }, 5).map(v => v.t).filter(Boolean); if (q.lieu?.type === "ville") mots.push(q.lieu.nom);
    return multi(mots, cur, async w => {
      const j = await http("https://jobs.smartrecruiters.com/sr-jobs/search?" + new URLSearchParams({ keyword: w, country: "fr", limit: 100 }), { json: 1 });
      return { plus: false, offres: (j.content || []).filter(x => x.location?.country === "fr" && x.location.city).map(x => offre({ id: "sr" + x.id, titre: x.name, ent: x.company?.name || "", ville: x.location.city, desc: "", contrat: contratDe(x.typeOfEmployment?.label || "", x.name), date: x.releasedDate, teletravail: x.location.remote || x.location.hybrid, url: x.applyUrl, source: "SmartRecruiters" })) };
    });
  }
};

// ---------- Mistertemp' : Aquila RH, Lynx RH, Mistertemp', Vitalis Médical ----------
const MT = { "aquila-rh.com": "Aquila RH", "lynx-rh.com": "Lynx RH", "mistertemp.com": "Mistertemp'", "vitalis-medical.com": "Vitalis Médical" }, MTC = { permanentContract: "CDI", fixedTermContract: "CDD", temporaryContract: "Intérim", temporaryWork: "Intérim", temporary: "Intérim", apprenticeship: "Alternance", internship: "Stage", freelance: "Indépendant" };
const mistertemp = {
  id: "mistertemp", nom: "Aquila RH, Lynx RH, Vitalis, Mistertemp'", utile: q => enLigne(q, TOUT),
  cherche(q, cur) {
    return multi(Object.keys(MT), cur, async (d, page) => {
      const p = new URLSearchParams(), l = q.lieu?.type === "ville" && q.lieu; if (l) { p.set("latitude", l.lat); p.set("longitude", l.lon); p.set("city", l.nom); } if (page > 1) p.set("page", page);
      const h = await http(`https://offres.${d}/?` + p), x = JSON.parse(h.match(/id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)[1]).props.pageProps, js = x.jobs || [];
      return { total: x.total, plus: js.length > 0 && page * 25 < x.total, offres: js.map(o => offre({ id: "mt" + o.id, titre: o.title, ent: o.agency?.title || MT[d], ville: o.location?.city || "", dep: depDuCP(o.location?.zipCode), lat: o.location?.latitude ?? null, lon: o.location?.longitude ?? null, desc: texte(o.description), contrat: MTC[o.contractType] || contratDe(o.contractType || ""), temps: o.workingTime === "partTime" ? "Temps partiel" : "", date: o.createdAt, salaire: o.minWage ? `${o.minWage}${o.maxWage > o.minWage ? " à " + o.maxWage : ""} € ${{ hourly: "de l'heure", monthly: "par mois", yearly: "par an", annual: "par an" }[o.wageType] || ""}` : "", url: `https://app.${d}/jobs/${o.id}${o.agencyId ? "?agency_id=" + o.agencyId : ""}`, source: MT[d] })) };
    });
  }
};

// ---------- Autres réseaux d'intérim et de recrutement : une page par département ou région ----------
const synergie = {
  id: "synergie", nom: "Synergie", utile: q => !!q.lieu && enLigne(q, TOUT),
  cherche: (q, cur) => multi([slug(depNom(q))], cur, async (d, page) => {
    const h = net(await http(`https://www.synergie.fr/trouver-un-emploi/departement/${d}${page > 1 ? "?page=" + page : ""}`).catch(introuvable)), bl = h.split(/(?=<a href="\/trouver-un-emploi\/[^"]*\/offre-)/).slice(1);
    return { plus: h.includes(`page=${page + 1}"`), offres: bl.map(b => { const u = b.match(/href="([^"]*offre-([\d-]+))"/), ps = [...b.matchAll(/<p[^>]*>([\s\S]*?)<\/p>/g)].map(x => ligne(x[1])), m = (ps.find(x => / - \d{5}$/.test(x)) || "").match(/^(.*) - (\d{5})$/); return m && offre({ id: "sy" + u[2], titre: g(b, /<a [^>]*>([\s\S]*?)<\/a>/), ent: "Synergie", ville: m[1], dep: depDuCP(m[2]), desc: "", contrat: contratDe(ps.find(x => /^(interim|intérim|cdi|cdd|alternance)/i.test(x)) || ""), salaire: ps.find(x => /€/.test(x)) || "", date: null, url: "https://www.synergie.fr" + u[1], source: "Synergie" }); }).filter(Boolean) };
  })
};
const interaction = {
  id: "interaction", nom: "Interaction (réseau breton)", utile: q => enLigne(q, TOUT),
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const p = new URLSearchParams({ page: page - 1 }); if (q.lieu?.type === "ville") for (const [k, v] of Object.entries({ localisation: q.lieu.nom, lat: q.lieu.lat, lng: q.lieu.lon, distance: Math.max(q.rayon, 10) })) p.set(k, v);
    const bl = net(await http("https://www.interaction-interim.com/recherche-emploi?" + p)).split('<div class="offre--teaser">').slice(1);
    return { plus: bl.length >= 30, offres: bl.map(b => { const u = (b.match(/href="(\/recherche-emploi\/[^"]+)"/) || [])[1], m = g(b, /icon-lieu"><\/span>([\s\S]*?)<\/div>/).match(/^(\d{5}) - (.+)/); return u && m && offre({ id: "in" + u.slice(18), titre: g(b, /offre--teaser--title"[^>]*>([\s\S]*?)<\/a>/), ent: "Interaction", ville: m[2], dep: depDuCP(m[1]), desc: g(b, /offre--teaser--summary">([\s\S]*?)<\/p>/), contrat: contratDe(g(b, /offre--teaser--contrat[^>]*>([\s\S]*?)<\/span>/)), salaire: g(b, /icon-salaire"><\/span>([\s\S]*?)<\/div>/), date: dateFr(g(b, /offre--teaser--publication">([\s\S]*?)<\/div>/).replace(/^.*?,/, "")), url: "https://www.interaction-interim.com" + u, source: "Interaction" }); }).filter(Boolean) };
  })
};
const startpeople = {
  id: "startpeople", nom: "Start People", utile: q => enLigne(q, TOUT),
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const p = new URLSearchParams(); if (q.lieu) p.set("code_postal", depDe(q.lieu)); if (page > 1) p.set("page", page - 1);
    const l = [...(await http("https://www.startpeople.fr/offres-emploi?" + p)).matchAll(/data-job='(\{[^']*\})'/g)].map(m => { try { return JSON.parse(m[1]); } catch { return null; } }).filter(Boolean);
    return { plus: l.length >= 20, offres: l.map(x => offre({ id: "pe" + x.field_reference, titre: decode(decode(x.field_nom)), ent: "Start People", ville: decode(decode(x.field_ville)), dep: U.depDe(x.field_departement), desc: "", contrat: contratDe(x.field_type_de_contrat), salaire: +x.field_remuneration_min ? `${x.field_remuneration_min} à ${x.field_remuneration_max} € par ${x.field_periode_de_remuneration}` : "", date: dateFr(x.created_1), url: "https://www.startpeople.fr" + x.path, source: "Start People" })) };
  })
};
const NOMREG = { 84: "Auvergne-Rhône-Alpes", 27: "Bourgogne-Franche-Comté", 53: "Bretagne", 24: "Centre-Val de Loire", 94: "Corse", 44: "Grand Est", 32: "Hauts-de-France", 11: "Île-de-France", 28: "Normandie", 75: "Nouvelle-Aquitaine", 76: "Occitanie", 52: "Pays de la Loire", 93: "Provence-Alpes-Côte d'Azur" };
const actual = {
  id: "actual", nom: "Actual", utile: q => !!q.lieu && !!NOMREG[regDe(q.lieu)] && enLigne(q, TOUT),
  cherche: (q, cur) => multi(q.quoi || q.diplome ? variantes({ ...q, lieu: null, contrats: [] }, 4).map(v => v.t) : [""], cur, async t => { // les pages suivantes ne sont pas lisibles sans navigateur
    const p = new URLSearchParams(q.lieu ? { region: NOMREG[regDe(q.lieu)] } : {}); if (t) p.set("q", t);
    const bl = net(await http("https://www.actualgroup.com/offres-emploi?" + p)).split(/(?=<a href="\/offres-emploi\/[^"]*-re\d+a\d+")/).slice(1);
    return { plus: false, offres: bl.map(b => { const u = b.match(/href="([^"]*-(re\d+a\d+))"/), av = b.slice(0, b.indexOf("<h3")), lieu = [...av.matchAll(/<span[^>]*>([^<]+)<\/span>/g)].map(x => ligne(x[1])).filter(Boolean).pop() || "", tg = [...b.matchAll(/data-slot="label"[^>]*>([^<]*)/g)].map(x => ligne(x[1])); return offre({ id: "at" + u[2], titre: g(b, /<h3[^>]*>([\s\S]*?)<\/h3>/), ent: g(av, /<p[^>]*>([\s\S]*?)<\/p>/) || "Actual", ville: lieu.split(",")[0], desc: "", contrat: contratDe(tg.join(" ")), salaire: tg.find(x => /€/.test(x)) || "", date: (b.match(/datetime="([^"]+)"/) || [])[1] || null, url: "https://www.actualgroup.com" + u[1], source: "Actual" }); }) };
  })
};
const abalone = {
  id: "abalone", nom: "Abalone", utile: q => !q.quoi && !q.diplome && !q.lieu, // sans filtre par lieu : utile seulement pour la version en ligne
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const bl = net(await http("https://jobs.abalone-emploi.com/emploi/recherche" + (page > 1 ? "?page=" + page : ""))).split(/(?=<a\s+href="\/emploi\/detail\/)/).slice(1);
    return { plus: bl.length >= 10, offres: bl.map(b => { const u = b.match(/href="(\/emploi\/detail\/(\d+)[^"]*)"/), m = g(b, /title="Ville : [^>]*>([\s\S]*?)<\/div>/).match(/^(\d{5}),? (.+)/); return u && m && offre({ id: "ab" + u[2], titre: joli(g(b, /<strong>([\s\S]*?)<\/strong>/)), ent: "Abalone", ville: m[2], dep: depDuCP(m[1]), desc: "", contrat: contratDe(g(b, /title="Contrat : ([^"]*)"/)), salaire: g(b, /title="Salaire : ([^"]*)"/), date: null, url: "https://jobs.abalone-emploi.com" + u[1], source: "Abalone" }); }).filter(Boolean) };
  })
};
const leclerc = {
  id: "leclerc", nom: "E.Leclerc", utile: q => q.lieu?.type === "ville",
  cherche: (q, cur) => multi([0], cur, async (_, page) => {
    const p = new URLSearchParams({ localisation: q.lieu.nom }); if (page > 1) p.set("pagination", page);
    const bl = net(await http("https://www.recrutement.leclerc/les-offres/?" + p)).split('<div class="card-offre ').slice(1);
    return { plus: bl.length >= 9, offres: bl.map(b => { const u = b.match(/href="(\/detail-offre\/[^"]*?-(\d+)\/)"/), l = g(b, /card-offre__city">([\s\S]*?)<\/p>/); return u && offre({ id: "lc" + u[2], titre: g(b, /card-offre__title">([\s\S]*?)<\/h3>/), ent: "E.Leclerc", ville: l.replace(/ \(.*/, ""), dep: U.depDe(l), desc: "", contrat: contratDe(g(b, /card-offre__contract">([\s\S]*?)<\/p>/)), date: dateFr(g(b, /card-offre__date">([\s\S]*?)<\/p>/).replace(/.* le /, "")), url: "https://www.recrutement.leclerc" + u[1], source: "E.Leclerc" }); }).filter(Boolean) };
  })
};

// ---------- Employeurs d'Ille-et-Vilaine : Département, Saint-Malo, CHU de Rennes, Adapei 35, Gi Group ----------
const gestmax = (base, ent, defaut) => async page => {
  const h = net(await http(`https://${base}/search/list${page > 1 ? "/page-" + page : ""}`)), bl = h.split(new RegExp(`(?=<a\\s+href="https://${base.replace(/\./g, "\\.")}/\\d+/\\d+/)`)).slice(1);
  return { plus: h.includes(`/search/list/page-${page + 1}"`), offres: bl.map(b => { const u = b.match(/href="([^"?]*\/(\d+)\/\d+\/[^"?]*)/), v = n => g(b, new RegExp(`${n}[^<]*</span>\\s*<span[^>]*>([\\s\\S]*?)</span>`)), t = g(b, /<h3[^>]*>([\s\S]*?)(?:<span|<\/h3>)/); return t && offre({ id: "gm" + base.length + "-" + u[2], titre: t.replace(/\.(e|fe|ne|se|ère|rice)\b/g, "(e)"), ent, ville: joli((v("Localisation g") || defaut).split(/[,/(]/)[0].trim()), dep: "35", desc: v("Filière"), contrat: /tempor|saison/i.test(v("Type d")) ? "CDD" : contratDe(v("Type d")), date: null, url: u[1], source: ent }); }).filter(Boolean) };
};
const LOCAUX = {
  departement: gestmax("emploi.ille-et-vilaine.fr", "Département d'Ille-et-Vilaine", "Rennes"), saintmalo: gestmax("recrutement-ville.saint-malo.fr", "Ville de Saint-Malo", "Saint-Malo"),
  async chu(page) {
    const h = net(await http("https://emplois.chu-rennes.fr/offre" + (page > 1 ? "?pagesoffre=" + page : ""))), bl = h.split(/(?=<div id="html_liste_\d+")/).slice(1);
    return { plus: h.includes(`pagesoffre=${page + 1}"`), offres: bl.map(b => { const u = (b.match(/data-url="([^"]+)"/) || [])[1]; return u && offre({ id: "ch" + u.match(/\d+$/)?.[0], titre: g(b, /class="offre-intitule"[^>]*>([\s\S]*?)<\/a>/), ent: "CHU de Rennes", ville: "Rennes", dep: "35", desc: "", contrat: contratDe([...b.matchAll(/critere-valeur-(cdi|cdd|stage|apprentissage|alternance)/g)].map(x => x[1])[0] || ""), date: dateFr(g(b, /offre-date">([\s\S]*?)<\/span>/)), url: u, source: "CHU de Rennes" }); }).filter(Boolean) };
  },
  async adapei() {
    const bl = net(await http("https://www.adapei35.com/travailler-a-ladapei-35/nos-offres-demploi/")).split('<li class="listing__block"').slice(1);
    return { plus: false, offres: bl.map(b => { const u = (b.match(/href="(https:\/\/www\.adapei35\.com\/offre-emploi\/([^"/]+)\/)"/) || []); return u[1] && offre({ id: "ad" + u[2], titre: g(b, /listing__block__title">([\s\S]*?)<\/h2>/), ent: "Adapei 35", ville: g(b, /listing__block__city">([\s\S]*?)<\/p>/).split(/[,/]/)[0], dep: "35", desc: "", contrat: "", date: dateFr(g(b, /listing__block__date">([\s\S]*?)<\/span>/).replace(/\./g, "/")), url: u[1], source: "Adapei 35" }); }).filter(Boolean) };
  },
  async gigroup(page) {
    const bl = net(await http(`https://fr.gigroup.com/offres-emploi/bretagne-re/ille-et-vilaine-pr/`)).split('<article class="ggp-job-item').slice(1);
    return { plus: false, offres: bl.map(b => { const u = b.match(/href="(\/detail-offre-emploi\/[^"]*\/(\d+)\/)"/), l = g(b, /bi-geo-alt"><\/span><\/div>\s*<div>([\s\S]*?)<\/div>/); return u && offre({ id: "gi" + u[2], titre: g(b, /ggp-job-item-title">([\s\S]*?)<\/h2>/), ent: "Gi Group", ville: l.split(",")[0], dep: "35", desc: "", contrat: contratDe(g(b, /bi-file-earmark-text"><\/span><\/div>\s*<div>([\s\S]*?)<\/div>/).replace(/ad interim/i, "intérim")), date: null, url: "https://fr.gigroup.com" + u[1], source: "Gi Group" }); }).filter(Boolean) };
  }
};
const locaux35 = {
  id: "locaux35", nom: "Employeurs du 35 (Département, CHU, Saint-Malo, Adapei…)", utile: q => depDe(q.lieu) === "35",
  cherche: (q, cur) => multi(Object.keys(LOCAUX), cur, (k, page) => LOCAUX[k](page))
};
return [hellowork, enseignes, smartrecruiters, mistertemp, synergie, interaction, startpeople, actual, abalone, leclerc, locaux35];
};
