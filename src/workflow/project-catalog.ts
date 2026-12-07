import { z } from 'zod';
import { digest, identifier, label, text } from './artifacts.ts';
import { principalRoles, projectInput, projectSchema } from './contracts.ts';

export const projectCatalogVersion = 'project-catalog-1';
const timestamp = z.iso.datetime();
export const developmentPreferences = z.strictObject({
  frontendFramework: label.nullable(),
  backendFramework: label.nullable(),
  frontendLanguage: label.nullable(),
  backendLanguage: label.nullable(),
});

export const userProfileInput = z.strictObject({
  displayName: label,
  roleTitle: label.nullable(),
  development: developmentPreferences,
});
export const userProfile = userProfileInput.extend({
  userId: identifier,
  updatedAt: timestamp,
});
export const myProfile = z.strictObject({
  userId: identifier,
  role: z.enum(principalRoles),
  canCreateProject: z.boolean(),
  profile: userProfile.nullable(),
});

export const projectInterview = z.strictObject({
  name: projectInput.shape.name,
  researchGoal: text,
  description: text.nullable(),
  development: developmentPreferences,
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
export const projectMembershipInput = z.strictObject({
  userId: identifier,
  active: z.boolean(),
});

export const experimentInput = z.strictObject({
  key: identifier,
  name: label,
  hypothesis: text.nullable(),
});
export const projectExperiment = experimentInput.omit({ key: true }).extend({
  id: identifier,
  projectId: identifier,
  createdBy: identifier,
  createdAt: timestamp,
});
export const projectCatalogPage = z.strictObject({
  items: z.array(catalogProject),
  nextAfter: identifier.nullable(),
});
export const projectOverview = z.strictObject({
  project: catalogProject,
  members: z.array(projectMembership),
  experiments: z.array(projectExperiment),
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
export type DevelopmentPreferences = z.infer<typeof developmentPreferences>;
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
      updateMembership: z.toJSONSchema(projectMembershipInput),
      createExperiment: z.toJSONSchema(experimentInput),
    },
    records: {
      profile: z.toJSONSchema(userProfile),
      project: z.toJSONSchema(catalogProject),
      membership: z.toJSONSchema(projectMembership),
      experiment: z.toJSONSchema(projectExperiment),
      artifact: z.toJSONSchema(registeredProjectArtifact),
    },
    responses: {
      profile: z.toJSONSchema(myProfile),
      projects: z.toJSONSchema(projectCatalogPage),
      overview: z.toJSONSchema(projectOverview),
    },
  };
}
