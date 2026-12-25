import { importGuestNotes } from "./useVerseNotes";
import { quran } from "../../lib/api";

jest.mock("../../lib/api",()=>({quran:{saveNote:jest.fn()}}));
jest.mock("../../context/AuthContext",()=>({useAuth:jest.fn()}));
const key="safw:verse-notes";

test("only retire a legacy guest note when Mongo confirms the same text",async()=>{
  localStorage.setItem(key,JSON.stringify({"1:1":"one","1:2":"two","1:3":"three","1:4":"four"}));
  quran.saveNote.mockResolvedValueOnce({text:"one"}).mockRejectedValueOnce(new Error("offline"));
  const records={"1:3":{text:"different"},"1:4":{text:"four"}};
  await importGuestNotes(records,{},()=>true);
  expect(quran.saveNote).toHaveBeenCalledTimes(2);
  expect(records["1:1"].text).toBe("one");
  expect(records["1:3"].text).toBe("different");
  expect(JSON.parse(localStorage.getItem(key))).toEqual({"1:2":"two","1:3":"three"});
  localStorage.removeItem(key);
});
