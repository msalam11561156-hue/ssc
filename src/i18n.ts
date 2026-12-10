let currentAffiliatedEntity: string = '';

export function getCurrentAffiliatedEntity(): string {
  if (currentAffiliatedEntity) return currentAffiliatedEntity;
  try {
    const saved = localStorage.getItem('sheet_control_school_data');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.affiliatedEntity) {
        currentAffiliatedEntity = parsed.affiliatedEntity;
        return currentAffiliatedEntity;
      }
    }
  } catch {}
  return '';
}

export function setCurrentAffiliatedEntity(entity?: string) {
  currentAffiliatedEntity = entity || '';
}

let currentEducationType: string = '';
let currentStage: string = '';

const TECHNICAL_STAGES = new Set([
  'commercial_technical',
  'industrial_technical',
  'agricultural_technical',
  'hotel_technical',
]);

export function setCurrentEducationContext(educationType?: string, stage?: string) {
  currentEducationType = educationType || '';
  currentStage = stage || '';
}

export function isTechnicalEducationSchool(educationType?: string, stage?: string): boolean {
  if (educationType === 'technical') return true;
  if (stage && TECHNICAL_STAGES.has(stage)) return true;
  if (educationType && educationType !== 'technical') {
    if (!stage || !TECHNICAL_STAGES.has(stage)) return false;
  }
  if (currentEducationType === 'technical' || TECHNICAL_STAGES.has(currentStage)) return true;
  if (currentEducationType && currentEducationType !== 'technical' && currentStage && !TECHNICAL_STAGES.has(currentStage)) {
    return false;
  }
  try {
    const saved = localStorage.getItem('sheet_control_school_data');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.educationType === 'technical' || TECHNICAL_STAGES.has(parsed?.stage)) {
        return true;
      }
    }
  } catch {}
  return false;
}

