
export enum WorkoutType {
  PUSH_UP = 'Push-up',
  SQUAT = 'Squat',
  PLANK = 'Plank',
  LUNGE = 'Lunge',
  BICEP_CURL = 'Bicep Curl',
  JUMPING_JACK = 'Jumping Jack',
  OVERHEAD_PRESS = 'Overhead Press',
  GLUTE_BRIDGE = 'Glute Bridge',
  CUSTOM = 'Custom Movement'
}

export enum FormQuality {
  PERFECT = 'Perfect',
  GOOD = 'Good',
  ACCEPTABLE = 'Acceptable',
  POOR = 'Poor'
}

export interface RepData {
  repNumber: number;
  quality: number; // 0-100
  qualityLabel: FormQuality;
  duration: number; // seconds
  timestamp: number;
  feedback: string[];
}

export interface WorkoutSession {
  id: string;
  type: WorkoutType | string;
  customName?: string;
  startTime: number;
  endTime?: number;
  reps: RepData[];
  totalReps: number;
  averageQuality: number;
}

export interface UserStats {
  dailyGoal: number;
  totalRepsToday: number;
  streak: number;
  lastWorkoutDate: string | null;
  history: WorkoutSession[];
}
