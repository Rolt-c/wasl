// UI strings and number formatting for English and Arabic.
const STR = {
  en: {
    title: 'Wasl', subtitle: 'multimodal route planner',
    lede: 'Compare truck, rail and sea routes across Saudi Arabia by time, cost and CO₂.',
    pill: 'Independent prototype — not affiliated with any government entity.',
    from: 'From', to: 'To', swap: 'Swap from and to', cargo: 'Cargo', teu: 'Containers (TEU)',
    dwell: 'Port dwell & customs at origin', scenarios: 'Conditions', mapTap: 'Map tap',
    setFrom: 'Set from', setTo: 'Set to', closeNode: 'Close node', reset: 'Reset scenarios and closures',
    hintFrom: 'Tap a node to set the origin', hintTo: 'Tap a node to set the destination', hintClose: 'Tap a node to close or reopen it',
    road: 'Road', rail: 'Rail', sea: 'Sea lane', yourRoute: 'Your route', truck: 'Truck', railMode: 'Rail', seaMode: 'Sea',
    seaports: 'Seaports', dryports: 'Dry ports', zones: 'Logistics zones', cities: 'Cities', closed: 'closed',
    fastest: 'Fastest', cheapest: 'Cheapest', greenest: 'Lowest CO₂', alt: 'Alternative', truckOnly: 'Truck only',
    ledger: 'Route ledger', vsTruck: 'Against trucking the whole way', scatter: 'Time against cost',
    scatterNote: 'Each dot is a route nobody can beat on both time and cost. Tap one to select it.',
    compare: 'Scenario compare', compareWith: 'Compare the current plan with',
    nowCol: 'Now', diffCol: 'Change', toggleOn: 'with', toggleOff: 'without',
    doorTime: 'Door-to-door time', totalCost: 'Total cost', co2: 'CO₂ emitted',
    dwellRow: 'Port dwell & customs at', pickup: 'Pickup at', dwellNote: 'Set with the dwell slider', congNote: 'Includes scenario waiting time',
    total: 'Total', via: 'via', copy: 'Copy summary', share: 'Copy share link', png: 'Export PNG', pdf: 'Print / PDF', saveApi: 'Save & get short link',
    copied: 'Copied.', copyFallback: 'Copy the text below.', saved: 'Saved. Short link copied.',
    assumptions: 'Model values', asmNote: 'Values marked Sourced come from the linked page. Edit any value and every route re-plans. Costs and CO₂ are per TEU.',
    mode: 'Mode', speed: 'Speed km/h', costKm: 'SAR / TEU-km', handling: 'Switch SAR', switchH: 'Switch h', co2Km: 'CO₂ kg / TEU-km', resetAsm: 'Reset to defaults',
    engineLocal: 'Engine: in your browser', engineApi: 'Engine: Wasl API',
    errSame: 'Pick a different destination to plan a route.', errClosed: 'The origin or destination is closed. Reopen it to plan.',
    errNone: 'No open route under these scenarios. Reopen a node or turn off a disruption.',
    warnReefer: 'Reefer warning: origin dwell is over 72 h. Plan power and monitoring at the port.',
    warnOog: 'Out-of-gauge cargo cannot use rail, so rail corridors are skipped.',
    insSaves: 'saves', insCostsMore: 'costs {x} more', insCuts: 'cuts CO₂ by', insEmits: 'emits {x}% more CO₂',
    insLonger: ', but takes {x} longer', insSooner: ', and arrives {x} sooner', insAgainst: 'against trucking the whole way',
    insTruckBest: 'Trucking direct is fastest from {a} to {b} at {t}', insAltSaves: '; going by {m} instead saves {c} and {p}% CO₂.',
    insAltCosts: '; going by {m} instead costs {c} more but cuts CO₂ by {p}%.', insOnly: '{m} is the only way from {a} to {b}: {t} door to door.', insFromTo: 'from {a} to {b}',
    starGh: 'Star on GitHub', todayBtn: "Use today's conditions (Dec 2026)", cargoTiming: 'Cargo and timing', mapTools: 'Map tools', tabRoute: 'Route', tabCompare: 'Against truck', tabTrade: 'Time vs cost', tabScen: 'What if', tabData: 'Data & sources', context: "What's happening in Saudi freight", condShowing: 'Conditions:', condNormal: 'Normal conditions: every corridor open.', condEdit: 'Change', sourced: 'Sourced', assumption: 'Assumption', source: 'Source', value: 'Value', param: 'Setting', readMore: 'Read source', showDetails: 'Details',
    find: 'Find a place', findPh: 'Filter ports, dry ports, zones, cities…', themeAuto: 'Theme: auto', themeLight: 'Theme: light', themeDark: 'Theme: dark', realMap: 'Real map', chartMap: 'Chart map', realLoading: 'Loading map…', realFail: 'Could not load the real map. It needs an internet connection.', noMatch: 'No match',
    route: 'Route', time: 'Time', distance: 'Distance', cost: 'Cost', cmpNone: 'Choose a scenario', cmpErr: 'No open route in that scenario.', saveFail: 'Could not reach the Wasl API.', pngFail: 'Export is blocked in this viewer. Open the page directly to download.', loadFail: 'Could not load the network data.', exported: 'PNG downloaded.', and: ' and ',
    lessCo2: '% less CO₂ than truck', moreCo2: '% more CO₂ than truck', legMeta: 'Leg', h: 'h', d: 'd', lang: 'العربية',
  },
  ar: {
    title: 'وصل', subtitle: 'مخطط المسارات متعددة الوسائط',
    lede: 'قارن مسارات الشاحنات والقطارات والسفن في المملكة حسب الوقت والتكلفة والانبعاثات.',
    pill: 'نموذج أولي مستقل — غير تابع لأي جهة حكومية.',
    from: 'من', to: 'إلى', swap: 'تبديل البداية والوجهة', cargo: 'نوع البضاعة', teu: 'الحاويات (TEU)',
    dwell: 'مدة البقاء والتخليص الجمركي في ميناء البداية', scenarios: 'الظروف', mapTap: 'النقر على الخريطة',
    setFrom: 'تحديد البداية', setTo: 'تحديد الوجهة', closeNode: 'إغلاق نقطة', reset: 'إعادة ضبط السيناريوهات والإغلاقات',
    hintFrom: 'انقر نقطة لتحديد البداية', hintTo: 'انقر نقطة لتحديد الوجهة', hintClose: 'انقر نقطة لإغلاقها أو فتحها',
    road: 'طريق', rail: 'سكة حديد', sea: 'خط بحري', yourRoute: 'مسارك', truck: 'شاحنة', railMode: 'قطار', seaMode: 'بحر',
    seaports: 'الموانئ البحرية', dryports: 'الموانئ الجافة', zones: 'المناطق اللوجستية', cities: 'المدن', closed: 'مغلق',
    fastest: 'الأسرع', cheapest: 'الأرخص', greenest: 'الأقل انبعاثاً', alt: 'بديل', truckOnly: 'شاحنات فقط',
    ledger: 'سجل المسار', vsTruck: 'مقارنة بالنقل بالشاحنات طوال الطريق', scatter: 'الوقت مقابل التكلفة',
    scatterNote: 'كل نقطة مسار لا يتفوق عليه غيره في الوقت والتكلفة معاً. انقر لاختياره.',
    compare: 'مقارنة السيناريوهات', compareWith: 'قارن الخطة الحالية مع',
    nowCol: 'الآن', diffCol: 'الفرق', toggleOn: 'مع', toggleOff: 'بدون',
    doorTime: 'الزمن من الباب إلى الباب', totalCost: 'التكلفة الإجمالية', co2: 'الانبعاثات',
    dwellRow: 'البقاء والتخليص في', pickup: 'الاستلام من', dwellNote: 'يُضبط من شريط مدة البقاء', congNote: 'يشمل وقت الانتظار في السيناريو',
    total: 'الإجمالي', via: 'عبر', copy: 'نسخ الملخص', share: 'نسخ رابط المشاركة', png: 'تصدير PNG', pdf: 'طباعة / PDF', saveApi: 'حفظ ونسخ رابط قصير',
    copied: 'تم النسخ.', copyFallback: 'انسخ النص أدناه.', saved: 'تم الحفظ ونسخ الرابط القصير.',
    assumptions: 'قيم النموذج', asmNote: 'القيم المعلّمة «من مصدر» مأخوذة من الصفحة المرتبطة. عدّل أي قيمة ليُعاد التخطيط. التكلفة والانبعاثات لكل حاوية.',
    mode: 'الوسيلة', speed: 'السرعة كم/س', costKm: 'ريال / حاوية-كم', handling: 'مناولة (ريال)', switchH: 'تحويل (س)', co2Km: 'كغ CO₂ / حاوية-كم', resetAsm: 'استعادة الافتراضي',
    engineLocal: 'المحرك: في متصفحك', engineApi: 'المحرك: واجهة وصل',
    errSame: 'اختر وجهة مختلفة لتخطيط المسار.', errClosed: 'نقطة البداية أو الوجهة مغلقة. أعد فتحها للتخطيط.',
    errNone: 'لا يوجد مسار مفتوح في هذه السيناريوهات. أعد فتح نقطة أو أوقف أحد الاضطرابات.',
    warnReefer: 'تنبيه للحاويات المبردة: مدة البقاء تتجاوز ٧٢ ساعة. خطط للتزويد بالكهرباء والمراقبة.',
    warnOog: 'البضائع خارج المقاس لا يمكن نقلها بالقطار، لذا تم تجاوز خطوط السكك الحديدية.',
    insSaves: 'يوفر', insCostsMore: 'يكلف {x} أكثر', insCuts: 'ويخفض الانبعاثات بنسبة', insEmits: 'ويزيد الانبعاثات {x}٪',
    insLonger: '، لكنه يستغرق {x} أكثر', insSooner: '، ويصل أسرع بـ {x}', insAgainst: 'مقارنة بالشاحنات طوال الطريق',
    insTruckBest: 'الشاحنات مباشرة هي الأسرع من {a} إلى {b} خلال {t}', insAltSaves: '؛ والنقل عبر {m} يوفر {c} و{p}٪ من الانبعاثات.',
    insAltCosts: '؛ والنقل عبر {m} يكلف {c} أكثر لكنه يخفض الانبعاثات {p}٪.', insOnly: '{m} هو الخيار الوحيد من {a} إلى {b}: {t}.', insFromTo: 'من {a} إلى {b}',
    starGh: 'ادعمنا بنجمة على GitHub', todayBtn: 'استخدم ظروف اليوم (ديسمبر ٢٠٢٦)', cargoTiming: 'البضاعة والتوقيت', mapTools: 'أدوات الخريطة', tabRoute: 'المسار', tabCompare: 'مقارنة بالشاحنات', tabTrade: 'الوقت مقابل التكلفة', tabScen: 'ماذا لو', tabData: 'البيانات والمصادر', context: 'ما يحدث في الشحن السعودي', condShowing: 'الظروف:', condNormal: 'ظروف طبيعية: كل الممرات مفتوحة.', condEdit: 'تغيير', sourced: 'من مصدر', assumption: 'افتراض', source: 'المصدر', value: 'القيمة', param: 'الإعداد', readMore: 'اقرأ المصدر', showDetails: 'التفاصيل',
    find: 'ابحث عن موقع', findPh: 'تصفية الموانئ والموانئ الجافة والمناطق والمدن…', themeAuto: 'المظهر: تلقائي', themeLight: 'المظهر: فاتح', themeDark: 'المظهر: داكن', realMap: 'خريطة حقيقية', chartMap: 'خريطة الرسم', realLoading: 'جارٍ تحميل الخريطة…', realFail: 'تعذر تحميل الخريطة الحقيقية. تحتاج إلى اتصال بالإنترنت.', noMatch: 'لا نتائج',
    route: 'المسار', time: 'الوقت', distance: 'المسافة', cost: 'التكلفة', cmpNone: 'اختر سيناريو', cmpErr: 'لا يوجد مسار مفتوح في هذا السيناريو.', saveFail: 'تعذر الوصول إلى واجهة وصل.', pngFail: 'التصدير غير متاح في هذا العارض. افتح الصفحة مباشرة للتنزيل.', loadFail: 'تعذر تحميل بيانات الشبكة.', exported: 'تم تنزيل الصورة.', and: ' ',
    lessCo2: '٪ انبعاثات أقل من الشاحنات', moreCo2: '٪ انبعاثات أكثر من الشاحنات', legMeta: 'مرحلة', h: 'س', d: 'ي', lang: 'English',
  },
};

