// Deleting a person's Celadon account from the Settings page: the user and everything they own.
// Framework-free (no next/*), so tests call it directly.

import mongoose, { isValidObjectId, Types } from "mongoose";
import { connectDb } from "./db/connect";
import {
  EmailTokenModel,
  RateLimitModel,
  SignInFailureModel,
  UserModel,
  type UserDoc,
} from "./db/models";

/**
 * Deletes the user and every document that belongs to them: each collection with an `ownerId`
 * (accounts, notes, tags, groups and all tracker data, including ones added later), their emailed
 * links, wrong-password count and feedback count. Returns false if there was no such user.
 */
export async function deleteUser(userId: string): Promise<boolean> {
  if (!isValidObjectId(userId)) return false;
  await connectDb();
  const ownerId = new Types.ObjectId(userId);
  const user = await UserModel.findById(ownerId).lean<UserDoc>();
  if (!user) return false;
  for (const model of Object.values(mongoose.models)) {
    if (model.schema.path("ownerId")) await model.deleteMany({ ownerId });
  }
  await EmailTokenModel.deleteMany({ userId: ownerId });
  await SignInFailureModel.deleteOne({ email: user.email });
  await RateLimitModel.deleteMany({ key: `feedback:${userId}` });
  await UserModel.deleteOne({ _id: ownerId });
  return true;
}
