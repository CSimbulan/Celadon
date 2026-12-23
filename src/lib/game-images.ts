// Pokémon GO images (team emblems, type icons, backgrounds and species art) and the owner's own
// team backgrounds, hosted on the owner's Cloudinary account in the Pokemon-Go-Assets and Pokemon
// folders. The game images were mined by PokeMiners/pogo_assets and are © Niantic and The Pokémon
// Company (used in a personal fan tool).
// Cloudinary adds a random suffix to uploaded files by default, so team/type images are listed
// here exactly as uploaded. Species art in the Pokemon folder is uploaded (and kept, after
// scripts/cloudinary-strip-suffixes.mts) with "Unique filename" off, so its file names match the
// game data's own ("pm890.icon.png") and pokemonImage can build a URL straight from them.
// Medal art in Pokemon-Go-Assets/medals is uploaded the same way, as "<name>-<rank>.png", and so
// are the item pictures in Pokemon-Go-Assets/items.

import type { PokemonType } from "./pokemon-types";
import type { Team } from "./teams";

const BASE = "https://res.cloudinary.com/dqhd5slcy/image/upload/";

/**
 * A full image URL. Cloudinary picks the best format and quality for the browser (f_auto, q_auto)
 * and makes a copy at double the given size, for sharp screens. With a width only, it scales down;
 * with a width and a height, it fills that box exactly, cropping evenly from the middle.
 */
export function gameImage(
  path: string,
  {
    width,
    height,
    keepTop,
    trim,
  }: {
    width?: number;
    height?: number;
    /**
     * First keep only the top of the original, this size in its own pixels (cuts off an empty
     * strip at the bottom). Both sizes are needed: with a height only, Cloudinary crops a square.
     */
    keepTop?: { width: number; height: number };
    /** First cut off the empty (transparent) space around the image. */
    trim?: boolean;
  } = {},
): string {
  const transform = [
    height && "c_fill,g_center",
    "f_auto",
    "q_auto",
    width && `w_${width * 2}`,
    height && `h_${height * 2}`,
  ]
    .filter(Boolean)
    .join(",");
  const crop = keepTop ? `c_crop,g_north,w_${keepTop.width},h_${keepTop.height}/` : "";
  return `${BASE}${trim ? "e_trim/" : ""}${crop}${transform}/${path}`;
}

/**
 * One Pokémon's game icon from the owner's Cloudinary "Pokemon" folder, from `fileName` as the
 * game data gives it ("pm890.icon.png", PokemonEntry.icon / shinyIcon) — not guaranteed to exist
 * there (the game data lists far more Pokémon than are uploaded), so callers should fall back to
 * something else if the image fails to load (see PokemonAvatar). Trimmed of the empty space
 * around it, then fit inside a box twice `size` (sharp at up to `size` CSS pixels on a retina
 * screen), without cropping or padding, so the image is often not square (PokemonAvatar fits it
 * into a square). The usual size is for avatars and the search picker.
 */
export function pokemonImage(fileName: string, size = 48): string {
  return `${BASE}e_trim/c_fit,w_${size * 2},h_${size * 2},f_auto,q_auto/Pokemon/${uploadedName(fileName)}`;
}

/** The name a game icon is uploaded under (see UPLOADED_AS): usually the same. */
export const uploadedName = (fileName: string) => UPLOADED_AS[fileName] ?? fileName;

/**
 * Icons uploaded under another name than the game data gives: the regular forms of Kyurem and
 * Genesect are "pm646.icon.png" in the game data but "pm646.fNORMAL.icon.png" in the folder
 * (checked against the whole folder, December 2026), and the shiny Hero of Many Battles Zacian
 * and Zamazenta are only there as "pm888.fHERO.s.icon.png" (their normal icons are there both
 * ways).
 */
const UPLOADED_AS: Record<string, string> = {
  "pm646.icon.png": "pm646.fNORMAL.icon.png",
  "pm646.s.icon.png": "pm646.fNORMAL.s.icon.png",
  "pm649.icon.png": "pm649.fNORMAL.icon.png",
  "pm649.s.icon.png": "pm649.fNORMAL.s.icon.png",
  "pm888.s.icon.png": "pm888.fHERO.s.icon.png",
  "pm889.s.icon.png": "pm889.fHERO.s.icon.png",
};

