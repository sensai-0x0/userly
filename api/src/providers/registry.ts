import { createAttioAdapter } from './attio.ts';
import { createBrevoAdapter } from './brevo.ts';
import { createCalAdapter } from './cal.ts';
import { createClaudeAdapter } from './claude.ts';
import { createMeetAdapter } from './google-meet.ts';
import { createKojiAdapter } from './koji.ts';
import { createMakeAdapter } from './make.ts';
import { createNotionAdapter } from './notion.ts';
import { createPostHogAdapter } from './posthog.ts';
import type { ProviderContext } from './shared.ts';
import { createTallyAdapter } from './tally.ts';
import { createTldvAdapter } from './tldv.ts';
import type { ProviderAdapter, ProviderRegistry } from './types.ts';
import type { ProviderId } from '../schemas/common.ts';

export function createProviderRegistry(context: ProviderContext): ProviderRegistry {
  return Object.freeze({
    tally: createTallyAdapter(context),
    attio: createAttioAdapter(context),
    brevo: createBrevoAdapter(context),
    make: createMakeAdapter(context),
    cal: createCalAdapter(context),
    koji: createKojiAdapter(context),
    tldv: createTldvAdapter(context),
    'google-meet': createMeetAdapter(context),
    notion: createNotionAdapter(context),
    claude: createClaudeAdapter(context),
    posthog: createPostHogAdapter(context),
  });
}

export const adapterFor = (registry: ProviderRegistry, id: ProviderId): ProviderAdapter => registry[id];
