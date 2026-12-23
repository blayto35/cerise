// Version en ligne (sans serveur) : répond aux appels /api/ en cherchant dans les offres déjà ramassées.
{
const vrai = window.fetch.bind(window), memo = new Map();
const json = u => { if (!memo.has(u)) memo.set(u, vrai(u).then(r => { if (!r.ok) throw new Error(u); return r.json(); }).catch(e => { memo.delete(u); throw e; })); return memo.get(u); };
const pret = (async () => {
  const [x, ...d] = await Promise.all([json("index.json?t=" + Math.floor(Date.now() / 6e5)), ...["communes", "departements", "rome"].map(f => json(`data/${f}.json`))]);
  const U = creerUtil(f => d[["communes.json", "departements.json", "rome.json"].indexOf(f)]);
  window.CERISE.date = x.date; window.CERISE.total = x.total;
  return { x, U, M: creerMoteur(U, x.diplomes) };
})();
window.CERISE = { enligne: true };

async function recherche(b) {
  const { x, M } = await pret, q = M.requete(b), v = "?v=" + Date.parse(x.date), codes = q.quoi ? q.rome : q.diplome ? q.diplome.rome : [];
  let lots = q.lieu ? [...q.deps].filter(d => x.deps.includes(d)).map(d => "d/" + d) : codes.length ? codes.filter(c => x.codes.includes(c)).map(c => "r/" + c) : x.deps.map(d => "d/" + d);
  const debut = b.suites?.[x.sources[0].id]?.i || 0, pas = q.lieu || codes.length ? 99 : 8, pris = lots.slice(debut, debut + pas);
  const listes = await Promise.all(pris.map(f => json(f + ".json" + v))), par = Object.fromEntries(x.sources.map(s => [s.id, []])), vus = new Set();
  for (const o of listes.flat()) {
    if (vus.has(o.id)) continue; vus.add(o.id);
    const c = { ...o, desc: o.desc || "" }; if (M.garde(q, c)) par[o.sid].push(c);
  }
  const suite = debut + pas < lots.length ? { i: debut + pas } : null;
  return [{ debut: x.sources.map(s => s.id), compris: { quoi: q.quoi, diplome: q.diplome?.id || "", contrats: q.contrats } }, ...x.sources.map((s, i) => ({ source: s.id, offres: par[s.id], suite: i ? null : suite, total: 0 }))].map(l => JSON.stringify(l)).join("\n") + "\n";
}
window.fetch = async (u, o) => {
  if (typeof u !== "string" || !u.startsWith("/api/")) return vrai(u, o);
  const { x, U } = await pret, p = new URL(u, location.origin), g = k => p.searchParams.get(k) || "", rep = r => new Response(JSON.stringify(r));
  if (p.pathname === "/api/infos") return rep({ diplomes: x.diplomes, sources: x.sources.map(s => ({ ...s, active: true, cles: [] })), cles: [] });
  if (p.pathname === "/api/lieux") return rep(U.chercheLieux(g("q").slice(0, 60)));
  if (p.pathname === "/api/ici") return rep(U.plusProche(+g("lat"), +g("lon")));
  if (p.pathname === "/api/metiers") return rep(U.suggereMetiers(g("q").slice(0, 60)));
  if (p.pathname === "/api/recherche") return new Response(await recherche(JSON.parse(o.body)));
  return rep(null);
};
}
