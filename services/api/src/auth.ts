import crypto from "node:crypto";
import {
  clerkClient,
  getAuth,
} from "@clerk/fastify";
import type { FastifyRequest } from "fastify";
import { config } from "./config.js";
import { ApiError } from "./errors.js";
import { User, type IUser } from "./models.js";

export interface AuthenticatedUser {
  authUserId: string;
  email: string;
  firstName: string;
  lastName: string;
  role: string;
  dbUser: IUser;
}

function makeBaseUsername(firstName: string, lastName: string) {
  const fromName = `${firstName}${lastName}`
    .toLowerCase()
    .replace(/[^a-z0-9_]/g, "")
    .slice(0, 24);

  // `usernameSchema` (min 3) governs every later update, but nothing enforced
  // it at provisioning time — so a short name like "Jo" produced a 2-character
  // username that the profile PATCH then rejected, locking the user out of
  // editing their own display name or bio forever.
  if (fromName.length < 3) return `user${Date.now()}`;

  return fromName;
}

async function findAvailableUsername(base: string) {
  let candidate = base;
  let suffix = 0;

  // Admin names are reserved (users.ts): a new account never lands on one.
  while (config.ADMIN_USERNAMES.includes(candidate.toLowerCase()) || (await User.exists({ username: candidate }))) {
    suffix += 1;
    candidate = `${base.slice(0, 24)}${suffix}`;
  }

  return candidate;
}

/**
 * The signed-in Clerk user, with the authorized-parties rule applied here
 * instead of in Clerk (see app.ts): a session token that names a party
 * (`azp`, a browser origin) must name one of CLERK_AUTHORIZED_PARTIES; a
 * token that names none, which is what a native app's session token looks
 * like, is accepted. With no list configured, every verified token passes.
 */
export function signedInUserId(request: FastifyRequest): string | null {
  const auth = getAuth(request);
  if (!auth.userId) return null;
  const parties = config.clerkAuthorizedParties;
  const azp = (auth.sessionClaims as { azp?: unknown } | null)?.azp;
  if (parties.length > 0) {
    if (typeof azp === "string" && azp) {
      if (!parties.includes(azp)) return null;
    } else if (!/^Bearer\s+\S/i.test(request.headers.authorization ?? "")) {
      // A token with no party is a native app's, and a native app sends it
      // in the Authorization header. One that arrived any other way (a
      // cookie a browser attaches by itself) doesn't get the exemption.
      return null;
    }
  }
  return auth.userId;
}

export async function authenticate(
  request: FastifyRequest,
): Promise<AuthenticatedUser> {
  const userId = signedInUserId(request);

  if (!userId) {
    throw new ApiError(401, "Authentication required", "UNAUTHORIZED");
  }

  let dbUser = await User.findOne({ authUserId: userId });
  const clerkUser = await clerkClient.users.getUser(userId);
  const primaryEmail =
    clerkUser.emailAddresses.find(
      (email) => email.id === clerkUser.primaryEmailAddressId,
    ) ?? clerkUser.emailAddresses[0];
  const email = primaryEmail?.emailAddress.toLowerCase() ?? "";
  const firstName = clerkUser.firstName ?? "";
  const lastName = clerkUser.lastName ?? "";

  if (!email) {
    throw new ApiError(
      422,
      "A verified email address is required",
      "EMAIL_REQUIRED",
    );
  }

  if (!dbUser) {
    // Adopt-by-email before provisioning: accounts created under the legacy
    // auth system carry this email but no Clerk authUserId. Same email =
    // same person in the shared-identity ecosystem — link the existing
    // account instead of colliding with the unique email index (E11000).
    const legacy = await User.findOne({ email });
    if (legacy) {
      legacy.authUserId = userId;
      if (!legacy.streamKey) legacy.streamKey = crypto.randomUUID();
      await legacy.save();
      dbUser = legacy;
    }
  }

  if (!dbUser) {
    const baseUsername = makeBaseUsername(firstName, lastName);
    const username = await findAvailableUsername(baseUsername);

    try {
      dbUser = await User.create({
        authUserId: userId,
        email,
        username,
        displayName: `${firstName} ${lastName}`.trim() || "Anonymous",
        avatar:
          clerkUser.imageUrl ||
          `https://api.dicebear.com/9.x/avataaars/svg?seed=${encodeURIComponent(userId)}`,
        bio: "",
        streamKey: crypto.randomUUID(),
      });
    } catch (error) {
      if (
        error &&
        typeof error === "object" &&
        "code" in error &&
        error.code === 11000
      ) {
        dbUser = await User.findOne({ authUserId: userId });
      }
      if (!dbUser) throw error;
    }
  }

  return {
    authUserId: userId,
    email,
    firstName,
    lastName,
    role: String(clerkUser.publicMetadata.role ?? "user"),
    dbUser,
  };
}

export function getOptionalAuthUserId(request: FastifyRequest) {
  return signedInUserId(request);
}