/** Team emblems (418×445). */
export const TEAM_EMBLEMS: Record<Team, string> = {
  MYSTIC: "v1796116555/Pokemon-Go-Assets/teams/mystic_igu4gs.png",
  VALOR: "v1796116556/Pokemon-Go-Assets/teams/valor_vmaw6o.png",
  INSTINCT: "v1796116555/Pokemon-Go-Assets/teams/instinct_f758yj.png",
  NONE: "v1796116556/Pokemon-Go-Assets/teams/none_w7cyx9.png",
};

/**
 * The owner's own team backgrounds (about 3:1, dots fading into bubbles; Mystic 2172×724, the
 * others 2000×667), one per team and one for no team. The app crops whatever strip it needs from
 * the middle (see TeamBanner).
 */
export const TEAM_BACKGROUNDS: Record<Team, string> = {
  MYSTIC: "v1796119346/Pokemon-Go-Assets/team-backgrounds/mystic-banner_xe41qb.png",
  VALOR: "v1796326914/Pokemon-Go-Assets/team-backgrounds/valor-banner-2.webp",
  INSTINCT: "v1796326914/Pokemon-Go-Assets/team-backgrounds/instinct-banner-2.webp",
  NONE: "v1796326913/Pokemon-Go-Assets/team-backgrounds/noteam-banner-2.webp",
};

/**
 * The 2000×667 backgrounds' dots fade out before they end, so a strip from the middle shows almost
 * none. For an account card's header, keep only their top 602px first: the strip then starts 32%
 * down, showing the same band of dots over bubbles as Mystic's middle strip.
 */
export const TEAM_BACKGROUND_CARD_TOP: Partial<Record<Team, { width: number; height: number }>> = {
  VALOR: { width: 2000, height: 602 },
  INSTINCT: { width: 2000, height: 602 },
  NONE: { width: 2000, height: 602 },
};

/** Small badges for a Pokémon's state: the game's gold shiny badge (42×42), the purple shadow
 * flame and the purified burst (64×64). */
export const STATUS_ICONS = {
  shiny: "v1796149282/Pokemon-Go-Assets/status-icons/shiny_icon.png",
  shadow: "v1796148563/Pokemon-Go-Assets/status-icons/ic_shadow.png",
  purified: "v1796148572/Pokemon-Go-Assets/status-icons/ic_purified.png",
} as const;

/**
 * The game's Dynamax (pink outline) and Gigantamax (solid magenta) symbols (512×512, from the
 * Pokémon GO wiki), shown behind a Max Pokémon on its card.
 */
export const MAX_ICONS = {
  dynamax: "v1796614899/Pokemon-Go-Assets/status-icons/ic_dynamax.png",
  gigantamax: "v1796614899/Pokemon-Go-Assets/status-icons/ic_gigantamax.png",
} as const;

/**
 * Item pictures, used as column headings: the Rare Candies (256×256) are from the Pokémon GO wiki,
 * the others from pogo_assets (the green Premium Battle Pass stands for Raid Passes). The files
 * have different amounts of empty space around the item (Rare Candy fills little more than half of
 * its file), so show them with `trim`.
 */
export const ITEM_ICONS = {
  raidPasses: "Pokemon-Go-Assets/items/raid-pass.png",
  remoteRaidPasses: "Pokemon-Go-Assets/items/remote-raid-pass.png",
  maxParticles: "Pokemon-Go-Assets/items/max-particles.png",
  coins: "Pokemon-Go-Assets/items/coins.png",
  rareCandy: "v1797510751/Pokemon-Go-Assets/items/rare-candy.png",
  rareCandyXl: "v1797510751/Pokemon-Go-Assets/items/rare-candy-xl.png",
} as const;

