import { prisma } from "@/core/database/prisma";
import { generateMemberId } from "@/modules/members/members.helper";
import { calculateMembershipDateRange, parseAllowedDays } from "./members.helper";
import { getISTDateBounds } from "@/core/utils/dateUtils";

export interface CreateMemberInput {
  name: string;
  mobile: string;
  email?: string;
}

export interface CreateFamilyInput {
  mobile: string;
  members: { name: string; email?: string }[];
}

export interface UpdateMemberInput {
  name: string;
  mobile: string;
  email?: string;
}

export interface AssignPlanInput {
  memberIds?: string[];
  memberId?: string;
  mobile?: string;
  name?: string;
  email?: string;
  planId: string;
  startDate: string;
  endDate?: string;
  billNumber?: string;
  totalHours?: number;
  amountPaid?: number;
  turfId?: string;
  timeSlot?: string;
  allowedDays?: number[];
}

export interface UpdateMemberMembershipInput {
  startDate?: string;
  endDate?: string;
  status?: string;
  billNumber?: string | null;
  totalHours?: number | null;
  usedHours?: number;
  amountPaid?: number | null;
  turfId?: string;
  timeSlot?: string;
}

export async function createMemberCore(data: CreateMemberInput) {
  const id = await generateMemberId(data.mobile);
  return await prisma.member.create({
    data: {
      id,
      name: data.name,
      mobile: data.mobile,
      email: data.email || null,
    },
    include: {
      memberships: {
        include: {
          membershipPlan: {
            include: { sport: true },
          },
        },
      },
    },
  });
}

export async function createFamilyCore(data: CreateFamilyInput) {
  if (data.members.length === 0) {
    throw new Error("At least one member is required");
  }

  const createdMembers = [];
  for (const m of data.members) {
    const id = await generateMemberId(data.mobile);
    const member = await prisma.member.create({
      data: {
        id,
        name: m.name,
        mobile: data.mobile,
        email: m.email || null,
      },
    });
    createdMembers.push(member);
  }
  return createdMembers;
}

export async function updateMemberCore(id: string, data: UpdateMemberInput) {
  return await prisma.member.update({
    where: { id },
    data: {
      name: data.name,
      mobile: data.mobile,
      email: data.email || null,
    },
  });
}

export async function deleteMemberCore(id: string) {
  return await prisma.member.delete({ where: { id } });
}

