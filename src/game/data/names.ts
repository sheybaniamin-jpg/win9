/**
 * Name banks per culture — cabinet ministers, generals and admirals are drawn
 * from their own country's culture, so a Persian cabinet is made of Persian
 * names and a German one of German names.
 */

import type { CultureId } from "./cultures";

export interface NameBank {
  male: string[];
  female: string[];
  surnames: string[];
}

export const NAME_BANKS: Record<CultureId, NameBank> = {
  persian: {
    male: ["علی", "رضا", "محمد", "حسین", "امیر", "بهرام", "کوروش", "داریوش", "فرهاد", "سعید", "مسعود", "پرویز", "شهرام", "بابک", "ناصر", "جواد", "مهدی", "احمد", "محمود", "حمید"],
    female: ["فاطمه", "زهرا", "مریم", "نرگس", "شیرین", "پریسا", "لیلا", "آزاده", "مینا", "الهه", "سارا", "نسرین", "فرشته", "رویا", "گلناز"],
    surnames: ["احمدی", "محمدی", "رضایی", "حسینی", "کریمی", "موسوی", "جعفری", "صادقی", "تهرانی", "شیرازی", "اصفهانی", "تبریزی", "خراسانی", "یزدی", "کرمانی", "همدانی", "قزوینی", "رشتی", "سعیدی", "بهرامی"],
  },
  arab: {
    male: ["أحمد", "محمد", "علي", "حسن", "عمر", "خالد", "سامي", "يوسف", "إبراهيم", "طه", "كريم", "فهد", "سلطان", "ناصر", "زياد"],
    female: ["فاطمة", "عائشة", "ليلى", "سمية", "نور", "هند", "مريم", "سلمى", "رقية", "زينب"],
    surnames: ["الحربي", "العمري", "الشمري", "النجار", "الحسن", "الخطيب", "العبد", "المصري", "البغدادي", "الدمشقي", "القحطاني", "السعدي", "المالكي", "الزيدي", "الحلبي"],
  },
  turkic: {
    male: ["Mehmet", "Mustafa", "Ahmet", "Emre", "Burak", "Yusuf", "Hakan", "Murat", "Serkan", "Kerem", "Cem", "Ozan", "Ilker", "Baris", "Tolga"],
    female: ["Ayşe", "Fatma", "Zeynep", "Elif", "Merve", "Selin", "Derya", "Gül", "Hülya", "Nazlı"],
    surnames: ["Yılmaz", "Kaya", "Demir", "Şahin", "Çelik", "Yıldız", "Aydın", "Öztürk", "Arslan", "Doğan", "Kılıç", "Aslan", "Çetin", "Kurt", "Özdemir"],
  },
  kurdish: {
    male: ["ئازاد", "بارزان", "دیار", "هەڵگورد", "کاوە", "ڕێبین", "شیرکۆ", "سەردار"],
    female: ["ئاوات", "بەیان", "دلێر", "ڕۆژین", "شیلان", "نازدار", "هێرۆ"],
    surnames: ["بارزانی", "تەڵەبانی", "ئازادی", "کوردی", "سەنجابی"],
  },
  slavicEast: {
    male: ["Александр", "Дмитрий", "Сергей", "Иван", "Михаил", "Андрей", "Николай", "Владимир", "Пётр", "Олег", "Борис", "Юрий"],
    female: ["Анна", "Елена", "Ольга", "Татьяна", "Наталья", "Ирина", "Светлана", "Мария"],
    surnames: ["Иванов", "Смирнов", "Кузнецов", "Попов", "Соколов", "Лебедев", "Козлов", "Новиков", "Морозов", "Волков", "Зайцев", "Павлов", "Семёнов", "Голубев"],
  },
  slavicWest: {
    male: ["Jan", "Piotr", "Tomasz", "Andrzej", "Krzysztof", "Marek", "Paweł", "Josef", "Karel", "Milan"],
    female: ["Anna", "Maria", "Katarzyna", "Eva", "Zofia", "Hana", "Agnieszka", "Magdalena"],
    surnames: ["Nowak", "Kowalski", "Wiśniewski", "Wójcik", "Kamiński", "Lewandowski", "Zieliński", "Novák", "Svoboda", "Dvořák"],
  },
  balkan: {
    male: ["Nikola", "Marko", "Stefan", "Dragan", "Goran", "Milan", "Aleksandar", "Ivan", "Georgios", "Dimitris", "Kostas"],
    female: ["Jelena", "Marija", "Ana", "Milica", "Eleni", "Maria", "Sofia", "Katerina"],
    surnames: ["Petrović", "Nikolić", "Jovanović", "Ilić", "Marković", "Pavlović", "Horvat", "Kovačević", "Papadopoulos", "Vasiliou"],
  },
  nordic: {
    male: ["Lars", "Erik", "Anders", "Johan", "Nils", "Magnus", "Henrik", "Fredrik", "Mikael", "Olav"],
    female: ["Anna", "Eva", "Karin", "Marit", "Ingrid", "Astrid", "Kirsten", "Sofia"],
    surnames: ["Andersson", "Johansson", "Karlsson", "Nilsson", "Larsen", "Hansen", "Olsen", "Berg", "Lund", "Haugen"],
  },
  germanic: {
    male: ["Hans", "Peter", "Wolfgang", "Klaus", "Jürgen", "Michael", "Thomas", "Andreas", "Stefan", "Werner", "Dieter", "Franz"],
    female: ["Anna", "Ursula", "Monika", "Petra", "Sabine", "Helga", "Ingrid", "Claudia"],
    surnames: ["Müller", "Schmidt", "Schneider", "Fischer", "Weber", "Meyer", "Wagner", "Becker", "Hoffmann", "Schäfer", "Koch", "Bauer", "Richter", "Klein"],
  },
  anglo: {
    male: ["John", "James", "Robert", "William", "Charles", "George", "Thomas", "Henry", "Edward", "Arthur", "Harry", "David"],
    female: ["Mary", "Elizabeth", "Margaret", "Sarah", "Emily", "Alice", "Charlotte", "Eleanor", "Rose", "Victoria"],
    surnames: ["Smith", "Johnson", "Williams", "Brown", "Jones", "Miller", "Davis", "Wilson", "Taylor", "Clark", "Walker", "Hall", "Young", "Wright", "King"],
  },
  romance: {
    male: ["Jean", "Pierre", "Michel", "Philippe", "Alain", "Giuseppe", "Mario", "Luca", "Marco", "Antoine", "François"],
    female: ["Marie", "Sophie", "Camille", "Isabelle", "Giulia", "Francesca", "Chiara", "Elena"],
    surnames: ["Martin", "Bernard", "Dubois", "Moreau", "Laurent", "Rossi", "Russo", "Ferrari", "Esposito", "Bianchi"],
  },
  iberian: {
    male: ["José", "Juan", "Carlos", "Miguel", "Antonio", "Manuel", "João", "Pedro", "Luís", "Fernando"],
    female: ["María", "Carmen", "Isabel", "Lucía", "Ana", "Sofia", "Beatriz", "Inês"],
    surnames: ["García", "Rodríguez", "González", "Fernández", "López", "Martínez", "Silva", "Santos", "Pereira", "Costa"],
  },
  latinAmerican: {
    male: ["José", "Juan", "Carlos", "Luis", "Diego", "Alejandro", "Ricardo", "Fernando", "Eduardo", "Rafael"],
    female: ["María", "Ana", "Laura", "Carmen", "Valentina", "Sofía", "Gabriela", "Isabel"],
    surnames: ["García", "Martínez", "López", "Hernández", "Pérez", "Gómez", "Díaz", "Torres", "Ramírez", "Flores", "Silva", "Souza"],
  },
  chinese: {
    male: ["伟", "强", "磊", "军", "洋", "勇", "杰", "涛", "明", "超", "建华", "志强"],
    female: ["芳", "娜", "敏", "静", "丽", "燕", "艳", "娟", "霞", "玲"],
    surnames: ["王", "李", "张", "刘", "陈", "杨", "黄", "赵", "周", "吴", "徐", "孙", "马", "胡"],
  },
  japanese: {
    male: ["太郎", "健一", "誠", "浩", "隆", "翔太", "大輔", "拓也", "和也", "直樹"],
    female: ["花子", "美咲", "陽子", "由美", "愛", "結衣", "さくら", "千夏"],
    surnames: ["佐藤", "鈴木", "高橋", "田中", "伊藤", "渡辺", "山本", "中村", "小林", "加藤"],
  },
  korean: {
    male: ["민준", "서준", "도윤", "지훈", "현우", "성민", "재현", "태양"],
    female: ["서연", "지우", "하은", "민서", "수빈", "지민", "예린"],
    surnames: ["김", "이", "박", "최", "정", "강", "조", "윤", "장", "임"],
  },
  indian: {
    male: ["राज", "अमित", "सुनील", "विकास", "अर्जुन", "राहुल", "संजय", "अजय", "Munir", "Asif"],
    female: ["प्रिया", "आन्या", "सीता", "मीरा", "लक्ष्मी", "काव्या", "Fatima", "Ayesha"],
    surnames: ["शर्मा", "वर्मा", "गुप्ता", "सिंह", "पटेल", "राव", "Kapoor", "Khan", "Ahmad", "Iyer"],
  },
  southeastAsian: {
    male: ["Nguyễn", "Trần", "Somchai", "Kraisorn", "Dara", "Sokha", "Aung", "Zaw Min"],
    female: ["Linh", "Mai", "Suda", "Pim", "Sophea", "Thida", "Su Su"],
    surnames: ["Văn", "Thị", "Srisuk", "Chaiyasit", "Sok", "Phan", "Aung"],
  },
  indonesian: {
    male: ["Budi", "Agus", "Joko", "Bambang", "Ahmad", "Rizal", "Datu", "Danilo"],
    female: ["Siti", "Dewi", "Putri", "Maria", "Lina", "Ani"],
    surnames: ["Santoso", "Wijaya", "Sutanto", "Hidayat", "Rahman", "Reyes", "Santos", "bin Ismail"],
  },
  pacifica: {
    male: ["Tui", "Sione", "Ratu", "Mere", "Tomasi", "Ioane"],
    female: ["Mele", "Sina", "Litiana", "Ana"],
    surnames: ["Tuivaga", "Fonua", "Naidu", "Singh", "Kumar", "Havea"],
  },
  centralAsian: {
    male: ["Алишер", "Бақыт", "Данияр", "Нұрлан", "Рүстем", "Шерхан", "Тимур", "Асан"],
    female: ["Айгүл", "Динара", "Гүлнара", "Жанар", "Мадина", "Назгүл"],
    surnames: ["Ахметов", "Смагулов", "Жумабаев", "Кенжебаев", "Абдуллаев", "Каримов", "Рахимов"],
  },
  caucasian: {
    male: ["Георгий", "Давид", "Леван", "Арам", "Арсен", "Тигран", "Гагик", "Irakli"],
    female: ["Нино", "Тамара", "Ануш", "Лусине", "Мариам", "Gohar"],
    surnames: ["Саакадзе", "Гелашвили", "Симонян", "Петросян", "Саркисян", "Григорян"],
  },
  maghreb: {
    male: ["محمد", "أحمد", "يوسف", "عمر", "سليم", "Karim", "Younes", "Amine"],
    female: ["فاطمة", "خديجة", "سلمى", "ليلى", "Amira", "Nadia", "Sahar"],
    surnames: ["العلوي", "بن سعيد", "التازي", "بوعزي", "Bensalem", "Haddad", "Chaoui", "Mansouri"],
  },
  subSaharanWest: {
    male: ["Kwame", "Kofi", "Ibrahim", "Moussa", "Chinedu", "Emeka", "Ousmane", "Abdoulaye", "Femi"],
    female: ["Ama", "Akosua", "Ngozi", "Aminata", "Fatou", "Adaeze", "Zainab"],
    surnames: ["Mensah", "Owusu", "Okonkwo", "Adeyemi", "Diallo", "Traoré", "Kouassi", "Bello", "Okafor"],
  },
  subSaharanEast: {
    male: ["Juma", "Baraka", "Samuel", "Peter", "Joseph", "Hamisi", "Emmanuel", "Patrick"],
    female: ["Amina", "Grace", "Esther", "Neema", "Rehema", "Faith"],
    surnames: ["Mwangi", "Otieno", "Kamau", "Nyerere", "Mbeki", "Ochieng", "Mutua"],
  },
  hornOfAfrica: {
    male: ["Abebe", "Tesfaye", "Getachew", "Mohamed", "Abdullahi", "Hassan", "Yohannes", "Dawit"],
    female: ["Tigist", "Hirut", "Amina", "Fatuma", "Selam", "Ayaan"],
    surnames: ["Bekele", "Girma", "Wolde", "Farah", "Ali", "Hassan", "Tesfaye", "Abdi"],
  },
  southernAfrican: {
    male: ["Sipho", "Thabo", "Johan", "Pieter", "Tendai", "Bongani", "Kagiso"],
    female: ["Nomsa", "Thandiwe", "Lerato", "Annelie", "Chipo", "Zanele"],
    surnames: ["Nkosi", "Dlamini", "Ndlovu", "Van der Merwe", "Botha", "Moyo", "Mokoena"],
  },
  malagasy: {
    male: ["Rakoto", "Randria", "Andry", "Hery", "Tiana", "Faly"],
    female: ["Voahangy", "Lalao", "Miora", "Fara", "Tahina"],
    surnames: ["Rakotomalala", "Razafindrakoto", "Andrianarisoa", "Rasolo"],
  },
  caribbean: {
    male: ["Carlos", "Luis", "Miguel", "Andre", "Jean", "Marcus", "Devon"],
    female: ["Sofía", "Camila", "Marie", "Simone", "Alana", "Janelle"],
    surnames: ["Rodríguez", "Martínez", "Pierre", "Joseph", "Brown", "Williams", "Charles"],
  },
  pacificIslander: {
    male: ["Tevita", "Sione", "Malakai", "Kalani", "Ropate"],
    female: ["Lupe", "Mele", "Sina", "Malia", "Vani"],
    surnames: ["Tuilagi", "Fifita", "Nakamura", "Vakatawa", "Tui"],
  },
  inuit: {
    male: ["Aputsiaq", "Nuka", "Inuk", "Pavia", "Malik"],
    female: ["Aviaja", "Naja", "Ivalu", "Pipaluk"],
    surnames: ["Kleemann", "Olsen", "Lund", "Heilmann", "Motzfeldt"],
  },
  jewish: {
    male: ["David", "Moshe", "Yosef", "Ariel", "Itai", "Noam", "Binyamin", "Eitan"],
    female: ["Noa", "Tamar", "Shira", "Yaara", "Maya", "Avigail", "Hila"],
    surnames: ["Cohen", "Levi", "Mizrahi", "Peretz", "Ben-David", "Aslanov", "Dahan", "Goldstein"],
  },
};

