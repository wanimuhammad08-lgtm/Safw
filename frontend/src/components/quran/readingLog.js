// Owner-scoped device progress. Guest data never becomes the next user's history.
export function readerKey(name,owner) {
  return "safw:reader:"+name+":"+(owner || "guest");
}

export function dayKey(date, offset=0) {
  const day = new Date(date.getFullYear(),date.getMonth(),date.getDate()+offset,12);
  return [day.getFullYear(),String(day.getMonth()+1).padStart(2,"0"),String(day.getDate()).padStart(2,"0")].join("-");
}

export function readLog(owner) {
  try {
    const data = JSON.parse(localStorage.getItem(readerKey("activity",owner)));
    if (Number.isInteger(data?.goal) && data.goal>=0 && data.goal<=120 && Array.isArray(data.days)) return data;
  } catch { /* Storage may be disabled. */ }
  return {goal:0,days:[]};
}

export function addTime(log, date, seconds, place) {
  const key=dayKey(date);
  const previous=log.days.find(d=>d.key===key);
  const today={key,seconds:(previous?.seconds || 0)+seconds,place,goal:log.goal};
  return {...log, days:[today,...log.days.filter(d=>d.key!==key)].slice(0,366)};
}

export function streak(days,now) {
  const complete=new Set(days.filter(d=>d.goal>0 && d.seconds>=d.goal*60).map(d=>d.key));
  const start=complete.has(dayKey(now))?0:1;
  let count=0;
  while(complete.has(dayKey(now,-(start+count)))) count++;
  return count;
}
