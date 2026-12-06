// Names the owner types (accounts, groups, tags): stored with the ends trimmed and every run of
// spaces made one, so two names can't look the same but differ ("Raid   Team" / "Raid Team").

/** The name as it's stored. */
export const cleanName = (name: string) => name.trim().replace(/\s+/g, " ");

/** What two names are compared by: cleaned and ignoring case. */
export const nameKey = (name: string) => cleanName(name).toLowerCase();
