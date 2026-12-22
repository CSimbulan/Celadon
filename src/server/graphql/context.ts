import DataLoader from "dataloader";
import { Types } from "mongoose";
import { compareNotes } from "../../lib/notes";
import { PARTY_TYPES } from "../../lib/battle";
import {
  BattlePartyModel,
  GoAccountModel,
  MedalProgressModel,
  NoteModel,
  RaidedBossModel,
  UnownModel,
  WishlistMarkModel,
  type BattlePartyDoc,
  type GoAccountDoc,
  type MedalProgressDoc,
  type NoteDoc,
  type NoteTagDoc,
  type RaidedBossDoc,
  type UnownDoc,
  type WishlistMarkDoc,
} from "../db/models";
import type { RunLater } from "../pokemon";
import { noteTagsOf } from "./note-tags";

export type Loaders = ReturnType<typeof createLoaders>;

export type Context = {
  /** Signed-in user's id, or null for anonymous requests. */
  userId: string | null;
  loaders: Loaders;
  /** Runs work after the response is sent (Next's `after()`); by default it just starts it. */
  runLater?: RunLater;
};

const ids = (keys: readonly string[]) => keys.map((k) => new Types.ObjectId(k));

/** Per-request loaders, so resolvers don't issue one query per account. */
export function createLoaders() {
  return {
    accountById: new DataLoader<string, GoAccountDoc | null>(async (keys) => {
      const docs = await GoAccountModel.find({ _id: { $in: ids(keys) } }).lean<GoAccountDoc[]>();
      const map = new Map(docs.map((d) => [d._id.toString(), d]));
      return keys.map((k) => map.get(k) ?? null);
    }),
    /** Each account's notes, open before done, High first, soonest due, newest first. */
    notesByAccount: new DataLoader<string, NoteDoc[]>(async (keys) => {
      const docs = await NoteModel.find({ accountId: { $in: ids(keys) } }).lean<NoteDoc[]>();
      const map = new Map<string, NoteDoc[]>(keys.map((k) => [k, []]));
      for (const d of docs) map.get(d.accountId.toString())?.push(d);
      return keys.map((k) => (map.get(k) ?? []).sort(compareNotes));
    }),
    /** Each owner's note tags (only ever the caller), oldest first; adds the defaults once. */
    noteTagsByOwner: new DataLoader<string, NoteTagDoc[]>((keys) =>
      Promise.all(keys.map((k) => noteTagsOf(new Types.ObjectId(k)))),
    ),
    /** Each account's medal progress (only medals above 0). */
    medalProgressByAccount: new DataLoader<string, MedalProgressDoc[]>(async (keys) => {
      const docs = await MedalProgressModel.find({ accountId: { $in: ids(keys) } }).lean<
        MedalProgressDoc[]
      >();
      const map = new Map<string, MedalProgressDoc[]>(keys.map((k) => [k, []]));
      for (const d of docs) map.get(d.accountId.toString())?.push(d);
      return keys.map((k) => map.get(k) ?? []);
    }),
    /** Each account's Unown marks (null before the first one). */
    unownByAccount: new DataLoader<string, UnownDoc | null>(async (keys) => {
      const docs = await UnownModel.find({ accountId: { $in: ids(keys) } }).lean<UnownDoc[]>();
      const map = new Map(docs.map((d) => [d.accountId.toString(), d]));
      return keys.map((k) => map.get(k) ?? null);
    }),
    /** The raid bosses each account has beaten, oldest check first. */
    raidedByAccount: new DataLoader<string, RaidedBossDoc[]>(async (keys) => {
      const docs = await RaidedBossModel.find({ accountId: { $in: ids(keys) } })
        .sort({ _id: 1 })
        .lean<RaidedBossDoc[]>();
      const map = new Map<string, RaidedBossDoc[]>(keys.map((k) => [k, []]));
      for (const d of docs) map.get(d.accountId.toString())?.push(d);
      return keys.map((k) => map.get(k) ?? []);
    }),
    /** Each account's Wishlist boxes, one document per column it has marked. */
    wishlistByAccount: new DataLoader<string, WishlistMarkDoc[]>(async (keys) => {
      const docs = await WishlistMarkModel.find({ accountId: { $in: ids(keys) } }).lean<
        WishlistMarkDoc[]
      >();
      const map = new Map<string, WishlistMarkDoc[]>(keys.map((k) => [k, []]));
      for (const d of docs) map.get(d.accountId.toString())?.push(d);
      return keys.map((k) => map.get(k) ?? []);
    }),
    /** Each account's battle parties, in type order. */
    battlePartiesByAccount: new DataLoader<string, BattlePartyDoc[]>(async (keys) => {
      const docs = await BattlePartyModel.find({ accountId: { $in: ids(keys) } }).lean<
        BattlePartyDoc[]
      >();
      const map = new Map<string, BattlePartyDoc[]>(keys.map((k) => [k, []]));
      for (const d of docs) map.get(d.accountId.toString())?.push(d);
      const order = (d: BattlePartyDoc) => PARTY_TYPES.indexOf(d.type);
      return keys.map((k) => (map.get(k) ?? []).sort((a, b) => order(a) - order(b)));
    }),
  };
}

export function createContext(userId: string | null, runLater?: RunLater): Context {
  return { userId, loaders: createLoaders(), runLater };
}
