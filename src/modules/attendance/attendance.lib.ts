import { prisma } from "@/core/database/prisma";
import { getISTDateBounds } from "@/core/utils/dateUtils";
import { calculateMembershipStats, validateAllowedDay } from "./attendance.helper";

export async function fetchMembersCore(identifier: string) {
  const isMobile = /^\d{10}$/.test(identifier);
  const whereClause = isMobile ? { mobile: identifier } : { id: identifier };

  const members = await prisma.member.findMany({
    where: whereClause,
    include: {
      memberships: {
        where: {
          status: "ACTIVE",
          endDate: { gte: new Date() },
        },
        include: {
          membershipPlan: {
            include: { sport: true },
          },
        },
      },
    },
  });

  if (members.length === 0) return null;

  return Promise.all(
    members.map(async (member) => {
      const enhancedMemberships = await Promise.all(
        member.memberships.map(async (m) => {
          let attendedCount = await prisma.attendance.count({
            where: {
              memberMembershipId: m.id,
            },
          });

          // Legacy fallback for attendances recorded before memberMembershipId existed
          if (attendedCount === 0 && m.membershipType !== "HOURLY") {
            attendedCount = await prisma.attendance.count({
              where: {
                memberId: member.id,
                membershipPlanId: m.membershipPlanId,
                memberMembershipId: null,
                date: {
                  gte: m.startDate,
                  lte: m.endDate,
                },
              },
            });
          }

          const stats = calculateMembershipStats(
            new Date(m.startDate),
            new Date(m.endDate),
            attendedCount,
            {
              membershipType: m.membershipType,
              totalHours: m.totalHours,
              usedHours: m.usedHours,
            }
          );

          return {
            ...m,
            stats,
          };
        })
      );

      return {
        ...member,
        memberships: enhancedMemberships,
      };
    })
  );
}

export interface MarkAttendanceInput {
  memberId: string;
  sportId: string;
  membershipPlanId: string;
  memberMembershipId?: string;
  notes?: string;
}

export async function markAttendanceCore(data: MarkAttendanceInput) {
  const { start: todayStart, end: todayEnd } = getISTDateBounds();
  const now = new Date();

  const plan = await prisma.membershipPlan.findUnique({ where: { id: data.membershipPlanId } });
  if (!plan) throw new Error("Plan not found");

  const memberMembership = data.memberMembershipId
    ? await prisma.memberMembership.findFirst({
        where: {
          id: data.memberMembershipId,
          memberId: data.memberId,
          status: "ACTIVE",
          startDate: { lte: now },
          endDate: { gte: now },
        },
      })
    : await prisma.memberMembership.findFirst({
        where: {
          memberId: data.memberId,
          membershipPlanId: data.membershipPlanId,
          status: "ACTIVE",
          startDate: { lte: now },
          endDate: { gte: now },
        },
      });

  if (!memberMembership) {
    throw new Error("Active membership not found for this member and plan.");
  }

  validateAllowedDay(memberMembership.allowedDays);

  const isHourlyInitial =
    memberMembership.membershipType === "HOURLY" || memberMembership.totalHours != null;

  const attendance = await prisma.$transaction(async (tx) => {
    const txMm = await tx.memberMembership.findUnique({
      where: { id: memberMembership.id },
    });

    if (!txMm || txMm.status !== "ACTIVE") {
      throw new Error("Active membership not found or already exhausted.");
    }

    let remainingHoursAfter: number | null = null;
    let totalHoursForMsg: number | null = null;

    if (isHourlyInitial || txMm.membershipType === "HOURLY" || txMm.totalHours != null) {
      const total = txMm.totalHours ?? 0;
      if (txMm.usedHours >= total) {
        throw new Error(`All ${total} hours on this membership have been used.`);
      }

      const nextUsed = txMm.usedHours + 1;
      remainingHoursAfter = Math.max(0, total - nextUsed);
      totalHoursForMsg = total;

      await tx.memberMembership.update({
        where: { id: txMm.id },
        data: {
          usedHours: { increment: 1 },
          ...(nextUsed >= total ? { status: "EXPIRED" } : {}),
        },
      });
    } else {
      const todayVisits = await tx.attendance.count({
        where: {
          memberId: data.memberId,
          membershipPlanId: data.membershipPlanId,
          date: {
            gte: todayStart,
            lte: todayEnd,
          },
        },
      });

      if (todayVisits >= plan.slotsPerDay) {
        throw new Error(`Limit reached! This plan allows ${plan.slotsPerDay} visit(s) per day.`);
      }
    }

    const att = await tx.attendance.create({
      data: {
        memberId: data.memberId,
        sportId: data.sportId,
        membershipPlanId: data.membershipPlanId,
        memberMembershipId: txMm.id,
        notes: data.notes || null,
        status: "PRESENT",
        date: now,
      },
      include: {
        member: true,
        sport: true,
        membershipPlan: true,
      },
    });

    if (plan.rewardPointsPerCheckin > 0) {
      await tx.member.update({
        where: { id: data.memberId },
        data: { loyaltyPoints: { increment: plan.rewardPointsPerCheckin } },
      });

      await tx.loyaltyHistory.create({
        data: {
          memberId: data.memberId,
          points: plan.rewardPointsPerCheckin,
          type: "EARNED",
          source: "CHECKIN",
          description: `Earned for membership attendance: ${plan.name}`,
        },
      });
    }

    return {
      ...att,
      remainingHours: remainingHoursAfter,
      totalHours: totalHoursForMsg,
    };
  });

  return attendance;
}
