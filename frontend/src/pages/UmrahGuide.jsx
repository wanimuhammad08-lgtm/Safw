import WorshipGuide from "@/components/WorshipGuide";

const steps = [
  {heading:"Ihram",talbiyah:true,tip:true,label:"Before crossing the miqat",body:[
    "Find out which miqat, or entry boundary, lies on your route. If you are flying, ask the group leader when the plane will reach it and prepare in advance.",
    "Make your intention for Umrah and begin the Talbiyah by the boundary. Ihram is a state of worship. Changing clothes alone does not describe the whole step.",
    "If you are already in Makkah or your itinerary has changed, confirm the correct starting point with your guide before leaving."
  ], refs:["b1524","b1549","m1218a"]},
  {heading:"Tawaf · Seven circuits",diagram:"umrah",tip:true,label:"Masjid al-Haram",body:[
    "Start in line with the Black Stone. Keep the Kaaba on your left and move counterclockwise. Crossing the starting line again completes one circuit. Continue until you have counted seven.",
    "Say the takbir at the Black Stone. You can gesture toward it from a distance. Keep moving with the crowd and avoid pushing or cutting across other pilgrims.",
    "Choose a landmark on the starting line to keep your count. If you become separated, meet your group outside the flow of Tawaf."
  ], refs:["m1218a","b1613","b1645"]},
  {heading:"Pray two rak‘ahs",tip:true,label:"After Tawaf",body:[
    "Move out of the stream of people circling the Kaaba. The Prophet ﷺ prayed two rak‘ahs with Maqam Ibrahim between him and the Kaaba.",
    "If that area is busy, follow the attendants’ directions to a safe prayer space. Leave routes into and out of the courtyard clear."
  ], refs:["b1645","m1218a"]},
  {heading:"Pause for Zamzam",label:"On the way to Safa",body:[
    "The Prophet ﷺ is reported to have drunk Zamzam. If you would like some, look for a designated drinking point and step aside to drink.",
    "Use this pause to regroup. Follow the signs to Safa for the start of Sa’i."
  ], refs:["b1637"]},
  {heading:"Walk seven lengths of Sa’i",label:"Safa to Marwah",diagram:"sai",body:[
    "Begin at Safa. Face the direction of the Kaaba, praise Allah and make dua. Walk toward Marwah. At Marwah, pause again for remembrance and dua.",
    "Each crossing counts once. Safa to Marwah is one, returning to Safa is two. Lengths three, five and seven end at Marwah. After seven, you are finished with Sa’i."
  ],refs:["q2:158","m1218a","b1645"]},
  {heading:"Cut the hair and leave ihram",label:"After Sa’i",body:[
    "Men shave or shorten their hair. Women trim the ends of their hair. Ask your guide about the amount to trim according to your school.",
    "Use a designated barber or a private place as appropriate. This completes the usual Umrah sequence. If you are performing Tamattu’, you will enter ihram again for Hajj."
  ],refs:["m1301a","e65663","b1691"]}
];

export default function UmrahGuide() {
  return <WorshipGuide title="Umrah Guide" kind="umrah" steps={steps}
    intro={<>The Prophet ﷺ taught that one Umrah expiates the sins between it and the previous Umrah. <a data-source="bukhari-corpus" href="https://sunnah.com/bukhari:1773" target="_blank" rel="noreferrer">Sahih al-Bukhari 1773 · Abu Hurayrah</a></>}/>;
}
