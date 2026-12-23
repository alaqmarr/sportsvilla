import { NextResponse } from 'next/server';
import { randomUUID } from 'crypto';
import { prisma } from '@/core/database/prisma';
import { authenticateClient } from '@/core/auth/auth-middleware';
import { jsonResponse, apiLog } from '@/core/logging/api-logger';
import { sendWhatsAppPlayerJoinedNotification } from '@/modules/whatsapp/player-joined.template';
import { logger } from '@/core/logging/logger';

export async function POST(request: Request, context: { params: Promise<{ id: string }> }) {
  apiLog(`[API] POST /api/client/v1/bookings/[id]/join called`);
  const authRes = await authenticateClient(request);
  if ('error' in authRes) return authRes.error;

  const { member } = authRes;
  const params = await context.params;
  const bookingId = params.id;

  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        participants: true,
        turf: true,
        sport: true,
      },
    });

    if (!booking) {
      return jsonResponse({ error: 'Game not found' }, { status: 404 });
    }

    if (booking.status === 'CANCELLED') {
      return jsonResponse({ error: 'This game has been cancelled.' }, { status: 400 });
    }

    if (booking.sport && booking.sport.allowInvitations === false) {
      return jsonResponse({ error: 'This sport does not allow invitations or additional players.' }, { status: 400 });
    }

    if (new Date(booking.startTime) < new Date()) {
      return jsonResponse({ error: 'Cannot join a game in the past.' }, { status: 400 });
    }

    const alreadyJoined = booking.participants.some((p) => p.memberId === member.id);
    if (alreadyJoined) {
      return jsonResponse({ error: 'You have already joined this game.' }, { status: 400 });
    }

    const maxPlayers = booking.inviteMaxCount || (booking.turf?.capacityPerSlot || 1) * 2;
    if (booking.participantCount >= maxPlayers) {
      return jsonResponse({ error: 'Game is full. Maximum player limit reached.' }, { status: 409 });
    }

    // Joining is free for invited players: host is responsible for full court booking fee
    await prisma.$transaction(async (tx) => {
      // Re-fetch booking inside tx to prevent race conditions
      const txBooking = await tx.booking.findUnique({
        where: { id: booking.id },
        select: { participantCount: true, inviteMaxCount: true, turf: { select: { capacityPerSlot: true } } }
      });
      if (!txBooking) throw new Error('Game not found');

      const txMaxPlayers = txBooking.inviteMaxCount || (txBooking.turf?.capacityPerSlot || 1) * 2;
      if (txBooking.participantCount >= txMaxPlayers) {
        throw new Error('Game is full. Maximum player limit reached.');
      }

      // Create confirmed participant
      await tx.bookingParticipant.create({
        data: {
          bookingId: booking.id,
          memberId: member.id,
          status: 'CONFIRMED',
        },
      });

      // Update booking count
      await tx.booking.update({
        where: { id: booking.id },
        data: {
          participantCount: {
            increment: 1,
          },
        },
      });

      // Create an Entry Ticket for the joined player so venue scanning works seamlessly
      await tx.ticket.create({
        data: {
          bookingId: booking.id,
          qrCode: `TICKET-${randomUUID()}`,
          guestName: member.name || 'Player',
          status: 'VALID',
        },
      });
    });

    const updatedBooking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: {
        turf: true,
        sport: true,
        member: { select: { id: true, name: true, mobile: true } },
        participants: {
          include: {
            member: { select: { id: true, name: true, mobile: true } },
          },
        },
      },
    });

    // Notify host via WhatsApp when someone joins their game
    if (updatedBooking && updatedBooking.member && updatedBooking.memberId !== member.id) {
      const hostPhone = updatedBooking.member.mobile || (updatedBooking.member as any).phone;
      if (hostPhone) {
        const hostName = updatedBooking.member.name || "Host";
        const playerName = member.name || "A Player";
        const sportName = updatedBooking.sport?.name || "Sports";
        const courtName = updatedBooking.turf?.name || "SportsVilla Court";
        const dateStr = new Date(updatedBooking.startTime).toLocaleDateString("en-IN", {
          day: "numeric",
          month: "short",
          hour: "2-digit",
          minute: "2-digit"
        });
        const spotsLeft = Math.max(0, (updatedBooking.inviteMaxCount || 4) - updatedBooking.participantCount);

        // Run non-blocking so API returns fast
        sendWhatsAppPlayerJoinedNotification(
          hostPhone,
          hostName,
          playerName,
          sportName,
          courtName,
          dateStr,
          spotsLeft
        ).catch(e => console.error("Failed to notify host via WhatsApp:", e));
      }
    }

    return jsonResponse({
      success: true,
      booking: updatedBooking,
    });
  } catch (error: any) {
    console.error(`[API ERROR] POST /api/client/v1/bookings/[id]/join ->`, error);
    return jsonResponse({ error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message }, { status: 500 });
  }
}

export async function DELETE(request: Request, context: { params: Promise<{ id: string }> }) {
  apiLog(`[API] DELETE /api/client/v1/bookings/[id]/join called`);
  const authRes = await authenticateClient(request);
  if ('error' in authRes) return authRes.error;

  const { member } = authRes;
  const params = await context.params;
  const bookingId = params.id;

  try {
    const booking = await prisma.booking.findUnique({
      where: { id: bookingId },
      include: { participants: true },
    });

    if (!booking) {
      return jsonResponse({ error: 'Game not found' }, { status: 404 });
    }

    const url = new URL(request.url);
    const targetMemberId = url.searchParams.get('targetMemberId');
    const memberToRemoveId = targetMemberId || member.id;

    if (targetMemberId) {
      const familyMembers = await prisma.member.findMany({
        where: { mobile: member.mobile },
        select: { id: true }
      });
      const familyIds = familyMembers.map(m => m.id);

      if (!familyIds.includes(booking.memberId)) {
        return jsonResponse({ error: 'Only the host can remove players.' }, { status: 403 });
      }
      if (targetMemberId === booking.memberId) {
        return jsonResponse({ error: 'Host cannot be removed from the game.' }, { status: 400 });
      }
    } else if (booking.memberId === member.id) {
      return jsonResponse({ error: 'Host cannot leave their own game. Please cancel the booking instead.' }, { status: 400 });
    }

    const participant = booking.participants.find((p) => p.memberId === memberToRemoveId);
    if (!participant) {
      return jsonResponse({ error: 'Player is not a participant in this game.' }, { status: 400 });
    }

    await prisma.$transaction(async (tx) => {
      await tx.bookingParticipant.deleteMany({
        where: {
          bookingId: booking.id,
          memberId: memberToRemoveId,
        },
      });

      await tx.booking.update({
        where: { id: booking.id },
        data: {
          participantCount: {
            decrement: 1,
          },
        },
      });

      const leavingMember = await tx.member.findUnique({
        where: { id: memberToRemoveId },
        select: { name: true },
      });
      if (leavingMember?.name) {
        const ticketToDelete = await tx.ticket.findFirst({
          where: {
            bookingId: booking.id,
            guestName: leavingMember.name,
            status: 'VALID',
            usedAt: null,
          },
        });
        if (ticketToDelete) {
          await tx.ticket.delete({ where: { id: ticketToDelete.id } });
        }
      }
    });

    return jsonResponse({
      success: true,
      message: 'Successfully left the game',
    });
  } catch (error: any) {
    console.error(`[API ERROR] DELETE /api/client/v1/bookings/[id]/join ->`, error);
    return jsonResponse({ error: process.env.NODE_ENV === 'production' ? 'Internal server error' : error.message }, { status: 500 });
  }
}
