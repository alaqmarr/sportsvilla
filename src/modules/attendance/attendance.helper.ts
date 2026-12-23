export interface MembershipStatsOptions {
  membershipType?: string;
  totalHours?: number | null;
  usedHours?: number;
}

export function calculateMembershipStats(
  startDate: Date,
  endDate: Date,
  attendedCount: number,
  options?: MembershipStatsOptions
) {
  const now = new Date();
  const end = new Date(endDate);
  const start = new Date(startDate);

  const msLeft = end.getTime() - now.getTime();
  const daysLeft = Math.max(0, Math.ceil(msLeft / (1000 * 60 * 60 * 24)));

  const isHourly = options?.membershipType === "HOURLY" || options?.totalHours != null;
  if (isHourly) {
    const totalHours = Math.max(0, Number(options?.totalHours ?? 0));
    const usedHours = Math.max(0, Number(options?.usedHours ?? attendedCount));
    const remainingHours = Math.max(0, totalHours - usedHours);
    return {
      isHourly: true,
      totalHours,
      usedHours,
      remainingHours,
      attended: usedHours,
      missed: 0,
      daysLeft,
    };
  }

  const msElapsed = now.getTime() - start.getTime();
  const daysElapsed = Math.max(0, Math.floor(msElapsed / (1000 * 60 * 60 * 24)));
  const missedCount = Math.max(0, daysElapsed - attendedCount);

  return {
    isHourly: false,
    totalHours: null as number | null,
    usedHours: 0,
    remainingHours: null as number | null,
    attended: attendedCount,
    missed: missedCount,
    daysLeft,
  };
}

export function validateAllowedDay(allowedDaysStr?: string | null): void {
  if (!allowedDaysStr) return;

  const todayDay = new Date().getDay(); // 0 = Sun, 1 = Mon...
  const allowedDaysArray = allowedDaysStr.split(",").map(Number);
  if (!allowedDaysArray.includes(todayDay)) {
    const daysMap = [
      "Sunday",
      "Monday",
      "Tuesday",
      "Wednesday",
      "Thursday",
      "Friday",
      "Saturday",
    ];
    throw new Error(`Membership is not valid on ${daysMap[todayDay]}.`);
  }
}
