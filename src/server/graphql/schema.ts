import SchemaBuilder from "@pothos/core";
import { lexicographicSortSchema } from "graphql";
import { Types } from "mongoose";
import { z } from "zod";
import { ACCOUNT_DEFAULTS, accountPatchSchema, newAccountSchema } from "../../lib/accounts";
import {
  compareNotes,
  NOTE_PRIORITIES,
  NOTE_TABS,
  noteTextSchema,
  type NotePriority,
} from "../../lib/notes";
import { insertIndex, planInsert, positionsAfter } from "../../lib/position";
import { TEAMS } from "../../lib/teams";
import {
  GoAccountModel,
  NoteModel,
  UserModel,
  type GoAccountDoc,
  type NoteDoc,
  type UserDoc,
} from "../db/models";
import type { Context } from "./context";
import { badInput, notFound, objectId, parse, unauthenticated } from "./errors";

// The whole GraphQL API. Everything belongs to one user: every resolver starts from the caller's
// id, and anything that isn't theirs is reported as NOT_FOUND (never FORBIDDEN), so ids don't
// leak. Mutations that change a list return its parent with the new list (createAccount returns
// the user with `accounts`), so Apollo updates itself without manual cache writes.
//
// The builder is created inside buildSchema(): a module-level builder survives Next.js hot
// reloads while this module re-runs, and registering the same fields twice throws.

function requireUserId(ctx: Context): Types.ObjectId {
  if (!ctx.userId || !Types.ObjectId.isValid(ctx.userId)) throw unauthenticated();
  return new Types.ObjectId(ctx.userId);
}

/** The caller's account with this id, or NOT_FOUND. */
async function ownedAccount(ctx: Context, id: string): Promise<GoAccountDoc> {
  const ownerId = requireUserId(ctx);
  const account = await ctx.loaders.accountById.load(objectId(id, "Account").toString());
  if (!account || !account.ownerId.equals(ownerId)) throw notFound("Account");
  return account;
}

async function ownedNote(ctx: Context, id: string): Promise<NoteDoc> {
  const ownerId = requireUserId(ctx);
  const note = await NoteModel.findOne({ _id: objectId(id, "Note"), ownerId }).lean<NoteDoc>();
  if (!note) throw notFound("Note");
  return note;
}

async function me(ctx: Context): Promise<UserDoc> {
  const user = await UserModel.findById(requireUserId(ctx)).lean<UserDoc>();
  if (!user) throw unauthenticated();
  return user;
}

const accountsOf = (ownerId: Types.ObjectId) =>
  GoAccountModel.find({ ownerId }).sort({ position: 1 }).lean<GoAccountDoc[]>();

/** Fresh copies after a write (the per-request loaders may hold the old ones). */
function forget(ctx: Context, accountId: Types.ObjectId) {
  ctx.loaders.accountById.clear(accountId.toString());
  ctx.loaders.notesByAccount.clear(accountId.toString());
}

