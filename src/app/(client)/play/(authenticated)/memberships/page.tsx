import { prisma } from '@/core/database/prisma';
import { requireServerMember } from '@/core/auth/serverAuth';
import { Calendar, CheckCircle2, XCircle, Activity, CreditCard, Clock } from 'lucide-react';

export default async function MembershipsPage() {
  const member = await requireServerMember();

  // Fetch Member Profile with Memberships and Attendance
  const profile = await prisma.member.findUnique({
    where: { id: member.id },
    include: {
      memberships: {
        where: { status: 'ACTIVE' },
        include: {
          membershipPlan: {
            include: { sport: true }
          }
        },
        orderBy: { endDate: 'asc' }
      },
      attendances: {
        orderBy: { date: 'desc' },
        take: 10,
        include: {
          membershipPlan: true,
          sport: true
        }
      }
    }
  }) as any;

  const memberships = profile?.memberships.map((m: any) => ({
    title: m.membershipPlan?.name || 'Membership',
    sport: m.membershipPlan?.sport?.name || 'General',
    isHourly: m.membershipType === 'HOURLY' || m.totalHours != null,
    billNumber: m.billNumber || null,
    daysRemaining: m.endDate ? Math.max(0, Math.ceil((new Date(m.endDate).getTime() - new Date().getTime()) / (1000 * 3600 * 24))) : 0,
    usedSessions: m.usedHours || 0,
    totalSessions: m.totalHours ?? null,
    expiresAt: m.endDate
  })) || [];

  const attendance = profile?.attendances.map((a: any) => ({
    date: a.date,
    sessionName: a.membershipPlan?.name || a.sport?.name || 'Training Session',
    status: a.status
  })) || [];

  return (
    <div className="min-h-screen bg-[var(--play-bg)] text-[var(--play-text)] p-4 sm:p-6 pb-24">
      <h1 className="text-2xl font-bold font-outfit mb-6 flex items-center gap-2">
        <CreditCard className="w-6 h-6 text-[var(--play-brand)]" />
        My Memberships
      </h1>

      {/* Active Passes */}
      <section className="mb-10">
        <h2 className="text-lg font-bold font-outfit mb-4">Active Passes</h2>
        <div className="space-y-4">
          {memberships.length > 0 ? memberships.map((pass: any, idx: number) => {
            const usagePercent = pass.totalSessions ? Math.min(100, (pass.usedSessions / pass.totalSessions) * 100) : 0;
            
            return (
              <div key={idx} className="relative bg-[var(--play-surface)] p-5 rounded-[var(--play-radius-lg)] border border-[var(--play-border)] shadow-sm overflow-hidden">
                {/* Watermark */}
                <div className="absolute -right-4 -bottom-4 opacity-5 text-[var(--play-brand)] pointer-events-none">
                  <Activity className="w-32 h-32" />
                </div>
                
                <div className="relative z-10">
                  <div className="flex justify-between items-start mb-4">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h3 className="font-bold text-lg font-outfit">{pass.title}</h3>
                        {pass.isHourly && (
                          <span className="text-[11px] font-semibold px-2 py-0.5 rounded-full bg-amber-500/15 text-amber-600 border border-amber-500/30">
                            Hourly
                          </span>
                        )}
                      </div>
                      <p className="text-sm text-[var(--play-text-muted)]">
                        {pass.sport}{pass.billNumber ? ` · Bill #${pass.billNumber}` : ''}
                      </p>
                    </div>
                    <div className="bg-[var(--play-brand-light)] text-[var(--play-brand-dark)] px-3 py-1 rounded-[var(--play-radius-pill)] text-sm font-semibold flex items-center gap-1 border border-[var(--play-brand)]/20">
                      <Clock className="w-4 h-4" />
                      {pass.daysRemaining} days left
                    </div>
                  </div>

                  <div className="mb-2 flex justify-between text-sm">
                    <span className="text-[var(--play-text-muted)] font-medium">
                      {pass.isHourly ? 'Hours Used' : 'Sessions Used'}
                    </span>
                    <span className="font-semibold">
                      {pass.totalSessions ? `${pass.usedSessions} / ${pass.totalSessions}` : 'Unlimited'}
                    </span>
                  </div>
                  
                  {pass.totalSessions > 0 && (
                    <div className="w-full bg-[var(--play-bg)] rounded-full h-2.5 border border-[var(--play-border)] overflow-hidden">
                      <div 
                        className={`h-2.5 rounded-full ${usagePercent >= 90 ? 'bg-red-500' : 'bg-[var(--play-brand)]'}`} 
                        style={{ width: `${usagePercent}%` }}
                      ></div>
                    </div>
                  )}
                  {pass.expiresAt && (
                    <p className="text-xs text-[var(--play-text-muted)] mt-4">
                      Expires on {new Date(pass.expiresAt).toLocaleDateString()}
                    </p>
                  )}
                </div>
              </div>
            );
          }) : (
            <div className="text-center py-8 text-[var(--play-text-muted)] bg-[var(--play-surface)] rounded-[var(--play-radius-lg)] border border-[var(--play-border)]">
              No active passes found.
            </div>
          )}
        </div>
      </section>

      {/* Attendance Log */}
      <section>
        <h2 className="text-lg font-bold font-outfit mb-4 flex items-center gap-2">
          <Calendar className="w-5 h-5" />
          Recent Attendance
        </h2>
        <div className="bg-[var(--play-surface)] rounded-[var(--play-radius-lg)] border border-[var(--play-border)] shadow-sm overflow-hidden">
          {attendance.length > 0 ? (
            <div className="divide-y divide-[var(--play-border)]">
              {attendance.map((record: any, idx: number) => (
                <div key={idx} className="flex items-center justify-between p-4">
                  <div>
                    <p className="font-medium text-sm">{new Date(record.date).toLocaleDateString(undefined, { weekday: 'short', month: 'short', day: 'numeric' })}</p>
                    <p className="text-xs text-[var(--play-text-muted)]">{record.sessionName}</p>
                  </div>
                  <div className="flex items-center gap-2">
                    {record.status === 'PRESENT' ? (
                      <span className="flex items-center gap-1 text-sm font-medium text-[var(--play-brand-dark)] bg-[var(--play-brand-light)] px-2 py-1 rounded-md">
                        <CheckCircle2 className="w-4 h-4" /> Present
                      </span>
                    ) : record.status === 'ABSENT' ? (
                      <span className="flex items-center gap-1 text-sm font-medium text-red-600 bg-red-100 px-2 py-1 rounded-md">
                        <XCircle className="w-4 h-4" /> Absent
                      </span>
                    ) : (
                      <span className="flex items-center gap-1 text-sm font-medium text-[var(--play-text-muted)] bg-[var(--play-surface-alt)] px-2 py-1 rounded-md">
                        <Clock className="w-4 h-4" /> {record.status}
                      </span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div className="text-center py-8 text-[var(--play-text-muted)]">
              No attendance records found.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
