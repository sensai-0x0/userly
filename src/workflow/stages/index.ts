// Stage registry: one behaviour profile and one document template per lifecycle stage.
import type { BehaviourProfile } from '../behaviour.ts';
import type { StageTemplate } from '../document-render.ts';
import type { LifecycleStage } from '../lifecycle.ts';
import { deploymentDocument, deploymentProfile } from './deployment.ts';
import { discoveryDocument, discoveryProfile } from './discovery.ts';
import { ideationDocument, ideationProfile } from './ideation.ts';
import { pmfDocument, pmfProfile } from './pmf.ts';
import { pocDocument, pocProfile } from './poc.ts';
import { usabilityDocument, usabilityProfile } from './usability.ts';

export const stageRegistry: Partial<Record<LifecycleStage, { profile: BehaviourProfile; document: StageTemplate }>> = {
  ideation: { profile: ideationProfile, document: ideationDocument },
  discovery: { profile: discoveryProfile, document: discoveryDocument },
  pmf: { profile: pmfProfile, document: pmfDocument },
  poc: { profile: pocProfile, document: pocDocument },
  usability: { profile: usabilityProfile, document: usabilityDocument },
  deployment: { profile: deploymentProfile, document: deploymentDocument },
};
