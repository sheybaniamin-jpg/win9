import { DEFAULT_SETTINGS } from '../game/constants.js';
const fa={
  Dashboard:'داشبورد','First team':'تیم اصلی','Transfers':'نقل و انتقالات','Training':'تمرین','Scouting':'استعدادیابی','Match center':'مرکز مسابقه',
  Competitions:'تورنمنت‌ها',Rankings:'رتبه‌بندی',Organization:'سازمان',Academy:'آکادمی',Staff:'کادر فنی',Facilities:'امکانات',Finances:'امور مالی',Sponsors:'حامیان مالی',
  Calendar:'تقویم','Player database':'بازیکنان',Statistics:'آمار',Newsroom:'اخبار',History:'تاریخچه',Settings:'تنظیمات','Save career':'ذخیره بازی',Continue:'ادامه',
  'CLUB MANAGEMENT':'مدیریت تیم',COMPETITION:'رقابت‌ها',ORGANIZATION:'سازمان',WORLD:'دنیای بازی','Main menu':'منوی اصلی',Workspace:'محیط کار',Overview:'نمای کلی',
};
let current='en';
export function t(key) {return current==='fa'?(fa[key]||key):key;}
export function setLocale(locale) {current=locale;document.documentElement.lang=locale;document.documentElement.dir=locale==='fa'?'rtl':'ltr';}
export function loadSettings() {try{return {...DEFAULT_SETTINGS,...JSON.parse(localStorage.getItem('angel-settings')||'{}')};}catch{return {...DEFAULT_SETTINGS};}}
export function storeSettings(settings) {localStorage.setItem('angel-settings',JSON.stringify(settings));setLocale(settings.language);}
