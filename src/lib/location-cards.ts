// Pokémon GO's special backgrounds: location cards ("lc_…", from an event or place) and special
// backgrounds ("sb_…", from global events). The images are in the owner's Cloudinary
// Pokemon-Go-Assets/location-cards folder under these exact names (from PokeMiners/pogo_assets'
// Images/LocationCards). The game data doesn't say which Pokémon can have which background (a
// location card goes on any Pokémon caught there), so every Pokémon is offered every one.

import { gameImage } from "./game-images";

/** Every background's file name, without ".png". */
export const LOCATION_CARDS = [
  "lc_2025_kr_pyeongchangWinterFestival",
  "lc_2026_BR_001",
  "lc_2026_ComicCon_Malaga",
  "lc_2026_gowa_mexicocity",
  "lc_2026_gowa_sendai",
  "lc_2026_jp_green",
  "lc_2026_jp_jetblue",
  "lc_2026_jp_red",
  "lc_2026_NPB_belluna",
  "lc_2026_NPB_chunichiDragons",
  "lc_2026_NPB_hiroshimaCarp",
  "lc_2026_NPB_hokkaidoFighters",
  "lc_2026_NPB_koshienHanshinTigers",
  "lc_2026_NPB_kyocera",
  "lc_2026_NPB_rakutenEagles",
  "lc_2026_NPB_softbankHawks",
  "lc_2026_NPB_tokyoSwallows",
  "lc_2026_NPB_toyamaAllstars",
  "lc_2026_NPB_yokohamaStadium",
  "lc_2026_NPB_yomiuriGiants",
  "lc_2026_NPB_zozoMarine",
  "lc_2026_ppk_001",
  "lc_AirAdv2024_bali",
  "lc_AirAdv2024_jakarta",
  "lc_AirAdv2024_surabaya",
  "lc_AirAdv2024_yogyakarta",
  "lc_busanFireworksFestival_2025",
  "lc_carnivalFlamigo_cologne_2026",
  "lc_carnivalFlamigo_rio_2026",
  "lc_CherryBlossomFest2025_yeouido",
  "lc_CitySafari2023_barcelona_2023",
  "lc_CitySafari2023_mexicoCity_2023",
  "lc_CitySafari2023_seoul_2023",
  "lc_CitySafari2024_hongkong",
  "lc_CitySafari2024_incheon",
  "lc_CitySafari2024_milan",
  "lc_CitySafari2024_mumbai",
  "lc_CitySafari2024_santiago",
  "lc_CitySafari2024_saopaulo",
  "lc_CitySafari2024_singapore",
  "lc_CitySafari2024_tainan",
  "lc_CitySafari2025_amsterdam",
  "lc_CitySafari2025_bangkok",
  "lc_CitySafari2025_buenosAires",
  "lc_CitySafari2025_cancun",
  "lc_CitySafari2025_miami",
  "lc_CitySafari2025_sydney",
  "lc_CitySafari2025_valencia",
  "lc_CitySafari2025_vancouver",
  "lc_CitySafari2026_boston",
  "lc_CitySafari2026_brisbane",
  "lc_CitySafari2026_lisbon",
  "lc_CitySafari2026_marseille",
  "lc_CitySafari2026_munich",
  "lc_CitySafari2026_rio",
  "lc_CR_2026_001",
  "lc_ESA_citeDeEspace",
  "lc_ESA_ciudadDeLasArtes",
  "lc_ESA_euroSpaceCenter",
  "lc_ESA_scienceMuseumLondon",
  "lc_ESA_spaceCenterGermany",
  "lc_ESA_spaceExpoNL",
  "lc_fc2026_seoul",
  "lc_GoFest2023_london",
  "lc_GoFest2023_newyork",
  "lc_GoFest2023_osaka",
  "lc_GoFest2024_madrid",
  "lc_GoFest2024_newyork",
  "lc_GoFest2024_sendai",
  "lc_GoFest2025_jerseycity",
  "lc_GoFest2025_osaka",
  "lc_GoFest2025_paris",
  "lc_GoFest2026_chicago",
  "lc_GoFest2026_copenhagen",
  "lc_GoFest2026_tokyo",
  "lc_GoTour2023",
  "lc_GoTour2024_losAngeles",
  "lc_GoTour2025_losAngeles",
  "lc_GoTour2025_newTaipeiCity",
  "lc_GoTour2026_losAngeles",
  "lc_GoTour2026_tainan",
  "lc_GOWA_fukuoka",
  "lc_ID_CarFreeDay",
  "lc_Jangheung_Water_Festival_2025",
  "lc_JejuAirAdv2023",
  "lc_LotteGiants",
  "lc_MLB_arizonaDiamondbacks",
  "lc_MLB_baltimoreOrioles",
  "lc_MLB_bostonRedSox",
  "lc_MLB_chicagoWhitesox",
  "lc_MLB_clevelandGuardians",
  "lc_MLB_mariners",
  "lc_MLB_marlins",
  "lc_MLB_milwaukeeBrewers",
  "lc_MLB_minnesotaTwins",
  "lc_MLB_newyorkMets",
  "lc_MLB_sanFranciscoGiants",
  "lc_MLB_tampaBayRays",
  "lc_MLB_tampaBayRays2",
  "lc_MLB_texasRangers",
  "lc_MLB_washingtonNationals",
  "lc_nagasaki2025",
  "lc_nationalTrust_angleseyAbbey",
  "lc_nationalTrust_attinghampark",
  "lc_nationalTrust_beltonHouse",
  "lc_nationalTrust_calkeAbbey",
  "lc_nationalTrust_chirk",
  "lc_nationalTrust_cliveden",
  "lc_nationalTrust_clumberPark",
  "lc_nationalTrust_dunhamMassey",
  "lc_nationalTrust_fountainsAbbeyEstate",
  "lc_nationalTrust_gibslide",
  "lc_nationalTrust_hanbury",
  "lc_nationalTrust_hardwick",
  "lc_nationalTrust_killerton",
  "lc_nationalTrust_kingstonLacy",
  "lc_nationalTrust_lacock",
  "lc_nationalTrust_lymePark",
  "lc_nationalTrust_mottisfont",
  "lc_nationalTrust_mountStewart",
  "lc_nationalTrust_nymans",
  "lc_nationalTrust_polesden",
  "lc_nationalTrust_scotneyCastle",
  "lc_nationalTrust_stourhead",
  "lc_nationalTrust_stoweGardenPark",
  "lc_nationalTrust_tredegarHouse",
  "lc_nationalTrust_trelissick",
  "lc_nationalTrust_tyntesfield",
  "lc_nationalTrust_whimpole",
  "lc_NFL_cardinals",
  "lc_NFL_cardinals_2026",
  "lc_nightOut2026_LA",
  "lc_nightOut2026_London",
  "lc_OsakaEvent2025_01",
  "lc_OsakaEvent2025_02",
  "lc_OsakaEvent2025_03",
  "lc_Paris2025_01",
  "lc_Paris2025_02",
  "lc_pokecenter_fukuoka",
  "lc_pokecenter_GOLab",
  "lc_pokecenter_hiroshima",
  "lc_pokecenter_kagawa",
  "lc_pokecenter_kanazawa",
  "lc_pokecenter_kyoto",
  "lc_pokecenter_megaTokyo",
  "lc_pokecenter_nagoya",
  "lc_pokecenter_okinawa",
  "lc_pokecenter_osaka",
  "lc_pokecenter_osakaDX",
  "lc_pokecenter_sapporo",
  "lc_pokecenter_shibuya",
  "lc_pokecenter_skytreeTown",
  "lc_pokecenter_tohoku",
  "lc_pokecenter_tokyoBay",
  "lc_pokecenter_tokyoDX",
  "lc_pokecenter_yokohama",
  "lc_pokelid_aichi",
  "lc_pokelid_akita",
  "lc_pokelid_aomori",
  "lc_pokelid_chiba",
  "lc_pokelid_ehime",
  "lc_pokelid_fukui",
  "lc_pokelid_fukuoka",
  "lc_pokelid_fukushima",
  "lc_pokelid_gifu",
  "lc_pokelid_gunma",
  "lc_pokelid_hokkaido",
  "lc_pokelid_hyogo",
  "lc_pokelid_ibaraki",
  "lc_pokelid_ishikawa",
  "lc_pokelid_iwate",
  "lc_pokelid_kagawa",
  "lc_pokelid_kagoshima",
  "lc_pokelid_kanagawa",
  "lc_pokelid_kochi",
  "lc_pokelid_kyoto",
  "lc_pokelid_mie",
  "lc_pokelid_miyagi",
  "lc_pokelid_miyazaki",
  "lc_pokelid_nagano",
  "lc_pokelid_nagasaki",
  "lc_pokelid_nara",
  "lc_pokelid_niigata",
  "lc_pokelid_okayama",
  "lc_pokelid_okinawa",
  "lc_pokelid_osaka",
  "lc_pokelid_saga",
  "lc_pokelid_saitama",
  "lc_pokelid_shiga",
  "lc_pokelid_shimane",
  "lc_pokelid_shizuoka",
  "lc_pokelid_tochigi",
  "lc_pokelid_tokushima",
  "lc_pokelid_tokyo",
  "lc_pokelid_tottori",
  "lc_pokelid_toyama",
  "lc_pokelid_wakayama",
  "lc_pokelid_yamagata",
  "lc_pokelid_yamaguchi",
  "lc_pokopia2026",
  "lc_roadtrip2025_berlin",
  "lc_roadtrip2025_cologne",
  "lc_roadtrip2025_hague",
  "lc_roadtrip2025_london",
  "lc_roadtrip2025_manchester",
  "lc_roadtrip2025_paris",
  "lc_roadtrip2025_valencia",
  "lc_stampRally2025_Jeju",
  "lc_taipeiAmusementPark_2025",
  "lc_taipeiFlowerFestival_2026",
  "lc_TokMun_koto",
  "lc_TokMun_minato",
  "lc_TokMun_shinagawa",
  "lc_tpc30th_malaysia",
  "lc_tpc30th_philippines",
  "lc_tpc30th_singapore",
  "lc_tpc30th_taiwan",
  "lc_Wcs2024_honolulu",
  "lc_Wcs2025_anaheim",
  "lc_Wcs2026_sanFrancisco",
  "sb_2024_decemberCdRecap",
  "sb_9thAnniversary",
  "sb_arraia_2026",
  "sb_black",
  "sb_champions_2026",
  "sb_Community_2026",
  "sb_Concierge2025",
  "sb_DiaDeMuertos_2026",
  "sb_duolingo_2026",
  "sb_FestivalofColors_2026",
  "sb_GoFest2024_radiance",
  "sb_GoFest2024_umbra",
  "sb_GoFest2024_wormhole",
  "sb_GoFest2024_wormhole_moon",
  "sb_GoFest2024_wormhole_sun",
  "sb_GoFest2025",
  "sb_GoFest2025_Eternatus",
  "sb_gofest2026_global_2",
  "sb_GoFest2026_mewtwo",
  "sb_GoTour2025_black",
  "sb_GoTour2025_black_white",
  "sb_GoTour2025_enigma",
  "sb_GoTour2025_white",
  "sb_GoTour2026_diamond",
  "sb_GoTour2026_gold",
  "sb_GoTour2026_mega",
  "sb_GoTour2026_pearl",
  "sb_GoTour2026_ruby",
  "sb_GoTour2026_sapphire",
  "sb_GoTour2026_silver",
  "sb_GoTour2026_x",
  "sb_GoTour2026_y",
  "sb_GOWA_fukuoka",
  "sb_GOWA2025_Global",
  "sb_GOWA2026_GLOBAL",
  "sb_lego_2026",
  "sb_MidAutumn",
  "sb_ObservatoryExhibitionTour",
  "sb_PatternWild",
  "sb_s24_sep_2026",
  "sb_Season17_DuelDestiny",
  "sb_Season18_MightAndMastery",
  "sb_Season19_DelightfulDays",
  "sb_Season20_TalesOfTransformation",
  "sb_TeamLeader_blue",
  "sb_TeamLeader_red",
  "sb_TeamLeader_yellow",
  "sb_WorldSpecial_Blue",
] as const;
export type LocationCard = (typeof LOCATION_CARDS)[number];