/** Round type badges (64×64). */
export const TYPE_ICONS: Record<PokemonType, string> = {
  NORMAL: "v1796116568/Pokemon-Go-Assets/types/normal_xobavp.png",
  FIRE: "v1796116566/Pokemon-Go-Assets/types/fire_cyeql9.png",
  WATER: "v1796116570/Pokemon-Go-Assets/types/water_er6idt.png",
  GRASS: "v1796116567/Pokemon-Go-Assets/types/grass_md72zq.png",
  ELECTRIC: "v1796116565/Pokemon-Go-Assets/types/electric_xaqfd7.png",
  ICE: "v1796116568/Pokemon-Go-Assets/types/ice_cax81h.png",
  FIGHTING: "v1796116566/Pokemon-Go-Assets/types/fighting_k9zdf0.png",
  POISON: "v1796116569/Pokemon-Go-Assets/types/poison_zwotyg.png",
  GROUND: "v1796116568/Pokemon-Go-Assets/types/ground_jktzae.png",
  FLYING: "v1796116566/Pokemon-Go-Assets/types/flying_kdeo4j.png",
  PSYCHIC: "v1796116569/Pokemon-Go-Assets/types/psychic_qbajuv.png",
  BUG: "v1796116563/Pokemon-Go-Assets/types/bug_u1kmyq.png",
  ROCK: "v1796116569/Pokemon-Go-Assets/types/rock_rzjhyq.png",
  GHOST: "v1796116567/Pokemon-Go-Assets/types/ghost_i2xelk.png",
  DRAGON: "v1796116565/Pokemon-Go-Assets/types/dragon_rtu2io.png",
  DARK: "v1796116564/Pokemon-Go-Assets/types/dark_auvizr.png",
  STEEL: "v1796116570/Pokemon-Go-Assets/types/steel_oazric.png",
  FAIRY: "v1796116565/Pokemon-Go-Assets/types/fairy_kiiwno.png",
};

/** Soft per-type backgrounds (256×256), and one for no type. */
export const TYPE_BACKGROUNDS: Record<PokemonType | "DEFAULT", string> = {
  NORMAL: "v1796116561/Pokemon-Go-Assets/type-backgrounds/normal_wqnsht.png",
  FIRE: "v1796116559/Pokemon-Go-Assets/type-backgrounds/fire_iykiab.png",
  WATER: "v1796116563/Pokemon-Go-Assets/type-backgrounds/water_s11pjt.png",
  GRASS: "v1796116561/Pokemon-Go-Assets/type-backgrounds/grass_jtcv1a.png",
  ELECTRIC: "v1796116558/Pokemon-Go-Assets/type-backgrounds/electric_kvjdqx.png",
  ICE: "v1796116561/Pokemon-Go-Assets/type-backgrounds/ice_dsqb1m.png",
  FIGHTING: "v1796116559/Pokemon-Go-Assets/type-backgrounds/fighting_fowv3m.png",
  POISON: "v1796116562/Pokemon-Go-Assets/type-backgrounds/poison_jp6z6o.png",
  GROUND: "v1796116561/Pokemon-Go-Assets/type-backgrounds/ground_hgu91k.png",
  FLYING: "v1796116560/Pokemon-Go-Assets/type-backgrounds/flying_bagr2g.png",
  PSYCHIC: "v1796116562/Pokemon-Go-Assets/type-backgrounds/psychic_myauaa.png",
  BUG: "v1796116557/Pokemon-Go-Assets/type-backgrounds/bug_qnbjjy.png",
  ROCK: "v1796116563/Pokemon-Go-Assets/type-backgrounds/rock_nkchwh.png",
  GHOST: "v1796116560/Pokemon-Go-Assets/type-backgrounds/ghost_b4bnwt.png",
  DRAGON: "v1796116558/Pokemon-Go-Assets/type-backgrounds/dragon_cceqrt.png",
  DARK: "v1796116557/Pokemon-Go-Assets/type-backgrounds/dark_cembvl.png",
  STEEL: "v1796116563/Pokemon-Go-Assets/type-backgrounds/steel_ozouko.png",
  FAIRY: "v1796116558/Pokemon-Go-Assets/type-backgrounds/fairy_jg6ffx.png",
  DEFAULT: "v1796116557/Pokemon-Go-Assets/type-backgrounds/default_kpfjkm.png",
};

/**
 * Medal pictures, in the Cloudinary folder Pokemon-Go-Assets/medals (uploaded with "Unique
 * filename" off), from the Pokémon GO wiki's Medal assets category: "<name>-<rank>.png", rank
 * bronze, silver, gold, platinum, or none (the grey outline shown before bronze). Built-in medals
 * only; a medal of the owner's own has no picture. Depot Agent is "rail-staff" (the game's own
 * name for it).
 */
