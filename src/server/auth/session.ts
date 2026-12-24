import { isValidObjectId } from "mongoose";
import { redirect } from "next/navigation";
import type { HomeSection } from "../../lib/home";
import { signInPath } from "../../lib/return-path";
import { connectDb } from "../db/connect";
import { UserModel, type UserDoc } from "../db/models";
import { auth } from "./config";

export type SignedInUser = {
  id: string;
  email: string;
  name: string | null;
  image: string | null;
  /** Whether their email is confirmed (false shows the confirm-your-email banner). */
  verified: boolean;
  /** The Home sections they hide, so the server knows which data Home needs. */
  hiddenSections: HomeSection[];
};

/** The user a session id belongs to, or null if there's no such user in this database. */
async function findUser(id: string | undefined): Promise<UserDoc | null> {
  if (!id || !isValidObjectId(id)) return null;
  await connectDb();
  return UserModel.findById(id).lean<UserDoc>();
}

/**
 * The signed-in user's id, but only if that user exists in this database. A session cookie can
 * outlive its user (a different database locally, or a deleted account) for up to five minutes;
 * pages that send signed-in people away (Sign In, Create Account, the landing page) must use this,
 * or they'd bounce back and forth with `requireUser` in a loop.
 */
export async function signedInUserId(): Promise<string | null> {
  const id = (await auth())?.user?.id;
  return (await findUser(id)) ? id! : null;
}

/**
 * For server components: the signed-in user, or a redirect to /signin. The name comes from the
 * database, so every page shows what they saved. `from` is the page's own path: Sign In comes
 * back to it afterwards.
 */
export async function requireUser(from?: string): Promise<SignedInUser> {
  const session = await auth();
  if (!session?.user?.id) redirect(signInPath(from));
  const user = await findUser(session.user.id);
  if (!user) redirect(signInPath(from));
  return {
    id: session.user.id,
    email: user.email,
    name: user.name,
    image: user.image,
    verified: session.user.verified,
    hiddenSections: user.homeSettings?.hiddenSections ?? [],
  };
}