/**
 * Backgrounds replaced by a new version (the old file stays in Cloudinary): a Pokémon saved with
 * the old name shows the new one, and is saved with it next time.
 */
const REPLACED: Record<string, LocationCard> = {
  sb_GoFest2026_global: "sb_gofest2026_global_2",
};

/** A saved background's current name (the new version of a replaced one). */
export const currentLocationCard = (name: string): string => REPLACED[name] ?? name;

export const isLocationCard = (name: string): name is LocationCard =>
  (LOCATION_CARDS as readonly string[]).includes(name);

/** Words in file names that aren't plain English, written out ("gofest" → "GO Fest"). Keys are
 * lower case, matched against a whole piece of the name. */
const WORDS: Record<string, string> = {
  adv: "Adventures",
  airadv: "Air Adventures",
  attinghampark: "Attingham Park",
  br: "Brazil",
  cd: "Community Day",
  citysafari: "City Safari",
  comiccon: "Comic Con",
  esa: "ESA",
  fc: "FC",
  festivalofcolors: "Festival of Colors",
  global: "Global",
  gofest: "GO Fest",
  golab: "GO Lab",
  gotour: "GO Tour",
  gowa: "GO Wild Area",
  hongkong: "Hong Kong",
  id: "Indonesia",
  jerseycity: "Jersey City",
  jetblue: "JetBlue",
  jp: "Japan",
  kr: "Korea",
  la: "LA",
  mexicocity: "Mexico City",
  mlb: "MLB",
  newyork: "New York",
  nfl: "NFL",
  npb: "NPB",
  pokecenter: "Pokémon Center",
  pokelid: "Poké Lid",
  saopaulo: "São Paulo",
  tokmun: "Tokyo",
  tpc30th: "Pokémon 30th Anniversary",
  wcs: "World Championships",
  whitesox: "White Sox",
};