export function applyTechnicalAssessmentTerms(text: string, educationType?: string, stage?: string): string {
  if (!text || !isTechnicalEducationSchool(educationType, stage)) return text;
  return text
    .replace(/(?:إجتاز|اجتاز)\s*[-–—/]\s*(?:لم يجتاز|لم يجتز)/g, 'جدير - غير جدير')
    .replace(/(?:لم يجتاز|لم يجتز)\s*[-–—/]\s*(?:إجتاز|اجتاز)/g, 'غير جدير - جدير')
    .replace(/واجتازت/g, 'وحققت جدارة')
    .replace(/واجتاز/g, 'وحقق جدارة')
    .replace(/إجتازت/g, 'حققت جدارة')
    .replace(/اجتازت/g, 'حققت جدارة')
    .replace(/لم يجتز/g, 'غير جدير')
    .replace(/لم يجتاز/g, 'غير جدير')
    .replace(/إجتاز/g, 'جدير')
    .replace(/اجتاز/g, 'جدير')
    .replace(/إضافة\s+مادة\s+دراسية/g, 'إضافة جدارات المقررات الدراسية')
    .replace(/إضافة\s+مادة/g, 'إضافة جدارات المقررات')
    .replace(/تعديل\s+[إا]عدادات\s+مادة\s+دراسية/g, 'تعديل إعدادات جدارات المقررات الدراسية')
    .replace(/تعديل\s+[إا]عدادات\s+المادة\s+الدراسية/g, 'تعديل إعدادات جدارات المقررات الدراسية')
    .replace(/اختر\s+المادة\s+لتعديلها/g, 'اختر جدارات المقررات الدراسية لتعديلها')
    .replace(/حذف\s+مادة\s+دراسية/g, 'حذف جدارات المقررات الدراسية')
    .replace(/تأكيد\s+حذف\s+المادة\s+الدراسية/g, 'تأكيد حذف جدارات المقررات الدراسية')
    .replace(/اختر\s+المادة\s+الدراسية\s+للحذف/g, 'اختر جدارات المقررات الدراسية للحذف')
    .replace(/إستعادة\s+المواد\s+الدراسية\s+الافتراضية/g, 'إستعادة جدارات المقررات الدراسية الافتراضية')
    .replace(/استعادة\s+المواد\s+الدراسية\s+الافتراضية/g, 'استعادة جدارات المقررات الدراسية الافتراضية')
    .replace(/استعادة\s+المواد\s+الافتراضية/g, 'استعادة جدارات المقررات الافتراضية')
    .replace(/جميع\s+المواد\s+الدراسية\s+الافتراضية\s+المحذوفة/g, 'جميع جدارات المقررات الدراسية الافتراضية المحذوفة')
    .replace(/إعدادات\s+المواد\s+الافتراضية/g, 'إعدادات جدارات المقررات الافتراضية')
    .replace(/تقارير\s+مادة\s+دراسية/g, 'تقارير جدارات المقررات الدراسية')
    .replace(/لكل\s+مادة\s+دراسية/g, 'لكل مقرر وجدارة دراسية')
    .replace(/لا\s+توجد\s+مواد\s+قابلة\s+للتعديل/g, 'لا توجد جدارات أو مقررات قابلة للتعديل')
    .replace(/لا\s+توجد\s+مواد\s+قابلة\s+للحذف/g, 'لا توجد جدارات أو مقررات قابلة للحذف')
    .replace(/تقييماتها/g, 'أعمال السنة لها')
    .replace(/لتقييماتها/g, 'لأعمال السنة لها')
    .replace(/للتقييمات/g, 'لأعمال السنة')
    .replace(/بالتقييمات/g, 'بأعمال السنة')
    .replace(/والتقييمات/g, 'وأعمال السنة')
    .replace(/وتقييمات/g, 'وأعمال السنة')
    .replace(/التقييمات/g, 'أعمال السنة')
    .replace(/تقييمات/g, 'أعمال السنة')
    .replace(/لا\s+توجد\s+مواد\s+دراسية\s+مضافة\s+بعد\s+لهذه\s+المرحلة/g, 'لا توجد جدارات أو مقررات دراسية مضافة بعد لهذه المرحلة')
    .replace(/لا\s+توجد\s+مواد\s+دراسية\s+مضافة\s+بعد/g, 'لا توجد جدارات أو مقررات دراسية مضافة بعد')
    .replace(/لم\s+يتم\s+إضافة\s+أي\s+مواد\s+إلى/g, 'لم يتم إضافة أي مقررات أو جدارات إلى')
    .replace(/لا\s+توجد\s+مواد\s+برامج\s+علاجية/g, 'لا توجد جدارات أو مقررات برامج علاجية')
    .replace(/لا\s+توجد\s+مواد\s+دور\s+ثان/g, 'لا توجد جدارات أو مقررات دور ثان')
    .replace(/لا\s+توجد\s+مواد\s+رسوب/g, 'لا توجد جدارات أو مقررات رسوب')
    .replace(/مواد\s+برامج\s+علاجية/g, 'جدارات ومقررات برامج علاجية')
    .replace(/مواد\s+الدور\s+الثان[ىي]/g, 'جدارات ومقررات الدور الثانى')
    .replace(/عدد\s+مواد\s+الرسوب/g, 'عدد جدارات ومقررات الرسوب')
    .replace(/مواد\s+الرسوب/g, 'جدارات ومقررات الرسوب')
    .replace(/جميع\s+المواد\s+بنجاح/g, 'جميع المقررات والجدارات بنجاح')
    .replace(/[إا]ختر\s+المادة\s+الدراسية\s+لطباعة/g, 'اختر المقرر / الجدارة الدراسية لطباعة')
    .replace(/[إا]ختر\s+المادة\s+الدراسية\s+للرصد/g, 'اختر المقرر / الجدارة الدراسية للرصد')
    .replace(/[إا]ختر\s+المادة\s+الدراسية/g, 'اختر المقرر / الجدارة الدراسية')
    .replace(/مادة\s+دراسية\s+جديدة/g, 'مقرر / جدارة جديدة')
    .replace(/إضافة\s*\/\s*تعديل\s+اسم\s+المادة\s+باللغة\s+الإنجليزية/g, 'إضافة / تعديل اسم المقرر / الجدارة باللغة الإنجليزية')
    .replace(/اسم\s+المادة\s+الفرعية/g, 'اسم المقرر الفرعي')
    .replace(/اسم\s+المادة/g, 'اسم المقرر / الجدارة')
    .replace(/دراسة\s+هذه\s+المادة/g, 'دراسة هذا المقرر / الجدارة')
    .replace(/تعديل\s+مادة\s+في\s+جدول/g, 'تعديل مقرر في جدول')
    .replace(/إضافة\s+مادة\s+إلى\s+جدول/g, 'إضافة مقرر إلى جدول')
    .replace(/المادة\s+لها/g, 'المقرر / الجدارة لها')
    .replace(/المادة\s+متشعبة\s+الى\s+مواد\s+أخرى\s+اختيارية\s+للطلاب/g, 'المقرر متشعب إلى مقررات أو جدارات أخرى اختيارية للطلاب')
    .replace(/اختر\s+هذا\s+الخيار\s+في\s+حال\s+تشعب\s+المادة\s+إلى\s+مقررات\s+بديلة\s+يدرس\s+كل\s+طالب\s+مادة\s+معينة\s+منها/g, 'اختر هذا الخيار في حال تشعب المقرر إلى مقررات بديلة يدرس كل طالب مقرراً معيناً منها')
    .replace(/حذف\s+المادة\s+الفرعية/g, 'حذف المقرر الفرعي')
    .replace(/إضافة\s+مادة\s+فرعية/g, 'إضافة مقرر فرعي')
    .replace(/مادة\s+فرعية/g, 'مقرر فرعي')
    .replace(/مواد\s+فرعية/g, 'مقررات فرعية')
    .replace(/فروع\s+للمادة/g, 'فروع للمقرر')
    .replace(/المخصصة\s+للمادة/g, 'المخصصة للمقرر / الجدارة')
    .replace(/للمادة/g, 'للمقرر / الجدارة')
    .replace(/المادة\s+الدراسية/g, 'المقرر / الجدارة الدراسية')
    .replace(/(^|\s)مادة(\s+)/g, '$1مقرر / جدارة$2');
}

