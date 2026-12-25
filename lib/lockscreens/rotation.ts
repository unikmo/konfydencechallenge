// Single server-side rotation calculation for image delivery and the customizer.
const CADENCE_MS: Record<string, number> = {
  weekly: 7 * 86400000,
  fortnightly: 14 * 86400000,
  monthly: 30 * 86400000,
};
export function currentLockscreenNumber(plan:{anchor:Date;cadence:string;loop:boolean;sequence:number[]}, now=Date.now()):number|undefined {
  if (!plan.sequence.length) return undefined;
  const index=Math.floor((now-plan.anchor.getTime())/(CADENCE_MS[plan.cadence]??CADENCE_MS.fortnightly));
  const position=plan.loop?((index%plan.sequence.length)+plan.sequence.length)%plan.sequence.length:Math.min(Math.max(index,0),plan.sequence.length-1);
  return plan.sequence[position];
}
