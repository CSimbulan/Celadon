import { describe, expect, it } from "vitest";
import {
  LOCATION_CARDS,
  locationCardLabel,
  locationCardMatches,
  locationCardUrl,
} from "./location-cards";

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
});

describe("location card images", () => {
  it("cuts off the empty strip under a scene that stops short", () => {
    expect(locationCardUrl("lc_AirAdv2024_jakarta", 240)).toBe(
      "https://res.cloudinary.com/dqhd5slcy/image/upload/c_crop,g_north,w_512,h_450/f_auto,q_auto,w_480/Pokemon-Go-Assets/location-cards/lc_AirAdv2024_jakarta.png",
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
    ["sb_2024_decemberCdRecap", "December Community Day Recap 2024"],
    ["sb_Season18_MightAndMastery", "Season 18 Might and Mastery"],
    ["sb_GoTour2026_x", "GO Tour 2026 X"],
  ])("%s → %s", (name, label) => {
    expect(locationCardLabel(name)).toBe(label);
  });

  it("gives every background a name with no leftover underscores", () => {
    for (const name of LOCATION_CARDS) expect(locationCardLabel(name)).toMatch(/^[^_]+$/);
  });
});
