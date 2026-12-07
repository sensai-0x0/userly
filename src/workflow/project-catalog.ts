import { z } from 'zod';
import { digest, identifier, label, text } from './artifacts.ts';
import { projectInput, projectSchema } from './contracts.ts';

export const projectCatalogVersion = 'project-catalog-1';
const timestamp = z.iso.datetime();

export const userProfileInput = z.strictObject({
  displayName: label,
  roleTitle: label.nullable(),
});
export const userProfile = userProfileInput.extend({
  userId: identifier,
  updatedAt: timestamp,
});

export const projectInterview = z.strictObject({
  name: projectInput.shape.name,
  researchGoal: text,
  description: text.nullable(),
  intendedFramework: label.nullable(),
});
export const newProjectInput = projectInterview.extend({ key: identifier });
export const catalogProject = projectInterview.extend({
  id: identifier,
  ownerId: identifier,
  revision: projectSchema.shape.revision,
  createdAt: timestamp,
});

export const projectMembership = z.strictObject({
  projectId: identifier,
  userId: identifier,
  addedBy: identifier,
  addedAt: timestamp,
});

export const experimentInput = z.strictObject({
  name: label,
  hypothesis: text.nullable(),
});
export const projectExperiment = experimentInput.extend({
  id: identifier,
  projectId: identifier,
  createdBy: identifier,
  createdAt: timestamp,
});

export const registeredProjectArtifact = z.strictObject({
  id: identifier,
  userId: identifier,
  projectId: identifier,
  experimentId: identifier.nullable(),
  filename: z.string().trim().min(1).max(180).regex(/^[^/\\\p{Cc}]+$/u),
  mediaType: z.string().regex(/^[a-z0-9!#$&^_.+-]+\/[a-z0-9!#$&^_.+-]+$/).max(127),
  byteLength: z.number().int().nonnegative(),
  sha256: digest,
  createdAt: timestamp,
});

export type UserProfileInput = z.infer<typeof userProfileInput>;
export type UserProfile = z.infer<typeof userProfile>;
export type NewProjectInput = z.infer<typeof newProjectInput>;
export type CatalogProject = z.infer<typeof catalogProject>;
export type ProjectMembership = z.infer<typeof projectMembership>;
export type ExperimentInput = z.infer<typeof experimentInput>;
export type ProjectExperiment = z.infer<typeof projectExperiment>;
export type RegisteredProjectArtifact = z.infer<typeof registeredProjectArtifact>;

export function projectCatalogContract() {
  return {
    version: projectCatalogVersion,
    requests: {
      createProject: z.toJSONSchema(newProjectInput),
      updateProfile: z.toJSONSchema(userProfileInput),
      createExperiment: z.toJSONSchema(experimentInput),
    },
    records: {
      profile: z.toJSONSchema(userProfile),
      project: z.toJSONSchema(catalogProject),
      membership: z.toJSONSchema(projectMembership),
      experiment: z.toJSONSchema(projectExperiment),
      artifact: z.toJSONSchema(registeredProjectArtifact),
    },
  };
}
