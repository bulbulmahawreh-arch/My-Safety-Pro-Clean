export const ar = {
  appTitle: "My Safety Pro",
  appSubtitle: "\u0645\u0646\u0635\u0629\u0020\u0645\u0648\u062d\u062f\u0629\u0020\u0644\u0625\u062f\u0627\u0631\u0629\u0020\u0627\u0644\u0633\u0644\u0627\u0645\u0629\u0020\u0648\u0627\u0644\u0645\u062e\u0627\u0637\u0631\u0020\u0648\u0627\u0644\u0645\u0648\u0642\u0639",
  switchLangLabel: "EN",
  tabs: {
    safety: "1. السلامة والمخاطر",
    clinic: "2. العيادة والطوارئ",
    permits: "3. التصاريح والمعدات",
    training: "4. التدريب والتوعية",
    risk: "5. تحليل المخاطر",
    forms: "6. النماذج والسجلات",
    settings: "الإعدادات والمواقع"
  },
  common: {
    close: "إغلاق",
    exportCsv: "تصدير CSV",
    printPdf: "طباعة / PDF",
    savedSuccess: "تم الحفظ بنجاح.",
    updatedSuccess: "تم التحديث بنجاح.",
    deletedSuccess: "تم الحذف بنجاح."
  },
  stats: {
    openOverdue: "مفتوح / متأخر",
    overdueCount: "متأخر",
    inProgress: "قيد العمل",
    closedRate: "نسبة الإغلاق"
  },
  nav: {
    records: "السجل",
    add: "إضافة",
    emergency: "الطوارئ",
    more: "المزيد"
  },
  ui: {
    closed: "مغلق",
    inProgress: "قيد المعالجة",
    addRecordTitle: "إضافة سجل سلامة جديد",
    correctiveAction: "الإجراء التصحيحي",
    saveRecord: "حفظ السجل"
  },
  mobileHome: {
    bannerTitle: "لوحة السلامة والموقع",
    bannerSubtitle: "تصاريح نشطة",
    totalRecords: "إجمالي السجلات",
    open: "مفتوح",
    inProgress: "قيد المعالجة",
    closed: "مغلق"
  },
  mobileNav: {
    records: "السجل",
    add: "إضافة",
    emergency: "الطوارئ",
    more: "المزيد"
  }
} as const;

export type Dictionary = {
  appTitle: string;
  appSubtitle: string;
  switchLangLabel: string;
  tabs: { safety: string; clinic: string; permits: string; training: string; risk: string; forms: string; settings: string; };
  common: { close: string; exportCsv: string; printPdf: string; savedSuccess: string; updatedSuccess: string; deletedSuccess: string; };
  stats: { openOverdue: string; overdueCount: string; inProgress: string; closedRate: string; };
  nav: { records: string; add: string; emergency: string; more: string; };
  ui: { closed: string; inProgress: string; addRecordTitle: string; correctiveAction: string; saveRecord: string; };
  mobileHome: { bannerTitle: string; bannerSubtitle: string; totalRecords: string; open: string; inProgress: string; closed: string; };
  mobileNav: { records: string; add: string; emergency: string; more: string; };
};
