import type { LifecycleStage } from '../workflow/lifecycle.ts';

const comparison = { improved: 8, sample: 12, minimum: 8 };
const usability = { completed: 4, sample: 5, minimum: 4, criticalErrors: 0 };

export const quickStart = {
  title: 'Guest checkout',
  question: 'Should Harbor Supply pilot guest checkout for first-time shoppers?',
  stages: {
    ideation: {
      title: 'Frame the decision',
      original: 'First-time shoppers have to create an account before entering delivery details. We think the extra step may cause some to abandon checkout. Should we offer a guest option?',
      preview: 'Decide whether to pilot guest checkout for first-time shoppers. The account step is required today. The assumption to test is that removing it helps shoppers reach delivery details.',
      task: 'Identify the decision and the first assumption to test.',
    },
    discovery: {
      title: 'Explore the friction',
      original: 'QS-D1 · In six simulated interviews, four shoppers described leaving a checkout when it required an account. Ask if they would prefer guest checkout.',
      preview: 'QS-D1 · Four of six simulated interviewees described leaving a checkout at an account requirement. Ask “Tell me about the last time you reached an account step while buying something. What did you do next?” The sample cannot estimate abandonment rates.',
      task: 'Use the sample notes to turn an assumption into a question you can investigate.',
    },
    pmf: {
      title: 'Test the hypothesis',
      original: `QS-P1 · ${comparison.improved} of ${comparison.sample} simulated first-time shoppers reached delivery details faster on the guest route in a paired task. The sample plan set ${comparison.minimum} faster completions as the threshold.`,
      preview: `Hypothesis: the guest route reduces time to delivery details. Count each paired task where the guest route is faster. QS-P1 met the sample decision rule of at least ${comparison.minimum} faster completions (${comparison.improved} of ${comparison.sample}). Test findability before proposing a pilot.`,
      task: 'Compare the sample result to the decision rule.',
    },
    poc: {
      title: 'Scope the prototype',
      original: 'Put Continue as guest beside Sign in on the account step. Prototype the path to delivery details. Leave payments and account settings for later.',
      preview: 'Prototype only the account step through delivery details. Include Continue as guest and keep Sign in. End the task at delivery details. Exclude payments, account settings and fulfilment.',
      task: 'Decide what to build for the next test.',
    },
    usability: {
      title: 'Check that shoppers can find it',
      original: `QS-U1 · ${usability.completed} of ${usability.sample} simulated shoppers reached delivery details unaided with ${usability.criticalErrors} critical errors. One chose Sign in first. The bar was ${usability.minimum} unaided completions and no critical errors.`,
      preview: `Task: Start an order and get to the point where you would enter delivery details. QS-U1 met the sample usability bar (${usability.completed} of ${usability.sample} unaided, ${usability.criticalErrors} critical errors). One shopper selected Sign in first. Recheck the guest option’s prominence in a wider study.`,
      task: 'Review the sample usability outcome and the remaining friction.',
    },
    deployment: {
      title: 'Make a handoff decision',
      original: 'QS-P1 and QS-U1 met the example thresholds. One simulated shopper missed the guest option on their first try. Discuss a limited pilot and review checkout completion.',
      preview: 'Propose a limited guest checkout pilot for independent review, citing QS-P1 and QS-U1. Assign a checkout owner and agree monitoring and rollback thresholds before launch. Review completion and investigate whether shoppers overlook the guest option.',
      task: 'Choose a recommendation based on the simulated results.',
    },
  } satisfies Record<LifecycleStage, { title: string; original: string; preview: string; task: string }>,
};
