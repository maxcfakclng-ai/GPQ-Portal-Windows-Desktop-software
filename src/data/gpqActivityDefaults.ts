import { GpqSampleTypeCategory, GpqTestCategory } from '../types/erp';

export function createInitialGpqSampleTypes(): GpqSampleTypeCategory[] {
  const now = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'st-fit',
      name: 'Fit Sample',
      displayOrder: 1,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'st-pp',
      name: 'PP Sample',
      displayOrder: 2,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'st-size-set',
      name: 'Size Set Sample',
      displayOrder: 3,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'st-top',
      name: 'TOP Sample',
      displayOrder: 4,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'st-shipment',
      name: 'Shipment Sample',
      displayOrder: 5,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

export function createInitialGpqTestCategories(): GpqTestCategory[] {
  const now = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'tc-wash',
      name: 'Wash Test',
      displayOrder: 1,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tc-shrinkage',
      name: 'Shrinkage Test',
      displayOrder: 2,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tc-colorfastness',
      name: 'Color Fastness',
      displayOrder: 3,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tc-pull',
      name: 'Button / Snap Pull Test',
      displayOrder: 4,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
    {
      id: 'tc-seam',
      name: 'Seam Strength Test',
      displayOrder: 5,
      active: true,
      createdAt: now,
      updatedAt: now,
    },
  ];
}

import type {
  MonthlyRecognitionRule,
  MonthlyScoringConfig,
} from '../types/erp';

export function createInitialMonthlyScoringConfig(): MonthlyScoringConfig {
  const now = '2026-01-01T00:00:00.000Z';
  return {
    id: 'monthly-scoring-default',
    approved: false, // Must NEVER auto-activate without Admin configuration & approval
    version: 1,
    enableAdminRanking: false,
    updatedAt: now,
    criteria: [
      {
        id: 'crit-productivity',
        key: 'productivity',
        label: 'Productivity & Activity Throughput',
        description:
          'Measures completed inspection sessions, PP meetings, and daily checking output relative to monthly benchmark.',
        calculationMethod:
          'min(100, ((GPQ Inline + Pre-Final + Final + PP Meetings + Sample Checks + Test Checks) / Monthly Target) × 100)',
        weight: 30,
        active: true,
        monthlyTarget: 25,
      },
      {
        id: 'crit-quality',
        key: 'inspection_quality',
        label: 'Inspection Pass Quality',
        description:
          'Weighted pass rate across GPQ Inline sessions, Pre-Final, and Final inspection attempts conducted by the member.',
        calculationMethod:
          '(Passed Inspections / Total Conducted Inspections) × 100 (excluded without penalty if 0 inspections conducted)',
        weight: 30,
        active: true,
      },
      {
        id: 'crit-attendance',
        key: 'attendance',
        label: 'Attendance & Discipline',
        description:
          'Monthly attendance consistency based on configured working-day calendar (Official Outside Work counts as present).',
        calculationMethod:
          '(Present + Official Outside Work Days) / Effective Working Days × 100 (excluded without penalty if calendar unconfigured)',
        weight: 20,
        active: true,
      },
      {
        id: 'crit-workload',
        key: 'assigned_workload',
        label: 'Assigned Order & Buyer Coverage',
        description:
          'Distinct orders and assigned buyers actively worked on during the reporting month.',
        calculationMethod:
          'min(100, (Distinct Orders Worked On / max(1, Assigned Active Orders)) × 100) (excluded without penalty if 0 assigned orders)',
        weight: 10,
        active: true,
        monthlyTarget: 4,
      },
      {
        id: 'crit-pp',
        key: 'pp_meeting_contribution',
        label: 'PP Meeting Contribution',
        description:
          'Pre-production meeting participation and sign-off leadership during the month.',
        calculationMethod:
          'min(100, (PP Meetings Conducted / Monthly Target) × 100)',
        weight: 10,
        active: true,
        monthlyTarget: 4,
      },
      {
        id: 'crit-awareness',
        key: 'awareness_and_testing',
        label: 'Awareness & Lab Testing Volume',
        description:
          'Optional supplementary quality awareness posts and lab/test garment verification output.',
        calculationMethod:
          'min(100, ((Awareness Posts + Test Garment Checks) / Monthly Target) × 100)',
        weight: 0,
        active: false,
        monthlyTarget: 10,
      },
    ],
    gradeBands: [
      { id: 'band-outstanding', label: 'Outstanding', minScore: 90, tone: 'gold' },
      { id: 'band-exceeds', label: 'Exceeds Expectations', minScore: 80, tone: 'green' },
      { id: 'band-meets', label: 'Meets Expectations', minScore: 70, tone: 'sky' },
      { id: 'band-developing', label: 'Developing', minScore: 55, tone: 'amber' },
      { id: 'band-support', label: 'Needs Support', minScore: 0, tone: 'red' },
    ],
  };
}

export function createInitialMonthlyRecognitionRules(): MonthlyRecognitionRule[] {
  const now = '2026-01-01T00:00:00.000Z';
  return [
    {
      id: 'rec-consistent-performer',
      label: 'Consistent Performer',
      active: false, // Disabled until Admin explicitly configures & activates
      metricKey: 'total_sessions',
      operator: '>=',
      threshold: 20,
      description: 'Total completed monthly inspection & quality sessions meet or exceed target.',
      updatedAt: now,
    },
    {
      id: 'rec-quality-focus',
      label: 'Quality Focus',
      active: false,
      metricKey: 'inline_pass_rate',
      operator: '>=',
      threshold: 92,
      description: 'GPQ Inline inspection pass rate meets or exceeds benchmark.',
      updatedAt: now,
    },
    {
      id: 'rec-productivity',
      label: 'Productivity Achievement',
      active: false,
      metricKey: 'total_sessions',
      operator: '>=',
      threshold: 30,
      description: 'High total monthly inspection and verification output.',
      updatedAt: now,
    },
    {
      id: 'rec-best-improvement',
      label: 'Best Improvement',
      active: false,
      metricKey: 'month_over_month_delta',
      operator: '>=',
      threshold: 15,
      description: 'Positive month-over-month activity growth percentage.',
      updatedAt: now,
    },
    {
      id: 'rec-strong-inspection',
      label: 'Strong Inspection Contribution',
      active: false,
      metricKey: 'prefinal_final_pass_rate',
      operator: '>=',
      threshold: 90,
      description: 'Pre-Final & Final inspection pass rate meets benchmark.',
      updatedAt: now,
    },
    {
      id: 'rec-pp-meeting',
      label: 'PP Meeting Contribution',
      active: false,
      metricKey: 'pp_meetings',
      operator: '>=',
      threshold: 4,
      description: 'Strong PP Meeting facilitation count during the reporting month.',
      updatedAt: now,
    },
    {
      id: 'rec-attendance',
      label: 'Attendance Consistency',
      active: false,
      metricKey: 'attendance_pct',
      operator: '>=',
      threshold: 95,
      description: 'High attendance consistency against configured working-day calendar.',
      updatedAt: now,
    },
  ];
}