let lang = 'en';
export const getLang = () => lang;
export function setLang(l) {
  lang = STR[l] ? l : 'en';
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
  for (const el of document.querySelectorAll('[data-t]')) el.textContent = t(el.dataset.t);
}
export function t(key, vars = {}) {
  let s = STR[lang][key] ?? STR.en[key] ?? key;
  for (const [k, v] of Object.entries(vars)) s = s.replace(`{${k}}`, v);
  return s;
}
const nf = () => new Intl.NumberFormat(lang === 'ar' ? 'ar-SA-u-nu-latn' : 'en-US');
export const fmtHours = (h) => {
  h = Math.round(h);
  return h < 48 ? `${h} ${t('h')}` : `${Math.floor(h / 24)} ${t('d')} ${h % 24} ${t('h')}`;
};
export const fmtSar = (c) => (lang === 'ar' ? `${nf().format(Math.round(c))} ريال` : `SAR ${nf().format(Math.round(c))}`);
export const fmtCo2 = (kg) => (kg >= 1000 ? `${(kg / 1000).toFixed(1)} t` : `${Math.round(kg)} kg`);
export const fmtKm = (d) => `${nf().format(Math.round(d))} ${lang === 'ar' ? 'كم' : 'km'}`;
export const nodeName = (n, short = false) => (short ? n.short : n.name)[lang] ?? (short ? n.short : n.name).en;
export const modeName = (m) => t({ road: 'truck', rail: 'railMode', sea: 'seaMode' }[m]);
export const labelName = (l) => t({ fastest: 'fastest', cheapest: 'cheapest', greenest: 'greenest' }[l] ?? 'alt');
export const textOf = (o) => o[lang] ?? o.en;
