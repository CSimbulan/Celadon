import type { Types } from "mongoose";
import { DEFAULT_NOTE_TAGS, LEGACY_NO_CATEGORY } from "../../lib/notes";
import {
  NoteModel,
  NoteTagModel,
  UserModel,
  type NoteDoc,
  type NoteTagDoc,
  type UserDoc,
} from "../db/models";

const ignoreDuplicate = (err: { code?: number }) => {
  if (err.code !== 11000) throw err;
};

/**
 * Gives an owner the default tags and turns their notes' old categories into those tags. Safe to
 * run twice at once: tags are upserted by name, and the note updates only add a tag once.
 */
async function seedNoteTags(ownerId: Types.ObjectId) {
  for (const tag of DEFAULT_NOTE_TAGS) {
    await NoteTagModel.updateOne(
      { ownerId, nameKey: tag.name.toLowerCase() },
      { $setOnInsert: { name: tag.name, color: tag.color } },
      { upsert: true },
    ).catch(ignoreDuplicate);
  }
  const tags = await NoteTagModel.find({ ownerId }).lean<NoteTagDoc[]>();
  const byKey = new Map(tags.map((t) => [t.nameKey, t._id]));
  for (const tag of DEFAULT_NOTE_TAGS) {
    const id = byKey.get(tag.name.toLowerCase());
    if (!id) continue;
    await NoteModel.updateMany(
      { ownerId, category: tag.legacyKey },
      { $addToSet: { tagIds: id }, $unset: { category: "" } },
    );
  }
  // Notes left with the blank category (or one no longer known) just lose it.
  await NoteModel.updateMany(
    { ownerId, category: { $exists: true } },
    { $unset: { category: "" } },
  );
  await UserModel.updateOne({ _id: ownerId }, { $set: { noteTagsSeeded: true } });
}

/**
 * The owner's note tags, oldest first. The first time, it adds the default tags (and turns old
 * categories into tags); after that, deleting them all leaves none.
 */
export async function noteTagsOf(ownerId: Types.ObjectId): Promise<NoteTagDoc[]> {
  const user = await UserModel.findById(ownerId, { noteTagsSeeded: 1 }).lean<UserDoc>();
  if (user && !user.noteTagsSeeded) await seedNoteTags(ownerId);
  return NoteTagModel.find({ ownerId }).sort({ createdAt: 1, _id: 1 }).lean<NoteTagDoc[]>();
}

/**
 * A note's tags, in the owner's tag order. A note loaded before the migration ran (in the same
 * request) still has its old category: that maps to the default tag it became.
 */
export function tagsOfNote(note: NoteDoc, ownerTags: NoteTagDoc[]): NoteTagDoc[] {
  const ids = new Set((note.tagIds ?? []).map(String));
  const legacy =
    note.category && note.category !== LEGACY_NO_CATEGORY
      ? DEFAULT_NOTE_TAGS.find((d) => d.legacyKey === note.category)?.name.toLowerCase()
      : undefined;
  return ownerTags.filter((t) => ids.has(t._id.toString()) || t.nameKey === legacy);
}