/** Names the rules below get wrong, written out. */
const LABELS: Partial<Record<LocationCard, string>> = {
  // A new version of GO Fest 2026 Global, not a second background.
  sb_gofest2026_global_2: "GO Fest 2026 Global",
};

/** Joining words that stay lower case inside a name. */
const SMALL = new Set(["and", "of", "de", "las", "the"]);

const capitalize = (word: string) => word.charAt(0).toUpperCase() + word.slice(1);

/** One piece of a name ("GoFest2024", "chunichiDragons") as display words. */
function words(piece: string): string[] {
  const known = WORDS[piece.toLowerCase()];
  if (known) return [known];
  if (/^[a-z]\d+$/i.test(piece)) return [piece.toUpperCase()]; // "s24"
  if (/^\d+$/.test(piece)) return [piece];
  // Letters and digits apart ("GoFest2024", "Season17"), but keep ordinals ("9th").
  const parts = piece
    .replace(/([a-z])(\d)/gi, "$1 $2")
    .replace(/(\d)(?!(?:st|nd|rd|th)\b|(?:st|nd|rd|th)[A-Z])([a-z])/gi, "$1 $2")
    .split(" ");
  return parts.flatMap((part) => {
    const whole = WORDS[part.toLowerCase()];
    if (whole) return [whole];
    // camelCase and runs of capitals ("osakaDX", "GOLab", "DuelDestiny").
    return part
      .replace(/([a-z])([A-Z])/g, "$1 $2")
      .replace(/([A-Z]+)([A-Z][a-z])/g, "$1 $2")
      .split(" ")
      .map((w) => {
        const lower = w.toLowerCase();
        if (WORDS[lower]) return WORDS[lower];
        if (SMALL.has(lower)) return lower;
        // A short word with no vowels is an abbreviation ("ppk").
        if (/^[^aeiou\d]{2,3}$/i.test(w)) return w.toUpperCase();
        return capitalize(w);
      });
  });
}

