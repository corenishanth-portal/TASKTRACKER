import { DomainConfig, DomainPresetKey, StaffCategory, WorkScheduleType } from '../types/domain';

export interface SchoolWorkTemplate {
  id: string;
  shortLabel: string;
  title: string;
  description: string;
  scheduleType: WorkScheduleType;
  totalHours: number;
  postEndReminderMinutes: number;
  autoReminderMinutes: number;
  staffCategoryHint: StaffCategory;
  steps: string[];
}

export const CAMPUS_DEPARTMENT_SUGGESTIONS: Record<StaffCategory, string[]> = {
  teaching: [
    'Primary & High Faculty',
    'Science & Lab Faculty',
    'Computer & Smart Class',
    'Sports & Physical Ed',
    'Exam & Academic Cell',
  ],
  non_teaching: [
    'Campus Utility & Maintenance',
    'School Transport & Bus',
    'Campus Electrical & Generator',
    'Sanitation & Campus Care',
    'Office & Gate Security',
  ],
};

export const SCHOOL_WORK_TEMPLATES: SchoolWorkTemplate[] = [
  {
    id: 'ro_water_plant',
    shortLabel: 'RO Water Plant',
    title: 'RO Water Plant (Arrero) Setup & Daily TDS Check',
    description:
      'Inspect school RO water plant inlet pump, flush sand & carbon filters, verify pure drinking TDS (< 80 ppm), and sanitize water dispensers across blocks.',
    scheduleType: 'everyday',
    totalHours: 4,
    postEndReminderMinutes: 10,
    autoReminderMinutes: 15,
    staffCategoryHint: 'non_teaching',
    steps: [
      'Check raw water tank level, power supply & booster pump pressure',
      'Run sand & carbon filter backwash flush for 10 minutes',
      'Inspect RO membrane flow & record drinking water TDS meter reading',
      'Sanitize corridor drinking taps & submit plant safety log',
    ],
  },
  {
    id: 'smart_class_av',
    shortLabel: 'Smart Classroom',
    title: 'Smart Classroom Board, Projector & UPS Check',
    description:
      'Power test interactive boards, audio microphones, projector lamp brightness, and UPS battery backup before morning assembly.',
    scheduleType: 'instant',
    totalHours: 3,
    postEndReminderMinutes: 10,
    autoReminderMinutes: 15,
    staffCategoryHint: 'teaching',
    steps: [
      'Verify classroom UPS & projector power lines',
      'Calibrate smart board touch & HDMI audio output',
      'Confirm Wi-Fi readiness with period faculty lead',
    ],
  },
  {
    id: 'science_comp_lab',
    shortLabel: 'Lab Readiness',
    title: 'Science & Computer Lab Pre-Session Setup',
    description:
      'Check lab breakers, computer terminals, ventilation fans, and practical apparatus before student batches arrive.',
    scheduleType: 'upcoming',
    totalHours: 6,
    postEndReminderMinutes: 15,
    autoReminderMinutes: 20,
    staffCategoryHint: 'teaching',
    steps: [
      'Inspect main MCB panel, exhaust fans & emergency kit',
      'Boot student workstations / arrange practical lab apparatus',
      'Record bench checklist & notify lab teacher incharge',
    ],
  },
  {
    id: 'school_bus_safety',
    shortLabel: 'Bus & Gate Safety',
    title: 'School Bus Morning Inspection & Gate Dispatch',
    description:
      'Complete daily tyre, brake, first-aid kit, CCTV, and GPS tracker verification for all campus buses.',
    scheduleType: 'everyday',
    totalHours: 2,
    postEndReminderMinutes: 5,
    autoReminderMinutes: 10,
    staffCategoryHint: 'non_teaching',
    steps: [
      'Inspect tyres, brakes, horn & emergency exit door',
      'Check first-aid box, fire extinguisher & GPS camera feed',
      'Confirm driver attendance & morning route clearance',
    ],
  },
  {
    id: 'campus_electrical',
    shortLabel: 'Electrical & Gen',
    title: 'Campus Electrical Panel & Generator Inspection',
    description:
      'Check main LT electrical room, classroom fans/lights, and run weekly diesel generator load test.',
    scheduleType: 'upcoming',
    totalHours: 8,
    postEndReminderMinutes: 15,
    autoReminderMinutes: 30,
    staffCategoryHint: 'non_teaching',
    steps: [
      'Inspect main distribution board voltage & phase indicators',
      'Check fuel level & run generator 15-minute no-load test',
      'Replace faulty lights/fans & sign campus electrical log',
    ],
  },
  {
    id: 'exam_hall_sync',
    shortLabel: 'Exam Hall Setup',
    title: 'Exam Hall Seating, Drinking Water & Bell Sync',
    description:
      'Arrange roll-number desk stickers, sync automated school bell schedule, and place RO drinking water cans in every corridor.',
    scheduleType: 'upcoming',
    totalHours: 5,
    postEndReminderMinutes: 10,
    autoReminderMinutes: 15,
    staffCategoryHint: 'teaching',
    steps: [
      'Arrange exam hall desks & paste student roll stickers',
      'Verify automatic bell timer & PA announcement mic',
      'Place filled RO drinking water cans at hall entrances',
    ],
  },
];

