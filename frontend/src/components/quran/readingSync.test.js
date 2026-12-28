import { addTime, dayKey, excludeDeviceTime, latestReading, mergeLogs, readLog, readerKey, validateLog, versionLog } from "./readingLog";
import { activityApi, importActivity, needsConsent, reconcile, updateActivity } from "./readingSync";

vi.mock("../../lib/supabase",()=>({supabase:null}));
const a="aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",b="bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb";
const start=()=>versionLog({goal:5,days:[]},a);
const first={surah:1,n:1},second={surah:2,n:5};
const log=(device,seconds,at,place=first)=>addTime(start(),new Date(2026,0,1,12,0,at),seconds,place,device);
const active=()=>true;
afterEach(()=>localStorage.clear());

it("preserves two writers across an insert race, an update race and retries",async()=>{
  let row=null,rev=0;
  const api={
    read:async()=>row,
    write:async(previous,activity)=>{
      if(previous!==row?.revision) return false;
      row={activity,revision:++rev};
      return true;
    }
  };
  let left=log(a,40,1),right=log(b,35,2,second);
  const sync=()=>Promise.all([reconcile(api,()=>left,v=>{left=v;},active),reconcile(api,()=>right,v=>{right=v;},active)]);
  await sync();
  expect(row.activity.days[0]).toMatchObject({seconds:75,place:second});
  left=addTime(left,new Date(2026,0,1,13),6,first,a);
  right=addTime(right,new Date(2026,0,1,14),10,second,b);
  await sync();
  await sync();
  await sync();
  expect(left).toEqual(right);
  expect(left.days[0]).toMatchObject({seconds:91,place:second});
  expect(rev).toBe(4);
});

it("recovers an offline edit and changes made while a request is in flight",async()=>{
  let local=log(a,12,1),row;
  const save=v=>{local=v;};
  await expect(reconcile({read:async()=>{throw Error("offline");}},()=>local,save,active)).rejects.toThrow("offline");
  const api={read:async()=>row,write:async(revision,activity)=>{
    if(!row) local={...local,goalAt:100,goal:10};
    row={revision:1,activity};
    return true;
  }};
  await reconcile(api,()=>local,save,active);
  expect(row.activity).toMatchObject({goal:10,days:[{seconds:12}]});
});

it("does not restore cleared days or re-enable goals when a stale device returns",()=>{
  const old=log(a,8,2);
  const cleared={...start(),clearedAt:100,goalAt:101,goal:0};
  expect(mergeLogs(cleared,old)).toEqual(cleared);
  expect(mergeLogs(old,cleared)).toEqual(cleared);
  const fresh=addTime({...cleared,goal:5,goalAt:102},new Date(2026,0,1,14),8,second,b);
  expect(mergeLogs(old,fresh).days[0]).toMatchObject({place:second,seconds:8});
});

it("does not write after logout or overwrite malformed cloud data",async()=>{
  const write=vi.fn();
  let signed=true;
  await reconcile({read:async()=>{signed=false;},write},start,write,()=>signed);
  await expect(reconcile({read:async()=>({activity:{v:1,days:[]}}),write},start,write,active)).rejects.toThrow();
  expect(write).not.toHaveBeenCalled();
});

it("only merges local history with explicit consent and never imports guest activity",()=>{
  const legacy={goal:1,days:[{goal:1,key:dayKey(new Date()),place:first,seconds:20}]};
  localStorage.setItem(readerKey("activity","A"),JSON.stringify(legacy));
  updateActivity(null,{goal:10});
  updateActivity("A",{seconds:10,place:second});
  expect(needsConsent("A",readLog("A"))).toBe(true);
  importActivity("A");
  expect(validateLog(readLog("A")).days[0]).toMatchObject({seconds:30,place:second});
  expect(readLog("B").days).toEqual([]);
  expect(readLog(null).goal).toBe(10);
  const at=readLog("A").days[0].at;
  updateActivity("A",{goal:5});
  expect(readLog("A").days[0].at).toBe(at);
  expect(latestReading("A")).toMatchObject({number:2,ayah:5});
  updateActivity("A",{clear:true});
  expect(latestReading("A")).toBeNull();
});

it("scopes writes to the authenticated owner and compares the previous revision",async()=>{
  const table={};
  for(const name of ["select","eq","insert","update"]) table[name]=vi.fn(()=>table);
  table.maybeSingle=vi.fn().mockResolvedValueOnce({error:{code:"23505"}}).mockResolvedValue({data:null});
  const api=activityApi({from:()=>table},"A");
  expect(await api.write(null,start())).toBe(false);
  expect(table.insert).toHaveBeenCalledWith(expect.objectContaining({user_id:"A"}));
  expect(await api.write("prior",start())).toBe(false);
  expect(table.eq.mock.calls).toEqual([["user_id","A"],["revision","prior"]]);
});

it("excludes only the chosen browser and day without losing other devices, streaks or later reading",()=>{
  const mixed=mergeLogs(log(a,194.57,1),log(b,320,2,second));
  const original=addTime(mixed,new Date(2026,0,2,12),301,first,a);
  const corrected=excludeDeviceTime(original,"2026-01-01",a,194.57);
  expect(corrected.days[0]).toEqual(original.days[0]);
  expect(corrected.days[1]).toMatchObject({seconds:320,place:second,goal:5});
  expect(mergeLogs(corrected,original)).toEqual(corrected);
  const later=addTime(original,new Date(2026,0,1,15),10,second,a);
  expect(mergeLogs(later,corrected).days[1].seconds).toBeCloseTo(330);
  expect(excludeDeviceTime(original,"2026-01-01",a,500)).toBe(original);
});