/**
 * A readable name from a background's file name: "lc_GoFest2024_madrid" → "GO Fest 2024 Madrid",
 * "lc_2026_NPB_hiroshimaCarp" → "NPB Hiroshima Carp 2026", "lc_OsakaEvent2025_01" → "Osaka Event
 * 2025 #1". A leading year moves to the end; a repeated year shows once.
 */
export function locationCardLabel(name: string): string {
  name = currentLocationCard(name);
  const fixed = LABELS[name as LocationCard];
  if (fixed) return fixed;
  const pieces = name.replace(/^(lc|sb)_/, "").split("_");
  let sequence: string | null = null;
  if (pieces.length > 1 && /^0\d+$/.test(pieces.at(-1)!)) {
    sequence = String(Number(pieces.pop()));
  }
  let out = pieces.flatMap(words);
  if (/^\d{4}$/.test(out[0] ?? "") && out.length > 1) out = [...out.slice(1), out[0]!];
  out = out.filter((w, i) => !/^\d{4}$/.test(w) || out.indexOf(w) === i);
  if (out[0]) out[0] = capitalize(out[0]);
  return out.join(" ") + (sequence ? ` #${sequence}` : "");
}

/**
 * Whether every word typed appears in a background's name, its name without spaces, or its file
 * name, ignoring case and accents: "gofest 2024" and "go fest 2024" both find "GO Fest 2024
 * Madrid", "sao paulo" finds "São Paulo".
 */
export function locationCardMatches(name: string, query: string): boolean {
  const fold = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const label = fold(locationCardLabel(name));
  const haystack = `${label} ${label.replace(/\s+/g, "")} ${fold(name)}`;
  return fold(query)
    .split(/\s+/)
    .filter(Boolean)
    .every((word) => haystack.includes(word));
}

/** "lc_…" files are location cards; "sb_…" files are special backgrounds. */
export const isSpecialBackground = (name: string) => name.startsWith("sb_");