export function isInternationalSchool(educationType?: string): boolean {
  if (educationType !== undefined) {
    return educationType === 'international';
  }
  try {
    const saved = localStorage.getItem('sheet_control_school_data');
    if (saved) {
      const parsed = JSON.parse(saved);
      if (parsed?.educationType) {
        return parsed.educationType === 'international';
      }
    }
  } catch {}
  return false;
}

export function applyEntityTerms(text: string, _entityOverride?: string): string {
  if (!text) return text;
  return text
    .replace(/المنطقة/g, 'الإدارة')
    .replace(/لمنطقة/g, 'لإدارة')
    .replace(/بمنطقة/g, 'بإدارة')
    .replace(/منطقة/g, 'إدارة')
    .replace(/بالمعاهد/g, 'بالمدارس')
    .replace(/للمعاهد/g, 'للمدارس')
    .replace(/المعاهد/g, 'المدارس')
    .replace(/بمعاهد/g, 'بمدارس')
    .replace(/لمعاهد/g, 'لمدارس')
    .replace(/معاهد/g, 'مدارس')
    .replace(/بالمعهد/g, 'بالمدرسة')
    .replace(/للمعهد/g, 'للمدرسة')
    .replace(/المعهد/g, 'المدرسة')
    .replace(/بمعهد/g, 'بمدرسة')
    .replace(/لمعهد/g, 'لمدرسة')
    .replace(/معهد/g, 'مدرسة');
}

export function syncEntityInputText(text: string, _targetEntity?: string): string {
  if (!text) return text;
  return applyEntityTerms(text);
}

