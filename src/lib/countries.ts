/**
 * Noms de pays IPRoyal (anglais) -> code ISO + nom français.
 * Un pays inconnu (ajouté plus tard par IPRoyal) reste vendable : il reçoit un code
 * dérivé de son identifiant IPRoyal et garde son nom anglais.
 */
const MAP: Record<string, [string, string]> = {
  "United States": ["US", "États-Unis"],
  "United Kingdom": ["GB", "Royaume-Uni"],
  Germany: ["DE", "Allemagne"],
  France: ["FR", "France"],
  Spain: ["ES", "Espagne"],
  Italy: ["IT", "Italie"],
  Netherlands: ["NL", "Pays-Bas"],
  Canada: ["CA", "Canada"],
  Belgium: ["BE", "Belgique"],
  Switzerland: ["CH", "Suisse"],
  Portugal: ["PT", "Portugal"],
  Austria: ["AT", "Autriche"],
  Ireland: ["IE", "Irlande"],
  Luxembourg: ["LU", "Luxembourg"],
  Denmark: ["DK", "Danemark"],
  Sweden: ["SE", "Suède"],
  Norway: ["NO", "Norvège"],
  Finland: ["FI", "Finlande"],
  Poland: ["PL", "Pologne"],
  "Czech Republic": ["CZ", "République tchèque"],
  Slovakia: ["SK", "Slovaquie"],
  Slovenia: ["SI", "Slovénie"],
  Croatia: ["HR", "Croatie"],
  Serbia: ["RS", "Serbie"],
  Hungary: ["HU", "Hongrie"],
  Romania: ["RO", "Roumanie"],
  Bulgaria: ["BG", "Bulgarie"],
  Greece: ["GR", "Grèce"],
  Estonia: ["EE", "Estonie"],
  Latvia: ["LV", "Lettonie"],
  Lithuania: ["LT", "Lituanie"],
  Moldova: ["MD", "Moldavie"],
  Ukraine: ["UA", "Ukraine"],
  Turkiye: ["TR", "Turquie"],
  Turkey: ["TR", "Turquie"],
  Japan: ["JP", "Japon"],
  "South Korea": ["KR", "Corée du Sud"],
  "Hong Kong": ["HK", "Hong Kong"],
  Singapore: ["SG", "Singapour"],
  Thailand: ["TH", "Thaïlande"],
  "Taiwan Province": ["TW", "Taïwan"],
  Taiwan: ["TW", "Taïwan"],
  Australia: ["AU", "Australie"],
  "New Zealand": ["NZ", "Nouvelle-Zélande"],
  Brazil: ["BR", "Brésil"],
  Colombia: ["CO", "Colombie"],
  Mexico: ["MX", "Mexique"],
  Argentina: ["AR", "Argentine"],
  Chile: ["CL", "Chili"],
  India: ["IN", "Inde"],
  "South Africa": ["ZA", "Afrique du Sud"],
  "United Arab Emirates": ["AE", "Émirats arabes unis"],
};

export function countryFromProvider(name: string, providerId: number) {
  const m = MAP[name.trim()];
  return m ? { code: m[0], name: m[1] } : { code: `L${providerId}`, name: name.trim() };
}

/** Nom français d'un code pays, pour l'affichage (commandes, emails, admin). */
const BY_CODE = new Map(Object.values(MAP).map(([c, n]) => [c, n]));
export const countryName = (code: string) => BY_CODE.get(code) ?? code;

const CITY_FR: Record<string, string> = {
  London: "Londres", "New York City": "New York", "Frankfurt Am Main": "Francfort", Koeln: "Cologne", Munich: "Munich",
  Vienna: "Vienne", Barcelona: "Barcelone", Seville: "Séville", Lisbon: "Lisbonne", Warsaw: "Varsovie", Copenhagen: "Copenhague",
  Athens: "Athènes", Rome: "Rome", Milan: "Milan", Brussels: "Bruxelles", Antwerpen: "Anvers", Bucharest: "Bucarest",
  Bern: "Berne", Zurich: "Zurich", Goeteborg: "Göteborg", Seoul: "Séoul", Singapore: "Singapour", Montreal: "Montréal",
  "Sao Paulo": "São Paulo", Bogota: "Bogota", Cartagena: "Carthagène", Prague: "Prague", Belgrade: "Belgrade",
  Taipei: "Taipei", Istanbul: "Istanbul", Kyiv: "Kyiv", Moscow: "Moscou", "A Coruna": "La Corogne", Zaragoza: "Saragosse",
  "Santa Cruz De Tenerife": "Santa Cruz de Tenerife", "Castello De La Plana": "Castellón de la Plana",
};

/** "Berlin (Berlin)" -> "Berlin" ; "London (England)" -> "Londres". */
export function cityLabel(providerName: string) {
  const base = providerName.replace(/\s*\(.*\)\s*$/, "").trim();
  return CITY_FR[base] ?? base;
}
