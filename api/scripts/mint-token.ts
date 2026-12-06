// Mint a short-lived HS256 bearer token for local development.
// Usage: bun scripts/mint-token.ts <sub> <author|reviewer|operator> [projectId,...|*] [ttlMinutes]
// Production tokens should come from your identity provider with the same claims.
import { sign } from 'hono/jwt';
import { roles, type Role } from '../src/auth/principal.ts';
import { loadEnv } from '../src/config/env.ts';

const [sub, role, projects = '*', ttl = '60'] = process.argv.slice(2);
if (!sub || !role || !roles.includes(role as Role)) {
  process.stderr.write('Usage: bun scripts/mint-token.ts <sub> <author|reviewer|operator> [projectIds|*] [ttlMinutes]\n');
  process.exit(64);
}
const env = loadEnv();
const token = await sign(
  {
    sub,
    role,
    projects: projects === '*' ? '*' : projects.split(','),
    iss: env.JWT_ISSUER,
    aud: env.JWT_AUDIENCE,
    iat: Math.floor(Date.now() / 1000),
    exp: Math.floor(Date.now() / 1000) + Number(ttl) * 60,
  },
  env.JWT_SECRET,
  'HS256',
);
process.stdout.write(token + '\n');
