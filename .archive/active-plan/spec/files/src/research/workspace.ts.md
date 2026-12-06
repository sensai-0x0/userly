# WORKSPACE_PROJECT_POLICY | Scoped browser storage and snapshot policy

Target `src/research/workspace.ts` at the workspace root.

A public GitHub snapshot requires explicit read-only authorisation for an exact repository and full commit SHA. A later capture in the same workspace must retain the repository scope. Resolve the requested commit and tree by GET and retain file metadata only. Indicate partial inventories caused by source truncation or the workspace cap, and identify synthetic fixtures.

Store decision and journey context, snapshot metadata, proposed graph links and drafts in local browser storage. Preserve draft and snapshot history. A linked component may carry across a revision only when its path and blob still match. Require independent research approval outside this workspace. Local draft generation does not activate participant intake, external publication, live instrumentation or checkpoint promotion.
