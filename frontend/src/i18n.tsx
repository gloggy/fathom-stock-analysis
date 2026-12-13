import { createContext, useContext, useEffect, useState, type ReactNode } from 'react'

export type Lang = 'en' | 'he'

// [english, hebrew]
const STRINGS: Record<string, [string, string]> = {
  // sidebar / chrome
  'brand.sub': ['Financial Intelligence', 'אינטליגנציה פיננסית'],
  'nav.home': ['Home', 'בית'],
  'nav.screener': ['Screener', 'סורק מניות'],
  'nav.watchlist': ['Watchlist', 'רשימת מעקב'],
  'nav.portfolio': ['Portfolio', 'תיק השקעות'],
  'nav.macro': ['Macro', 'מאקרו'],
  'nav.settings': ['Settings', 'הגדרות'],
  'search.placeholder': ['Search stocks, symbol, companies…  (e.g. AAPL)', 'חיפוש מניה, סימול או חברה…  (למשל AAPL)'],
  'theme.toLight': ['☀️ Light', '☀️ בהיר'],
  'theme.toDark': ['🌙 Dark', '🌙 כהה'],

  // top-bar auth + user menu
  'auth.login': ['Log in', 'התחברות'],
  'auth.signup': ['Sign up', 'הרשמה'],
  'menu.settings': ['Settings', 'הגדרות'],
  'menu.watchlist': ['Watchlist', 'רשימת מעקב'],
  'menu.portfolio': ['Portfolio', 'תיק השקעות'],
  'menu.logout': ['Log out', 'התנתקות'],

  // login / signup
  'auth.email': ['Email', 'אימייל'],
  'auth.password': ['Password', 'סיסמה'],
  'login.title': ['Welcome back', 'ברוכים השבים'],
  'login.sub': [
    'Log in to access your watchlist, portfolio and saved screeners.',
    'התחברו כדי לגשת לרשימת המעקב, לתיק ולסורקים השמורים.',
  ],
  'login.busy': ['Logging in…', 'מתחבר…'],
  'login.switch': ['New here?', 'חדשים כאן?'],
  'login.create': ['Create an account', 'צרו חשבון'],
  'signup.title': ['Create your account', 'יצירת חשבון'],
  'signup.sub': [
    'Free forever. No credit card. Your data stays yours.',
    'חינם לתמיד. ללא כרטיס אשראי. המידע שלכם נשאר שלכם.',
  ],
  'signup.name': ['Name', 'שם'],
  'signup.optional': ['(optional)', '(לא חובה)'],
  'signup.namePh': ['Jane Smith', 'ישראל ישראלי'],
  'signup.pwPh': ['At least 8 characters', 'לפחות 8 תווים'],
  'signup.confirm': ['Confirm password', 'אימות סיסמה'],
  'signup.confirmPh': ['Repeat your password', 'חזרו על הסיסמה'],
  'signup.busy': ['Creating account…', 'יוצר חשבון…'],
  'signup.submit': ['Create account', 'יצירת חשבון'],
  'signup.have': ['Already have an account?', 'כבר יש לכם חשבון?'],
  'signup.pwMin': ['Password must be at least 8 characters.', 'הסיסמה חייבת להכיל לפחות 8 תווים.'],
  'signup.pwMismatch': ["Passwords don't match.", 'הסיסמאות אינן תואמות.'],

  // home
  'home.subtitle': [
    'Analyze US & Israeli stocks with fundamentals, valuation, charts and portfolio insights.',
    'נתחו מניות אמריקאיות וישראליות עם נתונים פיננסיים, הערכת שווי, גרפים ותובנות תיק.',
  ],
  'home.search.placeholder': ['Search a symbol or company…  (e.g. AAPL)', 'חיפוש סימול או חברה…  (למשל AAPL)'],
  'home.analyze': ['Analyze', 'נתח'],
  'home.section.snapshot': ['Market Snapshot', 'תמונת שוק'],
  'home.section.hot': ['🔥 Hot Stocks', '🔥 מניות חמות'],
  'home.section.hot.sub': ["Today's biggest movers", 'המניות שזזו הכי הרבה היום'],
  'home.section.news': ['📰 Market News', '📰 חדשות שוק'],
  'home.section.news.sub': ['Top financial headlines, refreshed through the day', 'כותרות פיננסיות מובילות, מתעדכן במהלך היום'],
  'home.news.empty': ['News is taking a break — check back shortly.', 'החדשות בהפסקה — בדקו שוב בקרוב.'],
  'home.section.quick': ['Quick Actions', 'פעולות מהירות'],
  'home.section.popular': ['Popular Stocks', 'מניות פופולריות'],
  'home.section.israel': ['Israeli Market 🇮🇱', 'השוק הישראלי 🇮🇱'],
  'home.section.israel.sub': [
    'Tel-Aviv & dual-listed names',
    'מניות תל אביב וניירות בריבוי רישום',
  ],
  'home.section.strategy': ['Explore by Strategy', 'חקירה לפי אסטרטגיה'],
  'home.action.analyze.title': ['Analyze Stock', 'ניתוח מניה'],
  'home.action.analyze.desc': ['Deep-dive any US ticker', 'צלילה לכל מניה אמריקאית'],
  'home.action.compare.title': ['Compare Stocks', 'השוואת מניות'],
  'home.action.compare.desc': ['Up to 4 side by side', 'עד 4 זו לצד זו'],
  'home.action.screener.title': ['Open Screener', 'פתח סורק'],
  'home.action.screener.desc': ['Filter by strategy', 'סינון לפי אסטרטגיה'],
  'home.action.watchlist.title': ['Build Watchlist', 'בניית רשימת מעקב'],
  'home.action.watchlist.desc': ['Track your favorites', 'עקבו אחר המועדפים'],
  'strategy.value.title': ['Value Stocks', 'מניות ערך'],
  'strategy.value.desc': ['Low P/E and P/B trading below intrinsic value.', 'מכפיל נמוך, נסחרות מתחת לשווי הפנימי.'],
  'strategy.growth.title': ['Growth Stocks', 'מניות צמיחה'],
  'strategy.growth.desc': ['Fast-growing revenue and expanding markets.', 'הכנסות צומחות במהירות ושווקים מתרחבים.'],
  'strategy.quality.title': ['Quality Companies', 'חברות איכות'],
  'strategy.quality.desc': ['High margins, strong returns, low debt.', 'שולי רווח גבוהים, תשואות חזקות וחוב נמוך.'],
  'strategy.dividend.title': ['Dividend Stocks', 'מניות דיבידנד'],
  'strategy.dividend.desc': ['Reliable payouts and steady income.', 'תשלומים יציבים והכנסה קבועה.'],
  'strategy.beaten.title': ['Beaten Down Stocks', 'מניות מוכות'],
  'strategy.beaten.desc': ['Sold-off names with turnaround potential.', 'מניות שנפלו עם פוטנציאל התאוששות.'],

  // analysis tabs
  'tab.Income': ['Income', 'רווח והפסד'],
  'tab.Balance': ['Balance', 'מאזן'],
  'tab.Cash Flow': ['Cash Flow', 'תזרים מזומנים'],
  'tab.Reports': ['Reports', 'דוחות'],
  'tab.Ratios': ['Ratios', 'יחסים'],
  'tab.Estimates': ['Estimates', 'תחזיות'],
  'tab.Compare': ['Compare', 'השוואה'],
  'tab.Score': ['Score', 'ציון'],
  'tab.Valuation': ['Valuation', 'הערכת שווי'],
  'tab.AI Insights': ['AI Insights', 'תובנות AI'],
  'tab.Advanced': ['Advanced', 'מתקדם'],

  // settings
  'settings.title': ['Settings', 'הגדרות'],
  'settings.subtitle': ['Appearance, language, data and about.', 'מראה, שפה, נתונים ואודות.'],
  'settings.loading': ['Loading settings…', 'טוען הגדרות…'],

  // settings · profile
  'settings.profile': ['Profile', 'פרופיל'],
  'settings.name': ['Name', 'שם'],
  'settings.name.ph': ['Your name', 'השם שלך'],
  'settings.email': ['Email', 'אימייל'],
  'settings.saveProfile': ['Save profile', 'שמירת פרופיל'],
  'settings.saving': ['Saving…', 'שומר…'],
  'settings.profileSaved': ['✓ Profile updated.', '✓ הפרופיל עודכן.'],
  'settings.profileErr': ["Couldn't update: ", 'העדכון נכשל: '],

  // settings · preferences
  'settings.market': ['Preferred market', 'שוק מועדף'],
  'settings.market.hint': ['Which market the home page focuses on first.', 'באיזה שוק דף הבית מתמקד תחילה.'],
  'settings.currency': ['Default currency', 'מטבע ברירת מחדל'],
  'settings.currency.hint': [
    'Used for valuation inputs and portfolio totals where relevant.',
    'משמש לקלט הערכת שווי ולסיכומי התיק במקומות הרלוונטיים.',
  ],

  // settings · account
  'settings.account': ['Account', 'חשבון'],
  'settings.changePw': ['Change password', 'שינוי סיסמה'],
  'settings.changePw.hint': ["You'll stay logged in after changing it.", 'תישארו מחוברים לאחר השינוי.'],
  'settings.pw.current': ['Current password', 'סיסמה נוכחית'],
  'settings.pw.new': ['New password', 'סיסמה חדשה'],
  'settings.pw.confirm': ['Confirm new password', 'אימות סיסמה חדשה'],
  'settings.pw.update': ['Update password', 'עדכון סיסמה'],
  'settings.pw.updating': ['Updating…', 'מעדכן…'],
  'settings.pw.min': ['New password must be at least 8 characters.', 'הסיסמה החדשה חייבת להכיל לפחות 8 תווים.'],
  'settings.pw.mismatch': ["New passwords don't match.", 'הסיסמאות אינן תואמות.'],
  'settings.pw.changed': ['✓ Password changed.', '✓ הסיסמה שונתה.'],
  'settings.logout': ['Log out', 'התנתקות'],
  'settings.logout.hint': ['End your session on this device.', 'סיום ההפעלה במכשיר זה.'],

  'settings.free': ['Free', 'חינם'],
  'settings.appearance': ['Appearance', 'מראה'],
  'settings.theme': ['Theme', 'ערכת נושא'],
  'settings.theme.hint': ['Switch between dark and light mode (also in the top bar).', 'מעבר בין מצב כהה לבהיר (גם בסרגל העליון).'],
  'settings.language': ['Language', 'שפה'],
  'settings.language.hint': [
    'Choose the interface language. The main menus and controls are translated to Hebrew; financial data stays in English.',
    'בחרו את שפת הממשק. התפריטים והכפתורים הראשיים מתורגמים לעברית; הנתונים הפיננסיים נשארים באנגלית.',
  ],
  'settings.defaultRange': ['Default chart range', 'טווח גרף ברירת מחדל'],
  'settings.defaultRange.hint': ['The range shown by default on the price chart.', 'הטווח שמוצג כברירת מחדל בגרף המחיר.'],
  'settings.data': ['Data', 'נתונים'],
  'settings.clear.label': ['Clear cached market data', 'ניקוי נתוני שוק שמורים'],
  'settings.clear.hint': [
    'Removes cached quotes, financials and screener results to force a refresh. Your watchlist and portfolio are not affected.',
    'מסיר ציטוטים, דוחות ותוצאות סורק כדי לרענן. רשימת המעקב והתיק אינם מושפעים.',
  ],
  'settings.clear.btn': ['Clear cache', 'נקה מטמון'],
  'settings.clear.busy': ['Clearing…', 'מנקה…'],
  'settings.about': ['About', 'אודות'],
  'settings.about.blurb': [
    'Fathom — free fundamental analysis for US & Israeli stocks. Built entirely on free, no-API-key data sources.',
    'Fathom — ניתוח פונדמנטלי חינמי למניות אמריקאיות וישראליות. בנוי כולו על מקורות נתונים חינמיים ללא מפתח API.',
  ],
  'settings.about.source': ['Source', 'מקור'],
  'settings.about.usedfor': ['Used for', 'שימוש'],
  'settings.about.cost': ['Cost', 'עלות'],
  'settings.about.disclaimer': ['Educational use only — not investment advice.', 'לשימוש חינוכי בלבד — אינו ייעוץ השקעות.'],
}

interface Ctx {
  lang: Lang
  setLang: (l: Lang) => void
  t: (key: string) => string
}

const LangContext = createContext<Ctx>({ lang: 'en', setLang: () => {}, t: (k) => k })

export function applyLangAttrs(lang: Lang) {
  document.documentElement.lang = lang
  // Keep the layout left-to-right even in Hebrew. The app is only partially
  // translated (financial tables, tickers and numbers stay in English), so
  // flipping the whole page to RTL would mangle all of that untranslated
  // content. Hebrew labels still render correctly — Unicode handles the
  // right-to-left glyph order inside an otherwise LTR layout.
  document.documentElement.dir = 'ltr'
}

export function LangProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() =>
    localStorage.getItem('lang') === 'he' ? 'he' : 'en',
  )
  useEffect(() => {
    applyLangAttrs(lang)
    localStorage.setItem('lang', lang)
  }, [lang])
  const t = (key: string) => {
    const s = STRINGS[key]
    return s ? s[lang === 'he' ? 1 : 0] : key
  }
  return <LangContext.Provider value={{ lang, setLang: setLangState, t }}>{children}</LangContext.Provider>
}

export const useI18n = () => useContext(LangContext)
