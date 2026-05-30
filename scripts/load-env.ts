// Side-effect module: loads `.env.local` into process.env.
//
// ES imports are hoisted and evaluated before any module-body code, so a plain
// `dotenv.config()` call at the top of a script runs *after* imported modules
// (like the db client, which reads DATABASE_URL at import time). Importing this
// module first guarantees the env is populated before those imports evaluate.
import { config } from "dotenv";

config({ path: ".env.local" });
