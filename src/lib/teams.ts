// Pokémon GO teams, shared by the client and the server. Chip colors keep at least 4.5:1 contrast
// with their text (tested in teams.test.ts).

export const TEAMS = ["MYSTIC", "VALOR", "INSTINCT", "NONE"] as const;
export type Team = (typeof TEAMS)[number];

export const TEAM_INFO: Record<Team, { label: string; background: string; text: string }> = {
  MYSTIC: { label: "Mystic", background: "#1d4ed8", text: "#ffffff" },
  VALOR: { label: "Valor", background: "#b91c1c", text: "#ffffff" },
  INSTINCT: { label: "Instinct", background: "#facc15", text: "#1c1917" },
  NONE: { label: "No Team", background: "#4b5563", text: "#ffffff" },
};
