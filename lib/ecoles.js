// Repère les annonces d'écoles et de centres de formation qui cherchent des élèves,
// pour ne garder que les employeurs qui recrutent vraiment un apprenti.
(racineGlobale => {
const sans = s => (s || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/œ/g, "oe").replace(/[’`]/g, "'").toLowerCase().replace(/\s+/g, " ").trim();
const mots = l => new RegExp("(^|[^a-z0-9])(" + l.trim().split(/\s*[|\n]\s*/).join("|") + ")(?![a-z0-9])");

// Vrais employeurs : protégés même si leur nom ou leur texte parle d'école (beaucoup ont leur propre CFA)
const EMPLOYEURS = mots(`geiq|g\\.e\\.i\\.q|groupements? d'employeurs?|formaposte.*|institut (curie|pasteur|gustave|bergonie|paoli|godinot|national|de beaute|de recherche|du cerveau|francais|imagine|mutualiste|medico|medical).*|guinot|auto.?ecole|mairie|commune|departement|region|ministere|universite|crous|inrae?|cnrs|cma cgm|yves rocher|chambres? de metiers?.*
|krys.*|afflelou|optic 2000|atol|generale d.?optique|grandvision|ecouter voir|jimmy fairly|la poste.*|carrefour.*|auchan.*|e?\\.?leclerc|intermarche.*|groupement mousquetaires|(super|hyper|marche) u.*|systeme u|lidl|aldi|monoprix|casino|cora|picard|decathlon|intersport|chauss?ea|jd sports|sephora|nocibe|marionnaud|beauty success|body minute|franck provost|dessange|galeries lafayette|zara|primark|kiabi|darty|fnac|boulanger|conforama|castorama|leroy merlin|ikea
|sncf|ratp|edf|electricite de france|engie|enedis|veolia|suez|totalenergies|air liquide|heineken|kone|schneider.*|bouygues.*|vinci.*|eiffage.*|spie.*|equans|dalkia|metro|metro france|winsearch.*|pcas|fv usinage|metro logistics|foussier.*|chantiers de l'atlantique|fayat.*|keolis|transdev|airbus|safran|thales|naval group|renault.*|peugeot|stellantis
|credit agricole.*|bnp paribas|banque populaire.*|caisse d'epargne.*|societe generale|credit mutuel|cic|lcl|axa|maif|macif|groupama|assurance maladie.*|cpam.*|caf|action logement|century 21.*|kpmg|fiducial|forvis mazars|ey|pwc|capgemini
|accor.*|elior.*|sodexo|compass|api restauration|mcdonald.?s?|burger king.*|kfc|cote sushi|boulangeries?.*|patisseries?|pharmacies?|garages?|restaurants?|hotels?|coiffure|salon de coiffure|clinique|hopital|hopitaux|hospices|chu|ch|chr|ehpad|korian|emeis|vitalliance|a2micile|azae|apef|o2|domaliance|kangourou kids|dentego|audibene|sonova|verisure
|adecco.*|actual.*|randstad.*|manpower|crit|proman|synergie(?! oi)|start people|supplay|partnaire|[a-z' ]* ?interim.*|domino rh.*`);

// Mots qui désignent un organisme de formation
const NOM = /(^|[^a-z0-9])(formations?|i?forma|formateurs?|cfai?|cfa-\w+|schools?|academy|academie|acadenice|academia|ecoles?|campus|bachelors?|bts\+?|e?-?learning|education|educative|instituts?|institute|college|faculte|apprentissage|alternances?|alternancia.*|greta|afpa|mfr|maison familiale|enseignement|sup|supinfo|supexup|formasup|formetik|forminitia|formintuitive|formazot|formavenir.*|for'mission)(?![a-z0-9])|formation($| )|sup'|form'|academy/;
// Écoles et centres de formation dont le nom ne se devine pas
const LISTE = mots(`one business|ath|walter|iscod|youschool|ifae|ifcdis|tetranergy|studi|studency|ifac|aurlom|tkl|agepac|ecofac|skillie|icademie|iseah|disciplina|dgboost|groupe igf|mbway|my business way|nxlvl|aftral|bloom|inhni|synergie oi|all technics communication|isec|galileo|stand up|nuevo|capivision|capcours|pigier|inted group|ief2i|f2i|itis|cbs|mewo|h3|escam|scholia|koann|tfmw|esg|aati|ifasud|arep 56|pro-?fyl|eurocom|selforme|exedra|cil -.*|ifag|isupro|esarc|ducretet|alterneo|ipac|esup|skale|arefip|igefi|iesa|epitech|ynov|openclassrooms|nextformation|isefac|ipssi|efrei|mydigitalschool|win sport|amos|keyce|maestris|carrel|cesi|irfa|irup|isema|esam|ecema|efap|iscom|iscpa|igs|imie|simplon|doranco|ascencia|silvya terrade|elysees marbeuf|nexa|talis|compagnons du|cnam|inseec|esgi|eductive|omnes|eduservices|tunon|iffp|ensup|maformation|l'?atelier des chefs|l atelier des chefs|e2se|esccom|if2m|isme|sofip|aformac|ibep|clps|cefii|weuup|rocket|webitech|cesacom|ecs|espl|esmett|nbs|pnbs|apsalc|f2o|orgaly|skhub|efpr|ihecf|esicad|enaco|promotrans|isfoi|la solive|aftec|euridis|infrep|crefo|ajili|airsup|alter'nativ|l'eclozr|app'ines|passeport forma|laureat forma
|atout pro hdf|runapp|objectif competences|association malvina|avalys|e-works|evolusante|jjs developpement|carte blanche communication|multimarque|holidee|pausado|top of travel|a lundi|up n pro|app\\.rendre|alticome|alterline|iriig|ilec|synergy global|h & c conseil|h&c conseil|vendeurs d'excellence|avenir en perspective.*|agora services|acces metiers.*|retravailler.*|reseau alliance.*|hupso|lodima.*|aerokonsult|nepsod|ibp|ecf cerca.*|ass format distri.*|alter recrut|reunion apprentissage|entreprise partenaire|capa|unifadom|smartforum|aero run training|lo'r|hosco|omnis|orakin|france metiers|redsup|beforma|irta.*|college des talents|odel|training competences|esimode.*|ipess|esid|esad`);

// Un seul de ces indices suffit
const SUR = [
  /(entreprises?|societes?|employeurs?|structures?) partenaires?/, /(l'une?|une?|plusieurs|certains) (de |des )?(ses|nos) (partenaires|adherents)/, /pour (son|notre|l'un de (ses|nos)) partenaire/,
  /nous sommes une? (ecole|cfa|centre|organisme|campus)/, /\boffre ecole\b/, /\bnotre (ecole|cfa|centre de formation|organisme de formation|academie|bachelor|bts|mastere)\b/, /\bnos (ecoles|etudiants|apprenants|bachelors|bts|campus)\b/,
  /(?<!auto-?|avec (le |la |l'|un |une |notre |votre )?|par (le |la |l'|un |une )?|[eé]n )\b(ecole|cfa|centre de formation|organisme de formation|campus|business school|academie|academy)\b[^.!?]{0,50}\b(recherche|recherchons|recrute|recrutons|accompagne|forme|specialisee?|basee?)\b(?! par)/,
  /est une? (ecole|cfa|centre de formation|organisme de formation)/, /centre de formation pour/, /frais de scolarite|frais de formation/, /formation[^.]{0,25}(100 ?% )?(financee?|prise en charge) (par|a 100)/, /prepare depuis (plus de )?\d+ ans/,
  /(coaching|atelier)s? (cv|emploi|recherche)|accompagnement (dans|a) (la|votre|ta) recherche d'(entreprise|alternance)|aide a la recherche d'entreprise/, /votre formation[^.]{0,40}(chez|avec) (iscod|studi|walter|youschool|nous)/, /tu as rate la rentree/
];
// Ceux-ci se rencontrent aussi chez de vrais employeurs : il en faut deux (un seul si l'employeur est caché)
const DOUTE = [
  /formation[^.]{0,25}(gratuite|diplomante|certifiante)/, /(rentree|session)s? (de |en |d')?(janvier|fevrier|mars|avril|mai|septembre|octobre|novembre|decalee|20\d\d)/, /places? (disponibles?|limitees?)/, /\b(notre|nos) formations?\b/,
  /(integrez|integre|rejoignez|rejoins|preparez|suivez|suis)[^.]{0,30}(formation|bachelor|bts|titre professionnel|promotion|cursus)/, /rncp|qualiopi/, /ecoles? partenaires?/, /(cours|formation|ecole)[^.]{0,20}(en ligne|a distance|distanciel)/,
  /vous pouvez viser|poursuite d'etudes/, /(client|enseigne|magasin|etablissement|commerce)s? partenaires?/, /1 ?(jour|semaine)[^.]{0,25}(en |de |a l')(formation|cours|ecole)/, /offre collectee par la bonne alternance/
];

// true = annonce d'école. Un vrai poste salarié dans une école (secrétaire, formateur en CDI) reste affiché.
function estEcole(o) {
  const t = sans(o.titre), e = sans(o.ent), d = sans(o.desc), v = sans(o.via);
  if (o.contrat !== "Alternance" && !/alternan|\bapprenti|apprentissage|^(formation|bts|bachelor|mastere|titre pro)/.test(t)) return false;
  if (e && EMPLOYEURS.test(e)) return false;
  if (e && (NOM.test(e) || LISTE.test(e))) return true;
  if (v && !/alternance$/.test(v) && (NOM.test(v) || LISTE.test(v))) return true;
  if (/\b(iscod|studi|mbway|youschool|aurlom|walter learning|pigier|business school|academie du tourisme)\b/.test(t + " " + d + " " + sans(o.url).replace(/-/g, " "))) return true;
  if (/^(se former|formation)\b|\b(offre ecole|cfa)\b/.test(t) || SUR.some(r => r.test(d))) return true;
  const n = DOUTE.filter(r => r.test(d)).length + (/^(deviens|devenez|bts|bachelor|mastere|titre pro|cap|bac pro)\b/.test(t) ? 1 : 0);
  return n >= (e ? 2 : 1);
}
if (typeof module === "object") module.exports = estEcole; else racineGlobale.estEcole = estEcole;
})(globalThis);
