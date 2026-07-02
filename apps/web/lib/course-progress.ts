import {
  buildMasteredMapFromGuestProgress,
  buildCourseStats,
  buildLessonStats,
  defaultLessonAfterLargestCompleted,
  highestMasteredUnitForCourse,
} from "@englishconnectbuddy/core/course-progress";
import type {
  CourseProgressStat,
  LessonProgressStat,
} from "@englishconnectbuddy/core/course-progress";
import { loadGuestProgress } from "@/lib/spaced-repetition";

export {
  buildCourseStats,
  buildLessonStats,
  defaultLessonAfterLargestCompleted,
  highestMasteredUnitForCourse,
};
export type { CourseProgressStat, LessonProgressStat };

export function buildGuestMasteredMap() {
  return buildMasteredMapFromGuestProgress(loadGuestProgress());
}
