// Diplômes : [groupe, nom court, nom complet, codes métier (ROME), recherches texte, regex de mention dans l'annonce, niveau européen]
const D = [
  ["Optique", "BTS OL", "BTS Opticien Lunetier", "J1405", ["opticien", "opticien lunetier"], "bts\\s*(ol\\b|opti)|opticien.lunetier", 5],
  ["Optique", "BAC PRO Optique", "Bac pro Optique Lunetterie (lunetier)", "J1405", ["opticien", "monteur vendeur optique"], "bac\\s*pro[a-z ]*(opti|lunet)|monteur.vendeur|lunetterie", 4],
  ["Optique", "CAP Optique", "CAP Monteur en Optique Lunetterie", "J1405", ["monteur optique", "opticien"], "cap[a-z ]*(opti|lunet)|monteur.*optique", 3],
  ["Optique", "Licence Optique", "Licence pro Optique, optométrie, contactologie", "J1405", ["opticien", "optométriste"], "licence[a-z ]*opti|optom[ée]tri|contactolog", 6],
  ["Optique", "Audioprothésiste", "Diplôme d'État d'audioprothésiste, BTS prothésiste", "J1401", ["audioprothésiste", "assistant audioprothésiste"], "audioproth", 6],

  ["Commerce", "BTS MCO", "BTS Management Commercial Opérationnel (ex MUC)", "D1214,D1211,D1212,D1503,D1406,D1504", ["vendeur", "conseiller de vente", "manager de rayon"], "bts\\s*(mco|muc)|management commercial op", 5],
  ["Commerce", "BTS NDRC", "BTS Négociation et Digitalisation de la Relation Client", "D1401,D1402,D1403,D1406", ["commercial", "conseiller commercial"], "bts\\s*(ndrc|nrc)|digitalisation de la relation", 5],
  ["Commerce", "BTS CI", "BTS Commerce International", "D1401,D1402,M1707", ["commerce international", "assistant import export"], "bts\\s*(ci\\b|cg?i\\b|commerce inter)", 5],
  ["Commerce", "BTS CCST", "BTS Conseil et Commercialisation de Solutions Techniques", "D1402,D1401", ["technico-commercial"], "bts\\s*(ccst|tc\\b)|technico.commercial", 5],
  ["Commerce", "BAC PRO Commerce", "Bac pro Métiers du commerce et de la vente", "D1214,D1211,D1212,D1503,D1106", ["vendeur", "employé commercial"], "bac\\s*pro[a-z ]*(commerce|vente|mcv)", 4],
  ["Commerce", "CAP Vente", "CAP Équipier Polyvalent du Commerce", "D1214,D1211,D1106,D1212", ["vendeur", "employé polyvalent commerce"], "cap[a-z ]*(vente|epc|[ée]quipier|commerce)", 3],
  ["Commerce", "BUT TC", "BUT Techniques de Commercialisation", "D1401,D1402,D1406,M1707", ["assistant commercial", "commercial"], "(but|dut)\\s*(tc\\b|techniques de com)", 6],
  ["Commerce", "Fleuriste", "CAP / BP Fleuriste", "D1209", ["fleuriste"], "fleuriste", 3],

  ["Bureau et gestion", "BTS SAM", "BTS Support à l'Action Managériale (assistanat)", "M1604,M1607,M1605,M1602", ["assistant administratif", "assistant de direction", "secrétaire"], "bts\\s*(sam\\b|am\\b|support)|action manag[ée]riale", 5],
  ["Bureau et gestion", "BTS GPME", "BTS Gestion de la PME", "M1607,M1602,M1605,M1604,M1608", ["assistant de gestion", "assistant administratif"], "bts\\s*(gpme|gestion|ag\\b)|gestion de la pme", 5],
  ["Bureau et gestion", "BTS CG", "BTS Comptabilité et Gestion", "M1203,M1608", ["assistant comptable", "comptable"], "bts\\s*(cg\\b|cgo|compta)", 5],
  ["Bureau et gestion", "DCG", "Diplôme de Comptabilité et de Gestion (DCG, DSCG)", "M1203,M1202,M1204", ["comptable", "collaborateur comptable"], "\\bds?cg\\b", 6],
  ["Bureau et gestion", "BAC PRO AGOrA", "Bac pro Assistance à la Gestion des Organisations", "M1602,M1607,M1601", ["agent administratif", "secrétaire", "agent d'accueil"], "agora|bac\\s*pro[a-z ]*(gestion|admin)", 4],
  ["Bureau et gestion", "Secrétaire médicale", "Titre pro Secrétaire assistante médico-sociale", "M1609", ["secrétaire médicale"], "secr[ée]taire[a-z ()/-]*m[ée]dic", 4],
  ["Bureau et gestion", "Ressources humaines", "Bachelor / Licence / Master RH", "M1501,M1502", ["assistant ressources humaines", "chargé de recrutement"], "ressources humaines|\\brh\\b", 6],
  ["Bureau et gestion", "Droit / Notariat", "BTS Collaborateur Juriste Notarial, licence droit", "K1903", ["assistant juridique", "juriste", "clerc de notaire"], "notari|bts\\s*cjn|jurid", 5],

  ["Communication et création", "BTS COM", "BTS Communication", "E1103,E1101", ["communication", "chargé de communication", "community manager"], "bts\\s*com(munication)?\\b", 5],
  ["Communication et création", "BUT MMI / Info-Com", "BUT Multimédia et Internet, Information-Communication", "E1101,E1103,E1104,E1205", ["communication digitale", "webdesigner"], "\\bmmi\\b|info.com", 6],
  ["Communication et création", "Marketing digital", "Bachelor / Master marketing, digital", "M1705,E1101,M1703", ["marketing digital", "assistant marketing"], "marketing", 6],
  ["Communication et création", "Graphisme", "DN MADE, BTS design graphique, bachelor", "E1205,E1104", ["graphiste", "designer graphique"], "graphi|dn\\s*made", 6],
  ["Communication et création", "BTS MMV Mode", "BTS Métiers de la Mode, CAP couture", "B1803,H2402", ["couturière", "assistant styliste", "modéliste"], "m[ée]tiers de la mode|coutur|styl[ie]s|mod[ée]lis", 5],
  ["Communication et création", "Visual merchandising", "Étalage, visuel marchand", "B1301", ["visual merchandiser", "étalagiste"], "merchandis|[ée]talag|visuel marchand", 5],

  ["Beauté", "BTS MECP", "BTS Métiers de l'Esthétique, Cosmétique, Parfumerie", "D1208,D1214", ["esthéticienne", "conseillère beauté", "parfumerie"], "bts\\s*(mecp|esth)|cosm[ée]ti", 5],
  ["Beauté", "CAP / BP Esthétique", "CAP, BP ou bac pro Esthétique", "D1208", ["esthéticienne"], "esth[ée]ti", 3],
  ["Beauté", "CAP / BP Coiffure", "CAP, BP ou BTS Coiffure", "D1202", ["coiffeur"], "coiff", 3],

  ["Santé et social", "Aide-soignante", "Diplôme d'État d'aide-soignant (DEAS)", "J1501", ["aide-soignant"], "aide.soignant|deas\\b", 4],
  ["Santé et social", "Auxiliaire de puériculture", "Diplôme d'État (DEAP)", "J1304", ["auxiliaire de puériculture"], "pu[ée]ricultur|deap\\b", 4],
  ["Santé et social", "CAP Petite Enfance", "CAP Accompagnant Éducatif Petite Enfance (AEPE)", "K1303,K1307,J1304", ["petite enfance", "crèche"], "petite enfance|aepe|cr[èe]che", 3],
  ["Santé et social", "Préparatrice en pharmacie", "DEUST / BP Préparateur en pharmacie", "J1307", ["préparateur en pharmacie"], "pr[ée]parat[a-z]+[a-z ()/-]*pharmacie", 5],
  ["Santé et social", "Assistante dentaire", "Titre d'assistant dentaire", "J1303,J1410", ["assistant dentaire"], "dentaire", 4],
  ["Santé et social", "Infirmière", "Diplôme d'État d'infirmier (DEI)", "J1506", ["infirmier"], "infirmi|\\bide\\b", 6],
  ["Santé et social", "BTS SP3S", "BTS Services et Prestations Sanitaires et Social", "M1609,K1301,K1201", ["secrétaire médico-sociale", "coordinateur médico-social"], "sp3s|m[ée]dico.social", 5],
  ["Santé et social", "BTS ESF", "BTS Économie Sociale Familiale, DECESF", "K1201,K1301", ["conseillère en économie sociale et familiale"], "\\b(de)?cesf\\b|\\besf\\b|[ée]conomie sociale", 5],
  ["Santé et social", "Éducatrice (EJE, ES)", "DE Éducateur jeunes enfants / spécialisé", "K1202,K1207", ["éducateur de jeunes enfants", "éducateur spécialisé"], "[ée]ducat(eur|rice)", 6],
  ["Santé et social", "BAC PRO ASSP", "Bac pro Accompagnement, Soins et Services à la Personne", "K1302,K1304,J1301,J1501", ["aide à domicile", "agent de service hospitalier"], "assp|bac\\s*pro[a-z ]*(soins|sapat)", 4],
  ["Santé et social", "BTS Biologie médicale", "BTS Analyses / Biologie médicale", "J1302", ["technicien de laboratoire"], "biologie m[ée]dicale|laboratoire", 5],

  ["Banque, assurance, immobilier", "BTS Banque", "BTS Banque, conseiller de clientèle", "C1206,C1401", ["conseiller clientèle banque", "chargé d'accueil banque"], "banque|bancaire", 5],
  ["Banque, assurance, immobilier", "BTS Assurance", "BTS Assurance", "C1102,C1401", ["conseiller assurance", "gestionnaire assurance"], "assurance", 5],
  ["Banque, assurance, immobilier", "BTS PI", "BTS Professions Immobilières", "C1504,C1502,C1501,C1503", ["immobilier", "gestionnaire locatif"], "bts\\s*pi\\b|immobili", 5],

  ["Tourisme, hôtellerie, restauration", "BTS Tourisme", "BTS Tourisme", "G1303,G1301,G1201", ["tourisme", "conseiller voyages"], "touris|voyage", 5],
  ["Tourisme, hôtellerie, restauration", "BTS MHR", "BTS Management en Hôtellerie Restauration", "G1703,G1803,G1602", ["réceptionniste hôtel", "assistant hôtellerie restauration"], "bts\\s*mhr|h[ôo]tel", 5],
  ["Tourisme, hôtellerie, restauration", "CAP / BP Cuisine", "CAP, BP ou bac pro Cuisine", "G1602", ["commis de cuisine", "cuisinier"], "cuisin", 3],
  ["Tourisme, hôtellerie, restauration", "CAP Service", "CAP Commercialisation et services en HCR", "G1803", ["serveur"], "serveu|service en salle", 3],
  ["Tourisme, hôtellerie, restauration", "CAP Pâtisserie", "CAP Pâtissier", "D1104", ["pâtissier"], "p[âa]tiss", 3],
  ["Tourisme, hôtellerie, restauration", "CAP Boulangerie", "CAP Boulanger", "D1102", ["boulanger"], "boulang", 3],

  ["Informatique, technique, logistique", "BTS SIO", "BTS Services Informatiques aux Organisations", "M1805,M1801,M1810,I1401", ["technicien informatique", "développeur"], "bts\\s*sio|informatique", 5],
  ["Informatique, technique, logistique", "BTS GTLA", "BTS Gestion des Transports et Logistique", "N1301,N1303,N4203", ["logistique", "exploitant transport"], "gtla|logisti|transport", 5],
  ["Informatique, technique, logistique", "BTS Maintenance", "BTS Maintenance des Systèmes", "I1304", ["technicien de maintenance"], "maintenance", 5],
  ["Informatique, technique, logistique", "BTS Électrotechnique", "BTS, bac pro ou CAP Électricité", "F1602,I1304", ["électricien", "électrotechnicien"], "[ée]lectri|[ée]lectrot", 5],
  ["Informatique, technique, logistique", "Mécanique auto", "CAP, bac pro ou BTS Maintenance des véhicules", "I1604", ["mécanicien automobile"], "m[ée]cani|automobile", 4],
  ["Informatique, technique, logistique", "Paysagiste / Horticulture", "CAPa, bac pro, BTSa Aménagements paysagers", "A1203", ["paysagiste", "jardinier"], "paysag|jardin|horticol", 4],
];
// Pastille de chaque diplôme : [type, sigle, comment l'annonce l'écrit après le type, écritures qui suffisent seules]. Texte sans accents ni ponctuation.
const P = {
  "BTS OL": ["BTS", "OL", "ol|opticiens?|optique"], "BAC PRO Optique": ["BAC PRO", "Optique", "optique|lunett?erie"], "CAP Optique": ["CAP", "Optique", "monteur en optique|optique|lunett?erie"], "Licence Optique": ["LICENCE", "Optique", "optique|optometrie|contactologie"], "Audioprothésiste": ["DE", "Audio", "audioprothesiste"],
  "BTS MCO": ["BTS", "MCO", "mco|muc|management commercial|management des unites", "mco"], "BTS NDRC": ["BTS", "NDRC", "ndrc|nrc|negociation", "ndrc"], "BTS CI": ["BTS", "CI", "ci|cg?i|commerce international"], "BTS CCST": ["BTS", "CCST", "ccst|tc|technico commercial|conseil et commercialisation", "ccst"], "BAC PRO Commerce": ["BAC PRO", "Vente", "commerce|vente|mcv|metiers du commerce"], "CAP Vente": ["CAP", "Vente", "vente|epc|equipier polyvalent|commerce"], "BUT TC": ["BUT", "TC", "tc|techniques de commercialisation"], "Fleuriste": ["CAP / BP", "Fleuriste", "fleuriste"],
  "BTS SAM": ["BTS", "SAM", "sam|am|support a l action|assistante? de manager|assistanat", "support (?:a|de) l action manageriale"], "BTS GPME": ["BTS", "GPME", "gpme|gestion de la pme|gestion des pme|gestion pme|gestion|ag", "gpme"], "BTS CG": ["BTS", "CG", "cgo?|comptabilite|comptable|compta"], "DCG": ["BAC+3", "DCG", "", "ds?cg"], "BAC PRO AGOrA": ["BAC PRO", "AGOrA", "agora|gestion|administration|assistance a la gestion"], "Secrétaire médicale": ["TITRE PRO", "Secrétaire médicale", "secretaire assistante? medico|secretaire medicale?|smms", "smms"], "Ressources humaines": ["BAC+3/5", "RH", "ressources humaines|rh"], "Droit / Notariat": ["BTS / LICENCE", "Droit", "droit|notariat|notarial|collaborateur juriste|cjn"],
  "BTS COM": ["BTS", "COM", "com|communication"], "BUT MMI / Info-Com": ["BUT", "MMI", "mmi|info com|information communication|metiers du multimedia", "mmi"], "Marketing digital": ["BAC+3/5", "Marketing", "marketing"], "Graphisme": ["DN MADE", "Graphisme", "design graphique|graphisme|graphiste", "dn ?made"], "BTS MMV Mode": ["BTS", "Mode", "mmv|metiers de la mode|mode|couture"], "Visual merchandising": ["TITRE PRO", "Merchandising", "merchandis\\w+|etalagiste"],
  "BTS MECP": ["BTS", "MECP", "mecp|esthetique|metiers de l esthetique", "mecp"], "CAP / BP Esthétique": ["CAP / BP", "Esthétique", "esthetique|estheticienn?e?"], "CAP / BP Coiffure": ["CAP / BP", "Coiffure", "coiffure|coiffeu\\w+|metiers de la coiffure"],
  "Aide-soignante": ["DEAS", "Soignante", "aide soignante?", "deas"], "Auxiliaire de puériculture": ["DEAP", "Puériculture", "auxiliaire de puericulture", "deap"], "CAP Petite Enfance": ["CAP", "Petite enfance", "petite enfance|aepe|accompagnante? educatif", "aepe"], "Préparatrice en pharmacie": ["DEUST / BP", "Pharmacie", "pharmacie|preparat\\w+ en pharmacie"], "Assistante dentaire": ["TITRE PRO", "Dentaire", "assistante? dentaire"], "Infirmière": ["DEI", "Infirmière", "infirmiere?|dei"], "BTS SP3S": ["BTS", "SP3S", "sp3s|services et prestations", "sp3s"], "BTS ESF": ["BTS", "ESF", "esf|economie sociale", "decesf|cesf"], "Éducatrice (EJE, ES)": ["DE", "Éducatrice", "educat\\w+|eje"], "BAC PRO ASSP": ["BAC PRO", "ASSP", "assp|sapat|accompagnement soins", "assp"], "BTS Biologie médicale": ["BTS", "Biologie", "biologie|analyses|bioanalyses|abm"],
  "BTS Banque": ["BTS", "Banque", "banque"], "BTS Assurance": ["BTS", "Assurance", "assurances?"], "BTS PI": ["BTS", "Immobilier", "pi|professions? immobilieres?|immobilier"],
  "BTS Tourisme": ["BTS", "Tourisme", "tourisme"], "BTS MHR": ["BTS", "MHR", "mhr|hotellerie|management en hotellerie"], "CAP / BP Cuisine": ["CAP / BP", "Cuisine", "cuisine|cuisinier"], "CAP Service": ["CAP", "Service", "service en|restaurant|commercialisation et services|hcr"], "CAP Pâtisserie": ["CAP", "Pâtisserie", "patisserie|patissiere?"], "CAP Boulangerie": ["CAP", "Boulangerie", "boulangerie|boulangere?"],
  "BTS SIO": ["BTS", "SIO", "sio|informatique|services informatiques"], "BTS GTLA": ["BTS", "GTLA", "gtla|transports?|logistique", "gtla"], "BTS Maintenance": ["BTS", "Maintenance", "ms|msef|msp|maintenance"], "BTS Électrotechnique": ["BTS", "Électricité", "electrotechnique|electricite|electricien|melec"], "Mécanique auto": ["CAP / BTS", "Auto", "maintenance des vehicules|automobile|mecanique auto|mecanicien auto\\w*|mv"], "Paysagiste / Horticulture": ["CAPA / BTSA", "Paysage", "paysag\\w+|horticulture|amenagements? paysagers?|jardinier"]
};
// Couleur commune à une famille de diplômes (voir .f-... dans style.css)
const FAMILLE = { "Optique": "optique", "Commerce": "commerce", "Bureau et gestion": "bureau", "Communication et création": "com", "Beauté": "beaute", "Santé et social": "sante", "Banque, assurance, immobilier": "banque", "Tourisme, hôtellerie, restauration": "accueil", "Informatique, technique, logistique": "technique" };
module.exports = D.map(([groupe, nom, complet, rome, termes, re, niveau]) =>
  ({ id: nom, groupe, nom, complet, rome: rome.split(","), termes, re, niveau, type: P[nom][0], sigle: P[nom][1], cite: P[nom][2], seul: P[nom][3] || "", famille: FAMILLE[groupe] }));
