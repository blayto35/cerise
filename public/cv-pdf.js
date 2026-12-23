// Met en page un CV puis le dessine en SVG (aperçu) ou en PDF. Aperçu et PDF viennent des mêmes instructions : ils sont identiques.
{
const L = 595.28, H = 841.89, ENCRE = "#1f2330", DOUX = "#596072", TRAIT = "#d9dce4";
const FICHIERS = { r: "Figtree-400", b: "Figtree-600", s: "SourceSerif4-400", g: "SourceSerif4-600", d: "BricolageGrotesque-700" };
const F = {};

/* ---------- Polices ---------- */
function lirePolice(buf) {
  const v = new DataView(buf), t = {};
  for (let i = 0, n = v.getUint16(4); i < n; i++) { const o = 12 + i * 16; t[String.fromCharCode(...new Uint8Array(buf, o, 4))] = v.getUint32(o + 8); }
  const u = v.getUint16(t.head + 18), nh = v.getUint16(t.hhea + 34), carte = new Map(), k = 1000 / u;
  for (let i = 0, n = v.getUint16(t.cmap + 2); i < n; i++) {
    const o = t.cmap + v.getUint32(t.cmap + 8 + i * 8); if (v.getUint16(o) !== 4) continue;
    const s2 = v.getUint16(o + 6), fin = o + 14, deb = fin + s2 + 2, del = deb + s2, ro = del + s2;
    for (let j = 0; j < s2; j += 2) {
      const a = v.getUint16(deb + j), b = v.getUint16(fin + j), d = v.getUint16(del + j), r = v.getUint16(ro + j);
      for (let c = a; c <= b && c < 0xffff; c++) { let g = r ? v.getUint16(ro + j + r + (c - a) * 2) : c; if (g || !r) g = (g + d) & 0xffff; if (g) carte.set(c, g); }
    }
    break;
  }
  const l = g => v.getUint16(t.hmtx + Math.min(g, nh - 1) * 4) * k;
  return { buf, carte, l, bbox: [36, 38, 40, 42].map(o => Math.round(v.getInt16(t.head + o) * k)), haut: Math.round(v.getInt16(t.hhea + 4) * k), bas: Math.round(v.getInt16(t.hhea + 6) * k) };
}
let pretes;
const charger = () => pretes ||= Promise.all(Object.entries(FICHIERS).map(async ([k, f]) => {
  const r = await fetch(`polices/${f}.ttf`); if (!r.ok) throw new Error("police " + f);
  const b = await r.arrayBuffer(); F[k] = lirePolice(b); F[k].nom = f; document.fonts.add(await new FontFace("cv-" + k, b).load());
})).catch(e => { pretes = null; throw e; });
// Ne garde que ce que la police sait écrire (ni émojis, ni signes invisibles)
const net = (s, f = "r") => [...String(s ?? "").normalize("NFC").replace(/[\s\u00a0\u202f]+/g, " ")].filter(c => F[f].carte.has(c.codePointAt(0))).join("");
const manque = s => [...String(s ?? "").normalize("NFC").replace(/\s+/g, "")].some(c => !F.r.carte.has(c.codePointAt(0)) && !/[\u200b-\u200f\ufe0f]/.test(c));
const larg = (s, f, t) => { let n = 0; for (const c of s) n += F[f].l(F[f].carte.get(c.codePointAt(0)) || 0); return n * t / 1000; };
function lignes(s, f, t, w) {
  const out = []; let l = "";
  const mots = []; // la ponctuation double et les guillemets ne passent jamais seuls à la ligne
  for (const m of net(s, f).trim().split(" ")) if (mots.length && (/^[:;!?»]/.test(m) || /«$/.test(mots.at(-1)))) mots[mots.length - 1] += " " + m; else mots.push(m);
  for (let m of mots) {
    while (larg(m, f, t) > w && m.length > 1) { // mot plus large que la colonne (adresse mail…) : on le coupe
      if (l) { out.push(l); l = ""; }
      let n = m.length - 1; while (n > 1 && larg(m.slice(0, n), f, t) > w) n--;
      const j = m.slice(0, n).search(/[@._/-][^@._/-]*$/); if (j > 2) n = j; out.push(m.slice(0, n)); m = m.slice(n);
    }
    const e = l ? l + " " + m : m; if (l && larg(e, f, t) > w) { out.push(l); l = m; } else l = e;
  }
  if (l) out.push(l); return out;
}
const melange = (c, p) => "#" + [1, 3, 5].map(i => Math.round(255 - (255 - parseInt(c.slice(i, i + 2), 16)) * p).toString(16).padStart(2, "0")).join("");

/* ---------- Outils de mise en page (points, origine en haut à gauche) ---------- */
class Feuille {
  constructor(e) { this.e = e; this.pages = [[]]; this.flou = false; }
  op(p, o) { while (this.pages.length <= p) this.pages.push([]); if (this.flou) o.o = 1; this.pages[p].push(o); }
  col(x, w, y = 48) { return { p: 0, x, w, y, haut: 48, bas: H - 40 }; }
  place(c, h) { if (c.y + h > c.bas) { c.p++; c.y = c.haut; } }
  t(p, x, y, s, f, t, c) { if (s) this.op(p, { k: "t", x, y, s, f, t, c }); }
  r(p, x, y, w, h, c, r = 0, trait = 0) { this.op(p, { k: "r", x, y, w, h, c, r, trait }); }
  // Paragraphe : st = [police, taille, couleur, interligne], al = "c" pour centrer
  para(c, s, [f, t, coul, il = 1.42], al, dx = 0) {
    t *= this.e; for (const l of lignes(s, f, t, c.w - dx)) { this.place(c, t * il); this.t(c.p, c.x + dx + (al === "c" ? (c.w - dx - larg(l, f, t)) / 2 : 0), c.y + t * (il / 2 + .34), l, f, t, coul); c.y += t * il; }
  }
  vide(c, h) { c.y += h * this.e; }
}

function entree(D, c, x, s) { // expérience ou formation ; s = { t: police titre, n: police texte, date: "ligne" | "droite", a: accent }
  const e = D.e; D.place(c, 34 * e);
  const w = c.w; if (s.date === "droite" && x.dates) { const d = net(x.dates, s.n), l = larg(d, s.n, 9.2 * e); D.t(c.p, c.x + w - l, c.y + 10.6 * e, d, s.n, 9.2 * e, DOUX); c.w = w - l - 12; }
  D.para(c, x.titre || x.sous, [s.t, 10.8, ENCRE, 1.36]); c.w = w;
  const sous = [x.titre && x.sous, s.date !== "droite" && x.dates].filter(Boolean).join("  ·  "); if (sous) D.para(c, sous, [s.n, 9.6, s.a || DOUX, 1.4]);
  if (x.lignes.length) D.vide(c, 2);
  for (const l of x.lignes) { D.place(c, 14 * e); D.r(c.p, c.x + 1, c.y + 6 * e, 2.6 * e, 2.6 * e, s.puce || DOUX, 1.3 * e); D.para(c, l, [s.n, 9.8, ENCRE, 1.42], "", 11); D.vide(c, .6); }
}
const suiteEntrees = (D, c, l, s) => l.forEach((x, i) => { if (i) D.vide(c, 8); entree(D, c, x, s); });
function photo(D, p, d, x, y, w, h, r) { D.flou = d.ex.photo; if (d.photo) D.op(p, { k: "i", x, y, w, h, r, src: d.photo }); else D.r(p, x, y, w, h, "#c9ced9", r); D.flou = false; }
const veutPhoto = d => d.photo || d.ex.photo;
function nomAjuste(d, f, t, w) { while (t > 14 && larg(net(d.nom, f), f, t) > w) t -= .5; return t; }
const langue = x => [x.l, x.n].filter(Boolean).join(" : ");
// Rubriques dans l'ordre conseillé ; le profil passe toujours en premier
const ordre = d => ["profil", ...(d.formAvant ? ["forms", "exps"] : ["exps", "forms"]), "comps", "langues", "interets"].filter(k => d[k]?.length);
const NOMS = { profil: "Profil", exps: "Expériences", forms: "Formation", comps: "Compétences", langues: "Langues", interets: "Centres d'intérêt", contact: "Contact" };

/* ---------- Modèles ---------- */
const MODELES = {
  clair: { nom: "Clair", quoi: "Sobre, rangé en lignes", f(D, d, a) {
    const M = 50, w = L - 2 * M, e = D.e, ph = veutPhoto(d), c = D.col(M, w - (ph ? 90 : 0), 46), s = { t: "b", n: "r", date: "droite", puce: a };
    if (ph) photo(D, 0, d, L - M - 70, 46, 70, 87.5, 6);
    D.para(c, d.nom, ["b", nomAjuste(d, "b", 29, c.w), ENCRE, 1.15]); D.vide(c, 3);
    D.para(c, d.titre, ["b", 13, a, 1.35]); if (d.dispo) D.para(c, d.dispo, ["r", 9.8, DOUX]); D.vide(c, 5);
    D.flou = !!d.ex.contact; D.para(c, d.contact.map(x => x[1]).join("   |   "), ["r", 9.6, ENCRE]); D.flou = false; c.w = w; if (ph) c.y = Math.max(c.y, 46 + 87.5);
    for (const k of ordre(d)) {
      D.vide(c, 12); D.place(c, 48 * e); D.flou = false; D.r(c.p, M, c.y, w, .7, TRAIT); D.vide(c, 11);
      D.flou = !!d.ex[k]; const g = { ...c, w: 100 }; D.para(g, NOMS[k], ["b", 10.8, a, 1.36]);
      const b = Object.assign(c, { x: M + 116, w: w - 116 });
      if (k === "profil") D.para(b, d.profil, ["r", 10, ENCRE, 1.5]);
      else if (k === "exps" || k === "forms") suiteEntrees(D, b, d[k], s);
      else if (k === "comps") { // deux colonnes
        const m = Math.ceil(d.comps.length / 2), dw = b.w / 2;
        for (let i = 0; i < m; i++) { D.place(b, 15 * e); const y = b.y, p = b.p, bas = []; for (const j of [i, i + m]) if (d.comps[j]) { const q = { ...b, p, y, x: b.x + (j >= m ? dw : 0), w: dw - 12 }; D.para(q, d.comps[j], ["r", 10, ENCRE, 1.45]); bas.push(q); } Object.assign(b, { p: Math.max(...bas.map(q => q.p)), y: Math.max(...bas.map(q => q.y)) }); }
      }
      else D.para(b, k === "langues" ? d.langues.map(langue).join("   |   ") : d.interets, ["r", 10, ENCRE, 1.5]);
      Object.assign(c, { x: M, w }); D.flou = false;
    }
  } },
  colonne: { nom: "Colonne", quoi: "Photo et contact sur le côté", f(D, d, a) {
    const g = 190, s = { t: "b", n: "r", date: "ligne", puce: a }, c = D.col(g + 30, L - g - 30 - 40, 50);
    D.para(c, d.nom, ["b", nomAjuste(d, "b", 28, c.w), ENCRE, 1.15]); D.vide(c, 3); D.para(c, d.titre, ["b", 12.6, a, 1.35]); if (d.dispo) D.para(c, d.dispo, ["r", 9.8, DOUX]);
    const titre = (c, k, h) => { D.vide(c, h); D.place(c, 50 * D.e); D.flou = !!d.ex[k]; D.para(c, NOMS[k], ["b", 13, a, 1.3]); D.vide(c, 5); };
    for (const k of ordre(d).filter(k => ["profil", "exps", "forms"].includes(k))) { titre(c, k, 18); if (k === "profil") D.para(c, d.profil, ["r", 10, ENCRE, 1.5]); else suiteEntrees(D, c, d[k], s); D.flou = false; }
    const b = D.col(28, g - 48, 50); if (veutPhoto(d)) { photo(D, 0, d, 28, 48, 112, 112, 56); b.y = 164; } else b.y = 36;
    cote(D, d, b, titre, ENCRE, a); D.fond = p => [{ k: "r", x: 0, y: 0, w: g, h: H, c: melange(a, .09), r: 0 }];
  } },
  bandeau: { nom: "Bandeau", quoi: "Nom bien visible en couleur", f(D, d, a) {
    const M = 44, ph = veutPhoto(d), c = D.col(M, L - 2 * M - (ph ? 112 : 0), 34);
    D.para(c, d.nom, ["b", nomAjuste(d, "b", 31, c.w), "#ffffff", 1.15]); D.vide(c, 3); D.para(c, d.titre, ["b", 13.5, "#ffffff", 1.35]); if (d.dispo) D.para(c, d.dispo, ["r", 10, "#ffffff"]);
    if (ph) photo(D, 0, d, L - M - 92, 24, 92, 92, 46);
    const h = Math.max(c.y + 24, ph ? 140 : 0); D.fond = p => p ? [] : [{ k: "r", x: 0, y: 0, w: L, h, c: a, r: 0 }];
    const titre = (c, k, v) => { D.vide(c, v); D.place(c, 50 * D.e); D.flou = !!d.ex[k]; D.para(c, NOMS[k], ["b", 13, a, 1.3]); D.vide(c, 5); };
    const m = D.col(M, 330, h + 8), s = { t: "b", n: "r", date: "ligne", puce: a };
    for (const k of ordre(d).filter(k => ["profil", "exps", "forms"].includes(k))) { titre(m, k, 17); if (k === "profil") D.para(m, d.profil, ["r", 10, ENCRE, 1.5]); else suiteEntrees(D, m, d[k], s); D.flou = false; }
    cote(D, d, D.col(M + 330 + 32, L - 2 * M - 362, h + 8), titre, ENCRE, a);
  } },
  classique: { nom: "Classique", quoi: "Élégant, comme une lettre", f(D, d, a) {
    const M = 58, w = L - 2 * M, ph = veutPhoto(d), c = D.col(M + (ph ? 76 : 0), w - (ph ? 152 : 0), 46), s = { t: "g", n: "s", date: "droite", puce: a };
    if (ph) photo(D, 0, d, M, 46, 62, 77.5, 0);
    D.para(c, d.nom, ["s", nomAjuste(d, "s", 29, c.w), ENCRE, 1.15], "c"); D.vide(c, 4); D.para(c, d.titre, ["g", 12.5, a, 1.35], "c"); if (d.dispo) D.para(c, d.dispo, ["s", 10, DOUX], "c");
    D.vide(c, 5); D.flou = !!d.ex.contact; D.para(c, d.contact.map(x => x[1]).join("  ·  "), ["s", 9.8, ENCRE], "c"); D.flou = false; Object.assign(c, { x: M, w }); if (ph) c.y = Math.max(c.y, 123.5);
    for (const k of ordre(d)) {
      D.vide(c, 15); D.place(c, 54 * D.e); D.flou = !!d.ex[k]; D.para(c, NOMS[k], ["g", 13, a, 1.35]); D.vide(c, 2); D.r(c.p, M, c.y, w, .8, a); D.vide(c, 7);
      if (k === "exps" || k === "forms") suiteEntrees(D, c, d[k], s); else D.para(c, k === "profil" ? d.profil : k === "comps" ? d.comps.join("  ·  ") : k === "langues" ? d.langues.map(langue).join("  ·  ") : d.interets, ["s", 10.4, ENCRE, 1.48]);
      D.flou = false;
    }
  } },
  contraste: { nom: "Contraste", quoi: "Affirmé, pour les métiers créatifs", f(D, d, a) {
    const g = 200, x0 = L - g, M = 42, c = D.col(M, x0 - M - 30, 46), s = { t: "b", n: "r", date: "ligne", puce: a };
    const mots = [d.prenom, d.nomSeul].filter(Boolean), t = Math.min(...mots.map(m => nomAjuste({ nom: m }, "d", 44 / D.e, c.w / D.e)));
    for (const m of mots) D.para(c, m, ["d", t, a, 1]); D.vide(c, 9); D.para(c, d.titre, ["b", 13, ENCRE, 1.35]); if (d.dispo) D.para(c, d.dispo, ["r", 9.8, DOUX]);
    const titre = (c, k, v) => { D.vide(c, v); D.place(c, 52 * D.e); D.flou = !!d.ex[k]; D.para(c, NOMS[k], ["d", 15, a, 1.25]); D.vide(c, 5); };
    for (const k of ordre(d).filter(k => ["profil", "exps", "forms"].includes(k))) { titre(c, k, 18); if (k === "profil") D.para(c, d.profil, ["r", 10, ENCRE, 1.5]); else suiteEntrees(D, c, d[k], s); D.flou = false; }
    const b = D.col(x0 + 24, g - 46, 30), ph = veutPhoto(d), hp = 205;
    if (ph) { D.op(0, { k: "r", x: x0, y: 0, w: g, h: hp, c: a, r: 0 }); photo(D, 0, d, x0, 0, g, hp, 0); b.y = hp + 4; }
    const tb = (c, k, v) => { D.vide(c, v); D.place(c, 46 * D.e); D.flou = !!d.ex[k]; D.para(c, NOMS[k], ["d", 14, "#ffffff", 1.25]); D.vide(c, 5); };
    cote(D, d, b, tb, "#ffffff", "#ffffff", true); D.fond = p => [{ k: "r", x: x0, y: 0, w: g, h: H, c: a, r: 0 }];
  } }
};
// Colonne latérale commune : contact, compétences, langues, centres d'intérêt
function cote(D, d, c, titre, encre, a, pastilles) {
  const e = D.e; if (d.contact.length) { titre(c, "contact", 17); for (const [n, v] of d.contact) { D.para(c, n, ["b", 8.8, encre, 1.35]); D.para(c, v, ["r", 9.8, encre, 1.35]); D.vide(c, 5); } D.flou = false; }
  if (d.comps.length) {
    titre(c, "comps", 13);
    if (!pastilles) for (const x of d.comps) { D.para(c, x, ["r", 9.9, encre, 1.38]); D.vide(c, 2.4); }
    else { let x = c.x; const t = 9.2 * e, h = 18 * e; D.place(c, h); let hl = h; // hauteur de la rangée en cours
      for (const m of d.comps) {
        const l = lignes(m, "r", t, c.w - 16 * e); if (!l.length) continue; const w = Math.max(...l.map(s => larg(s, "r", t))) + 16 * e, hp = h + (l.length - 1) * 12 * e;
        if (x > c.x && x + w > c.x + c.w) { x = c.x; c.y += hl + 4.5 * e; hl = h; } D.place(c, hp); hl = Math.max(hl, hp);
        D.r(c.p, x, c.y, w, hp, a, 9 * e, .8); l.forEach((s, i) => D.t(c.p, x + 8 * e, c.y + (12.2 + i * 12) * e, s, "r", t, encre)); x += w + 4.5 * e;
      } c.y += hl; }
    D.flou = false;
  }
  if (d.langues.length) { titre(c, "langues", 13); for (const x of d.langues) { D.para(c, langue(x), ["r", 9.9, encre, 1.38]); D.vide(c, 2.4); } D.flou = false; }
  if (d.interets) { titre(c, "interets", 13); D.para(c, d.interets, ["r", 9.9, encre, 1.45]); D.flou = false; }
}
/* ---------- Lettre : mêmes modèles, sans photo ---------- */
function corpsLettre(D, d, c, n, g, a) { // n : police du texte, g : police grasse
  const q = { ...c, x: c.x + c.w * .54, w: c.w * .46 }, bloc = (k, f) => { D.flou = !!d.ex[k]; f(); D.flou = false; };
  bloc("dest", () => d.dest.forEach((l, i) => D.para(q, l, [i ? n : g, 10.2, ENCRE, 1.42]))); D.vide(q, 12); D.para(q, d.date, [n, 10.2, DOUX]);
  Object.assign(c, { p: q.p, y: q.y }); D.vide(c, 24); D.para(c, "Objet : " + d.objet, [g, 10.8, a, 1.4]); D.vide(c, 16); D.para(c, d.salut, [n, 10.6, ENCRE, 1.55]);
  for (const [k, t] of d.paras) { D.vide(c, 9); bloc(k, () => D.para(c, t, [n, 10.6, ENCRE, 1.55])); }
  D.vide(c, 9); D.para(c, d.poli, [n, 10.6, ENCRE, 1.55]); D.vide(c, 22); D.place(c, 20 * D.e); D.para(Object.assign(c, { x: q.x, w: q.w }), d.nom, [g, 11, ENCRE, 1.4]);
}
const seulContact = d => ({ contact: d.contact, comps: [], langues: [], interets: "", ex: d.ex });
const LETTRES = {
  clair(D, d, a) {
    const M = 56, c = D.col(M, L - 2 * M, 50); D.para(c, d.nom, ["b", nomAjuste(d, "b", 25, c.w), ENCRE, 1.15]); D.vide(c, 3); D.para(c, d.titre, ["b", 12, a, 1.35]); D.vide(c, 5);
    D.flou = !!d.ex.contact; D.para(c, d.contact.map(x => x[1]).join("   |   "), ["r", 9.6, ENCRE]); D.flou = false; D.vide(c, 12); D.r(c.p, M, c.y, c.w, .7, TRAIT); D.vide(c, 26); corpsLettre(D, d, c, "r", "b", a);
  },
  colonne(D, d, a) {
    const g = 168, c = D.col(g + 30, L - g - 30 - 42, 50); D.para(c, d.nom, ["b", nomAjuste(d, "b", 25, c.w), ENCRE, 1.15]); D.vide(c, 3); D.para(c, d.titre, ["b", 12, a, 1.35]); D.vide(c, 30); corpsLettre(D, d, c, "r", "b", a);
    cote(D, seulContact(d), D.col(26, g - 44, 36), (c, k, h) => { D.vide(c, h); D.flou = !!d.ex[k]; D.para(c, NOMS[k], ["b", 13, a, 1.3]); D.vide(c, 5); }, ENCRE, a); D.fond = () => [{ k: "r", x: 0, y: 0, w: g, h: H, c: melange(a, .09), r: 0 }];
  },
  bandeau(D, d, a) {
    const M = 52, c = D.col(M, L - 2 * M, 30); D.para(c, d.nom, ["b", nomAjuste(d, "b", 27, c.w), "#ffffff", 1.15]); D.vide(c, 3); D.para(c, d.titre, ["b", 12.5, "#ffffff", 1.35]); D.vide(c, 6);
    D.flou = !!d.ex.contact; D.para(c, d.contact.map(x => x[1]).join("   |   "), ["r", 9.6, "#ffffff"]); D.flou = false; const h = c.y + 20; D.fond = p => p ? [] : [{ k: "r", x: 0, y: 0, w: L, h, c: a, r: 0 }]; c.y = h + 30; corpsLettre(D, d, c, "r", "b", a);
  },
  classique(D, d, a) {
    const M = 64, c = D.col(M, L - 2 * M, 50); D.para(c, d.nom, ["s", nomAjuste(d, "s", 26, c.w), ENCRE, 1.15], "c"); D.vide(c, 4); D.para(c, d.titre, ["g", 12, a, 1.35], "c"); D.vide(c, 5);
    D.flou = !!d.ex.contact; D.para(c, d.contact.map(x => x[1]).join("  ·  "), ["s", 9.8, ENCRE], "c"); D.flou = false; D.vide(c, 12); D.r(c.p, M, c.y, c.w, .8, a); D.vide(c, 26); corpsLettre(D, d, c, "s", "g", a);
  },
  contraste(D, d, a) {
    const g = 166, x0 = L - g, M = 44, c = D.col(M, x0 - M - 30, 46), mots = [d.prenom, d.nomSeul].filter(Boolean), t = Math.min(...mots.map(m => nomAjuste({ nom: m }, "d", 36 / D.e, c.w / D.e)));
    for (const m of mots) D.para(c, m, ["d", t, a, 1]); D.vide(c, 8); D.para(c, d.titre, ["b", 12, ENCRE, 1.35]); D.vide(c, 28); corpsLettre(D, d, c, "r", "b", a);
    cote(D, seulContact(d), D.col(x0 + 22, g - 42, 30), (c, k, v) => { D.vide(c, v); D.flou = !!d.ex[k]; D.para(c, NOMS[k], ["d", 14, "#ffffff", 1.25]); D.vide(c, 5); }, "#ffffff", "#ffffff"); D.fond = () => [{ k: "r", x: x0, y: 0, w: g, h: H, c: a, r: 0 }];
  }
};
// Choisit la plus grande taille de texte qui tient sur une page ; sinon deux pages lisibles
function composer(d, modele, couleur, lettre) {
  const f = lettre ? LETTRES[modele] || LETTRES.clair : (MODELES[modele] || MODELES.clair).f; let D;
  for (const e of [1.1, 1.05, 1, .96, .92, .88, .97]) { D = new Feuille(e); D.fond = () => []; f(D, d, couleur); if (D.pages.length === 1) break; }
  return D.pages.map((ops, p) => [...D.fond(p), ...ops]);
}

/* ---------- Aperçu ---------- */
const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c])), n2 = n => +n.toFixed(2);
let numero = 0;
const svg = (ops, titre) => `<svg viewBox="0 0 ${L} ${H}" xmlns="http://www.w3.org/2000/svg" role="img" aria-label="${esc(titre)}" style="font-kerning:none;font-variant-ligatures:none;text-rendering:geometricPrecision"><rect width="100%" height="100%" fill="#fff"/>${ops.map(o => {
  const f = o.o ? ' opacity=".36"' : "";
  if (o.k === "t") return `<text x="${n2(o.x)}" y="${n2(o.y)}" font-family="cv-${o.f}" font-size="${n2(o.t)}" fill="${o.c}"${f}>${esc(o.s)}</text>`;
  if (o.k === "r") return `<rect x="${n2(o.x)}" y="${n2(o.y)}" width="${n2(o.w)}" height="${n2(o.h)}" rx="${n2(o.r)}" ${o.trait ? `fill="none" stroke="${o.c}" stroke-width="${o.trait}"` : `fill="${o.c}"`}${f}/>`;
  const id = "cvp" + ++numero, h = o.w * 1.25; // la photo est toujours au format 4:5, recadrée par le haut
  return `<clipPath id="${id}"><rect x="${o.x}" y="${o.y}" width="${o.w}" height="${o.h}" rx="${o.r}"/></clipPath><image href="${esc(o.src)}" x="${o.x}" y="${n2(o.y - (h - o.h) * .35)}" width="${o.w}" height="${h}" preserveAspectRatio="none" clip-path="url(#${id})"/>`;
}).join("")}</svg>`;

