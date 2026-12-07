# Google Meet

Live video interview platform for creating meeting spaces and retrieving available conference artifacts.

**Research phase:** Qualitative research

**Integration scope:** Meeting spaces, conference records and transcripts where available.

## Setup

Enable the Meet REST API in a Google Cloud project. The adapter uses a service account with Workspace admin-approved domain-wide delegation for `https://www.googleapis.com/auth/meetings.space.created`. Set `GOOGLE_SERVICE_ACCOUNT_FILE` to the private credentials file and `GOOGLE_IMPERSONATE_SUBJECT` to an authorised Workspace account.

[Official setup guide](https://developers.google.com/workspace/meet/api/guides/authenticate-authorize)
