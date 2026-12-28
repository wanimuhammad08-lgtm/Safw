import { attachGroups, hasTranslation, muyassarRange, translationItem } from "./translationGroups";

const rows=()=>[1,2,3,4,5].map(n=>({verse_key:"37:"+n,translations:[]}));
test("the audited ranges cover 958 continuations without overlap",()=>{
  let groups=0,continuations=0;
  for(let s=1;s<=114;s++) for(let n=1;n<=286;n++) {
    const range=muyassarRange(s+":"+n);
    if(!range) continue;
    if(range.first===n) groups++;
    else continuations++;
  }
  expect([groups,continuations]).toEqual([494,958]);
});

test("shared commentary requires its exact anchor and never replaces a direct record",()=>{
  const items=rows();
  expect(attachGroups(37,items)[1].muyassar).toBeUndefined();
  const anchor={resource_id:1014,text:"source"};
  const direct={resource_id:1014,text:"direct"};
  items[0].translations=[anchor];
  items[2].translations=[direct];
  const result=attachGroups(37,items);
  expect(result[1].translations).toEqual([]);
  expect(hasTranslation(result[1],1014)).toBe(true);
  expect(translationItem(result[1],1014)).toBe(anchor);
  expect(translationItem(result[2],1014)).toBe(direct);
  expect(hasTranslation(result[4],1014)).toBe(false);
  expect(hasTranslation(result[1],20)).toBe(false);
});