export const DOMAIN_PRESETS: Record<DomainPresetKey, DomainConfig> = {
  school: {
    key: 'school',
    label: 'School & Campus Works',
    labelTa: 'பள்ளி & வளாகப் பணிகள்',
    leadLabel: 'Campus Coordinator Lead',
    leadLabelTa: 'வளாகப் பொறுப்பாளர்',
    staffLabel: 'Teaching & Non-Teaching Staff',
    staffLabelTa: 'ஆசிரியர் & பணியாளர்',
    workCategories: ['Campus Utility', 'Classroom Ops', 'Lab Setup', 'Transport Safety', 'Exam Prep'],
    defaultSteps: [
      'Inspect school block equipment, safety switch & roster',
      'Execute assigned campus task & record readings',
      'Verify final cleanliness & update faculty/campus lead',
    ],
  },
  general: {
    key: 'general',
    label: 'Operations & Teams',
    labelTa: 'செயல்பாடுகள் மற்றும் குழுக்கள்',
    leadLabel: 'Next-Important Lead',
    leadLabelTa: 'முதன்மைப் பொறுப்பாளர்',
    staffLabel: 'Staff Member',
    staffLabelTa: 'பணியாளர்',
    workCategories: ['Installation', 'Inspection', 'Setup', 'Maintenance', 'Review'],
    defaultSteps: [
      'Prepare tools & inspect site',
      'Execute primary task step',
      'Verify & submit completion update',
    ],
  },
  construction: {
    key: 'construction',
    label: 'Construction & Site',
    labelTa: 'கட்டுமானம் மற்றும் தளம்',
    leadLabel: 'Site Lead',
    leadLabelTa: 'தளப் பொறுப்பாளர்',
    staffLabel: 'Site Crew',
    staffLabelTa: 'தளப் பணியாளர்',
    workCategories: ['Civil', 'Electrical', 'Plumbing', 'Safety Check', 'Finishing'],
    defaultSteps: [
      'Site safety & clearance check',
      'Execute structural work',
      'Final supervisor inspection',
    ],
  },
  event: {
    key: 'event',
    label: 'Event Operations',
    labelTa: 'நிகழ்வு மேலாண்மை',
    leadLabel: 'Stage Lead',
    leadLabelTa: 'மேடை பொறுப்பாளர்',
    staffLabel: 'Crew Member',
    staffLabelTa: 'நிகழ்வுப் பணியாளர்',
    workCategories: ['Stage Rigging', 'Sound & AV', 'Guest Desk', 'Signage'],
    defaultSteps: [
      'Unload & stage check',
      'Test live readiness',
      'Confirm handover & sign-off',
    ],
  },
  hospital: {
    key: 'hospital',
    label: 'Hospital & Clinical Ops',
    labelTa: 'மருத்துவமனை செயல்பாடு',
    leadLabel: 'Unit Lead',
    leadLabelTa: 'பிரிவு பொறுப்பாளர்',
    staffLabel: 'Support Staff',
    staffLabelTa: 'உதவிப் பணியாளர்',
    workCategories: ['Ward Prep', 'Sanitization', 'Equipment Check', 'Patient Transit'],
    defaultSteps: [
      'Checklist & hygiene verification',
      'Complete clinical support step',
      'Log unit readiness confirmation',
    ],
  },
  field_work: {
    key: 'field_work',
    label: 'Field Service & Delivery',
    labelTa: 'களப் பணி மற்றும் சேவை',
    leadLabel: 'Zone Lead',
    leadLabelTa: 'மண்டலப் பொறுப்பாளர்',
    staffLabel: 'Field Staff',
    staffLabelTa: 'களப் பணியாளர்',
    workCategories: ['Site Visit', 'Repair', 'Calibration', 'Customer Handover'],
    defaultSteps: [
      'Check-in at customer location',
      'Diagnose & complete service step',
      'Confirm final customer sign-off',
    ],
  },
};
