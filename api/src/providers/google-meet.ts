// Google Meet REST API v2 via `googleapis` (meet_v2). Meet accepts only user credentials, so a
// service account must use domain-wide delegation and impersonate GOOGLE_IMPERSONATE_SUBJECT.
// Scope: meetings.space.created (create spaces and read artifacts of spaces this app created).
import { google, type meet_v2 } from 'googleapis';
import { disabledError, probe, toProviderError, type ProviderContext } from './shared.ts';
import type { MeetAdapter } from './types.ts';

export const MEET_SCOPES = ['https://www.googleapis.com/auth/meetings.space.created'];

export function createMeetAdapter(context: ProviderContext, client?: meet_v2.Meet): MeetAdapter {
  const { GOOGLE_SERVICE_ACCOUNT_FILE: keyFile, GOOGLE_IMPERSONATE_SUBJECT: subject } = context.env;
  const meet =
    client ??
    (keyFile && subject
      ? google.meet({
          version: 'v2',
          auth: new google.auth.GoogleAuth({ keyFile, scopes: MEET_SCOPES, clientOptions: { subject } }),
          timeout: context.timeoutMs,
          retry: false,
        })
      : null);

  return {
    id: 'google-meet',
    capabilities: ['spaces.create', 'conference_records.read', 'transcripts.read'],
    enabled: Boolean(meet),
    healthCheck: () =>
      probe(async () => {
        if (!meet) return false;
        await meet.conferenceRecords.list({ pageSize: 1 });
        return true;
      }),
    async createSpace() {
      if (!meet) throw disabledError('google-meet');
      try {
        const { data } = await meet.spaces.create({ requestBody: { config: { accessType: 'TRUSTED' } } });
        if (!data.name) throw new Error('Meet returned a space without a name.');
        return { externalId: data.name, meetingUri: data.meetingUri ?? null };
      } catch (error) {
        throw toProviderError('google-meet', error);
      }
    },
  };
}
