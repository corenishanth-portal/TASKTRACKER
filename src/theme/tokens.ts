/**
 * Central Design-Token Theme Configuration.
 * Modify tokens here to customize colors, typography, radii, and chart palettes
 * across the entire TaskTrack application.
 */
export const themeTokens = {
  brand: {
    name: 'TaskTrack',
    primary: '#EA580C', // Ember Blaze Orange
    primaryHover: '#C2410C',
    primarySoft: 'rgba(234, 88, 12, 0.12)',
    secondary: '#D97706', // Molten Amber
    priorityGlow: 'rgba(249, 115, 22, 0.35)',
  },
  semantic: {
    success: '#16A34A',
    warning: '#D97706',
    danger: '#DC2626',
    info: '#0284C7',
    muted: '#64748B',
  },
  typography: {
    display: "'Plus Jakarta Sans', 'Noto Sans Tamil', sans-serif",
    body: "'Manrope', 'Noto Sans Tamil', sans-serif",
    mono: "'JetBrains Mono', monospace",
  },
  radii: {
    card: '16px',
    control: '10px',
    modal: '20px',
  },
  charts: {
    pending: '#D97706',
    ongoing: '#EA580C',
    completed: '#16A34A',
    problem: '#DC2626',
    lead: '#F59E0B',
    palette: ['#EA580C', '#D97706', '#16A34A', '#DC2626', '#0284C7', '#F97316'],
  },
  motion: {
    springSnappy: { type: 'spring' as const, stiffness: 420, damping: 32 },
    springGentle: { type: 'spring' as const, stiffness: 260, damping: 26 },
    easeOutExpo: [0.16, 1, 0.3, 1] as const,
  },
} as const;
