import { getSubjectsConfigForStageGrade } from './exportPdf';
import { isTechnicalEducationSchool } from '../i18n';
import {
  ensureTechDefaultSubjectsCleared,
  ensureTechNonTotalMigrated,
  getTechNonTotalColsKey,
  getTechNonTotalOverridesKey,
  resolveTechSemKey,
} from './deletedSubjects';

export interface SubjectColConfig {
  key: string;
  label: string;
  labelEn?: string;
  isAddedToTotal?: boolean;
  maxGrade?: number;
  actualMaxGrade?: number;
  maxAssessmentsGrade?: number;
  maxWrittenGrade?: number;
  hasWrittenExam?: boolean;
  hasPracticalExam?: boolean;
  maxPracticalGrade?: number;
  minPassPercentage?: number;
  minTotalPassPercentage?: number;
  learningOutcomesType?: 'pass_fail' | 'grades';
}

export function getDefaultSubjectCols(params: {
  stage?: string;
  selectedGrade?: string;
  systemType?: string;
  title?: string;
}): SubjectColConfig[] {
  const { stage = '', selectedGrade = '', systemType, title } = params;

  const isHomeschoolInit =
    systemType === 'homeschool' ||
    Boolean(title && (title.includes('منازل') || title.toLowerCase().includes('homeschool')));
  const isMiddleOrSecStage = stage === 'middle' || stage === 'prep' || stage === 'secondary';
  const isMiddleHomeschoolInit =
    (isMiddleOrSecStage ||
      Boolean(
        title &&
          (title.includes('المرحلة الإعدادية') ||
            title.includes('المرحلة الثانوية') ||
            title.includes('ثانوي'))
      )) &&
    isHomeschoolInit;

  const isKindergarten = stage === 'kindergarten';
  const isPrimary1To3 =
    stage === 'primary' &&
    (['الصف الأول', 'الصف الثاني', 'الصف الثالث', '1st Grade', '2nd Grade', '3rd Grade'].includes(
      selectedGrade
    ) ||
      selectedGrade.includes('الأول') ||
      selectedGrade.includes('الاول') ||
      selectedGrade.includes('الثاني') ||
      selectedGrade.includes('الثالث'));
  const isPrimary4To6 =
    stage === 'primary' &&
    (['الصف الرابع', 'الصف الخامس', 'الصف السادس', '4th Grade', '5th Grade', '6th Grade'].includes(
      selectedGrade
    ) ||
      selectedGrade.includes('الرابع') ||
      selectedGrade.includes('الخامس') ||
      selectedGrade.includes('السادس'));
  const isMiddle = stage === 'prep' || stage === 'middle';
  const isSecondary1 =
    stage === 'secondary' &&
    ([
      'الصف الأول',
      'الصف الاول',
      'الصف الأول الثانوي',
      'الصف الاول الثانوى',
      '1st Grade',
    ].includes(selectedGrade) ||
      selectedGrade.includes('الأول') ||
      selectedGrade.includes('الاول'));
  const isSecondary2Scientific =
    stage === 'secondary' &&
    (selectedGrade === 'الصف الثاني_scientific' ||
      (selectedGrade.includes('الثاني') && selectedGrade.includes('scientific')) ||
      (selectedGrade.includes('الثانى') && selectedGrade.includes('scientific')));
  const isSecondary2Literary =
    stage === 'secondary' &&
    (selectedGrade === 'الصف الثاني_literary' ||
      (selectedGrade.includes('الثاني') && selectedGrade.includes('literary')) ||
      (selectedGrade.includes('الثانى') && selectedGrade.includes('literary')) ||
      (selectedGrade.toLowerCase().includes('2nd') && selectedGrade.includes('literary')));

  const isTechnicalStage = isTechnicalEducationSchool(undefined, stage);

  const isMax40 = stage === 'primary';
  let defaultSubjects: SubjectColConfig[] = [];

  if (isTechnicalStage) {
    defaultSubjects = [];
  } else if (isKindergarten) {
    defaultSubjects = [
      { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50 },
      { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50 },
      { key: 'multidisciplinary', label: 'متعدد التخصصات', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50 },
      { key: 'pe', label: 'التربية البدنية والصحية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50 },
    ];
  } else if (stage === 'primary' && isPrimary1To3) {
    defaultSubjects = [
      { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'math', label: 'الرياضيات', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'pass_fail' },
      { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'pass_fail' },
      { key: 'tokkatsu', label: 'أنشطة التوكاتسو', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'pass_fail' },
    ];
  } else if (stage === 'primary' && isPrimary4To6) {
    defaultSubjects = [
      { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'math', label: 'الرياضيات', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'science', label: 'العلوم', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'social_studies', label: 'الدراسات', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'pass_fail' },
      { key: 'art', label: 'التربية الفنية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'pass_fail' },
      { key: 'ict', label: 'تكنولوجيا المعلومات والاتصالات', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 40, maxWrittenGrade: 60, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
      { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'pass_fail' },
      { key: 'fields', label: 'المجالات', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'pass_fail' },
      { key: 'music', label: 'التربية الموسيقية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'pass_fail' },
    ];
  } else if (stage === 'primary') {
    defaultSubjects = [
      { key: 'arabic', label: 'اللغة العربية' },
      { key: 'english', label: 'اللغة الإنجليزية' },
      { key: 'math', label: 'الرياضيات' },
      { key: 'science', label: 'العلوم' },
      { key: 'social_studies', label: 'الدراسات' },
      { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false },
      { key: 'art', label: 'التربية الفنية', isAddedToTotal: false },
      { key: 'ict', label: 'تكنولوجيا المعلومات والاتصالات', isAddedToTotal: false },
      { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false },
      { key: 'fields', label: 'المجالات', isAddedToTotal: false },
      { key: 'music', label: 'التربية الموسيقية', isAddedToTotal: false },
    ];
  } else if (isMiddle) {
    defaultSubjects = isMiddleHomeschoolInit
      ? [
          { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 80, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'math', label: 'الرياضيات', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'science', label: 'العلوم', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 40, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'social_studies', label: 'الدراسات الاجتماعية', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 40, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 40, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'art', label: 'التربية الفنية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'ict', label: 'تكنولوجيا المعلومات والاتصالات', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 0, maxWrittenGrade: 100, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'music', label: 'التربية الموسيقية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
          { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
          { key: 'activity1', label: 'النشاط الأول', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'grades' },
          { key: 'activity2', label: 'النشاط الثانى', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'grades' },
        ]
      : [
          { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'math', label: 'الرياضيات', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'science', label: 'العلوم', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'social_studies', label: 'الدراسات الاجتماعية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'art', label: 'التربية الفنية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'ict', label: 'تكنولوجيا المعلومات والاتصالات', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 30, learningOutcomesType: 'grades' },
          { key: 'music', label: 'التربية الموسيقية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
          { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
          { key: 'activity1', label: 'النشاط الأول', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'grades' },
          { key: 'activity2', label: 'النشاط الثانى', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, learningOutcomesType: 'grades' },
        ];
  } else if (stage === 'secondary' && isSecondary1) {
    defaultSubjects = [
      { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'history', label: 'التاريخ', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'math', label: 'الرياضيات', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'integrated_sciences', label: 'العلوم المتكاملة', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'philosophy_logic', label: 'الفلسفة والمنطق', isAddedToTotal: true, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'second_foreign_language', label: 'اللغة الاجنبية الثانية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'programming_ai', label: 'البرمجة والذكاء الإصطناعى', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 70, learningOutcomesType: 'grades' },
      { key: 'activity', label: 'النشاط', isAddedToTotal: false, maxGrade: 100, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
    ];
  } else if (stage === 'secondary' && isSecondary2Scientific) {
    defaultSubjects = [
      { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 80, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'math', label: 'الرياضيات', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'history', label: 'التاريخ', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'chemistry', label: 'الكيمياء', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'physics', label: 'الفيزياء', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 40, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 70, learningOutcomesType: 'grades' },
      { key: 'second_foreign_language', label: 'اللغة الاجنبية الثانية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 40, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 25, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'national_education', label: 'التربية الوطنية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 25, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'educational_vocational_activity', label: 'النشاط التربوى والمهنى', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
    ];
  } else if (stage === 'secondary' && isSecondary2Literary) {
    defaultSubjects = [
      { key: 'arabic', label: 'اللغة العربية', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 80, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'english', label: 'اللغة الإنجليزية', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'math', label: 'الرياضيات', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'history', label: 'التاريخ', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'geography', label: 'الجغرافيا', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'psychology', label: 'علم النفس', isAddedToTotal: true, maxGrade: 100, actualMaxGrade: 60, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'religion', label: 'التربية الدينية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 40, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 70, learningOutcomesType: 'grades' },
      { key: 'second_foreign_language', label: 'اللغة الاجنبية الثانية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 40, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'pe', label: 'التربية الرياضية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 25, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'national_education', label: 'التربية الوطنية', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 25, maxAssessmentsGrade: 70, maxWrittenGrade: 30, hasWrittenExam: true, minPassPercentage: 25, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
      { key: 'educational_vocational_activity', label: 'النشاط التربوى والمهنى', isAddedToTotal: false, maxGrade: 100, actualMaxGrade: 20, maxAssessmentsGrade: 100, hasWrittenExam: false, minPassPercentage: 50, minTotalPassPercentage: 50, learningOutcomesType: 'grades' },
    ];
  } else if (stage === 'secondary') {
    const cfg = getSubjectsConfigForStageGrade(stage, selectedGrade, isHomeschoolInit);
    defaultSubjects = cfg.customCols || [];
  }

  if (stage === 'secondary' && isMiddleHomeschoolInit) {
    defaultSubjects = defaultSubjects.map((sub) => ({
      ...sub,
      maxAssessmentsGrade: 0,
      maxWrittenGrade: sub.hasWrittenExam !== false ? 100 : 0,
      hasWrittenExam: sub.hasWrittenExam !== false,
    }));
  }

  return defaultSubjects.map((sub) => {
    if (isKindergarten) {
      return {
        ...sub,
        isAddedToTotal: true,
        maxGrade: 100,
        maxAssessmentsGrade: 100,
        hasWrittenExam: false,
        minPassPercentage: sub.minPassPercentage !== undefined ? sub.minPassPercentage : 50,
      };
    }
    if (
      isPrimary1To3 ||
      isPrimary4To6 ||
      isMiddle ||
      isSecondary1 ||
      isSecondary2Scientific ||
      isSecondary2Literary
    ) {
      return {
        ...sub,
        minTotalPassPercentage:
          sub.minTotalPassPercentage !== undefined
            ? sub.minTotalPassPercentage
            : sub.key === 'religion' || (sub.label && sub.label.includes('دين'))
            ? 70
            : 50,
      };
    }
    if (stage === 'secondary' || isTechnicalStage) {
      return {
        ...sub,
        minTotalPassPercentage:
          sub.minTotalPassPercentage !== undefined
            ? sub.minTotalPassPercentage
            : sub.key === 'religion' || (sub.label && sub.label.includes('دين'))
            ? 70
            : 50,
      };
    }
    if (sub.key === 'arabic' || sub.key === 'english') {
      return {
        ...sub,
        maxAssessmentsGrade: 40,
        hasWrittenExam: true,
        maxWrittenGrade: 60,
        minPassPercentage: 30,
        minTotalPassPercentage: 50,
      };
    }
    return {
      ...sub,
      maxAssessmentsGrade: isMax40 ? 40 : 100,
      hasWrittenExam: true,
      maxWrittenGrade: isMax40 ? 60 : 100,
      minPassPercentage: 30,
      minTotalPassPercentage:
        sub.key === 'religion' || (sub.label && sub.label.includes('دين')) ? 70 : 50,
    };
  });
}

export function isColAddedToTotal(col: any, defaultOverrides?: Record<string, any>): boolean {
  if (!col) return true;
  const ovr = defaultOverrides?.[col.key];
  return ovr?.isAddedToTotal !== undefined ? ovr.isAddedToTotal : col.isAddedToTotal !== false;
}

export function saveCustomColsForStageGrade(params: {
  stage: string;
  selectedGrade: string;
  cols: any[];
  semester?: string;
  isHomeschool?: boolean;
  educationType?: string;
  defaultOverrides?: Record<string, any>;
  systemType?: string;
  title?: string;
}): void {
  if (typeof window === 'undefined' || !params.stage || !params.selectedGrade) return;
  const { stage, selectedGrade, cols, semester, isHomeschool, educationType, defaultOverrides, systemType, title } = params;
  const isTech = isTechnicalEducationSchool(educationType, stage);

  if (!isTech) {
    try {
      const isMidOrSec = stage === 'middle' || stage === 'prep' || stage === 'secondary';
      if (isHomeschool && isMidOrSec && localStorage.getItem(`${stage}_${selectedGrade}_homeschool_assessments_custom_cols`) !== null) {
        localStorage.setItem(`${stage}_${selectedGrade}_homeschool_assessments_custom_cols`, JSON.stringify(cols));
      }
      localStorage.setItem(`${stage}_${selectedGrade}_assessments_custom_cols`, JSON.stringify(cols));
    } catch {}
    return;
  }

  try {
    const defaultNonAdded = getDefaultSubjectCols({ stage, selectedGrade, systemType, title }).filter(
      (d) => d.isAddedToTotal === false
    );
    ensureTechNonTotalMigrated(stage, selectedGrade, defaultNonAdded);

    const semKey = resolveTechSemKey(semester);
    const otherSemKey: 'first' | 'second' = semKey === 'first' ? 'second' : 'first';

    const addedCols = cols.filter((c) => isColAddedToTotal(c, defaultOverrides));
    const nonAddedCols = cols.filter((c) => !isColAddedToTotal(c, defaultOverrides));

    localStorage.setItem(`${stage}_${selectedGrade}_assessments_custom_cols`, JSON.stringify(addedCols));
    localStorage.setItem(getTechNonTotalColsKey(stage, selectedGrade, semKey), JSON.stringify(nonAddedCols));

    // Ensure the opposite semester also keeps its own non-total storage initialized so it won't lose defaults
    const otherKey = getTechNonTotalColsKey(stage, selectedGrade, otherSemKey);
    if (localStorage.getItem(otherKey) === null) {
      ensureTechNonTotalMigrated(stage, selectedGrade, defaultNonAdded);
    }
  } catch {}
}

export function loadDefaultOverridesForStageGrade(params: {
  stage: string;
  selectedGrade: string;
  semester?: string;
  educationType?: string;
}): Record<string, any> {
  if (typeof window === 'undefined' || !params.stage || !params.selectedGrade) return {};
  const { stage, selectedGrade, semester, educationType } = params;
  let shared: Record<string, any> = {};
  try {
    const raw = localStorage.getItem(`${stage}_${selectedGrade}_assessments_default_overrides`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        shared = parsed;
      }
    }
  } catch {}

  if (!isTechnicalEducationSchool(educationType, stage)) {
    return shared;
  }

  ensureTechDefaultSubjectsCleared(stage, selectedGrade);
  shared = {};
  try {
    const raw = localStorage.getItem(`${stage}_${selectedGrade}_assessments_default_overrides`);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        shared = parsed;
      }
    }
  } catch {}

  const semKey = resolveTechSemKey(semester);
  let semOverrides: Record<string, any> = {};
  try {
    const rawSem = localStorage.getItem(getTechNonTotalOverridesKey(stage, selectedGrade, semKey));
    if (rawSem) {
      const parsed = JSON.parse(rawSem);
      if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
        semOverrides = parsed;
      }
    }
  } catch {}

  return { ...shared, ...semOverrides };
}

export function saveDefaultOverridesForStageGrade(params: {
  stage: string;
  selectedGrade: string;
  overrides: Record<string, any>;
  cols?: any[];
  semester?: string;
  educationType?: string;
}): void {
  if (typeof window === 'undefined' || !params.stage || !params.selectedGrade) return;
  const { stage, selectedGrade, overrides, cols = [], semester, educationType } = params;
  if (!isTechnicalEducationSchool(educationType, stage)) {
    try {
      localStorage.setItem(`${stage}_${selectedGrade}_assessments_default_overrides`, JSON.stringify(overrides));
    } catch {}
    return;
  }

  const semKey = resolveTechSemKey(semester);
  const nonAddedKeySet = new Set(
    cols
      .filter((c) => {
        const ovr = overrides?.[c.key];
        return ovr?.isAddedToTotal !== undefined ? !ovr.isAddedToTotal : c.isAddedToTotal === false;
      })
      .map((c) => c.key)
  );

  const sharedOverrides: Record<string, any> = {};
  const semOverrides: Record<string, any> = {};
  Object.entries(overrides || {}).forEach(([k, v]) => {
    if (nonAddedKeySet.has(k)) {
      semOverrides[k] = v;
    } else {
      sharedOverrides[k] = v;
    }
  });

  try {
    localStorage.setItem(`${stage}_${selectedGrade}_assessments_default_overrides`, JSON.stringify(sharedOverrides));
    localStorage.setItem(getTechNonTotalOverridesKey(stage, selectedGrade, semKey), JSON.stringify(semOverrides));
  } catch {}
}

export function clearDefaultOverridesForStageGrade(params: {
  stage: string;
  selectedGrade: string;
  semester?: string;
  educationType?: string;
}): void {
  if (typeof window === 'undefined' || !params.stage || !params.selectedGrade) return;
  const { stage, selectedGrade, semester, educationType } = params;
  try {
    localStorage.removeItem(`${stage}_${selectedGrade}_assessments_default_overrides`);
    if (isTechnicalEducationSchool(educationType, stage)) {
      const semKey = resolveTechSemKey(semester);
      localStorage.removeItem(getTechNonTotalOverridesKey(stage, selectedGrade, semKey));
    }
  } catch {}
}
