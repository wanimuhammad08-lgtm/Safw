import WorshipGuide from "@/components/WorshipGuide";

const steps = [
  {label:"Before 8 Dhul Hijjah",heading:"Ihram and Umrah",talbiyah:true,tip:true,body:[
    "For Tamattu’, enter ihram for Umrah at your route’s miqat. Complete Tawaf, the two rak‘ahs, Sa’i and the cutting of hair. Leave ihram until you start Hajj.",
    "Check your plans for the hady, the sacrificial offering. Quran 2:196 describes who this applies to and the alternative for someone unable to afford it. Discuss your circumstances with a qualified guide.",
    "Save your tent number and group contact. Agree on a meeting place before each transfer."
  ],refs:["b1524","b1549","b1691","q2:196"]},
  {label:"8 Dhul Hijjah · Tarwiyah",heading:"Enter ihram for Hajj and go to Mina",diagram:"hajj",body:[
    "Begin ihram again with the intention for Hajj and recite the Talbiyah. Travel with your group to Mina.",
    "Jabir describes the Prophet ﷺ praying Dhuhr, Asr, Maghrib, Isha and the following Fajr at Mina. Use the evening to confirm your Arafat departure point and time."
  ],refs:["b1572","m1218a","b1549"]},
  {label:"9 Dhul Hijjah · Day",heading:"Stand at Arafat",tip:true,body:[
    "Travel to Arafat in the morning. Check with your guide that your group’s location is within the marked boundary. Stay with the group and spend the afternoon in dua and remembrance.",
    "Jabir describes Dhuhr and Asr being prayed together, followed by the standing at Arafat until the sun had set. Follow your imam and the group’s transport instructions."
  ],refs:["m1218a"]},
  {label:"9 Dhul Hijjah · After sunset",heading:"Spend the night at Muzdalifah",body:[
    "Leave Arafat calmly after sunset. At Muzdalifah the Prophet ﷺ prayed Maghrib and Isha together and rested until Fajr.",
    "Prepare for remembrance after Fajr and the return to Mina. Ask your guide in advance about arrangements if you need assistance or an earlier departure."
  ],refs:["m1218a","b1673"]},
  {label:"10 Dhul Hijjah · Eid",heading:"Jamrat al-Aqabah, offering and hair",tip:true,body:[
    "Return to Mina. On this day, go to Jamrat al-Aqabah. Throw seven small pebbles separately, saying the takbir with each throw. Follow the designated route and your group’s time slot.",
    "Confirm the hady arrangements. Men shave or shorten their hair and women trim theirs. Ask your scholar about the stages of leaving ihram.",
    "Reports describe flexibility in the order of some rites on this day. If you have done them in another order, ask before repeating any act."
  ],refs:["m1218a","q2:196","m1301a","e65663","b1736"]},
  {label:"Makkah · Hajj rites",heading:"Tawaf al-Ifadah and Sa’i",body:[
    "Perform seven circuits around the Kaaba for Tawaf al-Ifadah. For this Tamattu’ itinerary, follow with seven lengths of Sa’i beginning at Safa and ending at Marwah.",
    "Plan your return to Mina. If menstruation or an unexpected delay affects Tawaf, tell your guide before arranging departure. Tawaf al-Ifadah and the farewell Tawaf serve different purposes."
  ],refs:["b1572","b1645","b305","b1755"]},
  {label:"11–13 Dhul Hijjah · Tashriq",heading:"Stay in Mina and visit all three Jamarat",body:[
    "Spend the nights in Mina according to your group’s itinerary. On the 11th and 12th, and on the 13th if staying, begin with the small Jamrah, then the middle, then Jamrat al-Aqabah. Use seven small pebbles at each.",
    "Say the takbir with each throw. Ibn Umar described making dua after the first two stations and leaving after the third. Observe the assigned route and check timing with your guide.",
    "Quran 2:203 describes leaving after two days or remaining longer. Confirm departure arrangements before deciding which applies to you."
  ],refs:["b1745","b1746","b1751","q2:203"]},
  {label:"Before departure",heading:"Farewell Tawaf",body:[
    "Plan Tawaf al-Wada’ as the final visit to the Kaaba before leaving Makkah. Confirm with your guide that your main Hajj rites are complete.",
    "Ibn Abbas reports an exemption from the farewell Tawaf for a menstruating pilgrim. If Tawaf al-Ifadah is still outstanding, ask a qualified scholar for your specific circumstances."
  ],refs:["b1755","b305"]}
];

export default function HajjGuide() {
  return <WorshipGuide title="Hajj Guide" kind="hajj" steps={steps}
    intro="This guide follows Hajj al-Tamattu’. Confirm your itinerary and any special arrangements with your group’s scholar."/>;
}
