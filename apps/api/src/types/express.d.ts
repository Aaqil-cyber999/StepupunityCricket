import type { SessionUser } from "../auth/session.js";

declare global {
  namespace Express {
    interface Request {
      /** Present only after `requireAdmin` has verified the session cookie. */
      admin?: SessionUser;
    }
  }
}

export {};
