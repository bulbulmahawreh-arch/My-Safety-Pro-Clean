export const ar = {
  appTitle: 'My Safety Pro',
  appSubtitle: '\u0645\u0646\u0635\u0629 \u0645\u0648\u062d\u062f\u0629 \u0644\u0625\u062f\u0627\u0631\u0629 \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0648\u0627\u0644\u0645\u062e\u0627\u0637\u0631 \u0648\u0627\u0644\u0645\u0648\u0642\u0639',
  switchLangLabel: 'EN',
  tabs: {
    safety: '1. \u0627\u0644\u0633\u0644\u0627\u0645\u0629 \u0648\u0627\u0644\u0645\u062e\u0627\u0637\u0631',
    clinic: '2. \u0627\u0644\u0639\u064a\u0627\u062f\u0629 \u0648\u0627\u0644\u0637\u0648\u0627\u0631\u0626',
    permits: '3. \u0627\u0644\u062a\u0635\u0627\u0631\u064a\u062d \u0648\u0627\u0644\u0645\u0639\u062f\u0627\u062a',
    training: '4. \u0627\u0644\u062a\u062f\u0631\u064a\u0628 \u0648\u0627\u0644\u062a\u0648\u0639\u064a\u0629',
    risk: '5. \u062a\u062d\u0644\u064a\u0644 \u0627\u0644\u0645\u062e\u0627\u0637\u0631',
    forms: '6. \u0627\u0644\u0646\u0645\u0627\u0630\u062c \u0648\u0627\u0644\u0633\u062c\u0644\u0627\u062a',
    settings: '\u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0648\u0627\u0644\u0645\u0648\u0627\u0642\u0639',
  },
  common: {
    close: '\u0625\u063a\u0644\u0627\u0642',
    exportCsv: '\u062a\u0635\u062f\u064a\u0631 CSV',
    printPdf: '\u0637\u0628\u0627\u0639\u0629 / PDF',
    savedSuccess: '\u062a\u0645 \u0627\u0644\u062d\u0641\u0638 \u0628\u0646\u062c\u0627\u062d.',
    updatedSuccess: '\u062a\u0645 \u0627\u0644\u062a\u062d\u062f\u064a\u062b \u0628\u0646\u062c\u0627\u062d.',
    deletedSuccess: '\u062a\u0645 \u0627\u0644\u062d\u0630\u0641 \u0628\u0646\u062c\u0627\u062d.',
  },
  stats: {
    openOverdue: '\u0645\u0641\u062a\u0648\u062d / \u0645\u062a\u0623\u062e\u0631',
    overdueCount: '\u0645\u062a\u0623\u062e\u0631',
    inProgress: '\u0642\u064a\u062f \u0627\u0644\u0639\u0645\u0644',
    closedRate: '\u0646\u0633\u0628\u0629 \u0627\u0644\u0625\u063a\u0644\u0627\u0642',
  },
  nav: {
    records: '\u0627\u0644\u0633\u062c\u0644',
    add: '\u0625\u0636\u0627\u0641\u0629',
    emergency: '\u0627\u0644\u0637\u0648\u0627\u0631\u0626',
    more: '\u0627\u0644\u0645\u0632\u064a\u062f',
  },
  ui: {
    closed: '\u0645\u063a\u0644\u0642',
    inProgress: '\u0642\u064a\u062f \u0627\u0644\u0645\u0639\u0627\u0644\u062c\u0629',
    addRecordTitle: '\u0625\u0636\u0627\u0641\u0629 \u0633\u062c\u0644 \u0633\u0644\u0627\u0645\u0629 \u062c\u062f\u064a\u062f',
    correctiveAction: '\u0627\u0644\u0625\u062c\u0631\u0627\u0621 \u0627\u0644\u062a\u0635\u062d\u064a\u062d\u064a',
    saveRecord: '\u062d\u0641\u0638 \u0627\u0644\u0633\u062c\u0644',
  },
} as const;

export type Dictionary = {
  appTitle: string;
  appSubtitle: string;
  switchLangLabel: string;
  tabs: {
    safety: string;
    clinic: string;
    permits: string;
    training: string;
    risk: string;
    forms: string;
    settings: string;
  };
  common: {
    close: string;
    exportCsv: string;
    printPdf: string;
    savedSuccess: string;
    updatedSuccess: string;
    deletedSuccess: string;
  };
  stats: {
    openOverdue: string;
    overdueCount: string;
    inProgress: string;
    closedRate: string;
  };
  nav: {
    records: string;
    add: string;
    emergency: string;
    more: string;
  };
  ui: {
    closed: string;
    inProgress: string;
    addRecordTitle: string;
    correctiveAction: string;
    saveRecord: string;
  };
};