const baseArTranslations = {
    appTitle: 'المنظومة الرقمية لريادة أعمال كنترول امتحانات المدارس المصرية\u00A0\u00A0\u00A0SMART CONTROL 0.1\u00A0\u00A0\u00A0رياض أطفال - إبتدائى - إعدادى - ثانوى عام - تعليم فنى.\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0للمدارس الرسمية - الرسمية لغات - الرسمية المتميزة لغات - الخاصة - الدولية.\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0\u00A0مجانى وسيبقى مجانى',
    appDescription: 'نظام إدارة درجات الطلاب واستخراج الشهادات',
    mainScreenTitle: 'البيانات الرئيسية',
    affiliatedEntity: 'الجهة التابع لها المؤسسة التعليمية',
    selectAffiliatedEntity: 'اختر الجهة التابع لها المؤسسة التعليمية...',
    ministryOfEducation: 'وزارة التربية والتعليم',
    alAzhar: 'الأزهر الشريف',
    educationalAdministration: 'الإدارة التعليمية',
    schoolName: 'اسم المدرسة',
    schoolLogo: 'شعار المدرسة',
    educationType: 'نوعية التعليم',
    selectEducationType: 'اختر نوعية التعليم...',
    official: 'مدارس رسمية',
    officialLanguages: 'مدارس رسمية لغات',
    officialDistinguished: 'مدارس رسمية لغات متميزة',
    ips: 'مدارس رسمية دولية',
    private: 'مدارس خاصة',
    international: 'مدارس دولية',
    technical: 'مدارس التعليم الفنى',
    national: 'مدارس قومية',
    egyptianJapanese: 'المدارس المصرية اليابانية',
    nileEgyptian: 'مدارس النيل المصرية',
    stem: 'مدارس المتفوقين للعلوم والتكنولوجيا',
    appliedTechnology: 'مدارس التكنولوجيا التطبيقية',
    intellectualSchools: 'مدارس فكرية',
    vocationalSchools: 'مدارس مهنية',
    otherSchools: 'أخرى',
    educationalStage: 'إختر المرحلة الدراسية',
    stageNamePrefix: 'المرحلة',
    selectStage: 'اختر المرحلة الدراسية...',
    kindergarten: 'رياض أطفال',
    primary: 'الابتدائية',
    middle: 'الاعدادية',
    secondary: 'الثانوية العامة - البكالوريا',
    commercialTechnical: 'التعليم الفنى التجارى',
    industrialTechnical: 'التعليم الفنى الصناعى',
    agriculturalTechnical: 'التعليم الفنى الزراعى',
    hotelTechnical: 'التعليم الفنى الفندقى',
    next: 'التالي',
    back: 'السابق',
    controlScreenTitle: 'بيانات الكنترول واللجنة',
    dataOfficer: 'مسئول البيانات والمعلومات',
    controlHead: 'رئيس الكنترول',
    committeeHead: 'رئيس اللجنة',
    gradesScreenTitle: 'الصفوف الدراسية',
    availableGrades: 'متابعة الى',
    kgGrades: ['المستوى الأول - KG1', 'المستوى الثانى - KG2'],
    primaryGrades: ['الصف الأول', 'الصف الثاني', 'الصف الثالث', 'الصف الرابع', 'الصف الخامس', 'الصف السادس'],
    middleGrades: ['الصف الأول', 'الصف الثاني'],
    secondaryGrades: ['الصف الأول', 'الصف الثاني'],
    save: 'التالى',
    complete: 'انهاء',
    editData: 'تحرير بيانات',
    editGrades: 'تحرير درجات',
    editWrittenExamGrades: 'تحرير درجات الإمتحانات التحريرية',
    languageToggle: 'English',
    exportPdf: 'تصدير PDF',
    shareParents: 'مشاركة مع أولياء الأمور',
    advertisingPrivilege: 'إمتياز إعلاني',
    mainData: 'البيانات الرئيسية',
    evaluationSettings: 'إعدادات التقييم',
    backup: 'حفظ نسخة احتياطية',
    restoreBackup: 'استرجاع نسخة احتياطية',
    systemSetup: 'ضبط وتهيئة النظام',
    logout: 'خروج',
    splashScreen: 'الشاشة الافتتاحية',
    chooseDivision: 'إختر الشعبة',
    literaryDivision: 'الشعبة الأدبية',
    scientificDivision: 'الشعبة العلمية',
    oldSecondarySystem: 'الثانوية العامة - النظام القديم',
    modernBaccalaureateSystem: 'البكالوريا - النظام الحديث',
    trackMedical: 'مسار الطب وعلوم الحياة',
    trackEngineering: 'مسار الهندسة وعلوم الحاسب',
    trackBusiness: 'مسار الأعمال',
    trackArts: 'مسار الآداب والفنون',
    chooseSemester: 'إختر الفصل الدراسي',
    firstSemester: 'الفصل الدراسي الأول',
    secondSemester: 'الفصل الدراسي الثانى',
    secondSession: 'الدور الثانى',
    instructionsLabel: 'تعليمات',
    stageDataInstructions: 'يمكنك تغيير مدخلات حقل مسئول البيانات والمعلومات وحقل رئيس الكنترول وحقل رئيس اللجنة وفقا للمرحلة الدراسية التى تم تحديدها\u00A0-\u00A0عند العودة مجدداً لهذه المرحلة التي قمت بتعبئة الحقول اللاحقة لها\u00A0،\u00A0ستجد أن التطبيق قد استرجع بيانات الحقول الثلاثة الأخيرة تلقائياً\u00A0.',
    selectGradeRequired: 'يجب تحديد الصف الدراسي',
    studentsDataTitle: 'تحرير بيانات الطلاب',
    serial: 'م',
    studentName: 'الاسم',
    nationalId: 'الرقم القومى',
    gender: 'النوع',
    enrollmentStatus: 'حالة القيد',
    exemptionStatus: 'حالة الإعفاء',
    exemptionFull: 'كلى',
    exemptionGradual: 'تدريجى',
    enrollmentType: 'نوعية القيد',
    enrollmentTypeRegular: 'قيد عادى',
    enrollmentTypeTransfer: 'تحويلات',
    enrollmentTypeExpatriate: 'وافدين',
    enrollmentTypeReturnee: 'عائدين من الخارج',
    religion: 'الديانة',
    seatNumber: 'رقم الجلوس',
    secretNumber: 'الرقم السري',
    committeeNumber: 'رقم اللجنة',
    studentsPerCommittee: 'إعدادات اللجنة',
    studentsPerCommitteeLabel: 'عدد الطلاب فى اللجنة الواحدة',
    startCommitteeNumberLabel: 'رقم بداية اللجان',
    insertCommitteeNumbers: 'إدراج أرقام اللجان',
    generateSeatNumbers: 'توليد أرقام جلوس',
    generateSecretNumbers: 'توليد الأرقام السرية',
    insertSeatNumbers: 'إدراج أرقام الجلوس',
    insertSecretNumbers: 'إدراج الأرقام السرية',
    seatNumberStartLabel: 'سوف يتم إدراج أرقام الجلوس بداية من',
    secretNumberStartLabel: 'أكتب هنا العدد بداية الأرقام السرية',
    secretNumberWarning: 'سوف يتم إدراج الأرقام السرية مكتشنه — يجب أن يكون العدد بداية الأرقام السرية أقل من 100',
    skipMultiplesLabel: 'عدم استخدام العدد ومضاعفاته ( اختياري )',
    skipMultiplesPlaceholder: '9',
    male: 'ذكر',
    female: 'أنثى',
    muslim: 'مسلم',
    christian: 'مسيحي',
    muslimFemale: 'مسلمة',
    christianFemale: 'مسيحية',
    totalStudents: 'الإجمالي',
    boys: 'بنين',
    girls: 'بنات',
    exportToExcel: 'تصدير لإكسيل',
    statistics: 'إحصائيات أولية',
    detailedStatistics: 'إحصائيات حالة القيد',
    statusStatistics: 'إحصائيات حالة القيد',
    exemptionStatistics: 'إحصائيات حالة الإعفاء',
    enrollmentTypeStatistics: 'إحصائيات نوعية القيد',
    damgStatistics: 'إحصائيات طلاب الدمج',
    muslimBoys: 'بنين مسلمين',
    christianBoys: 'بنين مسيحيين',
    muslimGirls: 'بنات مسلمات',
    christianGirls: 'بنات مسيحيات',
    missingData: 'بيانات ناقصة',
    addStudent: 'إضافة طلاب',
    addNationalIds: 'إضافة أرقام قومية',
    nationalIdsModalTitle: 'الأرقام القومية',
    newStatus: 'مستجد',
    repeatingStatus: 'باق',
    newStatusFemale: 'مستجدة',
    repeatingStatusFemale: 'باقية',
    transferredStatus: 'منقول',
    transferredStatusFemale: 'منقولة',
    status_1_M: 'مستجد',
    status_1_F: 'مستجدة',
    status_1_transferred_M: 'منقول',
    status_1_transferred_F: 'منقولة',
    status_2_M: 'باق',
    status_2_F: 'باقية',
    status_3_M: 'مستجد - دمج',
    status_3_F: 'مستجدة - دمج',
    status_3_transferred_M: 'منقول - دمج',
    status_3_transferred_F: 'منقولة - دمج',
    status_4_M: 'باق - دمج',
    status_4_F: 'باقية - دمج',
    deleteRow: 'حذف',
    noStudentsMsg: 'لا يوجد طلاب مضافين بعد',
    invalidNationalId: 'ثمة خطأ فى الرقم القومى',
    sortInst1: 'عند النقر على أي خيار ترتيب في القائمة مثل ( الأبجدة ) ، سيتم اختياره مبدئياً كترتيب تصاعدي ، وسيظهر سهم صغير يشير للأعلى ، وعند النقر مرة أخرى على نفس الخيار سيتحول إلى ترتيب تنازلي  وسيشير السهم للأسفل.',
    sortInst2: 'إلغاء المعيار : النقر للمرة الثالثة سيقوم بإلغاء اختيار هذا المعيار تماماً من الترتيب\u00A0.',
    sortInst3: 'توضيح الاتجاه : يظهر الآن سهم صغير بجوار كل معيار قمت باختياره ( سواء داخل القائمة أو على الزر الرئيسي ) لتوضيح ما إذا كان الترتيب الخاص بهذا المعيار تصاعدياً أم تنازلياً\u00A0.',
    sortInst4: 'الحفظ التلقائي : يتم أيضاً حفظ اتجاه الترتيب الخاص بكل معيار تلقائياً\u00A0.',
    sortInst5: 'يمكنك الآن دمج أكثر من معيار باتجاهات مختلفة مثل : ( الأبجدة تصاعدي - النوع تنازلي\u00A0)',
    sortInst6: 'الظل الأحمر فى خلية الرقم المسلسل يشير الى وجود بيانات ناقصة للطالب صاحب هذا الرقم المسلسل.',
    assessInst5: 'يمكنك الآن دمج أكثر من معيار باتجاهات مختلفة مثل : ( الأبجدة تصاعدي - المجموع تنازلي )',
    assessInst7: '( غ ) تشير الى غياب الطالب ، وتعود بالقيمة صفر فى المعادلات الحسابية المختلفة',
    searchPlaceholder: 'بحث باسم الطالب أو بالرقم القومى',
    sortBy: 'ترتيب حسب :',
    defaultSort: 'الوضع الافتراضى',
    sortAlphabetical: 'الأبجدة',
    sortGender: 'النوع',
    sortStatus: 'حالة القيد',
    sortExemptionStatus: 'حالة الإعفاء',
    sortEnrollmentType: 'نوعية القيد',
    sortReligion: 'الديانة',
    sortClass: 'الفصل',
    studentsModalTitle: 'الطلاب',
    assessments: 'التقييمات',
    writtenExams: 'الإمتحانات التحريرية',
    arabicLang: 'اللغة العربية',
    science: 'العلوم',
    socialStudies: 'الدراسات',
    ict: 'تك المعلومات',
    artEducation: 'التربية الفنية',
    professionalSkills: 'المهارات المهنية',
    musicEducation: 'التربية الموسيقية',
    englishLang: 'اللغة الانجليزية',
    math: 'الرياضيات',
    multidisciplinary: 'متعدد التخصصات',
    physicalEdu: 'التربية البدنية',
    religiousEdu: 'التربية الدينية',
    tokatsu: 'التوكاتسو',
    valuesAndRespect: 'القيم واحترام الاخر',
    other: 'أخرى ....',
    total: 'المجموع',
    percentage: 'النسبة المئوية %',
    color: 'اللون',
    evaluation: 'التقدير',
    procedure: 'الإجراء',
    finalResult: 'نتيجة الطالب',
    notes: 'ملاحظات',
    pass: 'ناجح',
    fail: 'راسب',
    excellent: 'ممتاز',
    veryGood: 'جيد جداً',
    good: 'جيد',
    acceptable: 'مقبول',
    belowLevel: 'دون المستوى',
    enrichmentActivities: 'أنشطة إثرائية',
    careAndMotivation: 'رعاية وتحفيز',
    efficiencyBoost: 'رفع كفاءة',
    levelBoost: 'رفع مستوى',
    remedialActivities: 'أنشطة علاجية',
    showAsColors: 'عرض باللون والتقييم',
    showAsNumbers: 'عرض بالأرقام',
    blue: 'أزرق',
    green: 'أخضر',
    yellow: 'أصفر',
    red: 'أحمر',
    editAssessmentsGrades: 'تحرير التقييمات',
    evalTypeLabel: 'اختر نوع التقييم',
    studentsModalSub1: 'كل اسم فى سطر منفصل',
    nationalIdsModalSub1: 'كل رقم فى سطر منفصل',
    studentsModalSub2: 'يمكنك النسخ من ملف خارجي واللصق هنا',
    addNewField: 'إضافة مادة دراسية',
    editSubject: 'تعديل إعدادات مادة دراسية',
    selectSubjectToEdit: 'اختر المادة لتعديلها',
    saveChanges: 'حفظ التعديلات',
    maxAssessmentsGrade: 'الدرجة العظمى للتقييمات',
    maxWrittenGrade: 'الدرجة العظمى للإمتحان التحريرى',
    minPassPercentage: 'النسبة المئوية للدرجة الأدنى لنجاح الطالب فى الامتحان التحريرى للمادة فى الفصل الدراسي الثانى',
    minPassPercentageKg: 'النسبة المئوية للدرجة الأدنى لنجاح التلميذ',
    learningOutcomesIndicator: 'يشار الى نواتج التعلم باستخدام',
    learningOutcomesPassFail: 'إجتاز - لم يجتاز',
    learningOutcomesGrades: 'ممتاز - جيد جدا - جيد - مقبول - دون المستوى',
    passed: 'إجتاز',
    notPassed: 'لم يجتاز',
    defaultSubjectsSettings: 'إعدادات المواد الافتراضية',
    addedToTotal: 'تضاف للمجموع',
    notAddedToTotal: 'لا تضاف للمجموع',
    maxGrade: 'الدرجة العظمى',
    deleteSubject: 'حذف مادة دراسية',
    restoreDefaultSubjects: 'استعادة المواد الافتراضية',
    confirmDeleteSubject: 'تأكيد حذف المادة الدراسية',
    yes: 'نعم',
    no: 'لا',
    selectSubjectToDelete: 'اختر المادة الدراسية للحذف',
    fieldName: 'اسم المادة',
    actualSubjectGrade: 'الدرجة الفعلية للمادة',
    totalSort: 'المجموع',
    cancel: 'إلغاء',
    add: 'إضافة',
    addStudentPlus: '+ إضافة طالب',
    gradingSettings: 'اعدادات الرصد والتحرير',
    gradingByName: 'الرصد بالاسم',
    gradingBySeatNumber: 'الرصد برقم الجلوس',
    gradingBySecretNumber: 'الرصد بالرقم السري',
    editFirstSemesterData: 'تحرير بيانات الفصل الدراسي الأول',
    editSecondSemesterData: 'تحرير بيانات الفصل الدراسي الثانى',
    editFirstSemesterAssessments: 'تحرير تقييمات الفصل الدراسي الأول',
    editSecondSemesterAssessments: 'تحرير تقييمات الفصل الدراسي الثانى',
    editFirstSemesterWrittenExams: 'تحرير درجات الإمتحانات التحريرية - الفصل الدراسي الأول',
    editSecondSemesterWrittenExams: 'تحرير درجات الإمتحانات التحريرية - الفصل الدراسي الثانى',
};

export const translations = {
  ar: new Proxy(baseArTranslations, {
    get(target, prop, receiver) {
      const val = Reflect.get(target, prop, receiver);
      if (typeof val === 'string' && prop !== 'appTitle' && prop !== 'appDescription') {
        return applyTechnicalAssessmentTerms(applyEntityTerms(val));
      }
      return val;
    },
  }),
};

export type TranslationKey = keyof typeof baseArTranslations;
