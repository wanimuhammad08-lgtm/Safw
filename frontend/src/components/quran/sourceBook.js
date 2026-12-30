// The workbook has 24 full-page entries, then two entries per page.
export const editions={
  words:{size:181186147,pages:319,name:"Top 600 words · Al Hidaya, 2025",id:"1KwUdOMROCSd4l91aQ7mcI18KoRXwXmUg",digest:"971dfb18ce5ef68515c9c1934f818df7530725e631df28e0ec1bf0966ff591f5"},
  tajweed:{size:16054476,pages:126,name:"Tajweed Rules for Qur’anic Recitation · IIPH",id:"13OC_BQ_OsFwO-ADygsnSrJ2RblHh7E_1",digest:"711eb7b2b7b2022a91f25d1d6e2167ff7ad3f74a2b0dbea359036726924c5149"}
};
export const topics=[
  [1,"Opening pages"],[5,"Contents"],[7,"Pronunciation and transliteration"],[11,"About the word Lord and honorific symbols"],
  [12,"Publisher’s note"],[13,"Foreword"],[15,"Introduction"],[19,"How to use this book"],
  [21,"The Qur’an"],[23,"What is the Qur’an?"],[25,"Revelation"],[28,"Compilation"],[32,"Virtues of the Qur’an"],
  [34,"Manners of the Qur’an reciter"],[39,"Tajweed"],[41,"The science of Tajweed and its history"],
  [43,"Mistakes made when reciting"],[44,"Differences in recitation speed"],[46,"Joining the isti‘adhah and basmalah"],
  [48,"The basmalah between two chapters"],[49,"Soorat at-Tawbah"],[51,"Articulation points"],
  [55,"Types of vowels"],[56,"Noon sākinah and tanween"],[63,"Meem sākinah"],[68,"Lām at-ta‘reef"],
  [71,"Lām in the name of Allah"],[74,"Rā"],[80,"Madd"],[94,"The ṣifāt of letters"],[102,"Qalqalah"],
  [105,"Pausing and stopping"],[108,"The pause (sakt)"],[110,"General rules for pausing"],[111,"Helpful symbols"],
  [113,"Prostration of recital"],[114,"Ḥifẓ"],[117,"Ijāzah"],[118,"Conclusion"],[119,"Review answers"],
  [120,"References and further reading"],[122,"Diagram of articulation points"],[123,"Glossary"],[126,"Index"]
];
export function wordPage(n){
  if(!Number.isInteger(n)||n<1||n>600)throw Error();
  return n<=24?{page:n+6,half:null}:{page:31+Math.floor((n-25)/2),half:(n-25)%2};
}
export function library(op,key,file){
  return new Promise((resolve,reject)=>{
    const opening=indexedDB.open("safw-personal-study",1);
    opening.onupgradeneeded=()=>opening.result.createObjectStore("editions");
    opening.onerror=()=>reject(opening.error);
    opening.onsuccess=()=>{
      const db=opening.result;
      const tx=db.transaction("editions",op==="get"?"readonly":"readwrite");
      const store=tx.objectStore("editions");
      const req=op==="get"?store.get(key):op==="remove"?store.delete(key):store.put(file,key);
      tx.oncomplete=()=>{db.close();resolve(req.result);};
      tx.onabort=()=>{db.close();reject(tx.error);};
    };
  });
}
export async function verifyBook(doc,file){
  if(file.size!==doc.size)return false;
  const hash=await crypto.subtle.digest("SHA-256",await file.arrayBuffer());
  return Array.from(new Uint8Array(hash),v=>v.toString(16).padStart(2,"0")).join("")===doc.digest;
}
