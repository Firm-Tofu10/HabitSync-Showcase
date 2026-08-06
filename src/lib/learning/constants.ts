export const LEARNING_METRIC_NAMES = {
  STUDY_TIME: 'Study Time (minutes)',
  LESSONS: 'Lessons Completed',
  PROJECTS: 'Projects Completed',
  QUIZ: 'Quiz Score',
  RETENTION: 'Retention Score',
} as const

export const LEARNING_LOG_SOURCE = 'learning'

export const DEFAULT_WEEKLY_STUDY_GOAL_MINUTES = 300

export const LEARNING_TOPIC_CATEGORIES = [
  { id: 'programming', label: 'Programming' },
  { id: 'cybersecurity', label: 'Cybersecurity' },
  { id: 'databases', label: 'Databases' },
  { id: 'algorithms', label: 'Algorithms' },
  { id: 'web_development', label: 'Web Development' },
  { id: 'projects', label: 'Projects' },
] as const
