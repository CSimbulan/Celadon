import { expect, test } from "@playwright/test";

// The Pokémon picker on the development-only /dev/pokemon page, with the built-in sample list
// (dev:memory has no POKEMON_API_KEY).

test("search by name or dex number, filter by type and pick with the keyboard", async ({
  page,
}) => {
  await page.goto("/signin?next=%2Fdev%2Fpokemon");
  await page.getByLabel("Dev Email").fill(`picker-${Date.now()}@example.test`);
  await page.getByRole("button", { name: "Sign In (Dev)" }).click();
  await expect(page.getByRole("heading", { name: "Pokémon Picker" })).toBeVisible();

  const box = page.getByRole("combobox", { name: "Pokémon" });
  const options = page.getByRole("option");

  await box.fill("chu");
  // The dex number only shows up when the game icon isn't uploaded or fails to load, so it may
  // or may not be there for the base forms.
  await expect(options).toHaveText([
    /^(#25)?PikachuElectric$/i,
    /^(#26)?RaichuElectric$/i,
    // Costumes (Pikachu's Fall 2019) are picked from the Costume box, not searched for.
    /Raichu \(Alola\).*Psychic/i,
  ]);

  // A small typo still finds the Pokémon.
  await box.fill("rachu");
  await expect(options).toHaveText([/^(#26)?RaichuElectric$/i, /Raichu \(Alola\).*Psychic/i]);

  // Nothing close says so instead of showing nothing.
  await box.fill("xyzzy");
  await expect(page.getByText("No Pokémon match.")).toBeVisible();

  await box.fill("#26");
  await expect(options).toHaveCount(2);
  await box.press("ArrowDown");
  await box.press("Enter");
  await expect(box).toHaveValue("Raichu (Alola)");
  await expect(page.getByLabel("Picked Pokémon")).toContainText('"id": "RAICHU_ALOLA"');

  // A type filter alone lists that type's Pokémon.
  await page.getByRole("button", { name: "Clear" }).click();
  await page.getByLabel("Type Filter").selectOption("FIRE");
  await box.click();
  await expect(options).toHaveText([/Charmander/, /Charizard/, /Ho-Oh.*Legendary/, /Chandelure/]);
});
