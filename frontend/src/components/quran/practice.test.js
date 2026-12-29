import {dayKey} from "./readingLog";
import {emptyPractice,intervals,mergePractice,review,schedule,validatePractice} from "./practice";
import {reconcilePractice} from "./usePractice";
vi.mock("../../lib/supabase",()=>({supabase:null}));

const plan={first:1,start:"2026-03-01",end:"2026-03-30",rest:[],skipped:[],at:1};
test("30 days, no duplicate or missing pages, including a daylight saving change",()=>{
  const days=schedule(plan,{});
  expect(days.map(d=>d.pages.length)).toEqual([...Array(4).fill(21),...Array(26).fill(20)]);
  expect(days.flatMap(d=>d.pages)).toEqual(Array.from({length:604},(_,i)=>i+1));
  expect(days.at(-1).date).toEqual(plan.end);
});
test("replanning keeps completed pages out and handles spare and unavailable days",()=>{
  const p={...plan,first:599,skipped:[600,601],rest:[0]};
  const days=schedule(p,{602:{done:true}});
  expect(days[0].date).toBe("2026-03-02");
  expect(intervals(days.flatMap(d=>d.remaining))).toBe("599, 603–604");
  expect(schedule({...p,end:p.start},{})).toEqual([]);
});
test("review uses local calendar days, caps its interval and resets after a retry",()=>{
  const date=new Date(2026,2,7,23,59);
  let r;
  for(const n of [2,4,7,14,30,30]){
    r=review(r,"Good",date);
    expect(dayKey(new Date(r.due))).toBe(dayKey(date,n));
  }
  expect(review(r,"Again",date)).toMatchObject({step:0,due:+date+600000});
  expect(dayKey(new Date(review(r,"Hard",date).due))).toBe(dayKey(date,1));
});
test("two devices converge after a revision conflict, stale marks stay deleted",async()=>{
  const a=emptyPractice(),b=emptyPractice();
  a.marks["2:4"]={collection:"Notes",color:"sky",at:1};
  b.marks["2:4"]={deleted:true,at:2};
  b.reviews["2:1"]=review(null,"Good");
  a.plan=plan;
  let server=b,local=a,tries=0;
  const api={read:async()=>({revision:tries,activity:server}),write:async(_,value)=>{
    if(!tries++){server.checks[1]={done:true,at:4};return false;}
    server=value;return true;
  }};
  await reconcilePractice(api,()=>local,v=>{local=v;},()=>true);
  expect(tries).toBe(2);
  expect(local).toEqual(mergePractice(a,b));
  expect(server).toEqual(local);
  expect(local.marks["2:4"].deleted).toBe(true);
});
test("bad data is never written back as an empty practice log",()=>{
  expect(()=>validatePractice({...emptyPractice(),marks:{bad:{at:1}}})).toThrow();
  expect(()=>validatePractice({...emptyPractice(),plan:{...plan,first:605}})).toThrow();
});

test("JSONB key ordering does not create a perpetual sync loop",async()=>{
  const local=emptyPractice(),remote=emptyPractice();
  local.marks["1:1"]={color:"mint",at:1,collection:"A"};
  remote.marks["1:1"]={at:1,collection:"A",color:"mint"};
  const api={read:async()=>({revision:"a",activity:remote}),write:vi.fn()};
  await reconcilePractice(api,()=>local,()=>{},()=>true);
  expect(api.write).not.toHaveBeenCalled();
});

test("signing out while reading cloud practice drops the result",async()=>{
  let active=true;
  const put=vi.fn();
  const api={read:async()=>{active=false;return {activity:emptyPractice()};},write:vi.fn()};
  await reconcilePractice(api,emptyPractice,put,()=>active);
  expect(api.write).not.toHaveBeenCalled();
  expect(put).not.toHaveBeenCalled();
});