export async function assignPlanCore(data: AssignPlanInput) {
  const plan = await prisma.membershipPlan.findUnique({ where: { id: data.planId } });
  if (!plan) throw new Error("Plan not found");

  const isHourly = plan.planType === "HOURLY";

  let targetMemberIds: string[] = [];

  if (data.memberIds && data.memberIds.length > 0) {
    targetMemberIds = data.memberIds;
  } else if (data.memberId) {
    targetMemberIds = [data.memberId];
  } else if (data.mobile) {
    const member = await prisma.member.findFirst({
      where: { mobile: data.mobile },
      orderBy: { joinDate: "asc" },
    });
    if (!member) {
      if (!data.name) throw new Error("Member not found. Name is required to create.");
      const id = await generateMemberId(data.mobile);
      const newMember = await prisma.member.create({
        data: { id, mobile: data.mobile, name: data.name, email: data.email || null },
      });
      targetMemberIds = [newMember.id];
    } else {
      targetMemberIds = [member.id];
    }
  }

  if (targetMemberIds.length === 0) throw new Error("Member(s) required");

  if (plan.isFamilyPlan && plan.familySize && targetMemberIds.length > plan.familySize) {
    throw new Error(
      `This Family Plan allows a maximum of ${plan.familySize} members. You selected ${targetMemberIds.length}.`
    );
  }

  let start: Date;
  let end: Date;
  if (data.endDate && data.endDate.trim().length > 0) {
    start = getISTDateBounds(data.startDate).start;
    end = getISTDateBounds(data.endDate).end;
    if (end.getTime() < start.getTime()) {
      throw new Error("End date must be on or after the start date.");
    }
  } else {
    const range = calculateMembershipDateRange(data.startDate, plan.durationInDays);
    start = range.start;
    end = range.end;
  }

  const resolvedTotalHours = isHourly
    ? Number(data.totalHours ?? plan.totalHours ?? 0)
    : null;

  if (isHourly && (!resolvedTotalHours || !Number.isFinite(resolvedTotalHours) || resolvedTotalHours < 1)) {
    throw new Error("Hourly memberships require at least 1 hour / check-in allowance.");
  }

  const resolvedAmountPaid =
    data.amountPaid !== undefined && Number.isFinite(Number(data.amountPaid))
      ? Math.max(0, Number(data.amountPaid))
      : plan.price;

  const billNumber = data.billNumber?.trim() || null;
  const allowedDaysFormatted = parseAllowedDays(data.allowedDays);

  const createdMemberships = [];

  for (const tMemberId of targetMemberIds) {
    const memberMembership = await prisma.$transaction(async (tx) => {
      const overlappingPlans = await tx.memberMembership.findMany({
        where: {
          memberId: tMemberId,
          membershipPlanId: data.planId,
          status: "ACTIVE",
          AND: [{ startDate: { lte: end } }, { endDate: { gte: start } }],
        },
      });

      const hasBlockingOverlap = overlappingPlans.some((existing) => {
        if (isHourly && existing.membershipType === "HOURLY" && existing.totalHours != null) {
          return existing.usedHours < existing.totalHours;
        }
        return true;
      });

      if (hasBlockingOverlap) {
        throw new Error(
          `Overlapping dates: Member with ID ${tMemberId} already has an active assignment for this plan during this period.`
        );
      }

      const created = await tx.memberMembership.create({
        data: {
          memberId: tMemberId,
          membershipPlanId: data.planId,
          startDate: start,
          endDate: end,
          status: "ACTIVE",
          billNumber,
          membershipType: isHourly ? "HOURLY" : "STANDARD",
          totalHours: isHourly ? Math.floor(resolvedTotalHours as number) : null,
          usedHours: 0,
          amountPaid: resolvedAmountPaid,
          turfId: data.turfId || null,
          timeSlot: data.timeSlot || null,
          allowedDays: allowedDaysFormatted,
        },
        include: { membershipPlan: true, member: true },
      });

      if (plan.rewardPointsOnPurchase > 0) {
        await tx.member.update({
          where: { id: tMemberId },
          data: { loyaltyPoints: { increment: plan.rewardPointsOnPurchase } },
        });
        await tx.loyaltyHistory.create({
          data: {
            memberId: tMemberId,
            points: plan.rewardPointsOnPurchase,
            type: "EARNED",
            source: "MEMBERSHIP",
            description: `Earned for purchasing membership: ${plan.name}`,
          },
        });
      }

      return created;
    });

    createdMemberships.push(memberMembership);
  }

  return { plan, createdMemberships };
}

export async function updateMemberMembershipCore(id: string, data: UpdateMemberMembershipInput) {
  const updateData: any = {};
  if (data.startDate) {
    updateData.startDate = getISTDateBounds(data.startDate).start;
  }
  if (data.endDate) {
    updateData.endDate = getISTDateBounds(data.endDate).end;
  }
  if (data.status) {
    updateData.status = data.status;
  }
  if (data.billNumber !== undefined) {
    updateData.billNumber = data.billNumber ? data.billNumber.trim() : null;
  }
  if (data.totalHours !== undefined) {
    updateData.totalHours = data.totalHours === null ? null : Math.max(1, Math.floor(Number(data.totalHours)));
  }
  if (data.usedHours !== undefined) {
    updateData.usedHours = Math.max(0, Math.floor(Number(data.usedHours)));
  }
  if (data.amountPaid !== undefined) {
    updateData.amountPaid = data.amountPaid === null ? null : Math.max(0, Number(data.amountPaid));
  }
  if (data.turfId !== undefined) {
    updateData.turfId = data.turfId || null;
  }
  if (data.timeSlot !== undefined) {
    updateData.timeSlot = data.timeSlot || null;
  }

  return await prisma.memberMembership.update({
    where: { id },
    data: updateData,
    include: { member: true, membershipPlan: true },
  });
}

export async function deleteMemberMembershipCore(id: string) {
  return await prisma.memberMembership.delete({
    where: { id },
  });
}

export async function resetWalletCore(id: string) {
  const member = await prisma.member.findUnique({ where: { id } });
  if (!member) throw new Error("Member not found");

  if (member.walletBalance === 0) return { member, previousBalance: 0 };

  const previousBalance = member.walletBalance;

  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.member.update({
      where: { id },
      data: { walletBalance: 0 },
    });

    await tx.walletTransaction.create({
      data: {
        memberId: id,
        amount: member.walletBalance,
        type: "DEBIT",
        description: "Wallet reset by admin",
      },
    });
    return updated;
  });

  return { member: result, previousBalance };
}