/* ---------- PDF ---------- */
const ascii = s => new TextEncoder().encode(s), hex = (n, l = 4) => n.toString(16).padStart(l, "0");
const utf16 = s => "<FEFF" + [...Array(s.length).keys()].map(i => hex(s.charCodeAt(i))).join("") + ">";
async function tasser(o) { if (typeof CompressionStream === "undefined") return [o, ""]; return [new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new CompressionStream("deflate"))).arrayBuffer()), "/Filter/FlateDecode"]; }
const rvb = c => [1, 3, 5].map(i => n2(parseInt(c.slice(i, i + 2), 16) / 255)).join(" ");
function chemin(x, y, w, h, r) { // y vers le haut
  r = Math.min(r, w / 2, h / 2); if (!r) return `${n2(x)} ${n2(y)} ${n2(w)} ${n2(h)} re`;
  const k = r * .4477, p = (...a) => a.map(n2).join(" ");
  return `${p(x + r, y)} m ${p(x + w - r, y)} l ${p(x + w - k, y, x + w, y + k, x + w, y + r)} c ${p(x + w, y + h - r)} l ${p(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h)} c ${p(x + r, y + h)} l ${p(x + k, y + h, x, y + h - k, x, y + h - r)} c ${p(x, y + r)} l ${p(x, y + k, x + k, y, x + r, y)} c h`;
}
async function pdf(pages, titre) {
  const obj = [], ajoute = c => obj.push(c), flux = async (dict, o, brut) => { const [z, f] = brut ? [o, ""] : await tasser(o); return ajoute([`<<${dict}${f}/Length ${z.length}>>stream\n`, z, "\nendstream"]); };
  const cat = ajoute(""), arbre = ajoute(""), info = ajoute(`<</Title${utf16(titre)}/Creator(Rana)>>`), vus = {}, kids = [];
  const img = pages.flat().find(o => o.k === "i"); let nImg;
  if (img) { const b = Uint8Array.from(atob(img.src.split(",")[1]), c => c.charCodeAt(0)); let i = 2; while (!(b[i + 1] >= 0xc0 && b[i + 1] <= 0xc2)) i += 2 + b[i + 2] * 256 + b[i + 3]; nImg = await flux(`/Type/XObject/Subtype/Image/Width ${b[i + 7] * 256 + b[i + 8]}/Height ${b[i + 5] * 256 + b[i + 6]}/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode`, b, true); }
  const res = ajoute("");
  for (const ops of pages) {
    let s = "";
    for (const o of ops) {
      if (o.k === "t") { const g = [...o.s].map(c => { const u = c.codePointAt(0), i = F[o.f].carte.get(u); (vus[o.f] ||= new Map()).set(i, u); return hex(i); }).join(""); s += `BT /F${o.f} ${n2(o.t)} Tf ${rvb(o.c)} rg ${n2(o.x)} ${n2(H - o.y)} Td <${g}> Tj ET\n`; }
      else if (o.k === "r") s += o.trait ? `${rvb(o.c)} RG ${o.trait} w ${chemin(o.x, H - o.y - o.h, o.w, o.h, o.r)} S\n` : `${rvb(o.c)} rg ${chemin(o.x, H - o.y - o.h, o.w, o.h, o.r)} f\n`;
      else { const h = o.w * 1.25; s += `q ${chemin(o.x, H - o.y - o.h, o.w, o.h, o.r)} W n ${n2(o.w)} 0 0 ${n2(h)} ${n2(o.x)} ${n2(H - (o.y - (h - o.h) * .35) - h)} cm /Im Do Q\n`; }
    }
    const c = await flux("", ascii(s)); kids.push(ajoute(`<</Type/Page/Parent ${arbre} 0 R/MediaBox[0 0 ${L} ${H}]/Resources ${res} 0 R/Contents ${c} 0 R>>`));
  }
  const refs = [];
  for (const [k, m] of Object.entries(vus)) {
    const p = F[k], g = [...m].sort((a, b) => a[0] - b[0]), fic = await flux(`/Length1 ${p.buf.byteLength}`, new Uint8Array(p.buf));
    const des = ajoute(`<</Type/FontDescriptor/FontName/${p.nom}/Flags 4/FontBBox[${p.bbox.join(" ")}]/ItalicAngle 0/Ascent ${p.haut}/Descent ${p.bas}/CapHeight 700/StemV 80/FontFile2 ${fic} 0 R>>`);
    const cid = ajoute(`<</Type/Font/Subtype/CIDFontType2/BaseFont/${p.nom}/CIDSystemInfo<</Registry(Adobe)/Ordering(Identity)/Supplement 0>>/FontDescriptor ${des} 0 R/CIDToGIDMap/Identity/W[${g.map(([i]) => `${i}[${n2(p.l(i))}]`).join("")}]>>`);
    // table de correspondance : permet de copier le texte et aux logiciels de recrutement de le lire
    let cm = "/CIDInit/ProcSet findresource begin 12 dict begin begincmap/CIDSystemInfo<</Registry(Adobe)/Ordering(UCS)/Supplement 0>>def/CMapName/Adobe-Identity-UCS def/CMapType 2 def\n1 begincodespacerange<0000><FFFF>endcodespacerange\n";
    for (let i = 0; i < g.length; i += 100) { const l = g.slice(i, i + 100); cm += `${l.length} beginbfchar\n${l.map(([a, u]) => `<${hex(a)}><${hex(u)}>`).join("\n")}\nendbfchar\n`; }
    const uni = await flux("", ascii(cm + "endcmap CMapName currentdict/CMap defineresource pop end end"));
    refs.push(`/F${k} ${ajoute(`<</Type/Font/Subtype/Type0/BaseFont/${p.nom}/Encoding/Identity-H/DescendantFonts[${cid} 0 R]/ToUnicode ${uni} 0 R>>`)} 0 R`);
  }
  obj[res - 1] = `<</Font<<${refs.join("")}>>${nImg ? `/XObject<</Im ${nImg} 0 R>>` : ""}>>`;
  obj[cat - 1] = `<</Type/Catalog/Pages ${arbre} 0 R/Lang(fr-FR)/ViewerPreferences<</DisplayDocTitle true>>>>`; obj[arbre - 1] = `<</Type/Pages/Kids[${kids.map(k => k + " 0 R").join(" ")}]/Count ${kids.length}>>`;
  const bouts = []; let pos = 0; const met = x => { const b = typeof x === "string" ? ascii(x) : x; bouts.push(b); pos += b.length; }, tab = [];
  met("%PDF-1.5\n"); met(new Uint8Array([37, 226, 227, 207, 211, 10]));
  obj.forEach((o, i) => { tab.push(pos); met(`${i + 1} 0 obj\n`); [].concat(o).forEach(met); met("\nendobj\n"); });
  const x = pos; met(`xref\n0 ${obj.length + 1}\n0000000000 65535 f \n${tab.map(p => String(p).padStart(10, "0") + " 00000 n \n").join("")}trailer<</Size ${obj.length + 1}/Root ${cat} 0 R/Info ${info} 0 R>>\nstartxref\n${x}\n%%EOF`);
  return new Blob(bouts, { type: "application/pdf" });
}
window.CV_PDF = { charger, composer, svg, pdf, manque, MODELES };
}
