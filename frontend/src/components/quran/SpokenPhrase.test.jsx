import {act} from "react";
import {createRoot} from "react-dom/client";
import SpokenPhrase from "./SpokenPhrase";
import {exactPhraseEnd} from "./follow";
let root,host,done,mic;
class Recognition{
  constructor(){mic=this;}
  start=vi.fn();
  abort=vi.fn();
  stop=vi.fn();
}
beforeEach(()=>{
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT",true);
  vi.spyOn(document,"hidden","get").mockReturnValue(false);
  done=vi.fn();
  host=document.createElement("div");
  document.body.appendChild(host);
  root=createRoot(host);
  act(()=>root.render(<SpokenPhrase lang="ar" Recognition={Recognition} done={done}/>));
  act(()=>host.querySelector("button").click());
});
afterEach(()=>{
  act(()=>root.unmount());host.remove();vi.restoreAllMocks();vi.unstubAllGlobals();
});
it("requests Arabic only on explicit start and submits only final editable input",()=>{
  expect(mic.lang).toBe("ar-SA");
  const send=mic.onresult;
  const event={resultIndex:0,results:[{isFinal:false,0:{transcript:"اختبار"}}]};
  act(()=>send(event));
  expect(done).not.toHaveBeenCalled();
  event.results[0].isFinal=true;
  act(()=>send(event));
  act(()=>send(event));
  expect(done).toHaveBeenCalledExactlyOnceWith("اختبار");
  expect(mic.abort).toHaveBeenCalledOnce();
});
it("stops on hide and ignores subsequent recognition",()=>{
  const send=mic.onresult;
  vi.spyOn(document,"hidden","get").mockReturnValue(true);
  act(()=>document.dispatchEvent(new Event("visibilitychange")));
  act(()=>send({resultIndex:0,results:[{isFinal:true,0:{transcript:"اختبار"}}]}));
  expect(done).not.toHaveBeenCalled();
  expect(mic.abort).toHaveBeenCalledOnce();
});
it("reveals only unambiguous consecutive source tokens for recorded phrases",()=>{
  const words=["واحد","اثنان","ثلاثة"].map(token=>({token}));
  expect(exactPhraseEnd(words,0,"وَاحِد اثنان")).toBe(2);
  expect(exactPhraseEnd(words,0,"واحد ثلاثة")).toBe(0);
  expect(exactPhraseEnd([...words,...words],0,"واحد اثنان")).toBe(0);
  expect(exactPhraseEnd(words,1,"اثنان ثلاثة")).toBe(3);
});
