import {activityStore} from "./activityStore";
import {emptyPractice,mergePractice,serializePractice,validatePractice} from "./practice";

export const {useActivity:usePractice,reconcile:reconcilePractice}=activityStore({
  name:"practice",table:"quran_practice",empty:emptyPractice,
  merge:mergePractice,serialize:serializePractice,validate:validatePractice
});
