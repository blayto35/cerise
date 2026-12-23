// Chaque source : { id, nom, cles?, utile(q)?, cherche(q, curseur) -> {offres, suite, total} }
// "suite" vaut null quand il n'y a plus rien, sinon c'est le curseur de la page suivante : aucune limite imposée.
const U = require("./util");
const { texte, ligne, decode, norm } = U;
const UA = "Mozilla/5.0 (compatible; RechercheEmploiPerso/1.0)";

const cache = new Map(); let poids = 0; // pages gardées 10 minutes, 60 millions de caractères au plus
async function http(url, opt = {}) {
  const cle = url + (opt.body || ""), c = cache.get(cle);
  if (c && Date.now() - c.t < 6e5) return c.v;
  const r = await fetch(url, { ...opt, signal: AbortSignal.timeout(opt.delai || 25000), headers: { "user-agent": UA, "accept-language": "fr-FR,fr;q=0.9", ...opt.headers } });
  if (!r.ok && r.status !== 410) { const e = new Error("HTTP " + r.status); e.status = r.status; throw e; }
  const v = opt.json ? await r.json() : await r.text();
  if (process.env.SANS_CACHE) return v;
  const n = typeof v === "string" ? v.length : 1e5; poids += n - (cache.get(cle)?.n || 0); cache.delete(cle); cache.set(cle, { t: Date.now(), v, n });
  while (cache.size > 250 || poids > 6e7) { const k = cache.keys().next().value; poids -= cache.get(k).n; cache.delete(k); }
  return v;
}

