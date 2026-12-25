const NAMES_DETAILS = [
  {
    num: 1, ar: "ٱلرَّحْمَـٰنُ", en: "The Most Gracious", tr: "Ar-Rahman",
    desc: "He who has an abundance of mercy for all of creation.",
    quran: [{ ref: "Al-Fatihah 1:3" }]
  },
  {
    num: 2, ar: "ٱلرَّحِيمُ", en: "The Most Merciful", tr: "Ar-Rahim",
    desc: "He who acts with extreme kindness, specifically to the believers.",
    quran: [{ ref: "Al-Baqarah 2:163" }]
  },
  {
    num: 3, ar: "ٱلْمَلِكُ", en: "The King", tr: "Al-Malik",
    desc: "The Sovereign Lord, the One with the complete dominion, the One Whose dominion is clear from imperfection.",
    quran: [{ ref: "Ta-Ha 20:114" }]
  },
  {
    num: 4, ar: "ٱلْقُدُّوسُ", en: "The Most Holy", tr: "Al-Quddus",
    desc: "The Pure One, the Most Holy, the One who is pure from any imperfection and clear from children and adversaries.",
    quran: [{ ref: "Al-Hashr 59:23" }]
  },
  {
    num: 5, ar: "ٱلسَّلَامُ", en: "The Source of Peace", tr: "As-Salam",
    desc: "The One who is free from every imperfection, and the source of all peace and safety.",
    quran: [{ ref: "Al-Hashr 59:23" }]
  },
  { num: 6, ar: "ٱلْمُؤْمِنُ", en: "The Guardian of Faith", tr: "Al-Mu'min",
    desc: "The One who witnessed for Himself that no one is god but Him, and who gives security and faith to His servants.",
    quran: [{ ref: "Al-Hashr 59:23" }]
  },
  { num: 7, ar: "ٱلْمُهَيْمِنُ", en: "The Protector", tr: "Al-Muhaymin",
    desc: "The One who witnesses the sayings and deeds of His creatures, the Guardian over all things.",
    quran: [{ ref: "Al-Hashr 59:23" }]
  },
  { num: 8, ar: "ٱلْعَزِيزُ", en: "The Almighty", tr: "Al-Aziz",
    desc: "The Mighty One, the Defeater who is never defeated, the One with supreme power.",
    quran: [{ ref: "Aal-e-Imran 3:6" }]
  },
  { num: 9, ar: "ٱلْجَبَّارُ", en: "The Compeller", tr: "Al-Jabbar",
    desc: "The One that nothing happens in His dominion except what He wills. He mends the broken and enriches the poor.",
    quran: [{ ref: "Al-Hashr 59:23" }]
  },
  { num: 10, ar: "ٱلْمُتَكَبِّرُ", en: "The Supreme", tr: "Al-Mutakabbir",
    desc: "The One who is clear from the attributes of the creatures and from resembling them. Greatness belongs to Him alone.",
    quran: [{ ref: "Al-Hashr 59:23" }]
  },
  { num: 11, ar: "ٱلْخَالِقُ", en: "The Creator", tr: "Al-Khaliq",
    desc: "The One who brings everything from non-existence to existence, the Creator of all things.",
    quran: [{ ref: "Al-Hashr 59:24" }]
  },
  { num: 12, ar: "ٱلْبَارِئُ", en: "The Originator", tr: "Al-Bari'",
    desc: "The Maker, the One who creates forms out of nothing, who gives each thing its distinct existence.",
    quran: [{ ref: "Al-Hashr 59:24" }]
  },
  { num: 13, ar: "ٱلْمُصَوِّرُ", en: "The Fashioner", tr: "Al-Musawwir",
    desc: "The One who forms and shapes all things, giving each its own unique form and appearance.",
    quran: [{ ref: "Al-Hashr 59:24" }]
  },
  { num: 14, ar: "ٱلْغَفَّارُ", en: "The Forgiver", tr: "Al-Ghaffar",
    desc: "The One who forgives the sins of His servants time and time again, covering and overlooking their faults.",
    quran: [{ ref: "Nuh 71:10" }]
  },
  { num: 15, ar: "ٱلْقَهَّارُ", en: "The Subduer", tr: "Al-Qahhar",
    desc: "The One who prevails over all creation. Nothing is beyond His power and all submit to His will.",
    quran: [{ ref: "Az-Zumar 39:4" }]
  },
  { num: 16, ar: "ٱلْوَهَّابُ", en: "The Bestower", tr: "Al-Wahhab",
    desc: "The One who gives freely without expecting anything in return. His gifts are abundant and continuous.",
    quran: [{ ref: "Aal-e-Imran 3:8" }]
  },
  { num: 17, ar: "ٱلرَّزَّاقُ", en: "The Provider", tr: "Ar-Razzaq",
    desc: "The One who provides sustenance to all of His creation. He creates all means of nourishment.",
    quran: [{ ref: "Adh-Dhariyat 51:58" }]
  },
  { num: 18, ar: "ٱلْفَتَّاحُ", en: "The Opener", tr: "Al-Fattah",
    desc: "The One who opens the doors of mercy, sustenance, and solutions to all problems for His creatures.",
    quran: [{ ref: "Saba 34:26" }]
  },
  { num: 19, ar: "ٱلْعَلِيمُ", en: "The All-Knowing", tr: "Al-'Alim",
    desc: "The One whose knowledge encompasses all things, the seen and the unseen, the past, present and future.",
    quran: [{ ref: "Al-Baqarah 2:29" }]
  },
  { num: 20, ar: "ٱلْقَابِضُ", en: "The Restrainer", tr: "Al-Qabid",
    desc: "The One who constricts the sustenance by His Wisdom, and tests by doing so.",
    quran: [{ ref: "Al-Baqarah 2:245" }]
  },
  { num: 21, ar: "ٱلْبَاسِطُ", en: "The Extender", tr: "Al-Basit",
    desc: "The One who expands and stretches out sustenance and provisions to whomever He wills.",
    quran: [{ ref: "Ar-Ra'd 13:26" }]
  },
  { num: 22, ar: "ٱلْخَافِضُ", en: "The Reducer", tr: "Al-Khafid",
    desc: "The One who can lower even those who hold great power.",
    quran: [{ ref: "Ali Imran 3:26" }]
  },
  { num: 23, ar: "ٱلرَّافِعُ", en: "The Exalter", tr: "Ar-Rafi'",
    desc: "The One who raises His creatures above one another, elevating whom He wills in rank and status.",
    quran: [{ ref: "Al-An'am 6:83" }]
  },
  { num: 24, ar: "ٱلْمُعِزُّ", en: "The Honorer", tr: "Al-Mu'izz",
    desc: "The One who gives honor and strength to whomever He wills. No one can bestow honor except Him.",
    quran: [{ ref: "Aal-e-Imran 3:26" }]
  },
  { num: 25, ar: "ٱلْمُذِلُّ", en: "The Humiliator", tr: "Al-Mudhill",
    desc: "The One who humbles and debases whoever He wills, removing honor from the disobedient.",
    quran: [{ ref: "Aal-e-Imran 3:26" }]
  },
  { num: 26, ar: "ٱلسَّمِيعُ", en: "The All-Hearing", tr: "As-Sami'",
    desc: "The One who hears all things, both secret and open, with perfect hearing that encompasses everything.",
    quran: [{ ref: "Al-Baqarah 2:127" }]
  },
  { num: 27, ar: "ٱلْبَصِيرُ", en: "The All-Seeing", tr: "Al-Basir",
    desc: "The One who sees all things, from the smallest atom to the greatest creation, nothing is hidden from Him.",
    quran: [{ ref: "Al-Isra 17:1" }]
  },
  { num: 28, ar: "ٱلْحَكَمُ", en: "The Judge", tr: "Al-Hakam",
    desc: "The One who judges between His creation with truth and justice. His judgment cannot be reversed.",
    quran: [{ ref: "Al-An'am 6:114" }]
  },
  { num: 29, ar: "ٱلْعَدْلُ", en: "The Just", tr: "Al-'Adl",
    desc: "The One who is entitled to do what He does. He places everything in its rightful place with perfect justice.",
    quran: [{ ref: "An-Nahl 16:90" }]
  },
  { num: 30, ar: "ٱللَّطِيفُ", en: "The Subtle One", tr: "Al-Latif",
    desc: "The One who is kind to His servants in ways they cannot perceive, guiding them through hidden gentleness.",
    quran: [{ ref: "Ash-Shura 42:19" }]
  },
  { num: 31, ar: "ٱلْخَبِيرُ", en: "The All-Aware", tr: "Al-Khabir",
    desc: "The One who is aware of the inner states of all things, knowing every hidden secret and intention.",
    quran: [{ ref: "Al-Mulk 67:14" }]
  },
  { num: 32, ar: "ٱلْحَلِيمُ", en: "The Forbearing", tr: "Al-Halim",
    desc: "The One who delays punishment, giving time for repentance. He forgives even when He has the power to punish.",
    quran: [{ ref: "Al-Baqarah 2:225" }]
  },
  { num: 33, ar: "ٱلْعَظِيمُ", en: "The Magnificent", tr: "Al-'Azim",
    desc: "The One deserving the attributes of exaltment, glory, and greatness above all else.",
    quran: [{ ref: "Al-Baqarah 2:255" }]
  },
  { num: 34, ar: "ٱلْغَفُورُ", en: "The All-Forgiving", tr: "Al-Ghafur",
    desc: "The One who forgives extensively, pardoning sins and concealing faults repeatedly without limit.",
    quran: [{ ref: "Az-Zumar 39:53" }]
  },
  { num: 35, ar: "ٱلشَّكُورُ", en: "The Grateful", tr: "Ash-Shakur",
    desc: "The One who rewards abundantly even for small deeds, and multiplies the rewards of the sincere.",
    quran: [{ ref: "Fatir 35:30" }]
  },
  { num: 36, ar: "ٱلْعَلِيُّ", en: "The Most High", tr: "Al-'Ali",
    desc: "The One who is above and exceeds all others. His highness is of status, dominion, and power.",
    quran: [{ ref: "Al-Baqarah 2:255" }]
  },
  { num: 37, ar: "ٱلْكَبِيرُ", en: "The Great", tr: "Al-Kabir",
    desc: "The One who is incomparably great in His essence and attributes, greater than everything.",
    quran: [{ ref: "Ar-Ra'd 13:9" }]
  },
  { num: 38, ar: "ٱلْحَفِيظُ", en: "The Preserver", tr: "Al-Hafiz",
    desc: "The One who protects and preserves all creation. Nothing is lost or forgotten by Him.",
    quran: [{ ref: "Hud 11:57" }]
  },
  { num: 39, ar: "ٱلْمُقِيتُ", en: "The Sustainer", tr: "Al-Muqit",
    desc: "The Nourisher who sustains all living things, creating and maintaining all forms of sustenance.",
    quran: [{ ref: "An-Nisa 4:85" }]
  },
  { num: 40, ar: "ٱلْحَسِيبُ", en: "The Reckoner", tr: "Al-Hasib",
    desc: "The One who takes account of all deeds and is sufficient for His servants in all their needs.",
    quran: [{ ref: "An-Nisa 4:6" }]
  },
  { num: 41, ar: "ٱلْجَلِيلُ", en: "The Majestic", tr: "Al-Jalil",
    desc: "The One with majesty and sublimity. He is exalted in every way with perfect attributes.",
    quran: [{ ref: "Ar-Rahman 55:27" }]
  },
  { num: 42, ar: "ٱلْكَرِيمُ", en: "The Generous", tr: "Al-Karim",
    desc: "The Bountiful, the One whose generosity extends to all creation without any need for reciprocation.",
    quran: [{ ref: "Al-Infitar 82:6" }]
  },
  { num: 43, ar: "ٱلرَّقِيبُ", en: "The Watchful", tr: "Ar-Raqib",
    desc: "The One who watches over all creation at all times, aware of every thought, action, and intention.",
    quran: [{ ref: "An-Nisa 4:1" }]
  },
  { num: 44, ar: "ٱلْمُجِيبُ", en: "The Responsive", tr: "Al-Mujib",
    desc: "The One who responds to every supplication and prayer, answering each caller when they call upon Him.",
    quran: [{ ref: "Hud 11:61" }]
  },
  { num: 45, ar: "ٱلْوَاسِعُ", en: "The All-Encompassing", tr: "Al-Wasi'",
    desc: "The One whose mercy, knowledge, and power encompass all things without any limit.",
    quran: [{ ref: "Al-Baqarah 2:115" }]
  },
  { num: 46, ar: "ٱلْحَكِيمُ", en: "The All-Wise", tr: "Al-Hakim",
    desc: "The One who is perfectly wise in all His actions and decrees. Everything He ordains has a profound purpose.",
    quran: [{ ref: "Al-Baqarah 2:32" }]
  },
  { num: 47, ar: "ٱلْوَدُودُ", en: "The Most Loving", tr: "Al-Wadud",
    desc: "The One who loves His righteous servants and is beloved by them. His love is the most pure and complete.",
    quran: [{ ref: "Hud 11:90" }]
  },
  { num: 48, ar: "ٱلْمَجِيدُ", en: "The Most Glorious", tr: "Al-Majid",
    desc: "The One who is most Glorious, whose dignity and greatness are beyond comprehension.",
    quran: [{ ref: "Hud 11:73" }]
  },
  { num: 49, ar: "ٱلْبَاعِثُ", en: "The Resurrector", tr: "Al-Ba'ith",
    desc: "The One who resurrects the dead on the Day of Judgment, raising all creation for the final reckoning.",
    quran: [{ ref: "Al-Hajj 22:7" }]
  },
  { num: 50, ar: "ٱلشَّهِيدُ", en: "The Witness", tr: "Ash-Shahid",
    desc: "The One who witnesses all things openly and secretly, from whom nothing whatsoever is absent.",
    quran: [{ ref: "Al-Maidah 5:117" }]
  },
  { num: 51, ar: "ٱلْحَقُّ", en: "The Truth", tr: "Al-Haqq",
    desc: "The One who truly exists, whose existence is undeniable. He is the absolute reality and truth.",
    quran: [{ ref: "Ta-Ha 20:114" }]
  },
  { num: 52, ar: "ٱلْوَكِيلُ", en: "The Trustee", tr: "Al-Wakil",
    desc: "The One who is the disposer of all affairs, the ultimate trustee upon whom one can rely completely.",
    quran: [{ ref: "Aal-e-Imran 3:173" }]
  },
  { num: 53, ar: "ٱلْقَوِيُّ", en: "The Most Strong", tr: "Al-Qawi",
    desc: "The One with the most perfect power. His strength is unlimited and nothing can overpower Him.",
    quran: [{ ref: "Ash-Shura 42:19" }]
  },
  { num: 54, ar: "ٱلْمَتِينُ", en: "The Firm", tr: "Al-Matin",
    desc: "The One with extreme power which is uninterrupted, whose strength never weakens or decreases.",
    quran: [{ ref: "Adh-Dhariyat 51:58" }]
  },
  { num: 55, ar: "ٱلْوَلِيُّ", en: "The Protecting Friend", tr: "Al-Wali",
    desc: "The One who is the supporter, helper, and loving friend of the believers, guiding them to success.",
    quran: [{ ref: "Al-Baqarah 2:257" }]
  },
  { num: 56, ar: "ٱلْحَمِيدُ", en: "The Praiseworthy", tr: "Al-Hamid",
    desc: "The One who is praiseworthy in all His actions, attributes, and statements. All praise truly belongs to Him.",
    quran: [{ ref: "Ibrahim 14:1" }]
  },
  { num: 57, ar: "ٱلْمُحْصِي", en: "The Accounter", tr: "Al-Muhsi",
    desc: "The One who has counted and knows the quantity of everything in existence, nothing escapes His count.",
    quran: [{ ref: "Maryam 19:94" }]
  },
  { num: 58, ar: "ٱلْمُبْدِئُ", en: "The Originator", tr: "Al-Mubdi'",
    desc: "The One who started the creation, bringing all things into existence from absolute nothingness.",
    quran: [{ ref: "Al-Buruj 85:13" }]
  },
  { num: 59, ar: "ٱلْمُعِيدُ", en: "The Restorer", tr: "Al-Mu'id",
    desc: "The One who brings back creation after death, restoring them to life for the Day of Judgment.",
    quran: [{ ref: "Al-Buruj 85:13" }]
  },
  { num: 60, ar: "ٱلْمُحْيِي", en: "The Giver of Life", tr: "Al-Muhyi",
    desc: "The One who gives life to all living things and who brings the dead earth back to life with rain.",
    quran: [{ ref: "Ar-Rum 30:50" }]
  },
  { num: 61, ar: "ٱلْمُمِيتُ", en: "The Taker of Life", tr: "Al-Mumit",
    desc: "The One who creates death. Every soul shall taste death, and it is He who ordains the time for each.",
    quran: [{ ref: "Al-Mulk 67:2" }]
  },
  { num: 62, ar: "ٱلْحَيُّ", en: "The Ever Living", tr: "Al-Hayy",
    desc: "The One who has a perfect and eternal life, with no beginning and no end. He never dies.",
    quran: [{ ref: "Al-Baqarah 2:255" }]
  },
  { num: 63, ar: "ٱلْقَيُّومُ", en: "The Self-Subsisting", tr: "Al-Qayyum",
    desc: "The One who sustains all existence. He needs nothing while everything needs Him to exist.",
    quran: [{ ref: "Al-Baqarah 2:255" }]
  },
  { num: 64, ar: "ٱلْوَاجِدُ", en: "The Finder", tr: "Al-Wajid",
    desc: "The One who finds whatever He wills. Nothing is lost to Him and He has no need of anything.",
    quran: [{ ref: "Al-An’am 6:59" }]
  },
  { num: 65, ar: "ٱلْمَاجِدُ", en: "The Glorious", tr: "Al-Maajid",
    desc: "The One who is Most Glorious and Noble. His generosity and honor have no bounds.",
    quran: [{ ref: "Al-Buruj 85:15" }]
  },
  { num: 66, ar: "ٱلْوَاحِدُ", en: "The One", tr: "Al-Wahid",
    desc: "The One without any partner or equal. He is uniquely One in His essence, attributes, and actions.",
    quran: [{ ref: "Al-Baqarah 2:163" }]
  },
  { num: 67, ar: "ٱلْأَحَدُ", en: "The Unique", tr: "Al-Ahad",
    desc: "The Unique One, absolutely singular. He is indivisible and incomparable in every way.",
    quran: [{ ref: "Al-Ikhlas 112:1" }]
  },
  { num: 68, ar: "ٱلصَّمَدُ", en: "The Eternal", tr: "As-Samad",
    desc: "The Eternal, the Absolute. The One whom all creation turns to in their needs, yet He needs no one.",
    quran: [{ ref: "Al-Ikhlas 112:2" }]
  },
  { num: 69, ar: "ٱلْقَادِرُ", en: "The Able", tr: "Al-Qadir",
    desc: "The One who has the ability to do anything, the One for whom nothing is impossible.",
    quran: [{ ref: "Al-Baqarah 2:20" }]
  },
  { num: 70, ar: "ٱلْمُقْتَدِرُ", en: "The Powerful", tr: "Al-Muqtadir",
    desc: "The One with the perfect power from which nothing is withheld. He enforces His absolute will.",
    quran: [{ ref: "Al-Qamar 54:55" }]
  },
  { num: 71, ar: "ٱلْمُقَدِّمُ", en: "The Expediter", tr: "Al-Muqaddim",
    desc: "The One who brings forward whomever He wills, advancing them in rank, time, or station.",
    quran: [{ ref: "An-Nahl 16:61" }]
  },
  { num: 72, ar: "ٱلْمُؤَخِّرُ", en: "The Delayer", tr: "Al-Mu'akhkhir",
    desc: "The One who delays and puts behind whomever He wills by His wisdom and justice.",
    quran: [{ ref: "Ibrahim 14:42" }]
  },
  { num: 73, ar: "ٱلْأَوَّلُ", en: "The First", tr: "Al-Awwal",
    desc: "The One whose existence has no beginning. He existed before all of creation.",
    quran: [{ ref: "Al-Hadid 57:3" }]
  },
  { num: 74, ar: "ٱلْآخِرُ", en: "The Last", tr: "Al-Akhir",
    desc: "The One whose existence has no end. He remains after all of creation perishes.",
    quran: [{ ref: "Al-Hadid 57:3" }]
  },
  { num: 75, ar: "ٱلظَّاهِرُ", en: "The Manifest", tr: "Az-Zahir",
    desc: "The One whose existence is evident through His signs. He is above everything, the Most High.",
    quran: [{ ref: "Al-Hadid 57:3" }]
  },
  { num: 76, ar: "ٱلْبَاطِنُ", en: "The Hidden", tr: "Al-Batin",
    desc: "The One hidden from our senses, whose true essence cannot be perceived. He knows all inner secrets.",
    quran: [{ ref: "Al-Hadid 57:3" }]
  },
  { num: 77, ar: "ٱلْوَالِي", en: "The Governor", tr: "Al-Waali",
    desc: "The One who owns all things and manages their affairs. He is the master of all dominion.",
    quran: [{ ref: "Ar-Ra'd 13:11" }]
  },
  { num: 78, ar: "ٱلْمُتَعَالِي", en: "The Most Exalted", tr: "Al-Muta'ali",
    desc: "The Supreme One, exalted beyond any limit that the mind can conceive or imagination can reach.",
    quran: [{ ref: "Ar-Ra'd 13:9" }]
  },
  { num: 79, ar: "ٱلْبَرُّ", en: "The Source of Goodness", tr: "Al-Barr",
    desc: "The One whose kindness and goodness are vast. He treats His creation with tolerance, generosity, and kindness.",
    quran: [{ ref: "At-Tur 52:28" }]
  },
  { num: 80, ar: "ٱلتَّوَّابُ", en: "The Acceptor of Repentance", tr: "At-Tawwab",
    desc: "The One who constantly turns towards His servants in forgiveness and accepts their repentance over and over.",
    quran: [{ ref: "Al-Baqarah 2:37" }]
  },
  { num: 81, ar: "ٱلْمُنْتَقِمُ", en: "The Avenger", tr: "Al-Muntaqim",
    desc: "The One who justly punishes the wrongdoers and oppressors, taking retribution against those who persist in evil.",
    quran: [{ ref: "As-Sajdah 32:22" }]
  },
  { num: 82, ar: "ٱلْعَفُوُّ", en: "The Pardoner", tr: "Al-'Afuw",
    desc: "The One who pardons and erases sins completely, as if they never existed. He loves to pardon.",
    quran: [{ ref: "An-Nisa 4:149" }]
  },
  { num: 83, ar: "ٱلرَّؤُوفُ", en: "The Most Kind", tr: "Ar-Ra'uf",
    desc: "The One who is full of compassion, whose mercy and kindness are far greater than anyone can imagine.",
    quran: [{ ref: "Al-Baqarah 2:207" }]
  },
  { num: 84, ar: "مَالِكُ ٱلْمُلْكِ", en: "Owner of Sovereignty", tr: "Malik-ul-Mulk",
    desc: "The One who owns all sovereignty and dominion. He gives and takes kingdom as He pleases.",
    quran: [{ ref: "Aal-e-Imran 3:26" }]
  },
  { num: 85, ar: "ذُو ٱلْجَلَالِ وَٱلْإِكْرَامِ", en: "Lord of Majesty & Generosity", tr: "Dhul-Jalali wal-Ikram",
    desc: "The One who possesses both greatness and generosity, majesty and bounty in absolute perfection.",
    quran: [{ ref: "Ar-Rahman 55:27" }]
  },
  { num: 86, ar: "ٱلْمُقْسِطُ", en: "The Equitable", tr: "Al-Muqsit",
    desc: "The One who acts with justice and fairness. He establishes perfect equity in all matters.",
    quran: [{ ref: "Al-Anbiya 21:47" }]
  },
  { num: 87, ar: "ٱلْجَامِعُ", en: "The Gatherer", tr: "Al-Jami'",
    desc: "The One who gathers all creation together on the Day of Judgment, uniting all things as He wills.",
    quran: [{ ref: "Aal-e-Imran 3:9" }]
  },
  { num: 88, ar: "ٱلْغَنِيُّ", en: "The Self-Sufficient", tr: "Al-Ghani",
    desc: "The One who is free from all needs. He is absolutely independent and needs nothing from His creation.",
    quran: [{ ref: "Muhammad 47:38" }]
  },
  { num: 89, ar: "ٱلْمُغْنِي", en: "The Enricher", tr: "Al-Mughni",
    desc: "The One who enriches whomever He wills, granting sufficiency and freedom from need.",
    quran: [{ ref: "At-Tawbah 9:28" }]
  },
  { num: 90, ar: "ٱلْمَانِعُ", en: "The Preventer of Harm", tr: "Al-Mani'",
    desc: "The One who prevents harm from reaching His servants and withholds things by His wisdom.",
    quran: [{ ref: "Aal-e-Imran 3:26" }]
  },
  { num: 91, ar: "ٱلضَّارُّ", en: "The Distresser", tr: "Ad-Darr",
    desc: "The One in whose power are both hardship and relief.",
    quran: [{ ref: "Al-An'am 6:17" }]
  },
  { num: 92, ar: "ٱلنَّافِعُ", en: "The Propitious", tr: "An-Nafi'",
    desc: "The One who benefits and creates good for whomever He wills, granting that which is truly beneficial.",
    quran: [{ ref: "Al-Fath 48:11" }]
  },
  { num: 93, ar: "ٱلنُّورُ", en: "The Light", tr: "An-Nur",
    desc: "The One who is the Light of the heavens and the earth, illuminating hearts with faith and guidance.",
    quran: [{ ref: "An-Nur 24:35" }]
  },
  { num: 94, ar: "ٱلْهَادِي", en: "The Guide", tr: "Al-Hadi",
    desc: "The One who guides and shows the right path to those He wills. True guidance only comes from Him.",
    quran: [{ ref: "Al-Hajj 22:54" }]
  },
  { num: 95, ar: "ٱلْبَدِيعُ", en: "The Originator", tr: "Al-Badi'",
    desc: "The One who originated the creation of all things in the most wonderful way, without any prior model.",
    quran: [{ ref: "Al-Baqarah 2:117" }]
  },
  { num: 96, ar: "ٱلْبَاقِي", en: "The Everlasting", tr: "Al-Baqi",
    desc: "The One whose existence endures forever. All creation will perish, but He alone will remain.",
    quran: [{ ref: "Ar-Rahman 55:27" }]
  },
  { num: 97, ar: "ٱلْوَارِثُ", en: "The Inheritor", tr: "Al-Warith",
    desc: "The One who remains after all creation has perished. He inherits the earth and all that is upon it.",
    quran: [{ ref: "Al-Hijr 15:23" }]
  },
  { num: 98, ar: "ٱلرَّشِيدُ", en: "The Guide to the Right Path", tr: "Ar-Rashid",
    desc: "The One who guides all matters to the right course, directing creation to what is best for them.",
    quran: [{ ref: "Al-Kahf 18:10" }]
  },
  { num: 99, ar: "ٱلصَّبُورُ", en: "The Patient", tr: "As-Sabur",
    desc: "The One who is infinitely patient. He does not hasten punishment for the disobedient, giving them time to repent.",
    quran: [{ ref: "An-Nahl 16:61" }]
  }
];

export default NAMES_DETAILS;