/** Deterministic pick helper so a save reloads with the same names. */
export function pickName(culture: CultureId, seed: number, female = false): string {
  const bank = NAME_BANKS[culture] ?? NAME_BANKS.anglo;
  const rand = (n: number) => {
    let x = (seed * 1103515245 + 12345) & 0x7fffffff;
    x = (x * 1103515245 + 12345) & 0x7fffffff;
    return x % n;
  };
  const first = female ? bank.female[rand(bank.female.length)] : bank.male[rand(bank.male.length)];
  const last = bank.surnames[rand(bank.surnames.length)];
  return `${first} ${last}`;
}

/** Portfolios a cabinet needs. */
export const PORTFOLIOS = [
  { id: "finance", name: "Finance", nameFa: "دارایی", effectFa: "درآمد مالیاتی و کنترل تورم" },
  { id: "foreign", name: "Foreign affairs", nameFa: "امور خارجه", effectFa: "روابط دیپلماتیک و پیمان‌ها" },
  { id: "defence", name: "Defence", nameFa: "دفاع", effectFa: "آمادگی ارتش و روحیه" },
  { id: "interior", name: "Interior", nameFa: "کشور", effectFa: "نظم داخلی و ناآرامی" },
  { id: "economy", name: "Economy", nameFa: "اقتصاد", effectFa: "بهره‌وری و سرمایه‌گذاری" },
  { id: "education", name: "Education", nameFa: "آموزش", effectFa: "سواد و پژوهش" },
  { id: "health", name: "Health", nameFa: "بهداشت", effectFa: "امید به زندگی و کیفیت زندگی" },
  { id: "war", name: "War", nameFa: "جنگ", effectFa: "توان تولید نظامی و بسیج" },
] as const;

export type PortfolioId = (typeof PORTFOLIOS)[number]["id"];
