const windowMs=90*86400000;
const sessionGap=30*60000;
function recent(list,now){
  if(!Array.isArray(list))return [];
  return list.filter(t=>Number.isSafeInteger(t?.at) && now-t.at>=0 && now-t.at<=windowMs &&
    typeof t.hint==="boolean" && ["Good","Hard","Again"].includes(t.rating))
    .sort((a,b)=>a.at-b.at).reduce((sessions,t)=>{
      const prev=sessions.at(-1);
      if(prev && t.at-prev.at<sessionGap)sessions.pop();
      sessions.push(t);
      return sessions;
    },[]).slice(-8);
}
export function recordRecall(item,old,hint){
  item.attempts=recent([...(Array.isArray(old?.attempts)?old.attempts.slice(-8):[]),
    {at:item.at,rating:item.rating,hint}],item.at);
  if(old?.dismissedAt)item.dismissedAt=old.dismissedAt;
}
export function patterns(reviews,now=Date.now()){
  const rows=[];
  for(const [key,review] of Object.entries(reviews)){
    if(review.deleted || !Array.isArray(review.attempts) || review.attempts.length>8)continue;
    const attempts=recent(review.attempts,now);
    if(attempts.length<3 || attempts.at(-1).at<=review.dismissedAt)continue;
    const hints=attempts.filter(x=>x.hint).length;
    const difficult=attempts.filter(x=>x.rating!=="Good").length;
    if(hints>=2 || difficult>=2)rows.push({key,hints,difficult,attempts});
  }
  return rows.sort((a,b)=>b.attempts.at(-1).at-a.attempts.at(-1).at);
}
