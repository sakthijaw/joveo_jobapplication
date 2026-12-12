import { beforeEach, afterEach, expect, it, vi } from "vitest";
beforeEach(() => {
  vi.resetModules(); vi.useFakeTimers();
  const storage = new Map<string,string>();
  vi.stubGlobal("localStorage", {getItem:(key:string)=>storage.get(key)||null,setItem:(key:string,value:string)=>storage.set(key,value)});
  vi.stubGlobal("window",globalThis);
});
afterEach(()=>{vi.clearAllTimers();vi.useRealTimers();vi.unstubAllGlobals();});
it("starts one timer when a new run is read and subscribed",async()=>{
  const {mockHandlers:m}=await import("./handlers");
  const run=await m.createRun({role:"Engineer",location:"Texas"});
  expect(vi.getTimerCount()).toBe(1);
  await m.getRun(run.run_id);m.subscribeEvents(run.run_id,0,()=>undefined);
  expect(vi.getTimerCount()).toBe(1);
});
it("does not mutate the brief template when a clarification is answered",async()=>{
  const {mockHandlers:m}=await import("./handlers");
  const seed=await m.getBrief("r_mock_ambig_02");const count=seed.run_notes.questions_asked.length;
  const first=await m.createRun({role:"Engineer",location:"Texas"});
  await vi.advanceTimersByTimeAsync(10000);
  const pending=(await m.getRun(first.run_id)).pending_interrupt;
  expect(pending?.kind).toBe("clarify");
  await m.resumeRun(first.run_id,{kind:"clarify",answers:[{question_id:"q_role",answer:"Software Engineer"},{question_id:"q_location",answer:"Austin"}]});
  const second=await m.createRun({role:"Engineer",location:"Texas"});
  expect((await m.getBrief(second.run_id)).run_notes.questions_asked.length).toBe(count);
  expect(seed.run_notes.questions_asked.length).toBe(count);
});