function buildSchema() {
  const builder = new SchemaBuilder<{
    Context: Context;
    DefaultFieldNullability: false;
    Scalars: { ID: { Input: string; Output: string } };
  }>({ defaultFieldNullability: false });

  const TeamEnum = builder.enumType("Team", {
    description: "A Pokémon GO team, or NONE before one is picked.",
    values: TEAMS,
  });
  const NoteTabEnum = builder.enumType("NoteTab", {
    description: "The dashboard tab a note belongs to.",
    values: NOTE_TABS,
  });
  const NotePriorityEnum = builder.enumType("NotePriority", { values: NOTE_PRIORITIES });

  const UserRef = builder.objectRef<UserDoc>("User");
  const AccountRef = builder.objectRef<GoAccountDoc>("GoAccount");
  const NoteRef = builder.objectRef<NoteDoc>("Note");
  const NotePayloadRef = builder.objectRef<{ account: GoAccountDoc; me: UserDoc }>(
    "NoteChangePayload",
  );

  const iso = (d: Date) => d.toISOString();

  UserRef.implement({
    description: "The signed-in person.",
    fields: (t) => ({
      id: t.id({ resolve: (u) => u._id.toString() }),
      name: t.string({ nullable: true, resolve: (u) => u.name }),
      email: t.string({ resolve: (u) => u.email }),
      accounts: t.field({
        type: [AccountRef],
        description: "Their Pokémon GO accounts, in their own order.",
        resolve: (u) => accountsOf(u._id),
      }),
      notes: t.field({
        type: [NoteRef],
        description: "Every note on every account: open first, High first, newest first.",
        resolve: async (u) =>
          (await NoteModel.find({ ownerId: u._id }).lean<NoteDoc[]>()).sort(compareNotes),
      }),
    }),
  });

  AccountRef.implement({
    description: "A Pokémon GO account.",
    fields: (t) => ({
      id: t.id({ resolve: (a) => a._id.toString() }),
      name: t.exposeString("name"),
      team: t.field({ type: TeamEnum, resolve: (a) => a.team }),
      level: t.exposeInt("level"),
      friendCode: t.string({
        description: "12 digits, or an empty string.",
        resolve: (a) => a.friendCode ?? "",
      }),
      referralCode: t.string({ resolve: (a) => a.referralCode ?? "" }),
      raidPasses: t.exposeInt("raidPasses"),
      remoteRaidPasses: t.exposeInt("remoteRaidPasses"),
      maxParticles: t.exposeInt("maxParticles"),
      position: t.exposeString("position"),
      createdAt: t.string({ resolve: (a) => iso(a.createdAt) }),
      notes: t.field({
        type: [NoteRef],
        description: "This account's notes on every tab: open first, High first, newest first.",
        resolve: (a, _args, ctx) => ctx.loaders.notesByAccount.load(a._id.toString()),
      }),
    }),
  });

  NoteRef.implement({
    fields: (t) => ({
      id: t.id({ resolve: (n) => n._id.toString() }),
      tab: t.field({ type: NoteTabEnum, resolve: (n) => n.tab }),
      text: t.exposeString("text"),
      priority: t.field({ type: NotePriorityEnum, resolve: (n) => n.priority }),
      done: t.exposeBoolean("done"),
      createdAt: t.string({ resolve: (n) => iso(n.createdAt) }),
      accountId: t.id({ resolve: (n) => n.accountId.toString() }),
      account: t.field({
        type: AccountRef,
        resolve: async (n, _args, ctx) =>
          (await ctx.loaders.accountById.load(n.accountId.toString()))!,
      }),
    }),
  });

  NotePayloadRef.implement({
    description: "After a note changes: its account's notes and the whole feed, both fresh.",
    fields: (t) => ({
      account: t.field({ type: AccountRef, resolve: (p) => p.account }),
      me: t.field({ type: UserRef, resolve: (p) => p.me }),
    }),
  });

  const AccountInput = builder.inputType("AccountInput", {
    description:
      "Account fields. Leave a field out to keep it (or, when creating, to use its default).",
    fields: (t) => ({
      name: t.string(),
      team: t.field({ type: TeamEnum }),
      level: t.int(),
      friendCode: t.string({ description: "12 digits; spaces and dashes are ignored." }),
      referralCode: t.string(),
      raidPasses: t.int(),
      remoteRaidPasses: t.int(),
      maxParticles: t.int(),
    }),
  });

  /** GraphQL input → plain object without the fields that were left out (or sent as null). */
  const given = (input: Record<string, unknown>) =>
    Object.fromEntries(Object.entries(input).filter(([, v]) => v != null));

  builder.queryType({
    fields: (t) => ({
      me: t.field({
        type: UserRef,
        description: "The signed-in person (UNAUTHENTICATED when signed out).",
        resolve: (_root, _args, ctx) => me(ctx),
      }),
      account: t.field({
        type: AccountRef,
        args: { id: t.arg.id({ required: true }) },
        resolve: (_root, { id }, ctx) => ownedAccount(ctx, id),
      }),
    }),
  });

  builder.mutationType({
    fields: (t) => ({
      createAccount: t.field({
        type: UserRef,
        description: "Add an account at the end of the owner's order. Returns the owner.",
        args: { input: t.arg({ type: AccountInput, required: true }) },
        resolve: async (_root, { input }, ctx) => {
          const ownerId = requireUserId(ctx);
          const fields = parse(newAccountSchema, given(input));
          const last = await GoAccountModel.findOne({ ownerId })
            .sort({ position: -1 })
            .select({ position: 1 })
            .lean<Pick<GoAccountDoc, "position">>();
          const [position] = positionsAfter(last?.position ?? null, 1);
          await GoAccountModel.create({ ...ACCOUNT_DEFAULTS, ...fields, ownerId, position });
          return me(ctx);
        },
      }),

      updateAccount: t.field({
        type: AccountRef,
        description: "Change some of an account's fields (one cell at a time, or several).",
        args: {
          id: t.arg.id({ required: true }),
          input: t.arg({ type: AccountInput, required: true }),
        },
        resolve: async (_root, { id, input }, ctx) => {
          const account = await ownedAccount(ctx, id);
          const fields = parse(accountPatchSchema, given(input));
          const updated = await GoAccountModel.findByIdAndUpdate(
            account._id,
            { $set: fields },
            { returnDocument: "after" },
          ).lean<GoAccountDoc>();
          forget(ctx, account._id);
          return updated!;
        },
      }),

      moveAccount: t.field({
        type: UserRef,
        description:
          "Put an account between two others in the owner's order: `beforeId` is the one " +
          "directly above it, `afterId` the one directly below (neither: the end). Returns the owner.",
        args: {
          id: t.arg.id({ required: true }),
          beforeId: t.arg.id(),
          afterId: t.arg.id(),
        },
        resolve: async (_root, { id, beforeId, afterId }, ctx) => {
          const account = await ownedAccount(ctx, id);
          const siblings = (await accountsOf(account.ownerId))
            .filter((a) => !a._id.equals(account._id))
            .map((a) => ({ id: a._id.toString(), position: a.position }));
          const index = insertIndex(siblings, beforeId, afterId);
          if (index === -1) throw badInput("Can't move next to an account that isn't in the list");
          const plan = planInsert(siblings, index);
          await GoAccountModel.bulkWrite([
            ...plan.rebalance.map((r) => ({
              updateOne: { filter: { _id: r.id }, update: { $set: { position: r.position } } },
            })),
            {
              updateOne: {
                filter: { _id: account._id },
                update: { $set: { position: plan.position } },
              },
            },
          ]);
          ctx.loaders.accountById.clearAll();
          return me(ctx);
        },
      }),

      deleteAccount: t.field({
        type: UserRef,
        description: "Delete an account and everything tracked for it. Returns the owner.",
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const account = await ownedAccount(ctx, id);
          // Every collection that belongs to an account is cleaned up here.
          await NoteModel.deleteMany({ accountId: account._id });
          await GoAccountModel.deleteOne({ _id: account._id });
          forget(ctx, account._id);
          return me(ctx);
        },
      }),

      createNote: t.field({
        type: NotePayloadRef,
        args: {
          accountId: t.arg.id({ required: true }),
          tab: t.arg({ type: NoteTabEnum, required: true }),
          text: t.arg.string({ required: true }),
          priority: t.arg({ type: NotePriorityEnum }),
        },
        resolve: async (_root, args, ctx) => {
          const account = await ownedAccount(ctx, args.accountId);
          await NoteModel.create({
            ownerId: account.ownerId,
            accountId: account._id,
            tab: args.tab,
            text: parse(noteTextSchema, args.text),
            priority: (args.priority ?? "NORMAL") as NotePriority,
          });
          forget(ctx, account._id);
          return { account, me: await me(ctx) };
        },
      }),

      updateNote: t.field({
        type: NotePayloadRef,
        description: "Change a note's text, priority or done state (leave out what stays).",
        args: {
          id: t.arg.id({ required: true }),
          text: t.arg.string(),
          priority: t.arg({ type: NotePriorityEnum }),
          done: t.arg.boolean(),
        },
        resolve: async (_root, { id, text, priority, done }, ctx) => {
          const note = await ownedNote(ctx, id);
          const $set: Partial<NoteDoc> = {};
          if (text != null) $set.text = parse(noteTextSchema, text);
          if (priority != null) $set.priority = priority;
          if (done != null) $set.done = parse(z.boolean(), done);
          await NoteModel.updateOne({ _id: note._id }, { $set });
          forget(ctx, note.accountId);
          const account = await ownedAccount(ctx, note.accountId.toString());
          return { account, me: await me(ctx) };
        },
      }),

      deleteNote: t.field({
        type: NotePayloadRef,
        args: { id: t.arg.id({ required: true }) },
        resolve: async (_root, { id }, ctx) => {
          const note = await ownedNote(ctx, id);
          await NoteModel.deleteOne({ _id: note._id });
          forget(ctx, note.accountId);
          const account = await ownedAccount(ctx, note.accountId.toString());
          return { account, me: await me(ctx) };
        },
      }),
    }),
  });

  return lexicographicSortSchema(builder.toSchema());
}

export const schema = buildSchema();
