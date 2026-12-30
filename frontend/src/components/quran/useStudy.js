import {activityStore} from "./activityStore";
import {serializePractice} from "./practice";
import {emptyStudy,mergeStudy,validateStudy} from "./studyData";

export const {useActivity:useStudy,reconcile:reconcileStudy,connect:connectStudy}=activityStore({
  name:"study",table:process.env.REACT_APP_STUDY_SYNC_ENABLED==="true"?"quran_study":null,
  empty:emptyStudy,merge:mergeStudy,serialize:serializePractice,validate:validateStudy
});
