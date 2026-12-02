import 'dotenv/config';
import { createExpressApp } from '../server/app';

// Build-time bundling turns this into one ESM module so Vercel's Node runtime
// does not need to resolve extensionless TypeScript imports at request time.
const app = createExpressApp();

export default app;
