import { createApiApp } from './app';

// Cached across warm Vercel Serverless Function invocations.
const app = createApiApp();

export default app;
