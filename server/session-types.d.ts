import 'express-session';

declare module 'express-session' {
  interface SessionData {
    userId?: string;
    userEmail?: string;
    googleOAuthPending?: {
      state: string;
      nonce: string;
      codeVerifier: string;
      expiresAt: number;
    };
    googleLinkPending?: {
      googleSub: string;
      email: string;
      expiresAt: number;
    };
  }
}
