import dotenv from 'dotenv';
dotenv.config();

export const config = {
  port: Number(process.env.PORT || 3001),
  jwtSecret:
    process.env.JWT_SECRET || 'uno-no-mercy-local-dev-secret-change-in-production-2026',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173',
  cookieName: 'uno_token',
};
