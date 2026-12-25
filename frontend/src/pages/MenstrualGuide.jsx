import WorshipGuide from "@/components/WorshipGuide";

const steps = [
  {label:"Prayer & fasting",heading:"What changes during a period?",body:[
    "During menstruation, pause the daily prayers and fasting. When the period ends, perform ghusl and return to prayer. The prayers missed during menstruation do not need to be made up.",
    "Make up missed Ramadan fasts later. If your period begins during a Ramadan fast, include that day in your count. Keep a private record of days to make up if helpful."
  ],refs:["b304","m335c","b320"]},
  {label:"Daily worship",heading:"Can I make dua and listen to Quran?",body:[
    "You can make dua, remember Allah and listen to recitation. Aisha described the Prophet ﷺ reciting the Quran while resting close to her during her period.",
    "Listening, reciting from memory and handling a physical Mushaf are separate questions. Scholars differ on the latter two. Ask a teacher familiar with your school about your reading or study routine."
  ],refs:["m373","b297"]},
  {label:"Purification",heading:"How do I return to prayer?",body:[
    "Once your period has ended, perform ghusl, the full ritual wash. If you are unsure whether you have reached purity, check with a qualified teacher who knows your usual pattern.",
    "Intend purification and wash away any traces of blood. Wash your head thoroughly so water reaches the roots of your hair. Wash the whole body, making sure water reaches the skin.",
    "Resume prayer after purification. For questions about a particular prayer time, describe when the bleeding began and ended to your teacher."
  ],refs:["m332c","b320"]},
  {label:"Ramadan",heading:"How do I plan missed fasts?",body:[
    "Count the obligatory fasts you missed. Choose manageable days to make them up before the next Ramadan when possible. Aisha reported making up missed fasts in Sha’ban.",
    "For example, if you missed five Ramadan fasts and have made up two, three remain. You do not need a similar count for prayers missed during menstruation."
  ],refs:["m335c","b1950"]},
  {label:"Irregular bleeding",heading:"What if bleeding continues or returns?",body:[
    "The reports distinguish menstruation from other bleeding, called istihadah. In the case reported by Aisha, Fatimah was directed to resume prayer after her actual period ended.",
    "Avoid relying on a single day limit. Write down your usual pattern, when the bleeding started, any clear breaks and when it returned. A qualified scholar can use those details to explain the rules of your school.",
    "For pregnancy, postpartum bleeding or a change that concerns you, seek individual advice from a healthcare professional as well. This guide cannot diagnose the cause."
  ],refs:["b306","b320"]},
  {label:"Married life",heading:"What about intimacy?",body:[
    "Quran 2:222 addresses sexual intercourse during menstruation. Wait until the period has ended and purification is complete.",
    "For more specific questions about intimacy or purification, discuss your circumstances privately with a qualified scholar."
  ],refs:["q2:222","m332c"]},
  {label:"Hajj & Umrah",heading:"What if my period starts on pilgrimage?",body:[
    "When Aisha began menstruating during pilgrimage, the Prophet ﷺ instructed her to continue the Hajj rites and wait until purification for Tawaf.",
    "There is a specific exemption for farewell Tawaf. If the main Tawaf or your Umrah is unfinished, tell your group leader and consult a scholar before changing your plans."
  ],refs:["b305","b1755"]}
];

export default function MenstrualGuide() {
  return <WorshipGuide title="Menstrual Guide" kind="worship" steps={steps}
    intro="These answers cover worship during and after menstruation. Personal patterns and rulings can vary. Consult a qualified scholar for your circumstances."/>;
}
