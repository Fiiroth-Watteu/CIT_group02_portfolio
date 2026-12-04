import jwt from 'jsonwebtoken';

const TOKEN_EXPIRY = '1h';

// Reads the secret key from the local environment.
function getSecret(): string {
  const secret = process.env.JWT_SECRET;

  if (!secret) {
    throw new Error('JWT_SECRET is not configured');
  }

  return secret;
}

// Creates a token for a user.
export function createToken(userId: number): string {
  return jwt.sign(
    { userId },
    getSecret(),
    { expiresIn: TOKEN_EXPIRY }
  );
}

// Verifies a token and returns its user ID.
// Returns null if the token is invalid or expired.
export function verifyToken(token: string): number | null {
  try {
    const decoded = jwt.verify(token, getSecret());

    if (
      typeof decoded === 'object' &&
      decoded !== null &&
      typeof decoded.userId === 'number'
    ) {
      return decoded.userId;
    }

    return null;
  } catch {
    return null;
  }
}