// Rana : moteur de recherche d'emploi personnel. Lancement : node server.js
const http = require("http"), fs = require("fs"), path = require("path"), { exec } = require("child_process");
const U = require("./lib/util"), DIPLOMES = require("./lib/diplomes"), { sources, detailFT } = require("./lib/sources"), { requete, garde } = require("./lib/moteur")(U, DIPLOMES, require("./lib/ecoles"));
const PORT = +process.env.PORT || 4321, URL_SITE = `http://localhost:${PORT}`, CONF = path.join(__dirname, "config.json");
const CLES = [...new Set(sources.flatMap(s => s.cles || []))];
const conf = () => { try { return JSON.parse(fs.readFileSync(CONF, "utf8")); } catch { return {}; } };
const active = (s, k) => !s.cles || s.cles.every(c => k[c]);
const CIBLEES = new Set(["francetravail", "ftapi", "acuite", "lba", "lhotellerie", "mistertemp", "interaction", "startpeople", "synergie", "actual", "leclerc", "locaux35", "directemploi", "temporis", "samsic", "lip", "interimnation", "michaelpage", "studentjob", "admr", "bretons"]); // une page sans résultat n'y signifie pas la fin
const TYPES = { ".html": "text/html", ".css": "text/css", ".js": "text/javascript", ".svg": "image/svg+xml", ".json": "application/json", ".ttf": "font/ttf" };
const ouvre = () => { if (!process.env.SANS_NAVIGATEUR) exec(process.platform === "win32" ? `start "" "${URL_SITE}"` : `open "${URL_SITE}" || xdg-open "${URL_SITE}"`); };

const corps = req => new Promise((ok, ko) => { let d = ""; req.on("data", c => { d += c; if (d.length > 2e5) { ko(new Error("trop gros")); req.destroy(); } }); req.on("end", () => { try { ok(JSON.parse(d || "{}")); } catch (e) { ko(e); } }); });

const serveur = http.createServer(async (req, res) => {
  const json = (o, c = 200) => { res.writeHead(c, { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" }); res.end(JSON.stringify(o)); };
  try {
    // Le site n'est utilisable que depuis cet ordinateur
    if (!/^(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.host || "")) return json({ erreur: "accès refusé" }, 403);
    if (req.method === "POST" && req.headers.origin && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(req.headers.origin)) return json({ erreur: "accès refusé" }, 403);
    const u = new URL(req.url, URL_SITE), p = u.pathname, g = k => u.searchParams.get(k) || "";
    if (p === "/api/infos") { const k = conf(); return json({ diplomes: DIPLOMES.map(({ id, groupe, nom, complet, termes, type, sigle, famille }) => ({ id, groupe, nom, complet, termes, type, sigle, famille })), sources: sources.map(s => ({ id: s.id, nom: s.nom, active: active(s, k), cles: s.cles || [] })), cles: CLES.filter(c => k[c]) }); }
    if (p === "/api/lieux") return json(U.chercheLieux(g("q").slice(0, 60)));
    if (p === "/api/ici") { const a = +g("lat"), b = +g("lon"); return json(Number.isFinite(a) && Number.isFinite(b) ? U.plusProche(a, b) : null); }
    if (p === "/api/metiers") return json(U.suggereMetiers(g("q").slice(0, 60)));
    if (p === "/api/detail") return json(await detailFT(g("id")));
    if (p === "/api/cles" && req.method === "POST") {
      const b = await corps(req), k = conf();
      for (const c of CLES) if (typeof b[c] === "string") { const v = b[c].trim(); if (v) k[c] = v.slice(0, 300); else if (b.effacer) delete k[c]; }
      fs.writeFileSync(CONF, JSON.stringify(k, null, 2)); return json({ ok: true });
    }
    if (p === "/api/recherche" && req.method === "POST") {
      const b = await corps(req), q = requete(b), k = conf(), suites = b.suites;
      res.writeHead(200, { "content-type": "application/x-ndjson; charset=utf-8", "cache-control": "no-store", "x-accel-buffering": "no" });
      const ecrit = o => res.writableEnded || res.write(JSON.stringify(o) + "\n");
      const liste = sources.filter(s => active(s, k) && (suites ? suites[s.id] : !s.utile || s.utile(q)));
      ecrit({ debut: liste.map(s => s.id), compris: { quoi: q.quoi, diplome: q.diplome?.id || "", contrats: q.contrats } });
      await Promise.all(liste.map(async s => {
        try { const r = await s.cherche(q, suites?.[s.id] || null, k); const offres = r.offres.filter(o => garde(q, o)); if (!offres.length && !CIBLEES.has(s.id)) r.suite = null; ecrit({ source: s.id, offres, suite: r.suite, total: r.total || 0 }); }
        catch (e) { console.log(`[${s.nom}] ${e.message}`); ecrit({ source: s.id, erreur: /timeout|abort/i.test(e.name + e.message) ? "trop lent à répondre" : e.message.slice(0, 80), offres: [], suite: null }); }
      }));
      return res.end();
    }
    const f = path.join(__dirname, "public", path.normalize(p === "/" ? "/index.html" : decodeURIComponent(p)));
    if (!f.startsWith(path.join(__dirname, "public") + path.sep) || !fs.existsSync(f) || !fs.statSync(f).isFile()) return json({ erreur: "introuvable" }, 404);
    res.writeHead(200, { "content-type": (TYPES[path.extname(f)] || "application/octet-stream") + "; charset=utf-8", "cache-control": "no-cache" });
    fs.createReadStream(f).pipe(res);
  } catch (e) { console.log(e.message); res.headersSent ? res.end() : json({ erreur: e.message }, 500); }
});
serveur.on("error", e => { if (e.code === "EADDRINUSE") { console.log("Le site est déjà lancé, je l'ouvre."); ouvre(); setTimeout(() => process.exit(), 1500); } else throw e; });
serveur.listen(PORT, "127.0.0.1", () => { console.log(`\n  Rana est prêt : ${URL_SITE}\n  Laisse cette fenêtre ouverte pendant que tu utilises le site.\n`); ouvre(); });
