/**
 * Calculates the lockout duration in seconds based on the number of failed attempts.
 */
export function lockoutDurationSeconds(failedAttempts: number): number {
  if (failedAttempts >= 6) return 1800;
  switch (failedAttempts) {
    case 2: return 5;
    case 3: return 15;
    case 4: return 60;
    case 5: return 300;
    default: return 0;
  }
}
