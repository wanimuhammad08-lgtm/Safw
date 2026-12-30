import {downloadBatch} from "./library";
vi.mock("../../lib/api",()=>({API:"/api"}));

afterEach(()=>vi.unstubAllGlobals());

test("a network interruption or temporary gateway failure retries the same public request once",async()=>{
  for(const failure of [new TypeError("network"),408,502,503,504]){
    const retry=vi.fn(), signal=new AbortController().signal;
    const request=vi.fn();
    if(typeof failure==="number")request.mockResolvedValueOnce({ok:false,status:failure});
    else request.mockRejectedValueOnce(failure);
    const bytes=new ArrayBuffer(4);
    request.mockResolvedValueOnce({ok:true,arrayBuffer:async()=>bytes});
    vi.stubGlobal("fetch",request);
    expect(await downloadBatch("pack-batch?ids=1",signal,retry)).toBe(bytes);
    expect(request.mock.calls[0]).toEqual(request.mock.calls[1]);
    expect(request.mock.calls[0][1].credentials).toBe("omit");
    expect(retry).toHaveBeenCalledTimes(1);
  }
});

test("withdrawal, invalid requests, rate limits and cancellation never retry",async()=>{
  for(const status of [400,410,429,503]){
    const controller=new AbortController(),retry=vi.fn();
    const request=vi.fn(async()=>{
      if(status===503)controller.abort();
      return {ok:false,status};
    });
    vi.stubGlobal("fetch",request);
    await expect(downloadBatch("pack-batch",controller.signal,retry)).rejects.toMatchObject({status});
    expect(request).toHaveBeenCalledTimes(1);
    expect(retry).not.toHaveBeenCalled();
  }
});

test("a persistent outage stops after two attempts",async()=>{
  const request=vi.fn().mockRejectedValue(new TypeError("network"));
  vi.stubGlobal("fetch",request);
  await expect(downloadBatch("pack-batch",new AbortController().signal,vi.fn())).rejects.toThrow("network");
  expect(request).toHaveBeenCalledTimes(2);
});
