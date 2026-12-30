// The books supply the study order only. Render the actual passages from
// quran-foundation. Avoid treating later identifications as names in an ayah.
// [subject, PDF page, surah, first ayah, last ayah, reading prompt]
export const stories=[
  ["The two sons of Adam",7,5,27,31,"What does the crow show the brother?"],
  ["Harut and Marut",13,2,102,103,"What warning comes before the teaching?"],
  ["Messengers to the town",24,36,13,29,"Who comes from the far end of the city?"],
  ["The heifer",28,2,67,73,"Follow the sequence of questions to Musa."],
  ["Musa and the servant of Allah",30,18,60,82,"Compare the three events with their explanations."],
  ["Qarun",39,28,76,82,"How do the onlookers change their minds?"],
  ["Sulayman and the Queen of Sheba",44,27,20,44,"What does the hoopoe report?"],
  ["The people of Saba",51,34,15,19,"What changes in the two gardens?"],
  ["The ruined town",55,2,259,259,"Which signs are shown to the traveller?"],
  ["Dhul-Qarnayn",60,18,83,98,"What does he ask the people to contribute?"],
  ["Gog and Magog",68,18,94,99,"How is the barrier built?"],
  ["The people of the cave",73,18,9,26,"What do the young people ask for?"],
  ["The two gardens",80,18,32,44,"Compare the two companions’ words."],
  ["The owners of the garden",84,68,17,33,"What did the owners plan the night before?"],
  ["The coastal town",87,7,163,166,"How do different groups in the town respond?"],
  ["Luqman’s advice",90,31,12,19,"Which parts of this advice concern speech and conduct?"],
  ["The people of the trench",99,85,1,11,"What does this passage say about the believers?"],
  ["An example of abandonment",102,59,16,17,"Who makes a promise and then disowns it?"],
  ["The people of the elephant",104,105,1,5,"Read the opening question again after the last ayah."]
];
export const sciences=[
  ["Revelation",3,42,51,52,"Read for the ways Allah communicates with people. Which forms are distinguished in the first ayah?","Revelation is the subject of this chapter. Begin by distinguishing the message from the means by which it is conveyed."],
  ["Transmission",12,75,16,19,"Which actions are mentioned alongside reciting?","The chapter follows oral transmission and the written record. This passage concerns receiving and reciting revelation."],
  ["Manuscript and print",24,96,1,5,"Where does the pen appear in this passage?","The chapter studies the written script and its development. Use this passage as a starting point for thinking about reading and writing."],
  ["Form and language",28,12,1,3,"How does the opening introduce the language and the narrative?","An ayah is a verse and a surah is a chapter. Examine how a chapter opens before it begins a longer account."],
  ["Understanding context",38,59,8,10,"Which groups are addressed or described?","Context includes the people, place and circumstances of revelation. Read adjacent verses together before drawing a conclusion."],
  ["Interpreting the text",55,16,44,44,"Open the ayah and compare a translation with the explanation in Tafsir.","Translation conveys meaning in another language. Tafsir explains the passage and can discuss language, background and related verses."]
];
// Keys correspond to provider annotations, never inferred from spelling.
export const rules=[
  ["ham_wasl","Hamzat al-wasl","Compare starting on the marked word with joining it to the preceding word."],
  ["slnt","Silent letters","Follow the marked letter while listening to the word in context."],
  ["idgham_mutajanisayn","Idgham mutajanisayn","Listen for the merging of two letters that share an articulation point."],
  ["idgham_mutaqaribayn","Idgham mutaqaribayn","Notice the merging of letters with close articulation points."],
  ["ghunnah","Ghunnah","Listen for the nasal sound.",56],
  ["ikhafa","Ikhfa","Notice how the noon sound is concealed before the next letter.",56],
  ["iqlab","Iqlab","Listen for the change to a meem sound before ba.",56],
  ["idgham_ghunnah","Idgham with ghunnah","Listen for merging with a nasal sound.",56],
  ["idgham_wo_ghunnah","Idgham without ghunnah","Listen for merging without a nasal sound.",56],
  ["ikhafa_shafawi","Ikhfa shafawi","Notice the meem before ba.",63],
  ["idgham_shafawi","Idgham shafawi","Listen to the two meem sounds merging.",63],
  ["laam_shamsiyah","Sun letters","Notice the article’s lam merging into the next sound.",68],
  ["madda_normal","Natural madd","Listen for the basic two-count prolongation.",80],
  ["madda_permissible","Permissible madd","Compare the length with a natural madd.",80],
  ["madda_obligatory","Connected madd","Listen for prolongation before a hamza in the same word.",80],
  ["madda_necessary","Necessary madd","Listen for the six-count prolongation.",80],
  ["qalaqah","Qalqalah","Listen for the brief echo on the marked consonant.",102]
];
