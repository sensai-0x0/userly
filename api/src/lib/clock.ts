// Injectable time and identity sources so that tests are deterministic.
export interface Clock {
  now(): Date;
}

export const systemClock: Clock = { now: () => new Date() };

export type IdGenerator = () => string;

export const randomId: IdGenerator = () => crypto.randomUUID();

export const iso = (clock: Clock) => clock.now().toISOString();
