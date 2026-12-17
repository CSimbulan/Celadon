// Checks the Pokémon list's pictures against what's really uploaded to the owner's Cloudinary
// "Pokemon" folder (UPLOADED_ICONS, `npm run data:pokemon-icons`), so nobody waits for a picture
// that isn't there:
//   - a Pokémon whose own picture isn't uploaded shows the nearest one that is: a form shows its
//     plain Pokémon's, and a plain one the game only has in its forms (Vivillon) its first form's
//     (as does a form whose plain Pokémon has none, like Spinda's later patterns);
//     with none, `icon` is null and the dex number shows straight away;
//   - Mega (or Primal), Gigantamax and female pictures are found for the tags that use them;
//   - older costume pictures ("pm25.cHOLIDAY_2016.icon.png"), which the game data doesn't list as
//     forms, become costumes of their Pokémon, so the Costume box offers them.
// Framework-free, like the rest of src/server.

import { uploadedName } from "../../lib/game-images";
import { formLabel, type PokemonEntry } from "../../lib/pokemon";
import { UPLOADED_ICONS } from "./uploaded-icons";

/** "pm25.icon.png" → "pm25.s.icon.png" */
const shinyName = (icon: string) => icon.replace(/\.icon\.png$/, ".s.icon.png");
/** "pm25.icon.png" → "pm25.g2.icon.png" (female) */
const femaleName = (icon: string) => icon.replace(/\.icon\.png$/, ".g2.icon.png");

/** An older costume picture: "pm25.cHOLIDAY_2016.icon.png" (not one combined with a form). */
const OLD_COSTUME = /^pm(\d+)\.c([A-Za-z0-9_]+)\.icon\.png$/;

/**
 * A costume's label from its picture's name: "JAN_2020_NOEVOLVE" → "Jan 2020" (the game marks
 * costumed Pokémon that can't evolve; that isn't part of the costume's name).
 */
export function oldCostumeLabel(species: string, token: string): string {
  const rest = token.toUpperCase().replace(/_NOEVOLVE$/, "");
  return formLabel(species, `${species}_${rest}`) ?? rest;
}

/** Each species' entries, plain first, in the list's order. */
function bySpecies(entries: readonly PokemonEntry[]) {
  const groups = new Map<string, PokemonEntry[]>();
  for (const e of entries) {
    const group = groups.get(e.species) ?? [];
    group.push(e);
    groups.set(e.species, group);
  }
  return groups;
}

/** The list with its pictures checked (see the top of this file), against `uploaded`. */
export function withPictures(
  entries: readonly PokemonEntry[],
  uploaded: ReadonlySet<string> = UPLOADED_ICONS,
): PokemonEntry[] {
  const has = (name: string | null | undefined): name is string =>
    !!name && uploaded.has(uploadedName(name));
  const pick = (name: string | null | undefined) => (has(name) ? name : null);

  // Older costumes, by dex number.
  const oldCostumes = new Map<number, string[]>();
  for (const file of uploaded) {
    const m = OLD_COSTUME.exec(file);
    if (!m) continue;
    const list = oldCostumes.get(Number(m[1])) ?? [];
    list.push(file);
    oldCostumes.set(Number(m[1]), list);
  }

  const result: PokemonEntry[] = [];
  for (const group of bySpecies(entries).values()) {
    const plain = group.find((e) => !e.form);
    const species = [...group];
    // Older costumes join the species' own, unless it already has one by that name.
    if (plain) {
      for (const file of oldCostumes.get(plain.dex) ?? []) {
        const token = OLD_COSTUME.exec(file)![2]!;
        const id = `${plain.species}_${token.toUpperCase()}`;
        const label = oldCostumeLabel(plain.species, token);
        if (species.some((e) => e.id === id || (e.costume && e.form === label))) continue;
        species.push({
          ...plain,
          id,
          form: label,
          costume: true,
          formOnly: false,
          icon: file,
          shinyIcon: shinyName(file),
        });
      }
    }

    // The first form with its own picture, for a plain entry that has none.
    const firstForm = species.find((e) => e.form && !e.costume && has(e.icon));
    for (const entry of species) {
      const ownIcon = entry.icon;
      // Where a missing picture comes from: the plain Pokémon for a form, else (or when that has
      // none either, like Spinda) the first form with one.
      const nearest = (entry.form ? [plain, firstForm] : [firstForm]).find(
        (e) => e && e !== entry && has(e.icon),
      );
      let icon: string | null;
      let shinyIcon: string | null;
      if (has(ownIcon)) {
        icon = ownIcon;
        // A missing shiny shows the normal picture (PokemonAvatar), not another Pokémon's shiny.
        shinyIcon = pick(entry.shinyIcon ?? shinyName(ownIcon));
      } else if (nearest && has(nearest.icon)) {
        icon = nearest.icon;
        shinyIcon = pick(nearest.shinyIcon ?? shinyName(nearest.icon));
      } else {
        icon = null;
        shinyIcon = null;
      }

      // Mega and Gigantamax are for the Pokémon itself: its plain entry, or the forms of one the
      // game only has in its forms (Toxtricity's Amped and Low Key).
      const maxable = !entry.costume && (!entry.form || !!plain?.formOnly);
      const variant = (...forms: string[]) => {
        if (!maxable) return { normal: null, shiny: null };
        const form = forms.find((f) => has(`pm${entry.dex}.f${f}.icon.png`));
        if (!form) return { normal: null, shiny: null };
        return {
          normal: `pm${entry.dex}.f${form}.icon.png`,
          shiny: pick(`pm${entry.dex}.f${form}.s.icon.png`),
        };
      };
      // Charizard and Mewtwo have Mega X and Y: Mega X is shown. Kyogre and Groudon go Primal.
      const mega = variant("MEGA", "MEGA_X", "PRIMAL");
      const gigantamax = variant("GIGANTAMAX");
      const female = ownIcon && has(femaleName(ownIcon)) ? femaleName(ownIcon) : null;

      result.push({
        ...entry,
        icon,
        shinyIcon,
        megaIcon: mega.normal,
        megaShinyIcon: mega.shiny,
        gigantamaxIcon: gigantamax.normal,
        gigantamaxShinyIcon: gigantamax.shiny,
        femaleIcon: female,
        femaleShinyIcon: female ? pick(shinyName(female)) : null,
      });
    }
  }
  return result;
}
