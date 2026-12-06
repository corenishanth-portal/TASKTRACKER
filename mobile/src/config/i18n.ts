import { AppLanguage } from '../types/domain';

export const TRANSLATIONS: Record<
  AppLanguage,
  {
    appName: string;
    tagline: string;
    navDashboard: string;
    navWorkTracker: string;
    navTeamSetup: string;
    navHistory: string;
    navSettings: string;
    roleAdmin: string;
    roleLead: string;
    roleStaff: string;
    pendingWorks: string;
    ongoingWorks: string;
    completedWorks: string;
    addStaffTitle: string;
    createWorkTitle: string;
    totalDuration: string;
    activeTimer: string;
    workingStaffs: string;
    messagesAndProblems: string;
    reportProblem: string;
    sendMessage: string;
    startWork: string;
    completeWork: string;
    notifications: string;
    exportCsv: string;
    exportPdf: string;
    switchAccount: string;
    signInGoogle: string;
    searchPlaceholder: string;
    autoReminderLabel: string;
  }
> = {
  en: {
    appName: 'TaskTrack',
    tagline: 'Work Steps, Live Duration & Team Messaging',
    navDashboard: 'Dashboard',
    navWorkTracker: 'Work Tracker',
    navTeamSetup: 'Staff & Leads',
    navHistory: 'History Log',
    navSettings: 'Settings',
    roleAdmin: 'Superadmin',
    roleLead: 'Lead',
    roleStaff: 'Staff',
    pendingWorks: 'Pending Works',
    ongoingWorks: 'On-Going Works',
    completedWorks: 'Completed Works',
    addStaffTitle: 'Add Staff & Set Role',
    createWorkTitle: 'Assign New Work',
    totalDuration: 'Total Duration',
    activeTimer: 'Active Timer',
    workingStaffs: 'Working Staffs',
    messagesAndProblems: 'Work Messages & Problem Reports',
    reportProblem: 'Report a Problem',
    sendMessage: 'Send',
    startWork: 'Start Work',
    completeWork: 'Complete Work',
    notifications: 'Notifications',
    exportCsv: 'Export CSV',
    exportPdf: 'Print / PDF',
    switchAccount: 'Switch Demo Role',
    signInGoogle: 'Sign in with Google',
    searchPlaceholder: 'Search works, staff, or messages...',
    autoReminderLabel: 'Auto Step Reminder',
  },
  ta: {
    appName: 'TaskTrack',
    tagline: 'பணி நிலைகள், நேர கண்காணிப்பு & குழு செய்திகள்',
    navDashboard: 'முகப்பு',
    navWorkTracker: 'பணி கண்காணிப்பு',
    navTeamSetup: 'பணியாளர்கள் & பொறுப்பாளர்',
    navHistory: 'வரலாறு',
    navSettings: 'அமைப்புகள்',
    roleAdmin: 'சூப்பர் நிர்வாகி',
    roleLead: 'பொறுப்பாளர்',
    roleStaff: 'பணியாளர்',
    pendingWorks: 'நிலுவை பணிகள்',
    ongoingWorks: 'நடைபெறும் பணிகள்',
    completedWorks: 'முடிந்த பணிகள்',
    addStaffTitle: 'பணியாளர் சேர்க்க',
    createWorkTitle: 'புதிய பணி உருவாக்கு',
    totalDuration: 'மொத்த நேரம்',
    activeTimer: 'செயல்பாட்டு நேரம்',
    workingStaffs: 'பணியாற்றும் நபர்கள்',
    messagesAndProblems: 'பணி செய்திகள் & சிக்கல் தகவல்',
    reportProblem: 'சிக்கலைத் தெரிவி',
    sendMessage: 'அனுப்பு',
    startWork: 'பணியைத் தொடங்கு',
    completeWork: 'பணியை முடி',
    notifications: 'அறிவிப்புகள்',
    exportCsv: 'CSV பதிவிறக்கம்',
    exportPdf: 'PDF அறிக்கை',
    switchAccount: 'பங்கு மாற்று',
    signInGoogle: 'Google உள்நுழைவு',
    searchPlaceholder: 'பணி, பணியாளர் தேடு...',
    autoReminderLabel: 'தானியங்கி படி நினைவூட்டல்',
  },
};
