import { sign, verify } from "hono/jwt";

const LINK_LIFETIME_SECONDS = 60 * 60 * 24;

// A different key from login tokens, so a link from an email can't be used to log in.
const linkSecret = (jwtSecret: string) => `${jwtSecret}:verify-email`;

export function createVerificationToken(
  jwtSecret: string,
  user: { id: string; email: string },
): Promise<string> {
  return sign(
    {
      userId: user.id,
      email: user.email,
      exp: Math.floor(Date.now() / 1000) + LINK_LIFETIME_SECONDS,
    },
    linkSecret(jwtSecret),
  );
}

/** Returns who the link was made for, or null if it is invalid or has expired. */
export async function readVerificationToken(
  jwtSecret: string,
  token: string,
): Promise<{ userId: string; email: string } | null> {
  try {
    const { userId, email } = await verify(
      token,
      linkSecret(jwtSecret),
      "HS256",
    );

    return typeof userId === "string" && typeof email === "string"
      ? { userId, email }
      : null;
  } catch {
    return null;
  }
}
