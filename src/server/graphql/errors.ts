import { GraphQLError } from "graphql";
import { isValidObjectId, Types } from "mongoose";
import { z } from "zod";

export const unauthenticated = () =>
  new GraphQLError("Sign in required", { extensions: { code: "UNAUTHENTICATED" } });

export const forbidden = (message = "Not allowed") =>
  new GraphQLError(message, { extensions: { code: "FORBIDDEN" } });

export const notFound = (what: string) =>
  new GraphQLError(`${what} not found`, { extensions: { code: "NOT_FOUND" } });

export const pokemonUnavailable = () =>
  new GraphQLError("Pokémon data isn't available right now. Try again in a minute.", {
    extensions: { code: "POKEMON_DATA_UNAVAILABLE" },
  });

export const raidsUnavailable = () =>
  new GraphQLError("LeekDuck's list isn't available right now. Try again in a few minutes.", {
    extensions: { code: "RAID_DATA_UNAVAILABLE" },
  });

export const badInput = (message: string) =>
  new GraphQLError(message, { extensions: { code: "BAD_USER_INPUT" } });

/**
 * Validate with zod, turning a failure into a BAD_USER_INPUT GraphQL error whose message is the
 * first problem's own text (the same words the forms show).
 */
export function parse<T>(schema: z.ZodType<T>, value: unknown): T {
  const result = schema.safeParse(value);
  if (!result.success) throw badInput(result.error.issues[0]?.message ?? "Check what you entered");
  return result.data;
}

/** Parse an id argument; malformed ids are reported as "not found". */
export function objectId(id: string, what: string): Types.ObjectId {
  if (!isValidObjectId(id)) throw notFound(what);
  return new Types.ObjectId(id);
}
