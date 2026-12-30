import {readFileSync} from "node:fs";
import {prepare} from "./offlineReady";

function mockScope(){
  const worker=Object.assign(new EventTarget(),{scriptURL:new URL("/quran-worker.js?v=6",location.origin).href,state:"installing"});
  const registration={active:{scriptURL:new URL("/quran-worker.js",location.origin).href,state:"activated"},installing:worker};
  const register=vi.fn().mockResolvedValue(registration);
  const match=vi.fn().mockResolvedValue({ok:true});
  const addAll=vi.fn();
  const open=vi.fn().mockResolvedValue({match,addAll});
  vi.stubGlobal("navigator",{serviceWorker:{register}});
  vi.stubGlobal("isSecureContext",true);
  vi.stubGlobal("crypto",{subtle:{}});
  vi.stubGlobal("indexedDB",{});
  vi.stubGlobal("caches",{open});
  const activate=()=>{
    registration.active=worker;
    registration.installing=null;
    worker.state="activated";
    worker.dispatchEvent(new Event("statechange"));
  };
  return {worker,registration,match,open,register,activate};
}
afterEach(()=>vi.unstubAllGlobals());
it("waits for the new reader before reusing any cached assets",async()=>{
  const {activate,match,open,register}=mockScope();
  const operation=prepare();
  expect(prepare()).toBe(operation);
  await Promise.resolve();
  expect(open).not.toHaveBeenCalled();
  activate();
  await operation;
  expect(register).toHaveBeenCalledWith("/quran-worker.js?v=6",{scope:"/offline/",updateViaCache:"none"});
  expect(open).toHaveBeenCalledWith("safw-offline-reader-6");
  const source=readFileSync("public/quran-worker.js","utf8");
  expect(source).toContain("safw-offline-reader-6");
  expect(new Set(match.mock.calls.map(([url])=>url))).toEqual(new Set(JSON.parse(source.match(/const paths=(\[.*\]);/)[1])));
});
it("rejects the old worker and permits a fresh attempt",async()=>{
  const {registration}=mockScope();
  registration.installing=null;
  await expect(prepare()).rejects.toThrow();
  const {activate}=mockScope();
  activate();
  await prepare();
});
it("fails closed if installation becomes redundant",async()=>{
  const {worker}=mockScope();
  const operation=prepare();
  await Promise.resolve();
  worker.state="redundant";
  worker.dispatchEvent(new Event("statechange"));
  await expect(operation).rejects.toThrow();
});
