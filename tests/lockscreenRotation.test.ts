import {currentLockscreenNumber} from "../lib/lockscreens/rotation";
describe("existing rotation semantics",()=>{
 const plan={anchor:new Date("2026-01-01T00:00:00Z"),cadence:"fortnightly",loop:true,sequence:[11,21,25]};
 test("shared viewer resolves same fortnightly current asset",()=>{
   expect(currentLockscreenNumber(plan,Date.parse("2026-01-01T00:00:00Z"))).toBe(11);
   expect(currentLockscreenNumber(plan,Date.parse("2026-01-15T00:00:00Z"))).toBe(21);
   expect(currentLockscreenNumber(plan,Date.parse("2026-02-12T00:00:00Z"))).toBe(11);
 });
 test("non-loop and empty plans",()=>{
   expect(currentLockscreenNumber({...plan,loop:false},Date.parse("2026-12-01T00:00:00Z"))).toBe(25);
   expect(currentLockscreenNumber({...plan,sequence:[]})).toBeUndefined();
 });
});
