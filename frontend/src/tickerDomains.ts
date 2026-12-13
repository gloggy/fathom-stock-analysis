// Symbol -> primary web domain, used to fetch real company logos where we only
// have a ticker (home page, watchlist rows). The Analysis page passes the
// company's actual website from its profile, so it doesn't depend on this map.
export const TICKER_DOMAINS: Record<string, string> = {
  // US large caps
  AAPL: 'apple.com',
  MSFT: 'microsoft.com',
  NVDA: 'nvidia.com',
  AMZN: 'amazon.com',
  META: 'meta.com',
  GOOGL: 'abc.xyz',
  GOOG: 'abc.xyz',
  TSLA: 'tesla.com',
  AVGO: 'broadcom.com',
  BRK: 'berkshirehathaway.com',
  JPM: 'jpmorganchase.com',
  V: 'visa.com',
  MA: 'mastercard.com',
  UNH: 'unitedhealthgroup.com',
  HD: 'homedepot.com',
  PG: 'pg.com',
  COST: 'costco.com',
  JNJ: 'jnj.com',
  WMT: 'walmart.com',
  ABBV: 'abbvie.com',
  KO: 'coca-cola.com',
  PEP: 'pepsico.com',
  ADBE: 'adobe.com',
  CRM: 'salesforce.com',
  NFLX: 'netflix.com',
  AMD: 'amd.com',
  INTC: 'intel.com',
  DIS: 'disney.com',
  ORCL: 'oracle.com',
  CSCO: 'cisco.com',
  MCD: 'mcdonalds.com',
  ABT: 'abbott.com',
  // Israeli dual-listed (US tickers)
  TEVA: 'tevapharm.com',
  NICE: 'nice.com',
  CHKP: 'checkpoint.com',
  WIX: 'wix.com',
  MNDY: 'monday.com',
  GLBE: 'global-e.com',
  CYBR: 'cyberark.com',
  SEDG: 'solaredge.com',
  NVMI: 'novainc.com',
  CAMT: 'camtek.com',
  FROG: 'jfrog.com',
  ICL: 'icl-group.com',
  ESLT: 'elbitsystems.com',
  // Israeli TASE (.TA)
  'POLI.TA': 'bankhapoalim.com',
  'LUMI.TA': 'leumi.co.il',
  'DSCT.TA': 'discountbank.co.il',
  'MZTF.TA': 'mizrahi-tefahot.co.il',
  'FIBI.TA': 'fibi.co.il',
  'BEZQ.TA': 'bezeq.co.il',
  'PHOE.TA': 'fnx.co.il',
  'HARL.TA': 'harel-group.co.il',
  'MGDL.TA': 'migdal.co.il',
  'CLIS.TA': 'clalbit.co.il',
  'ESLT.TA': 'elbitsystems.com',
  'NVMI.TA': 'novainc.com',
  'TSEM.TA': 'towersemi.com',
  'AZRG.TA': 'azrieli.com',
  'ELAL.TA': 'elal.com',
  'ORL.TA': 'bazan.co.il',
  'TEVA.TA': 'tevapharm.com',
  'NICE.TA': 'nice.com',
}

export function domainOf(url: string): string | null {
  try {
    const u = new URL(url.startsWith('http') ? url : `https://${url}`)
    return u.hostname.replace(/^www\./, '')
  } catch {
    return null
  }
}
