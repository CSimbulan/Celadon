import {
  GraphQLError,
  Kind,
  getNamedType,
  getNullableType,
  isListType,
  isObjectType,
  type GraphQLObjectType,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from "graphql";

// Limits on how much work one GraphQL request can ask for. Without them a signed-in person could
// loop note → account → notes → account… so each level multiplies the work (six levels over ten
// notes took 88 seconds and 64 MB), or repeat an expensive field under many aliases.
// The app's own operations stay far inside these (deepest 7 levels, at most 96 fields and 2
// aliases, no list inside a list of the same type); `test/graphql-limits.test.ts` checks every one of them.

export const QUERY_LIMITS = {
  /** Fields nested inside each other, counting the top-level field as 1. */
  depth: 10,
  /** Fields in the whole operation, with fragments counted every time they're used. */
  fields: 300,
  /** Aliased fields (`a: pokemonSearch(...) b: pokemonSearch(...)`). */
  aliases: 10,
} as const;

export const QUERY_TOO_LARGE = "QUERY_TOO_LARGE";

const tooLarge = (message: string) =>
  new GraphQLError(message, { extensions: { code: QUERY_TOO_LARGE } });

/**
 * Refuses an operation that goes deeper than QUERY_LIMITS.depth, has more fields or aliases than
 * allowed, or asks for a list of one type inside a list of the same type (notes under an account
 * under `me.notes`, which is how a loop multiplies). Introspection fields (`__schema`, `__type`) aren't counted;
 * production turns introspection off separately.
 */
export const queryLimitsRule: ValidationRule = (context: ValidationContext) => ({
  OperationDefinition(operation) {
    const schema = context.getSchema();
    const root =
      operation.operation === "query"
        ? schema.getQueryType()
        : operation.operation === "mutation"
          ? schema.getMutationType()
          : schema.getSubscriptionType();
    if (!root) return;

    let fields = 0;
    let aliases = 0;
    let problem: string | null = null;

    const walk = (
      set: SelectionSetNode,
      parent: GraphQLObjectType,
      depth: number,
      lists: string[],
      fragments: string[],
    ) => {
      for (const selection of set.selections) {
        if (problem) return;
        if (selection.kind === Kind.FRAGMENT_SPREAD) {
          const name = selection.name.value;
          const fragment = context.getFragment(name);
          // Unknown or cyclic fragments are reported by graphql's own rules.
          if (!fragment || fragments.includes(name)) continue;
          const on = schema.getType(fragment.typeCondition.name.value);
          walk(fragment.selectionSet, isObjectType(on) ? on : parent, depth, lists, [
            ...fragments,
            name,
          ]);
          continue;
        }
        if (selection.kind === Kind.INLINE_FRAGMENT) {
          const on = selection.typeCondition && schema.getType(selection.typeCondition.name.value);
          walk(selection.selectionSet, isObjectType(on) ? on : parent, depth, lists, fragments);
          continue;
        }
        if (selection.name.value.startsWith("__")) continue;
        fields += 1;
        if (selection.alias) aliases += 1;
        if (depth > QUERY_LIMITS.depth) {
          problem = `This query is nested too deeply (at most ${QUERY_LIMITS.depth} levels)`;
          return;
        }
        if (fields > QUERY_LIMITS.fields) {
          problem = `This query asks for too many fields (at most ${QUERY_LIMITS.fields})`;
          return;
        }
        if (aliases > QUERY_LIMITS.aliases) {
          problem = `This query uses too many aliases (at most ${QUERY_LIMITS.aliases})`;
          return;
        }
        const field = parent.getFields()[selection.name.value];
        if (!field || !selection.selectionSet) continue;
        const type = getNamedType(field.type);
        const isList = isListType(getNullableType(field.type));
        if (isList && lists.includes(type.name)) {
          problem = `This query asks for a list of ${type.name} inside a list of ${type.name}`;
          return;
        }
        if (isObjectType(type)) {
          walk(
            selection.selectionSet,
            type,
            depth + 1,
            isList ? [...lists, type.name] : lists,
            fragments,
          );
        }
      }
    };

    walk(operation.selectionSet, root, 1, [], []);
    if (problem) context.reportError(tooLarge(problem));
  },
});
