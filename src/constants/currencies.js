const fallbackCurrencyCodes = `AED AFN ALL AMD ANG AOA ARS AUD AWG AZN BAM BBD BDT BGN BHD BIF BMD BND BOB BRL BSD BTN BWP BYN BZD CAD CDF CHF CLP CNY COP CRC CUC CUP CVE CZK DJF DKK DOP DZD EGP ERN ETB EUR FJD FKP GBP GEL GHS GIP GMD GNF GTQ GYD HKD HNL HRK HTG HUF IDR ILS INR IQD IRR ISK JMD JOD JPY KES KGS KHR KMF KPW KRW KWD KYD KZT LAK LBP LKR LRD LSL LYD MAD MDL MGA MKD MMK MNT MOP MRU MUR MVR MWK MXN MYR MZN NAD NGN NIO NOK NPR NZD OMR PAB PEN PGK PHP PKR PLN PYG QAR RON RSD RUB RWF SAR SBD SCR SDG SEK SGD SHP SLE SLL SOS SRD SSP STN SVC SYP SZL THB TJS TMT TND TOP TRY TTD TWD TZS UAH UGX USD UYU UZS VES VND VUV WST XAF XCD XCG XDR XOF XPF XSU YER ZAR ZMW ZWG ZWL`.split(' ');

const newerCurrencyNames = {
  SLE: { en: 'Sierra Leonean Leone', ar: 'ليون سيراليوني' },
  XCG: { en: 'Caribbean Guilder', ar: 'غيلدر الكاريبي' },
  ZWG: { en: 'Zimbabwe Gold', ar: 'ذهب زيمبابوي' },
};

export const ISO_4217_CURRENCY_CODES = Object.freeze([...fallbackCurrencyCodes]);

export function getIso4217CurrencyCodes() {
  let runtimeCodes = [];
  if (typeof Intl.supportedValuesOf === 'function') {
    try {
      runtimeCodes = Intl.supportedValuesOf('currency');
    } catch {
      // Keep the local ISO code list when runtime currency data is unavailable.
    }
  }
  return [...new Set([...ISO_4217_CURRENCY_CODES, ...runtimeCodes])];
}

export function isIso4217CurrencyCode(code) {
  return getIso4217CurrencyCodes().includes(code);
}

export function getIso4217CurrencyName(code, locale, displayNames) {
  const localizedFallback = newerCurrencyNames[code]?.[locale.startsWith('ar') ? 'ar' : 'en'];
  return localizedFallback || displayNames?.of(code) || code;
}