/**
 * Backgrounds whose scene stops short of the bottom, leaving an empty (transparent or white) strip:
 * how many rows from the top hold the scene. Measured from the PNGs; the rest fill the image. All
 * of these are 512 pixels wide (SCENE_WIDTH).
 */
const SCENE_WIDTH = 512;
const SCENE_HEIGHT: Partial<Record<LocationCard, number>> = {
  lc_AirAdv2024_bali: 415,
  lc_AirAdv2024_jakarta: 450,
  lc_AirAdv2024_surabaya: 442,
  lc_AirAdv2024_yogyakarta: 422,
  lc_CherryBlossomFest2025_yeouido: 392,
  lc_CitySafari2023_barcelona_2023: 440,
  lc_CitySafari2023_mexicoCity_2023: 422,
  lc_CitySafari2023_seoul_2023: 425,
  lc_CitySafari2024_hongkong: 488,
  lc_CitySafari2024_incheon: 428,
  lc_CitySafari2024_milan: 483,
  lc_CitySafari2024_mumbai: 489,
  lc_CitySafari2024_santiago: 387,
  lc_CitySafari2024_saopaulo: 392,
  lc_CitySafari2024_singapore: 372,
  lc_CitySafari2025_amsterdam: 464,
  lc_CitySafari2025_bangkok: 451,
  lc_CitySafari2025_cancun: 395,
  lc_CitySafari2025_valencia: 478,
  lc_CitySafari2025_vancouver: 503,
  lc_CitySafari2026_boston: 506,
  lc_CitySafari2026_brisbane: 506,
  lc_GOWA_fukuoka: 439,
  lc_GoFest2023_london: 470,
  lc_GoFest2023_osaka: 410,
  lc_GoFest2024_newyork: 480,
  lc_GoFest2024_sendai: 440,
  lc_GoFest2025_jerseycity: 498,
  lc_GoFest2025_osaka: 468,
  lc_GoFest2025_paris: 437,
  lc_GoTour2023: 476,
  lc_GoTour2024_losAngeles: 434,
  lc_GoTour2025_losAngeles: 451,
  lc_GoTour2025_newTaipeiCity: 441,
  lc_JejuAirAdv2023: 430,
  lc_LotteGiants: 430,
  lc_MLB_arizonaDiamondbacks: 458,
  lc_MLB_baltimoreOrioles: 380,
  lc_MLB_bostonRedSox: 410,
  lc_MLB_chicagoWhitesox: 404,
  lc_MLB_clevelandGuardians: 473,
  lc_MLB_mariners: 440,
  lc_MLB_marlins: 414,
  lc_MLB_milwaukeeBrewers: 405,
  lc_MLB_minnesotaTwins: 430,
  lc_MLB_newyorkMets: 433,
  lc_MLB_sanFranciscoGiants: 430,
  lc_MLB_tampaBayRays: 399,
  lc_MLB_texasRangers: 392,
  lc_MLB_washingtonNationals: 412,
  lc_OsakaEvent2025_01: 407,
  lc_OsakaEvent2025_02: 470,
  lc_Paris2025_01: 447,
  lc_Paris2025_02: 440,
  lc_Wcs2025_anaheim: 422,
  lc_busanFireworksFestival_2025: 394,
  lc_nagasaki2025: 440,
  lc_pokelid_aichi: 489,
  lc_pokelid_aomori: 427,
  lc_pokelid_fukuoka: 440,
  lc_pokelid_fukushima: 423,
  lc_pokelid_ibaraki: 418,
  lc_pokelid_ishikawa: 490,
  lc_pokelid_kagoshima: 442,
  lc_pokelid_miyazaki: 391,
  lc_pokelid_nagasaki: 498,
  lc_pokelid_niigata: 416,
  lc_pokelid_okayama: 405,
  lc_pokelid_okinawa: 408,
  lc_pokelid_shizuoka: 504,
  lc_pokelid_tokushima: 495,
  lc_roadtrip2025_berlin: 447,
  lc_roadtrip2025_cologne: 470,
  lc_roadtrip2025_hague: 432,
  lc_roadtrip2025_manchester: 494,
  lc_roadtrip2025_paris: 455,
  lc_taipeiAmusementPark_2025: 379,
};

/** The background's image in Cloudinary, `width` CSS pixels wide, without any empty strip. */
export function locationCardUrl(name: string, width: number): string {
  name = currentLocationCard(name);
  const height = SCENE_HEIGHT[name as LocationCard];
  return gameImage(`Pokemon-Go-Assets/location-cards/${name}.png`, {
    width,
    keepTop: height ? { width: SCENE_WIDTH, height } : undefined,
  });
}