const MEDAL_IMAGE_NAMES: Record<string, string> = {
  JOGGER: "jogger",
  COLLECTOR: "collector",
  SCIENTIST: "scientist",
  BREEDER: "breeder",
  BACKPACKER: "backpacker",
  FISHER: "fisher",
  YOUNGSTER: "youngster",
  PIKACHU_FAN: "pikachu-fan",
  BERRY_MASTER: "berry-master",
  GYM_LEADER: "gym-leader",
  GENTLEMAN: "gentleman",
  PILOT: "pilot",
  IDOL: "idol",
  CAMERAMAN: "cameraman",
  PURIFIER: "purifier",
  SUCCESSOR: "successor",
  UNOWN: "unown",
  BATTLE_GIRL: "battle-girl",
  ACE_TRAINER: "ace-trainer",
  CHAMPION: "champion",
  BATTLE_LEGEND: "battle-legend",
  HERO: "hero",
  ULTRA_HERO: "ultra-hero",
  GREAT_LEAGUE: "great-league",
  ULTRA_LEAGUE: "ultra-league",
  MASTER_LEAGUE: "master-league",
  KANTO: "kanto",
  JOHTO: "johto",
  HOENN: "hoenn",
  SINNOH: "sinnoh",
  UNOVA: "unova",
  KALOS: "kalos",
  ALOLA: "alola",
  GALAR: "galar",
  PALDEA: "paldea",
  // Wiki file names that differ from the medal: small/large are Tiny/Jumbo Pokémon Collector,
  // researcher is Pokémon Ranger, contest is Showcase Star.
  SIGHTSEER: "sightseer",
  TINY_COLLECTOR: "small",
  JUMBO_COLLECTOR: "large",
  VIVILLON_COLLECTOR: "vivillon-collector",
  POKEMON_RANGER: "researcher",
  BEST_BUDDY: "best-buddy",
  FRIEND_FINDER: "friend-finder",
  LIFE_OF_THE_PARTY: "life-of-the-party",
  MEGA_EVOLUTION_GURU: "mega-evolution-guru",
  PICNICKER: "picnicker",
  EXPERT_NAVIGATOR: "expert-navigator",
  TRIATHLETE: "triathlete",
  SHOWCASE_STAR: "contest",
  WAYFARER: "wayfarer",
  COMMUNITY_MEMBER: "community-member",
  RISING_STAR: "rising-star",
  RISING_STAR_DUO: "rising-star-duo",
  RAID_EXPERT: "raid-expert",
  HISUI: "hisui",
  TYPE_NORMAL: "schoolkid",
  TYPE_FIRE: "kindler",
  TYPE_WATER: "swimmer",
  TYPE_GRASS: "gardener",
  TYPE_ELECTRIC: "rocker",
  TYPE_ICE: "skier",
  TYPE_FIGHTING: "black-belt",
  TYPE_POISON: "punk-girl",
  TYPE_GROUND: "ruin-maniac",
  TYPE_FLYING: "bird-keeper",
  TYPE_PSYCHIC: "psychic",
  TYPE_BUG: "bug-catcher",
  TYPE_ROCK: "hiker",
  TYPE_GHOST: "hex-maniac",
  TYPE_DRAGON: "dragon-tamer",
  TYPE_DARK: "delinquent",
  TYPE_STEEL: "rail-staff",
  TYPE_FAIRY: "fairy-tale-girl",
};

/** Built-in medal keys with a picture (a unit test checks every built-in medal has one). */
export const MEDAL_IMAGE_KEYS: ReadonlySet<string> = new Set(Object.keys(MEDAL_IMAGE_NAMES));

/**
 * A medal's picture for a tier (null: the no-rank outline), `size` CSS pixels wide, or null for a
 * medal without one (the owner's own).
 */
export function medalImage(
  key: string,
  tier: "BRONZE" | "SILVER" | "GOLD" | "PLATINUM" | null,
  size: number,
): string | null {
  const name = MEDAL_IMAGE_NAMES[key];
  if (!name) return null;
  const rank = tier ? tier.toLowerCase() : "none";
  return gameImage(`Pokemon-Go-Assets/medals/${name}-${rank}.png`, { width: size });
}