// ---------- Aides communes ----------
const MOIS = "janvier fevrier mars avril mai juin juillet aout septembre octobre novembre decembre".split(" ");
function dateFr(s) {
  const n = norm(s), j = k => new Date(Date.now() - k * 864e5).toISOString(); let m;
  if (/aujourd|a l instant|minute/.test(n) || /il y a \d+ ?(h|heures?|min|s)\b/.test(n)) return j(0);
  if (/avant hier/.test(n)) return j(2);
  if (/hier/.test(n)) return j(1);
  if ((m = n.match(/(\d+) jour/))) return j(+m[1]);
  if ((m = n.match(/(\d+) semaine/))) return j(m[1] * 7);
  if ((m = n.match(/(\d+) mois/))) return j(m[1] * 30);
  if ((m = s.match(/(\d{2})\/(\d{2})\/(\d{4})/))) return new Date(+m[3], m[2] - 1, +m[1], 12).toISOString();
  if ((m = n.match(/(\d{1,2})(?:er)? ([a-z]+)(?: (\d{4}))?/)) && MOIS.includes(m[2])) {
    const d = new Date(m[3] || new Date().getFullYear(), MOIS.indexOf(m[2]), +m[1], 12);
    if (!m[3] && d > Date.now() + 864e5) d.setFullYear(d.getFullYear() - 1);
    return d.toISOString();
  }
  return null;
}
function contratDe(...s) {
  const n = norm(s.join(" "));
  if (/\b(alternance|alternante?s?|apprentie?s?|apprentissage|apprentice(ship)?|professionnalisation)\b/.test(n)) return "Alternance";
  if (/\b(stage|stagiaire|internship|training)\b/.test(n)) return "Stage";
  if (/\b(interim|interimaire|mission|temporary|mis)\b/.test(n)) return "Intérim";
  if (/\b(saisonniere?|seasonal|sai)\b/.test(n)) return "Saisonnier";
  if (/\b(freelance|independante?|franchise|liberale?|indepedent|agent commercial|contractor)\b/.test(n)) return "Indépendant";
  if (/\b(cdi|permanent|duree indeterminee)\b/.test(n)) return "CDI";
  if (/\b(cdd|contract|duree determinee|remplacement)\b/.test(n)) return "CDD";
  return "";
}
const alternanceTitre = t => /alternan|\bapprentie?\b|apprentissage|professionnalisation/i.test(t);
function offre(o) {
  o.titre = ligne(o.titre).replace(/En savoir plus.*$/, "").replace(/^(alternance|stage|emploi|offre) : (?=\S)/i, "").trim(); if (/non pr[ée]cis/i.test(o.salaire || "")) o.salaire = ""; if (/^(stage|cdi|cdd|alternance|int[ée]rim)$/i.test(o.ent || "")) o.ent = ""; o.desc = (o.desc || "").slice(0, 6000);
  if (alternanceTitre(o.titre)) o.contrat = "Alternance"; else if (/\bstage\b|stagiaire/i.test(o.titre)) o.contrat = "Stage";
  if (o.lat == null && o.ville) {
    const v = U.trouveVille(o.ville, o.dep) || U.trouveVille(o.ville.split(/ - |,/)[0], o.dep);
    if (v) { o.lat = v.lat; o.lon = v.lon; o.dep ||= v.dep; if (o.ville === o.ville.toUpperCase()) o.ville = v.nom; }
    else if (o.ville === o.ville.toUpperCase()) o.ville = o.ville.toLowerCase().replace(/(^|[ '-])\p{L}/gu, x => x.toUpperCase());
  }
  const t = o.titre + " " + o.desc + " " + (o.temps || "");
  if (!o.contrat) { // certains sites n'indiquent le contrat que dans le texte
    if (/(poste|contrat|offre|emploi|recrut\p{L}*|recherch\p{L}*)[^.!?]{0,60}\b(en |d['’])(alternance|apprentissage)\b/iu.test(o.desc)) o.contrat = "Alternance";
    else if (/(contrat|poste|en|type)[^.!?]{0,20}\bCDI\b/.test(o.titre + " " + o.desc) || /\bCDI\b/.test(o.titre)) o.contrat = "CDI"; else if (/\bCDD\b/.test(o.titre) || /(contrat|poste|en|type)[^.!?]{0,20}\bCDD\b/.test(o.desc)) o.contrat = "CDD";
  }
  o.partiel = /temps partiel|mi.temps|part.time|PART_TIME/i.test(o.temps || "") || /temps partiel|mi-temps/i.test(o.titre);
  o.teletravail = !!o.teletravail || /t[ée]l[ée]travail (?!non|impossible)/i.test(t) && !/pas de t[ée]l[ée]travail/i.test(t);
  return o;
}
const lieuTxt = l => !l ? "" : l.nom;
const veut = (q, c) => !q.contrats.length || q.contrats.includes(c);

// Les moteurs trouvent plus d'offres au masculin ("opticien" plutôt que "opticienne")
const masc = s => s.replace(/euse(s?)\b/gi, "eur$1").replace(/trice(s?)\b/gi, "teur$1").replace(/([ie])nne(s?)\b/gi, "$1n$2").replace(/ière(s?)\b/gi, "ier$1");

// Variantes de recherche texte : métiers x types de contrat x villes, chacune paginée à part
const MOTC = { Alternance: "alternance", Stage: "stage", Intérim: "intérim", Saisonnier: "saisonnier", Indépendant: "indépendant" };
function variantes(q, max = 9) {
  const termes = q.quoi ? [masc(q.quoi)] : q.diplome ? q.diplome.termes : [""];
  const mots = q.contrats.length ? [...new Set(q.contrats.map(c => MOTC[c] || ""))] : [""];
  const v = [];
  for (const l of U.villesAutour(q.lieu, q.rayon)) for (const t of termes) for (const m of mots) v.push({ t, m, l });
  return v.slice(0, max);
}
async function multi(vs, cur, page) {
  const pages = cur || vs.map(() => 1); let total = 0, ok = 0, err;
  const res = await Promise.all(vs.map(async (v, i) => {
    if (!pages[i]) return [];
    try { const r = await page(v, pages[i]); ok++; total += r.total || 0; pages[i] = r.plus ? pages[i] + 1 : 0; return r.offres; }
    catch (e) { err = e; pages[i] = 0; return []; }
  }));
  if (!ok && err) throw err;
  return { offres: res.flat(), suite: pages.some(Boolean) ? pages : null, total };
}

// ---------- France Travail (pages publiques, recherche par code métier) ----------
const FT = "https://candidat.francetravail.fr", LOT = 150, FTC = { CDI: "CDI", CDD: "CDD", Intérim: "MIS", Saisonnier: "SAI" };
function ftBase(q) { // une requête par métier : le site n'accepte qu'un code à la fois
  const codes = q.quoi ? q.rome : q.diplome ? q.diplome.rome : [null];
  const types = [], std = q.contrats.map(c => FTC[c]).filter(Boolean);
  if (q.contrats.includes("Alternance")) types.push({ alt: 1 });
  if (std.length) types.push({ types: std });
  if (!q.contrats.length) types.push({});
  return codes.flatMap(code => types.map(t => ({ code, ...t })));
}
function ftSous(q, b) { // découpage plus fin quand une requête dépasse le millier de résultats
  if (!b.code) return q.lieu ? U.codesRome.map(code => ({ ...b, code })) : U.departements.map(d => ({ ...b, dep: d.code }));
  if (!q.lieu) return U.departements.map(d => ({ ...b, dep: d.code }));
  return b.alt || b.types?.length === 1 ? [] : (b.types || Object.values(FTC)).map(t => ({ ...b, types: [t] }));
}
const totaux = new Map();
async function ftPage(q, s, o) {
  const p = new URLSearchParams();
  if (s.code) p.set("rome", s.code); if (s.dep) p.set("lieux", s.dep + "D");
  if (q.lieu) { p.set("lieux", q.lieu.type === "dep" ? q.lieu.code + "D" : q.lieu.insee); if (q.lieu.type !== "dep") p.set("rayon", q.rayon); }
  if (s.alt) p.set("natureOffre", "E2"); if (s.types) p.set("typeContrat", s.types.join(","));
  if (q.jours) p.set("emission", q.jours);
  p.set("offresPartenaires", "true"); p.set("tri", q.tri === "date" ? 1 : 0); // le site plante si on demande au-delà de la dernière offre
  const memo = p.toString(); let fin = o + LOT - 1;
  if (o) { const t = totaux.get(memo) ?? (await ftPage(q, s, 0)).total; if (o >= t) return { offres: [], total: t }; fin = Math.min(fin, t - 1); }
  p.set("range", `${o}-${fin}`);
  const h = await http(`${FT}/offres/recherche?` + p.toString().replace(/%2C/g, ","));
  const total = +((h.match(/<h1 class="title">\s*([\d\s\u00a0\u202f]+)\s*offre/) || [])[1] || "0").replace(/\D/g, "");
  if (!o) totaux.set(memo, total);
  const offres = h.split('<li data-id-offre="').slice(1).map(b => {
    const id = b.slice(0, b.indexOf('"')), g = re => (b.match(re) || [])[1] || "";
    const sub = g(/<p[^>]*class="subtext">([\s\S]*?)<\/p>/), lieu = ligne((sub.match(/<span>([\s\S]*?)<\/span>/) || [])[1]);
    const c = ligne(g(/<p class="contrat visible-xs">([\s\S]*?)<\/p>/)), m = lieu.match(/^(\w{2,3}) - (.+)/);
    const via = decode(g(/alt="Origine de l'offre : ([^"]*)"/)), desc = texte(g(/<p class="description">([\s\S]*?)<\/p>/));
    return offre({
      id: "ft" + id, ref: id, titre: g(/media-heading-title">([\s\S]*?)<\/span>/), ent: ligne(sub.replace(/<span>[\s\S]*/, "")).replace(/ -$/, ""),
      ville: m ? m[2] : lieu, dep: m ? m[1] : U.depDe(lieu), desc, date: dateFr(ligne(g(/<p class="date">([\s\S]*?)<\/p>/))),
      contrat: s.alt ? "Alternance" : contratDe(c.split(" - ")[0]) || c.split(" - ")[0], temps: c.split(" - ")[1],
      url: `${FT}/offres/recherche/detail/${id}`, source: "France Travail", via: via === "France Travail" ? "" : via
    });
  });
  return { offres, total };
}
const francetravail = {
  id: "francetravail", nom: "France Travail",
  utile: q => ftBase(q).length > 0,
  async cherche(q, cur) { // curseur : file de [requête, sous-découpage (-1 = aucun), position]
    const base = ftBase(q), offres = []; let total = 0, err, ok = 0;
    let file = cur || base.map((b, i) => b.code || q.lieu ? [i, -1, 0] : [i, 0, 0]);
    for (let tour = 0; tour < 4 && file.length && offres.length < 40; tour++) {
      const lot = file.slice(0, 6); file = file.slice(6);
      const suites = await Promise.all(lot.map(async ([i, s, o]) => {
        const sous = s >= 0 ? ftSous(q, base[i]) : null, req = sous ? sous[s] : base[i];
        if (!req) return null;
        try {
          const r = await ftPage(q, req, o); ok++; offres.push(...r.offres); if (s < 0 && !o) total += r.total;
          if (r.offres.length && o + LOT < r.total && o + LOT <= 900) return [i, s, o + LOT];
          if (s < 0) return r.total > 1050 ? [i, 0, 0] : null;
        } catch (e) { err = e; if (s < 0) return null; }
        return s + 1 < sous.length ? [i, s + 1, 0] : null;
      }));
      file.push(...suites.filter(Boolean));
    }
    if (!ok && err) throw err;
    return { offres, suite: file.length ? file : null, total };
  }
};
async function detailFT(id) { // le site n'expose qu'un résumé : horaires, salaire
  if (!/^\w{5,12}$/.test(id)) throw new Error("référence invalide");
  const h = await http(`${FT}/offres/recherche/detail/${id}`), m = ligne((h.match(/<meta content="([^"]*)" name="description"/) || [])[1]);
  return { resume: m.replace(/^Offre publiée [^-]*- /, "").replace(/ - (\d\w|\d{3}) - .*$/, "") };
}

// ---------- Meteojob ----------
const MJC = { APPRENTICE: "Alternance", TRAINING: "Stage", INTERIM: "Intérim", CDI_INTERIMAIRE: "Intérim", SEASONAL: "Saisonnier", INDEPEDENT: "Indépendant", CDIC: "CDI", INTERMIT: "CDI", CIDD: "CDD", CTTEE: "CDD", EXTRA: "CDD" };
const meteojob = {
  id: "meteojob", nom: "Meteojob",
  cherche: (q, cur) => multi(variantes(q), cur, async (v, page) => {
    const p = new URLSearchParams(); const w = (v.t + " " + v.m).trim();
    if (w) p.set("what", w); if (v.l) p.set("where", lieuTxt(v.l)); if (page > 1) p.set("page", page);
    const h = await http("https://www.meteojob.com/jobs?" + p), m = h.match(/<script id="candidate-front-state"[^>]*>([\s\S]*?)<\/script>/);
    const r = JSON.parse(m[1])["app:search:offers"]; if (!r) throw new Error("format inattendu");
    return {
      total: r.total, plus: page * 20 < r.total && r.content.length > 0,
      offres: r.content.map(o => {
        const l = o.locations?.[0] || {}, cs = o.contractTypes || [];
        const c = cs.map(x => MJC[x] || x);
        return offre({
          id: "mj" + o.id, titre: o.title, ent: o.company?.name || o.recruiter || "", ville: (l.name || o.locality || "").replace(/ \(.*/, ""), dep: l.admin2Code || U.depDe(l.name), lat: l.lat, lon: l.lon,
          desc: texte(o.description || o.highlight), date: o.publicationDate, contrat: c.find(x => q.contrats.includes(x)) || c[0] || "", temps: (o.jobType || []).includes("PART_TIME") && !(o.jobType || []).includes("FULL_TIME") ? "Temps partiel" : "",
          salaire: o.labels?.salary?.value || "", teletravail: /T[ée]l[ée]travail (partiel|total|complet|occasionnel|possible)/i.test(o.labels?.telework?.value || ""),
          diplomes: (o.labels?.degreeList || []).map(d => d.value), url: "https://www.meteojob.com" + (o.url?.jobOffer || "/jobs/" + o.id), source: "Meteojob"
        });
      })
    };
  })
};

// ---------- Talent.com ----------
const talent = {
  id: "talent", nom: "Talent.com",
  cherche: (q, cur) => multi(variantes(q, 6), cur, async (v, page) => {
    const p = new URLSearchParams({ k: (v.t + " " + v.m).trim(), l: lieuTxt(v.l) || "France" }); if (page > 1) p.set("p", page);
    const h = await http("https://fr.talent.com/jobs?" + p); let t = "";
    for (const m of h.matchAll(/self\.__next_f\.push\(\[1,("(?:[^"\\]|\\.)*")\]\)/g)) t += JSON.parse(m[1]);
    const i = t.indexOf('"jobs":[{'); if (i < 0) return { offres: [], plus: false };
    const jobs = tableau(t, i + 7).filter(j => j.source_title && (j.enrich_geo_country || "fr") === "fr");
    return {
      plus: jobs.length >= 10, offres: jobs.map(j => offre({
        id: "ta" + j.id, titre: j.source_title, ent: j.enrich_company_name || "", ville: j.enrich_geo_city || (j.source_location || "").split(",")[0], lat: j.enrich_geo_lat || null, lon: j.enrich_geo_lon || null,
        desc: texte((j.source_jobdesc_text || "").startsWith("$") ? "" : j.source_jobdesc_text), date: j.system_date_found || null, contrat: contratDe((j.enrich_jobtype || []).toString()), temps: j.display_employment_type,
        salaire: j.enrich_salary_min ? `${j.enrich_salary_min}${j.enrich_salary_max > j.enrich_salary_min ? " à " + j.enrich_salary_max : ""} € ${{ YEAR: "par an", MONTH: "par mois", HOUR: "de l'heure" }[(j.enrich_salary_type || "").toUpperCase()] || ""}` : "",
        teletravail: !["", "no", undefined, null].includes(j.enrich_geo_remote), url: "https://fr.talent.com/view?id=" + encodeURIComponent(j.id), source: "Talent.com"
      }))
    };
  })
};
function tableau(t, i) { // extrait un tableau JSON équilibré
  let n = 0, s = false;
  for (let k = i; k < t.length; k++) {
    const c = t[k];
    if (s) { if (c === "\\") k++; else if (c === '"') s = false; }
    else if (c === '"') s = true; else if (c === "[" || c === "{") n++; else if (c === "]" || c === "}") { if (!--n) return JSON.parse(t.slice(i, k + 1)); }
  }
  return [];
}

// ---------- Jobijoba (réunit HelloWork, Adzuna, Jobtome...) ----------
const rot13 = s => s.replace(/[a-z]/gi, c => String.fromCharCode((c <= "Z" ? 90 : 122) >= (c = c.charCodeAt(0) + 13) ? c : c - 26));
const jobijoba = {
  id: "jobijoba", nom: "Jobijoba (HelloWork, Adzuna…)",
  utile: q => !!(q.quoi || q.diplome || q.lieu || q.contrats.includes("Alternance")),
  cherche: (q, cur) => multi(variantes(q), cur, async v => {
    const seg = s => encodeURIComponent(norm(s).replace(/ /g, "+")).replace(/%2B/g, "+");
    const alt = v.m === "alternance", w = alt ? v.t : (v.t + " " + v.m).trim();
    const ch = [w ? seg(w) : "lieu", v.l && encodeURIComponent(v.l.nom.normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/['’ ]/g, "-").toLowerCase())];
    if (!w && !v.l) return { offres: [], plus: false };
    const h = await http(`https://www.jobijoba.com/fr/${alt ? "alternance" : "emploi"}/${ch.filter(Boolean).join("/")}`);
    return {
      plus: false, offres: h.split(/<div class="offer" data-id="ad_/).slice(1).map(b => {
        const ic = n => ligne((b.match(new RegExp(`icon-${n}"></span>\\s*</span>\\s*<span>([\\s\\S]*?)</span>`)) || [])[1]);
        const atc = (b.match(/data-atc="([^"]*)"/) || [])[1], via = decode((b.match(/customerName&quot;:&quot;(.*?)&quot;/) || [])[1]).replace(/ (SAS|Ltd|Inc\.?|LLC|International SA)$/, "");
        let u = atc ? rot13(atc).replace(/=cg=/g, ".") : ""; if (!/^https:\/\/www\.jobijoba\.com\//.test(u)) return null;
        return offre({
          id: "jb" + b.slice(0, 32), titre: (b.match(/offer-header-title[^>]*>\s*(?:<[^>]*>\s*)*([^<]+)/) || [])[1], ent: ic("apartment"), ville: ic("map-marker"), contrat: alt ? "Alternance" : contratDe(ic("register")), salaire: ic("banknot") || ic("cash-euro"),
          desc: ligne((b.match(/<span class="description">([\s\S]*?)<div/) || [])[1]), date: dateFr(ligne((b.match(/publication_date">([\s\S]*?)<\/span>/) || [])[1])), url: u, source: "Jobijoba", via: /^P\\u00f4le|Pôle/.test(via) ? "France Travail" : via.split("\\/")[0].trim().replace(/\\u([0-9a-f]{4})/g, (_, x) => String.fromCharCode(parseInt(x, 16)))
        });
      }).filter(Boolean)
    };
  })
};

// ---------- Acuité (site spécialisé optique) ----------
const ACD = { "BTS OL": 163, "BAC PRO Optique": 158, "CAP Optique": 164, "Licence Optique": 175 }, ACC = { CDI: [152], CDD: [401], Alternance: [154, 155], Stage: [156], Indépendant: [153] };
const acuite = {
  id: "acuite", nom: "Acuité (spécial optique)",
  utile: q => (q.quoi ? /optic|optiq|lunet|optom|contactolog|visagis/.test(norm(q.quoi)) : q.diplome?.groupe === "Optique" && q.diplome.id !== "Audioprothésiste") && (!q.contrats.length || q.contrats.some(c => ACC[c])),
  cherche(q, cur) {
    const cs = q.contrats.length ? q.contrats.flatMap(c => ACC[c] || []) : [""];
    const dip = q.diplome && ACD[q.diplome.id];
    return multi(cs, cur, async (c, page) => {
      const offres = []; let p = page, total = 0, plus = true;
      // le site ne filtre pas par rayon : on lit plusieurs pages d'un coup puis on trie par département
      for (; p < page + (q.lieu ? 12 : 3) && plus; p++) {
        const u = new URLSearchParams({ page: p, sort: "date" }); if (c) u.set("contract", c); if (dip && q.contrats.includes("Alternance")) u.set("diplome", dip);
        const h = (await http("https://www.acuite.fr/emploi/recherche?" + u)).replace(/<svg[\s\S]*?<\/svg>/g, "");
        total ||= +(h.match(/ac-job-search-total"><b>(\d+)/) || [])[1] || 0; // affiché seulement en page 1
        const bl = h.split(/<a href="(?=https:\/\/www\.acuite\.fr\/emploi\/[^"\/]+"\s+data-content-id)/).slice(1);
        plus = bl.length >= 15;
        for (const b of bl) {
          const url = b.slice(0, b.indexOf('"')), lieux = [...b.matchAll(/texte-body__tres-petit text-greyDark">([\s\S]*?)<\/span>/g)].map(m => ligne(m[1]));
          const ens = url.match(/-hf-(.+?)(?:-a\d+)?$/), lieu = lieux.find(l => /\(\w+\)$/.test(l)) || "";
          offres.push(offre({
            id: "ac" + (b.match(/data-content-id="(\d+)"/) || [])[1], titre: (b.match(/titres__titre-h5[^>]*>([\s\S]*?)<\/p>/) || [])[1], ent: ens && !/^(a?\d+|non-concerne.*)$/.test(ens[1]) ? ens[1].replace(/-\d+$/, "").replace(/-/g, " ").replace(/^./, x => x.toUpperCase()) : "", zone: lieu, dep: U.depDe(lieu),
            contrat: { 152: "CDI", 401: "CDD", 154: "Alternance", 155: "Alternance", 156: "Stage", 153: "Indépendant" }[c] || contratDe(ligne((b.match(/texte-body__petit py-1[^>]*>([\s\S]*?)<\/p>/) || [])[1])),
            salaire: lieux.find(l => /€/.test(l)) || "", date: dateFr(ligne((b.match(/Publié le [^<]*/) || [])[0])), desc: "", url, source: "Acuité", diplomes: dip && q.contrats.includes("Alternance") ? [q.diplome.nom] : []
          }));
        }
      }
      return { offres, total: q.lieu ? 0 : total, plus };
    });
  }
};
// Acuité avance de plusieurs pages à la fois
acuite.cherche = (f => async (q, cur) => { const pas = q.lieu ? 12 : 3; const r = await f(q, cur); if (r.suite) r.suite = r.suite.map(p => p ? p + pas - 1 : 0); return r; })(acuite.cherche);

// ---------- iQuesta (stages, alternance, premier emploi) ----------
const IQR = { 84: 3, 27: 5, 53: 6, 24: 7, 94: 8, 44: 1, 32: 12, 11: 10, 28: 4, 75: 2, 76: 11, 52: 13, 93: 14, "01": 9, "02": 9, "03": 9, "04": 9, "06": 9 };
const iquesta = {
  id: "iquesta", nom: "iQuesta (stages et alternance)",
  utile: q => !q.contrats.length || q.contrats.some(c => ["Alternance", "Stage", "CDI", "CDD"].includes(c)),
  cherche(q, cur) {
    const termes = q.quoi ? [masc(q.quoi)] : q.diplome ? q.diplome.termes : [""], reg = q.lieu && IQR[U.parDep.get(q.lieu.dep || q.lieu.code)?.region];
    return multi(termes, cur, async (t, page) => {
      const p = new URLSearchParams(); if (t) p.set("term", t); if (reg) p.set("regions", reg); if (page > 1) p.set("page", page);
      const h = await http("https://www.iquesta.com/Offres-Stage-Emploi-Alternance.html?" + p);
      return {
        plus: h.includes(`page=${page + 1}`), offres: h.split('offer-summary" data-offer-id="').slice(1).map(b => {
          const bad = [...b.matchAll(/<span class="badge[^>]*>([\s\S]*?)<\/span>\s*<\/span>/g)].map(m => ligne(m[1])), a = b.match(/<h2[^>]*>\s*<a[^>]*href="([^"?]*)[^>]*>([\s\S]*?)<\/a>/);
          if (!a) return null; const dep = bad.map(U.depDe).find(Boolean);
          return offre({ id: "iq" + b.slice(0, b.indexOf('"')), titre: a[2], ent: ligne((b.match(/<h3[^>]*>([\s\S]*?)<\/h3>/) || [])[1]), zone: dep ? U.parDep.get(dep).nom + ` (${dep})` : "", dep, contrat: contratDe(bad[0]), desc: bad.slice(1).join(" · "), date: null, url: a[1], source: "iQuesta" });
        }).filter(o => o && o.url.startsWith("https://www.iquesta.com/"))
      };
    });
  }
};

// ---------- Aides pour les sites qui filtrent par région ----------
const regionDe = (q, t) => q.lieu && (t[U.parDep.get(q.lieu.dep || q.lieu.code)?.region] || t.dom);
const depNom = q => q.lieu && U.parDep.get(q.lieu.dep || q.lieu.code)?.nom;
const slug = s => norm(s).replace(/ /g, "-");

// ---------- Choisir le service public (État, mairies, hôpitaux) ----------
const CSPR = { 84: 198, 27: 200, 53: 201, 24: 202, 94: 204, 44: 196, 32: 213, 11: 208, 28: 199, 75: 197, 76: 209, 52: 214, 93: 217, dom: 205 };
const servicepublic = {
  id: "servicepublic", nom: "Choisir le service public",
  utile: q => !q.contrats.length || q.contrats.some(c => ["CDI", "CDD", "Alternance", "Stage"].includes(c)),
  cherche(q, cur) {
    const vs = variantes({ ...q, lieu: null }, 5), reg = regionDe(q, CSPR);
    return multi(vs, cur, async (v, page) => {
      const w = (v.t + " " + (v.m === "alternance" ? "apprenti" : v.m)).trim();
      const h = await http("https://choisirleservicepublic.gouv.fr/nos-offres/filtres/" + (w ? `mot-cles/${encodeURIComponent(w)}/` : "") + (reg ? `localisation/${reg}/` : "") + (page > 1 ? `page/${page}/` : ""));
      return {
        plus: h.includes(`/page/${page + 1}/`), offres: h.split('<h3 class="fr-card__title">').slice(1).map(b => {
          const a = b.match(/<a\s+href="([^"]+)"[^>]*>([\s\S]*?)<\/a>/); if (!a) return null;
          const lieu = ligne((b.match(/Localisation : <\/span>([\s\S]*?)<\/li>/) || [])[1]), dep = U.depDe(lieu), titre = ligne(a[2]);
          // la commune n'est donnée que dans le titre : "... - Commune de Valderoure"
          const com = (titre.match(/(?:commune|mairie|ville|ccas) (?:de |d['’]|du |des )(.+)$/i) || [])[1], v = com && dep && (U.trouveVille(com, dep) || U.trouveVille(com.split(" - ")[0], dep));
          return offre({
            id: "sp" + (a[1].match(/reference-([^/]+)/) || [, slug(titre)])[1], titre: titre.replace(/ - (commune|mairie|ville) (de|d['’]|du|des) ?.*$/i, "") || titre, ent: com ? "Commune de " + com : ligne((b.match(/Employeur : <\/span>([\s\S]*?)<\/li>/) || [])[1]),
            ville: v ? v.nom : "", zone: v ? "" : lieu, dep, desc: ligne((b.match(/<p\s+class="fr-tag[^>]*>([\s\S]*?)<\/p>/) || [])[1]), date: dateFr(ligne((b.match(/En ligne depuis[^<]*/) || [])[0]).replace(/.*depuis le /, "")), contrat: /apprenti/i.test(titre) ? "Alternance" : "", url: a[1], source: "Service public"
          });
        }).filter(o => o && o.url.startsWith("https://choisirleservicepublic.gouv.fr/"))
      };
    });
  }
};

// ---------- Randstad (intérim, CDD, CDI) ----------
const randstad = {
  id: "randstad", nom: "Randstad",
  utile: q => !q.contrats.length || q.contrats.some(c => ["CDI", "CDD", "Intérim", "Alternance"].includes(c)),
  cherche(q, cur) {
    const dep = depNom(q);
    return multi(variantes({ ...q, lieu: null, contrats: [] }, 5), cur, async (v, page) => {
      const h = await http("https://www.randstad.fr/emploi/" + (v.t ? `q-${slug(v.t)}/` : "") + (dep ? slug(dep) + "/" : "") + (page > 1 ? `page-${page}/` : ""));
      const i = h.indexOf('"impressions":['), l = i < 0 ? [] : tableau(h, i + 14), ex = [...h.matchAll(/cards__description">([\s\S]*?)<\/div>/g)].map(m => ligne(m[1]).replace(/^descriptif du poste/i, "")), total = +(h.match(/"search_result_amount":(\d+)/) || [])[1] || 0;
      return {
        total, plus: l.length > 0 && page * 30 < total, offres: l.map((x, k) => offre({
          id: "ra" + x.job_id, titre: x.job_title === x.job_title.toUpperCase() ? x.job_title[0] + x.job_title.slice(1).toLowerCase().replace("(h/f)", "(H/F)").replace(/ h\/f\b/, " H/F") : x.job_title, ent: "Randstad", ville: x.city, dep: depDuCP(x.zip_code), desc: ex.length === l.length ? ex[k] : "", contrat: contratDe(x.employment_type), date: x.launch_date,
          salaire: x.minimum_salary > 5000 ? `${Math.round(x.minimum_salary)}${x.maximum_salary > x.minimum_salary ? " à " + Math.round(x.maximum_salary) : ""} € par an` : "", url: "https://www.randstad.fr" + x.url, source: "Randstad"
        }))
      };
    });
  }
};
const depDuCP = cp => !/^\d{5}$/.test(cp || "") ? "" : /^9[78]/.test(cp) ? cp.slice(0, 3) : /^20/.test(cp) ? (cp < "20200" ? "2A" : "2B") : cp.slice(0, 2);

// ---------- Stage.fr (stages et alternance) ----------
const stagefr = {
  id: "stagefr", nom: "Stage.fr (stages et alternance)",
  utile: q => !q.contrats.length || q.contrats.includes("Alternance") || q.contrats.includes("Stage"),
  cherche(q, cur) {
    const types = ["Alternance", "Stage"].filter(c => !q.contrats.length || q.contrats.includes(c));
    const vs = variantes({ ...q, contrats: [] }, 6).flatMap(v => types.map(c => ({ ...v, c })));
    return multi(vs, cur, async (v, page) => {
      const p = new URLSearchParams({ type: v.c.toLowerCase() }); if (v.t) p.set("q", v.t); if (v.l) p.set("l", v.l.nom); if (page > 1) p.set("page", page);
      const h = await http("https://www.stage.fr/jobs/?" + p), bl = h.split('<article class="job-card').slice(1);
      return {
        plus: bl.length >= 20, offres: bl.map(b => {
          const a = b.match(/job-card__title"><a href="(\/job\/(\d+)\/[^"]*)">([\s\S]*?)<\/a>/); if (!a) return null;
          const m = ligne((b.match(/job-card__meta">([\s\S]*?)<\/p>/) || [])[1]).split(" · ");
          return offre({ id: "st" + a[2], titre: a[3], ent: m[0] || "", ville: m[1] || "", contrat: contratDe(ligne((b.match(/class="badges">([\s\S]*?)<\/div>/) || [])[1])) || v.c, desc: "", date: null, url: "https://www.stage.fr" + a[1], source: "Stage.fr" });
        }).filter(Boolean)
      };
    });
  }
};

// ---------- L'Hôtellerie Restauration ----------
const lhotellerie = {
  id: "lhotellerie", nom: "L'Hôtellerie Restauration",
  utile: q => (!q.quoi && !q.diplome) || (q.quoi ? q.rome : q.diplome.rome).some(c => /^G1[4-8]|D110[1-4]/.test(c)),
  cherche(q, cur) {
    // le site classe par région seulement : on lit plusieurs pages d'un coup, le tri par ville se fait ensuite
    const chemins = q.lieu ? [regionDe(q, LHR)] : Object.values(LHR), pas = q.lieu ? 5 : 1;
    return multi(chemins, cur, async (c, lot) => {
      const pages = await Promise.all(Array.from({ length: pas }, (_, i) => (lot - 1) * pas + i + 1).map(p => http(`https://www.lhotellerie-restauration.fr/emploi/${c}${p > 1 ? "?page=" + p : ""}`)));
      const lots = pages.map(h => h.split(/<a id="(?=\d{5,}")/).slice(1)), bl = lots.flat();
      return {
        plus: lots.at(-1).length >= 20, offres: bl.map(b => {
          const m = ligne((b.match(/bi-geo-alt[^>]*><\/i>([\s\S]*?)<\/div>/) || [])[1]).match(/^(\w{2,3}) - (.+)/); if (!m) return null;
          const desc = texte((b.match(/<p class="d-none[^>]*>([\s\S]*?)<\/p>/) || [])[1]), date = (ligne(b).match(/\d{2}\/\d{2}\/20\d{2}/) || [])[0];
          return offre({ id: "lh" + b.slice(0, b.indexOf('"')), titre: (b.match(/class="title[^>]*>([\s\S]*?)<\/span>/) || [])[1], ent: ligne((b.match(/fs-7 fw-normal">([\s\S]*?)<\/span>/) || [])[1]), ville: m[2].replace(/ \d+$/, ""), dep: m[1], desc, contrat: contratDe((desc.match(/\b(CDI|CDD|apprentissage|alternance|stage|saisonnier|extra)\b/i) || [""])[0].replace(/extra/i, "CDD")), date: date ? dateFr(date) : null, url: "https://www.lhotellerie-restauration.fr" + decode((b.match(/href="([^"]+)"/) || [])[1]), source: "L'Hôtellerie Restauration" });
        }).filter(o => o && o.titre)
      };
    });
  }
};
const LHR = { 84: "auvergne-rhone-alpes", 27: "bourgogne-franche-comte", 53: "bretagne", 24: "centre-val-de-loire", 94: "corse", 44: "grand-est", 32: "hauts-de-france", 11: "ile-de-france", 28: "normandie", 75: "nouvelle-aquitaine", 76: "occitanie", dom: "outre-mer", 52: "pays-de-la-loire", 93: "provence-alpes-cote-d-azur" };

// ========== Sources avec clé gratuite ==========
let jeton = null;
const ftapi = {
  id: "ftapi", nom: "France Travail (API officielle)", cles: ["ft_id", "ft_secret"],
  async cherche(q, cur, k) {
    if (!jeton || jeton.fin < Date.now() || jeton.k !== k.ft_id) {
      const r = await fetch("https://entreprise.francetravail.fr/connexion/oauth2/access_token?realm=%2Fpartenaire", { method: "POST", signal: AbortSignal.timeout(15000), body: new URLSearchParams({ grant_type: "client_credentials", client_id: k.ft_id, client_secret: k.ft_secret, scope: "api_offresdemploiv2 o2dsoffre" }) });
      if (!r.ok) throw new Error("clé refusée"); const j = await r.json(); jeton = { v: j.access_token, fin: Date.now() + (j.expires_in - 60) * 1000, k: k.ft_id };
    }
    const o = cur || 0, p = new URLSearchParams({ range: `${o}-${o + 149}`, sort: q.tri === "date" ? 1 : 0 });
    if (q.quoi) p.set("motsCles", q.quoi.split(/\s+/).join(",")); else if (q.diplome) p.set("codeROME", q.diplome.rome.slice(0, 200).join(","));
    if (q.lieu?.type === "dep" || q.lieu?.insee === "75056") p.set("departement", q.lieu.code || "75");
    else if (q.lieu) { p.set("commune", { 69123: "69381", 13055: "13201" }[q.lieu.insee] || q.lieu.insee); p.set("distance", q.rayon); }
    if (q.contrats.length === 1 && q.contrats[0] === "Alternance") p.set("natureContrat", "E2,FS");
    else { const t = q.contrats.map(c => FTC[c]); if (t.length && t.every(Boolean)) p.set("typeContrat", t.join(",")); }
    if (q.jours) p.set("publieeDepuis", q.jours);
    const r = await fetch("https://api.francetravail.io/partenaire/offresdemploi/v2/offres/search?" + p, { headers: { authorization: "Bearer " + jeton.v }, signal: AbortSignal.timeout(20000) });
    if (r.status === 204) return { offres: [], suite: null, total: 0 }; if (!r.ok) throw new Error("HTTP " + r.status);
    const total = +((r.headers.get("content-range") || "").split("/")[1] || 0), j = await r.json();
    return {
      total, suite: o + 150 < total && o + 150 <= 3000 ? o + 150 : null, offres: (j.resultats || []).map(x => {
        const m = (x.lieuTravail?.libelle || "").match(/^(\w{2,3}) - (.+)/);
        return offre({ id: "ft" + x.id, ref: x.id, titre: x.intitule, ent: x.entreprise?.nom || "", ville: m ? m[2] : x.lieuTravail?.libelle, dep: m?.[1], lat: x.lieuTravail?.latitude ?? null, lon: x.lieuTravail?.longitude ?? null, desc: x.description, date: x.dateCreation, contrat: x.alternance ? "Alternance" : contratDe(x.typeContrat), temps: x.dureeTravailLibelleConverti, salaire: x.salaire?.libelle || "", diplomes: (x.formations || []).map(f => [f.niveauLibelle, f.domaineLibelle].filter(Boolean).join(" ")), url: `${FT}/offres/recherche/detail/${x.id}`, source: "France Travail" });
      })
    };
  }
};
const lba = {
  id: "lba", nom: "La bonne alternance", cles: ["lba"], utile: q => veut(q, "Alternance") && !!(q.quoi ? q.rome.length : true),
  async cherche(q, cur, k) {
    const p = new URLSearchParams(), codes = q.quoi ? q.rome : q.diplome?.rome || [];
    if (codes.length) p.set("romes", codes.slice(0, 20).join(","));
    if (q.lieu?.lat != null) { p.set("latitude", q.lieu.lat); p.set("longitude", q.lieu.lon); p.set("radius", Math.max(q.rayon, 5)); } else if (q.lieu) p.set("departements", q.lieu.code);
    const j = await http("https://api.apprentissage.beta.gouv.fr/api/job/v1/search?" + p, { json: 1, headers: { authorization: "Bearer " + k.lba } });
    return {
      suite: null, total: (j.jobs || []).length, offres: (j.jobs || []).map((x, i) => {
        const g = x.workplace?.location?.geopoint?.coordinates || [], ad = x.workplace?.location?.address || "", dp = x.offer?.target_diploma;
        return offre({ id: "lb" + (x.identifier?.id || i), titre: x.offer?.title, ent: x.workplace?.name || x.workplace?.brand || "", ville: (ad.match(/\d{5} ([^,]+)/) || [])[1] || ad, lon: g[0] ?? null, lat: g[1] ?? null, desc: texte(x.offer?.description), date: x.offer?.publication?.creation, contrat: "Alternance", diplomes: dp ? [dp.label || "Niveau " + dp.european] : [], url: x.apply?.url, source: "La bonne alternance", via: x.identifier?.partner_label });
      })
    };
  }
};
const adzuna = {
  id: "adzuna", nom: "Adzuna", cles: ["adzuna_id", "adzuna_key"],
  cherche: (q, cur, k) => multi(variantes(q, 4), cur, async (v, page) => {
    const p = new URLSearchParams({ app_id: k.adzuna_id, app_key: k.adzuna_key, results_per_page: 50, what: (v.t + " " + v.m).trim() });
    if (v.l) { p.set("where", v.l.nom); if (v.l.type !== "dep") p.set("distance", Math.max(q.rayon, 5)); } if (q.jours) p.set("max_days_old", q.jours); if (q.tri === "date") p.set("sort_by", "date");
    const j = await http(`https://api.adzuna.com/v1/api/jobs/fr/search/${page}?` + p, { json: 1 });
    return { total: j.count, plus: page * 50 < j.count && j.results.length > 0, offres: j.results.map(x => offre({ id: "az" + x.id, titre: x.title, ent: x.company?.display_name || "", ville: (x.location?.display_name || "").split(",")[0], lat: x.latitude ?? null, lon: x.longitude ?? null, desc: texte(x.description), date: x.created, contrat: v.m ? contratDe(v.m) : contratDe(x.contract_type), temps: x.contract_time, salaire: x.salary_min && x.salary_is_predicted !== "1" ? Math.round(x.salary_min) + " € par an" : "", url: x.redirect_url, source: "Adzuna" })) };
  })
};
const jooble = {
  id: "jooble", nom: "Jooble", cles: ["jooble"],
  cherche: (q, cur, k) => multi(variantes(q, 4), cur, async (v, page) => {
    const j = await http("https://fr.jooble.org/api/" + encodeURIComponent(k.jooble), { json: 1, method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ keywords: (v.t + " " + v.m).trim(), location: lieuTxt(v.l), radius: String(q.rayon), page: String(page) }) });
    return { total: j.totalCount, plus: (j.jobs || []).length >= 15, offres: (j.jobs || []).map(x => offre({ id: "jo" + x.id, titre: x.title, ent: x.company || "", ville: (x.location || "").split(",")[0], desc: texte(x.snippet), date: x.updated, contrat: contratDe(x.type || "", v.m), salaire: x.salary || "", url: x.link, source: "Jooble", via: x.source })) };
  })
};
const jsearch = {
  id: "jsearch", nom: "LinkedIn, Indeed… (JSearch)", cles: ["jsearch"],
  cherche: (q, cur, k) => multi(variantes({ ...q, rayon: Math.min(q.rayon, 25), diplome: q.diplome && { ...q.diplome, termes: q.diplome.termes.slice(0, 1) } }, 2), cur, async (v, page) => {
    const p = new URLSearchParams({ query: `${(v.t || "emploi") + " " + v.m} ${v.l ? "à " + v.l.nom : ""}`.trim(), page, num_pages: 1, country: "fr", language: "fr", date_posted: !q.jours ? "all" : q.jours <= 1 ? "today" : q.jours <= 3 ? "3days" : q.jours <= 7 ? "week" : "month" });
    const j = await http("https://jsearch.p.rapidapi.com/search?" + p, { json: 1, headers: { "x-rapidapi-key": k.jsearch, "x-rapidapi-host": "jsearch.p.rapidapi.com" } }), d = j.data || [];
    return { plus: d.length >= 10, offres: d.map(x => offre({ id: "js" + x.job_id, titre: x.job_title, ent: x.employer_name || "", ville: x.job_city || "", lat: x.job_latitude ?? null, lon: x.job_longitude ?? null, desc: x.job_description, date: x.job_posted_at_datetime_utc, contrat: contratDe(v.m) || (x.job_employment_type || "").replace(/^(FULLTIME|PARTTIME)$/, "") && contratDe(x.job_employment_type), temps: x.job_employment_type, teletravail: x.job_is_remote, url: x.job_apply_link, source: x.job_publisher || "Google Jobs" })) };
  })
};

const outils = { U, http, offre, contratDe, dateFr, multi, variantes, slug, depNom, regionDe, depDuCP, tableau };
const plus = [...require("./sources-plus")(outils), ...require("./sources-35")(outils)];
module.exports = { sources: [francetravail, ...plus, meteojob, talent, jobijoba, acuite, servicepublic, randstad, lhotellerie, stagefr, iquesta, ftapi, lba, adzuna, jooble, jsearch], detailFT, ftPage };
