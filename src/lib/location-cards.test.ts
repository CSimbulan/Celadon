import { describe, expect, it } from "vitest";
import {
  currentLocationCard,
  isLocationCard,
  LOCATION_CARDS,
  locationCardLabel,
  locationCardMatches,
  locationCardUrl,
} from "./location-cards";
import { ownedPokemon, ownedPokemonSchema } from "./owned-pokemon";

describe("location card search", () => {
  it("finds a background by its name, with or without spaces", () => {
    const madrid = "lc_GoFest2024_madrid";
    expect(locationCardMatches(madrid, "go fest 2024")).toBe(true);
    expect(locationCardMatches(madrid, "gofest 2024")).toBe(true);
    expect(locationCardMatches(madrid, "GOFEST madrid")).toBe(true);
    expect(locationCardMatches(madrid, "safari")).toBe(false);
    expect(locationCardMatches("lc_CitySafari2024_saopaulo", "são paulo")).toBe(true);
    expect(locationCardMatches("lc_CitySafari2024_saopaulo", "sao paulo")).toBe(true);
  });

  it("finds the GO Fest 2025 Eternatus background by Dark Skies, and only that one", () => {
    const found = (query: string) => LOCATION_CARDS.filter((c) => locationCardMatches(c, query));
    expect(found("dark skies")).toEqual(["sb_GoFest2025_Eternatus"]);
    expect(found("Dark Skies 2025")).toEqual(["sb_GoFest2025_Eternatus"]);
    expect(found("eternatus")).toEqual(["sb_GoFest2025_Eternatus"]);
  });
});

describe("location card images", () => {
  it("cuts off the empty strip under a scene that stops short", () => {
    expect(locationCardUrl("lc_AirAdv2024_jakarta", 240)).toBe(
      "https://res.cloudinary.com/dqhd5slcy/image/upload/c_crop,g_north,w_512,h_450/f_auto,q_auto,w_480/Pokemon-Go-Assets/location-cards/lc_AirAdv2024_jakarta.png",
    );
  });

  it("cuts off a black strip, and one under a larger image", () => {
    expect(locationCardUrl("sb_GoFest2025", 240)).toContain("/c_crop,g_north,w_512,h_366/");
    expect(locationCardUrl("sb_2024_decemberCdRecap", 240)).toContain(
      "/c_crop,g_north,w_1024,h_823/",
    );
  });

  it("leaves a full scene as it is", () => {
    expect(locationCardUrl("lc_GoFest2024_madrid", 240)).toBe(
      "https://res.cloudinary.com/dqhd5slcy/image/upload/f_auto,q_auto,w_480/Pokemon-Go-Assets/location-cards/lc_GoFest2024_madrid.png",
    );
  });
});

describe("location card names", () => {
  it.each([
    ["lc_GoFest2024_madrid", "GO Fest 2024 Madrid"],
    ["lc_2026_NPB_hiroshimaCarp", "NPB Hiroshima Carp 2026"],
    ["lc_CitySafari2023_barcelona_2023", "City Safari 2023 Barcelona"],
    ["lc_CitySafari2024_saopaulo", "City Safari 2024 São Paulo"],
    ["lc_OsakaEvent2025_01", "Osaka Event 2025 #1"],
    ["lc_pokecenter_osakaDX", "Pokémon Center Osaka DX"],
    ["lc_pokecenter_GOLab", "Pokémon Center GO Lab"],
    ["lc_JejuAirAdv2023", "Jeju Air Adventures 2023"],
    ["lc_MLB_chicagoWhitesox", "MLB Chicago White Sox"],
    ["lc_ESA_ciudadDeLasArtes", "ESA Ciudad de las Artes"],
    ["sb_9thAnniversary", "9th Anniversary"],
    ["sb_10thAnniversary", "10th Anniversary"],
    ["sb_GoFest2025_Eternatus", "GO Fest 2025 Eternatus (Dark Skies)"],
    ["sb_zacian_go_fest_2025", "GO Fest 2025 Zacian"],
    ["sb_zamazenta_go_fest_2025", "GO Fest 2025 Zamazenta"],
    ["sb_2024_decemberCdRecap", "December Community Day Recap 2024"],
    ["sb_Season18_MightAndMastery", "Season 18 Might and Mastery"],
    ["sb_GoTour2026_x", "GO Tour 2026 X"],
    ["sb_GOWA2026_GLOBAL", "GO Wild Area 2026 Global"],
    ["lc_2026_jp_jetblue", "Japan JetBlue 2026"],
    ["lc_pokelid_gunma", "Poké Lid Gunma"],
    ["sb_duolingo_2026", "Duolingo 2026"],
    ["sb_champions_2026", "Champions 2026"],
    ["sb_gofest2026_global_2", "GO Fest 2026 Global"],
  ])("%s → %s", (name, label) => {
    expect(locationCardLabel(name)).toBe(label);
  });

  it("gives every background a name with no leftover underscores", () => {
    for (const name of LOCATION_CARDS) expect(locationCardLabel(name)).toMatch(/^[^_]+$/);
  });
});

describe("replaced backgrounds", () => {
  it("show and save as their new version", () => {
    expect(isLocationCard("sb_GoFest2026_global")).toBe(false);
    expect(currentLocationCard("sb_GoFest2026_global")).toBe("sb_gofest2026_global_2");
    expect(locationCardLabel("sb_GoFest2026_global")).toBe("GO Fest 2026 Global");
    expect(locationCardUrl("sb_GoFest2026_global", 240)).toContain("/sb_gofest2026_global_2.png");
    const saved = ownedPokemonSchema.parse({
      ...ownedPokemon("PIKACHU"),
      locationCard: "sb_GoFest2026_global",
    });
    expect(saved.locationCard).toBe("sb_gofest2026_global_2");
  });
});
