"use client";
import { formatIST, todayIST } from "@/core/utils/dateUtils";
import { useState, useRef, useMemo, useEffect } from "react";
import { useSearchParams, useRouter } from "next/navigation";
import { createMember, updateMember, deleteMember, assignPlan, createFamily, updateMemberMembership, deleteMemberMembership, resetWallet } from "@/modules/members/members.action";
import { createPlan } from "@/modules/plans/plans.action";
import { useAlert } from "@/components/AlertProvider";
import { motion, AnimatePresence } from "framer-motion";

import html2canvas from "html2canvas";
import jsPDF from "jspdf";
import QRCodeLib from "qrcode";
import { FiTrash2, FiEdit2, FiPlus, FiX, FiDownload, FiImage, FiMessageCircle, FiUserCheck, FiUsers, FiFileText, FiRefreshCcw } from "react-icons/fi";
import { PageHeader, Button, Badge, Card, EmptyState, Avatar, TableSkeleton, Modal } from "@/components/admin/ui";
import { rawAdminTokens } from "@/core/tokens/admin.tokens";

export default function MembersClient({ initialMembers, plans, turfs = [], sports = [] }: { initialMembers: any[], plans: any[], turfs?: any[], sports?: any[] }) {
  const { showAlert, showConfirm } = useAlert();
  const searchParams = useSearchParams();
  const router = useRouter();
  const [members, setMembers] = useState(initialMembers);
  const [planList, setPlanList] = useState(plans);

  useEffect(() => {
    setMembers(initialMembers);
  }, [initialMembers]);

  useEffect(() => {
    setPlanList(plans);
  }, [plans]);
  const [searchQuery, setSearchQuery] = useState("");
  
  const [activeTab, setActiveTab] = useState<'MEMBERS'|'FAMILIES'>('MEMBERS');
  const [page, setPage] = useState(1);
  const itemsPerPage = 20;

  const [isMounted, setIsMounted] = useState(false);
  useEffect(() => { setIsMounted(true); }, []);

  const filteredMembers = useMemo(() => {
    if (!searchQuery) return members;
    const lowerQuery = searchQuery.toLowerCase();
    return members.filter(m => 
      m.name.toLowerCase().includes(lowerQuery) || 
      m.mobile.includes(lowerQuery) ||
      m.id.toLowerCase().includes(lowerQuery) ||
      (m.memberships || []).some((mem: any) =>
        String(mem.billNumber || "").toLowerCase().includes(lowerQuery)
      )
    );
  }, [members, searchQuery]);

  const [showMemberModal, setShowMemberModal] = useState(false);
  const [showFamilyModal, setShowFamilyModal] = useState(false);
  const [showPlanModal, setShowPlanModal] = useState(false);
  const [showIdCardModal, setShowIdCardModal] = useState(false);
  const [idCardData, setIdCardData] = useState<any>(null);
  
  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("");
  const [mobile, setMobile] = useState("");
  const [email, setEmail] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const addMobile = searchParams.get("addMobile");
    if (addMobile) {
      setMobile(addMobile);
      setShowMemberModal(true);
    }
  }, [searchParams]);

  // Family State
  const [familyMobile, setFamilyMobile] = useState("");
  const [familyMembers, setFamilyMembers] = useState([{ name: "", email: "" }]);

  // Assign Plan State
  const [assignMode, setAssignMode] = useState<'STANDARD' | 'HOURLY'>('STANDARD');
  const [assignMobile, setAssignMobile] = useState("");
  const [assignName, setAssignName] = useState("");
  const [assignEmail, setAssignEmail] = useState("");
  const [assignMemberIds, setAssignMemberIds] = useState<string[]>([]);
  const [assignPlanId, setAssignPlanId] = useState("");
  const [assignBillNumber, setAssignBillNumber] = useState("");
  const [startDate, setStartDate] = useState(todayIST());
  const [assignEndDate, setAssignEndDate] = useState(todayIST());
  const [assignTotalHours, setAssignTotalHours] = useState<number>(15);
  const [assignAmountPaid, setAssignAmountPaid] = useState<number>(0);
  const [assignTurfId, setAssignTurfId] = useState("");
  const [assignStartTime, setAssignStartTime] = useState("");
  const [assignEndTime, setAssignEndTime] = useState("");
  const [assignAllowedDays, setAssignAllowedDays] = useState<number[]>([0,1,2,3,4,5,6]); // 0=Sun, 1=Mon...
  const [assignLoading, setAssignLoading] = useState(false);

  // Inline Hourly Package Creator State
  const [showInlineHourlyCreator, setShowInlineHourlyCreator] = useState(false);
  const [inlineHourlyName, setInlineHourlyName] = useState("");
  const [inlineHourlySportId, setInlineHourlySportId] = useState(sports[0]?.id || "");
  const [inlineHourlyHours, setInlineHourlyHours] = useState<number>(15);
  const [inlineHourlyDuration, setInlineHourlyDuration] = useState<number>(30);
  const [inlineHourlyPrice, setInlineHourlyPrice] = useState<number>(0);
  const [inlineHourlyCreating, setInlineHourlyCreating] = useState(false);

  // Edit Membership State
  const [showEditMembershipModal, setShowEditMembershipModal] = useState(false);
  const [editingMembership, setEditingMembership] = useState<any>(null);
  const [editMembershipStart, setEditMembershipStart] = useState("");
  const [editMembershipEnd, setEditMembershipEnd] = useState("");
  const [editMembershipStatus, setEditMembershipStatus] = useState("ACTIVE");
  const [editMembershipBillNumber, setEditMembershipBillNumber] = useState("");
  const [editMembershipTotalHours, setEditMembershipTotalHours] = useState<number>(15);
  const [editMembershipUsedHours, setEditMembershipUsedHours] = useState<number>(0);
  const [editMembershipAmountPaid, setEditMembershipAmountPaid] = useState<number>(0);
  const [editMembershipTurfId, setEditMembershipTurfId] = useState("");
  const [editMembershipStartTime, setEditMembershipStartTime] = useState("");
  const [editMembershipEndTime, setEditMembershipEndTime] = useState("");
  const [membershipLoading, setMembershipLoading] = useState(false);

  // Derived state for assignment
  const existingAssignMembers = members.filter(m => m.mobile === assignMobile);
  const [generatingIdCard, setGeneratingIdCard] = useState(false);
  const idCardRef = useRef<HTMLDivElement>(null);

  const timeOptions = useMemo(() => {
    const times = [];
    for (let i = 5; i <= 23; i++) {
      for (const min of ['00', '30']) {
        const hour = i % 12 || 12;
        const ampm = i < 12 ? 'AM' : 'PM';
        times.push(`${hour.toString().padStart(2, '0')}:${min} ${ampm}`);
      }
    }
    return times;
  }, []);
  const [qrCodeData, setQrCodeData] = useState("");

  const selectedAssignPlan = useMemo(() => planList.find((p) => p.id === assignPlanId), [assignPlanId, planList]);
  const filteredAssignPlans = useMemo(
    () => planList.filter((p) => (p.planType || 'STANDARD') === assignMode),
    [planList, assignMode]
  );

  const computeEndDateStr = (startStr: string, days: number) => {
    const base = new Date(`${startStr}T00:00:00`);
    if (Number.isNaN(base.getTime())) return startStr;
    base.setDate(base.getDate() + Math.max(0, days - 1));
    const y = base.getFullYear();
    const m = String(base.getMonth() + 1).padStart(2, '0');
    const d = String(base.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  };

  const families = useMemo(() => {
    const map = new Map<string, any[]>();
    filteredMembers.forEach(m => {
      if (!map.has(m.mobile)) map.set(m.mobile, []);
      map.get(m.mobile)?.push(m);
    });
    return Array.from(map.entries()).map(([mobile, mems]) => ({ mobile, members: mems }));
  }, [filteredMembers]);

  const handleExportCSV = () => {
    let csv = "Name,Mobile,Email,Joined Date\n";
    members.forEach(m => {
      csv += `"${m.name}","${m.mobile}","${m.email || ''}","${formatIST(m.createdAt, 'MMM d, yyyy')}"\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sportsvilla_members_${new Date().toISOString().split('T')[0]}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  async function handleResetWallet(id: string) {
    showConfirm(
      "Confirm Reset",
      "Are you sure you want to reset this user's wallet balance to ₹0?",
      async () => {
        try {
          await resetWallet(id);
          showAlert("Success", "Wallet balance reset to 0.", "success");
          const updatedMembers = members.map(m => m.id === id ? { ...m, walletBalance: 0 } : m);
          setMembers(updatedMembers);
        } catch (e: any) {
          showAlert("Error", e.message, "error");
        }
      },
      undefined,
      "Reset",
      "Cancel",
      "error"
    );
  }

  function openCreateModal() {
    setEditingId(""); setName(""); setMobile(""); setEmail("");
    setShowMemberModal(true);
  }

  function openEditModal(member: any) {
    setEditingId(member.id); setName(member.name); setMobile(member.mobile); setEmail(member.email || "");
    setShowMemberModal(true);
  }

  function openFamilyModal() {
    setFamilyMobile(""); setFamilyMembers([{name: "", email: ""}]);
    setShowFamilyModal(true);
  }

  function openAssignModal() {
    setAssignMode('STANDARD');
    setAssignMobile("");
    setAssignName("");
    setAssignEmail("");
    setAssignPlanId("");
    setAssignMemberIds([]);
    setAssignBillNumber("");
    const today = todayIST();
    setStartDate(today);
    setAssignEndDate(computeEndDateStr(today, 30));
    setAssignTotalHours(15);
    setAssignAmountPaid(0);
    setAssignTurfId("");
    setAssignStartTime("");
    setAssignEndTime("");
    setAssignAllowedDays([0,1,2,3,4,5,6]);
    setShowInlineHourlyCreator(false);
    setInlineHourlyName("");
    setInlineHourlySportId(sports[0]?.id || "");
    setInlineHourlyHours(15);
    setInlineHourlyDuration(30);
    setInlineHourlyPrice(0);
    setShowPlanModal(true);
  }

  async function handleCreateInlineHourlyPlan() {
    const trimmedName = inlineHourlyName.trim();
    const targetSportId = inlineHourlySportId || sports[0]?.id || "";
    const hoursNum = Math.max(1, Number(inlineHourlyHours) || 0);
    const durationNum = Math.max(1, Number(inlineHourlyDuration) || 0);
    const priceNum = Math.max(0, Number(inlineHourlyPrice) || 0);

    if (!trimmedName) {
      showAlert("Package Name Required", "Enter a name for the new hourly package.", "error");
      return;
    }
    if (!targetSportId) {
      showAlert("Sport Required", "Select a sport for this hourly package.", "error");
      return;
    }

    setInlineHourlyCreating(true);
    try {
      const created = await createPlan({
        name: trimmedName,
        sportId: targetSportId,
        planType: "HOURLY",
        totalHours: hoursNum,
        durationInDays: durationNum,
        price: priceNum,
        slotsPerDay: hoursNum,
        isFamilyPlan: false,
        familySize: null,
        rewardPointsOnPurchase: 0,
        rewardPointsPerCheckin: 0,
      });
      setPlanList((prev) => [...prev, created].sort((a, b) => a.name.localeCompare(b.name)));
      setAssignPlanId(created.id);
      setAssignMemberIds([]);
      setAssignTotalHours(created.totalHours || hoursNum);
      setAssignAmountPaid(created.price ?? priceNum);
      setAssignEndDate(computeEndDateStr(startDate, created.durationInDays || durationNum));
      setShowInlineHourlyCreator(false);
      setInlineHourlyName("");
      showAlert("Hourly Package Created", `"${created.name}" has been created and selected.`, "success");
      router.refresh();
    } catch (err: any) {
      showAlert("Creation Failed", err?.message || "Could not create hourly package.", "error");
    } finally {
      setInlineHourlyCreating(false);
    }
  }

  async function handleMemberSubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    try {
      if (editingId) {
        await updateMember(editingId, { name, mobile, email });
        showAlert("Update Successful", "The member's profile has been updated in the database.", "success");
      } else {
        await createMember({ name, mobile, email });
        showAlert("Registration Complete", `${name} has been successfully registered to Sportsvilla!`, "success");
      }
      setShowMemberModal(false); router.refresh();
    } catch (err) {
      showAlert("Registration Failed", "We couldn't save the member details. Please check the information and try again.", "error");
    }
    setLoading(false);
  }

  async function handleFamilySubmit(e: React.FormEvent) {
    e.preventDefault(); setLoading(true);
    try {
      await createFamily({ mobile: familyMobile, members: familyMembers.filter(m => m.name.trim() !== "") });
      showAlert("Family Created", "The family account has been successfully set up!", "success");
      setShowFamilyModal(false); router.refresh();
    } catch (err: any) {
      showAlert("Creation Failed", err.message || "Could not create family.", "error");
    }
    setLoading(false);
  }

  async function handleDelete(id: string) {
    showConfirm(
      "Confirm Deletion",
      "Delete this member?",
      async () => {
        try {
          await deleteMember(id);
          setMembers(members.filter(m => m.id !== id));
          showAlert("Member Deleted", "The member has been permanently removed from the system.", "success");
        } catch(err) {
          showAlert("Deletion Blocked", "Cannot delete this member because they have active or past memberships tied to their account.", "error");
        }
      },
      undefined,
      "Delete",
      "Cancel",
      "error"
    );
  }

  async function handleAssignPlan(e: React.FormEvent) {
    e.preventDefault();
    if (!assignMobile || !assignPlanId) return showAlert("Missing Information", "Please provide both a mobile number and select a plan to continue.", "error");
    
    if (existingAssignMembers.length > 0 && assignMemberIds.length === 0) {
      return showAlert("Select Member", "Multiple family members found on this number. Please select at least one member to assign the plan to.", "error");
    }

    if (existingAssignMembers.length === 0 && !assignName) {
      return showAlert("Name Required", "This mobile number is new. Please provide a Full Name to register them automatically.", "error");
    }

    setAssignLoading(true);
    try {
      await assignPlan({ 
        memberIds: assignMemberIds.length > 0 ? assignMemberIds : undefined,
        mobile: assignMobile, 
        name: existingAssignMembers.length > 0 ? undefined : assignName, 
        email: existingAssignMembers.length > 0 ? undefined : assignEmail || undefined,
        planId: assignPlanId, 
        billNumber: assignBillNumber.trim() || undefined,
        startDate,
        endDate: assignMode === 'HOURLY' ? assignEndDate : undefined,
        totalHours: assignMode === 'HOURLY' ? Number(assignTotalHours) : undefined,
        amountPaid: Number(assignAmountPaid),
        turfId: assignTurfId || undefined,
        timeSlot: (assignStartTime && assignEndTime) ? `${assignStartTime} - ${assignEndTime}` : undefined,
        allowedDays: assignAllowedDays.length < 7 ? assignAllowedDays : undefined
      });
      showAlert("Plan Assigned", "The membership plan has been successfully activated.", "success");
      setShowPlanModal(false); router.refresh();
    } catch (err: any) {
      showAlert("Assignment Failed", err.message || "There was an issue assigning the membership plan. Please try again.", "error");
    }
    setAssignLoading(false);
  }

  function openEditMembershipModal(membership: any) {
    setEditingMembership(membership);
    setEditMembershipStart(new Date(membership.startDate).toISOString().split('T')[0]);
    setEditMembershipEnd(new Date(membership.endDate).toISOString().split('T')[0]);
    setEditMembershipStatus(membership.status);
    setEditMembershipBillNumber(membership.billNumber || "");
    setEditMembershipTotalHours(membership.totalHours ?? membership.membershipPlan?.totalHours ?? 15);
    setEditMembershipUsedHours(membership.usedHours || 0);
    setEditMembershipAmountPaid(membership.amountPaid ?? membership.membershipPlan?.price ?? 0);
    setEditMembershipTurfId(membership.turfId || "");
    const parts = (membership.timeSlot || "").split(" - ");
    setEditMembershipStartTime(parts[0] || "");
    setEditMembershipEndTime(parts[1] || "");
    setShowEditMembershipModal(true);
  }

  async function handleUpdateMembership(e: React.FormEvent) {
    e.preventDefault();
    if (!editingMembership) return;
    setMembershipLoading(true);
    try {
      const isHourly = editingMembership.membershipType === 'HOURLY' || editingMembership.totalHours != null;
      await updateMemberMembership(editingMembership.id, {
        startDate: editMembershipStart,
        endDate: editMembershipEnd,
        status: editMembershipStatus,
        billNumber: editMembershipBillNumber.trim() || null,
        totalHours: isHourly ? Number(editMembershipTotalHours) : undefined,
        usedHours: isHourly ? Number(editMembershipUsedHours) : undefined,
        amountPaid: Number(editMembershipAmountPaid),
        turfId: editMembershipTurfId || undefined,
        timeSlot: (editMembershipStartTime && editMembershipEndTime) ? `${editMembershipStartTime} - ${editMembershipEndTime}` : undefined,
      });
      showAlert("Membership Updated", "The membership details have been updated.", "success");
      setShowEditMembershipModal(false);
      router.refresh();
    } catch (err: any) {
      showAlert("Update Failed", err.message || "Failed to update membership.", "error");
    }
    setMembershipLoading(false);
  }

  async function handleDeleteMembership(id: string) {
    showConfirm(
      "Confirm Deletion",
      "Are you sure you want to permanently delete this membership record? This action cannot be undone.",
      async () => {
        try {
          await deleteMemberMembership(id);
          showAlert("Membership Deleted", "The membership has been removed.", "success");
          router.refresh();
        } catch (err: any) {
          showAlert("Deletion Failed", err.message || "Failed to delete membership.", "error");
        }
      },
      undefined,
      "Delete",
      "Cancel",
      "error"
    );
  }

  function openIdCardModal(member: any) {
    setIdCardData(member);
    setShowIdCardModal(true);
    QRCodeLib.toDataURL(member.id, { width: 300, margin: 0 }).then(setQrCodeData);
  }

  async function generateCanvas() {
    if (!idCardRef.current) return null;
    return await html2canvas(idCardRef.current, { scale: 4, useCORS: true, backgroundColor: null });
  }

  async function downloadPDF() {
    setGeneratingIdCard(true);
    try {
      const canvas = await generateCanvas();
      if (!canvas) throw new Error("No canvas");
      const doc = new jsPDF({ orientation: "landscape", unit: "px", format: [856, 540] });
      doc.addImage(canvas.toDataURL('image/png'), 'PNG', 0, 0, 856, 540);
      doc.save(`Sportsvilla_ID_${idCardData.name.replace(/\s+/g, '_')}.pdf`);
      showAlert("PDF Downloaded", "The high-resolution ID Card PDF has been downloaded to your device.", "success");
    } catch(e) { showAlert("Export Failed", "We encountered an error while generating the PDF.", "error"); }
    setGeneratingIdCard(false);
  }

  async function downloadPNG() {
    setGeneratingIdCard(true);
    try {
      const canvas = await generateCanvas();
      if (!canvas) throw new Error("No canvas");
      const a = document.createElement('a');
      a.href = canvas.toDataURL('image/png');
      a.download = `Sportsvilla_ID_${idCardData.name.replace(/\s+/g, '_')}.png`;
      a.click();
      showAlert("Image Downloaded", "The high-resolution ID Card image has been downloaded to your device.", "success");
    } catch(e) { showAlert("Export Failed", "We encountered an error while generating the image.", "error"); }
    setGeneratingIdCard(false);
  }

  function fallbackWhatsApp(text: string) {
    const waUrl = `https://wa.me/91${idCardData.mobile.replace(/\D/g,'')}?text=${encodeURIComponent(text)}`;
    window.open(waUrl, '_blank');
  }

  async function shareWhatsApp() {
    setGeneratingIdCard(true);
    try {
      const portalUrl = window.location.origin + "/m/" + idCardData.mobile;
      const text = `🏆 *Welcome to Sportsvilla, ${idCardData.name}!* 🏆\n\nWe are thrilled to have you onboard. Your premium membership is now active!\n\n📲 *Access your Digital ID & Portal:*\n${portalUrl}\n\n_Use this link to view your Digital ID Card, track your check-ins, and manage your active memberships._\n\nSee you at the club! 🏃‍♂️💨`;
      
      const canvas = await generateCanvas();
      if (!canvas) throw new Error("No canvas");

      canvas.toBlob(async (blob) => {
        if (!blob) return fallbackWhatsApp(text);
        const file = new File([blob], `Sportsvilla_ID_${idCardData.name.replace(/\s+/g, '_')}.png`, { type: 'image/png' });
        
        if (navigator.canShare && navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ title: 'Sportsvilla ID Card', text: text, files: [file] });
            showAlert("Share Successful", "The ID card has been shared directly via your device.", "success");
            setGeneratingIdCard(false);
            return;
          } catch (err) {
            console.log("Share sheet cancelled or failed.");
          }
        }
        
        try {
          await navigator.clipboard.write([ new ClipboardItem({ 'image/png': blob }) ]);
          showAlert("Image Copied", "The ID Card image has been copied to your clipboard. Just paste it into the WhatsApp chat that opens next!", "info");
          setTimeout(() => fallbackWhatsApp(text), 2000);
        } catch (err) {
          fallbackWhatsApp(text);
        }
        setGeneratingIdCard(false);
      }, 'image/png');
    } catch(e) {
      showAlert("Share Failed", "We encountered an unexpected error while preparing the ID Card for sharing.", "error");
      setGeneratingIdCard(false);
    }
  }

  return (
    <div className="space-y-6 pb-12 font-sans text-sv-text">
      <PageHeader
        title="Members Directory"
        subtitle="Manage member profiles, family accounts, digital ID cards, and subscription plans"
        breadcrumbs={[
          { label: "Dashboard", href: "/" },
          { label: "Members" },
        ]}
        actions={
          <div className="flex items-center gap-2.5 flex-wrap">
            <Button
              variant="outline"
              size="sm"
              leftIcon={<FiFileText />}
              onClick={handleExportCSV}
            >
              Export CSV
            </Button>
            <Button
              variant="secondary"
              size="sm"
              leftIcon={<FiPlus />}
              onClick={openAssignModal}
            >
              Assign Plan
            </Button>
            {activeTab === 'FAMILIES' ? (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<FiUsers />}
                onClick={openFamilyModal}
              >
                Setup Family
              </Button>
            ) : (
              <Button
                variant="primary"
                size="sm"
                leftIcon={<FiUserCheck />}
                onClick={openCreateModal}
              >
                Register Member
              </Button>
            )}
          </div>
        }
      />

      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="flex gap-1.5 p-1 bg-sv-surface border border-sv-border rounded-sv-md">
          <button
            type="button"
            onClick={() => setActiveTab('MEMBERS')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-sv-xs transition-colors ${
              activeTab === 'MEMBERS'
                ? 'bg-sv-brand text-white shadow-sv-sm'
                : 'text-sv-text-secondary hover:text-sv-text'
            }`}
          >
            All Members ({members.length})
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('FAMILIES')}
            className={`px-3 py-1.5 text-xs font-semibold rounded-sv-xs transition-colors ${
              activeTab === 'FAMILIES'
                ? 'bg-sv-brand text-white shadow-sv-sm'
                : 'text-sv-text-secondary hover:text-sv-text'
            }`}
          >
            Families
          </button>
        </div>

        <div className="w-full sm:max-w-md">
          <input 
            type="text" 
            placeholder="Search members by name, mobile, or ID..." 
            className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2 text-sv-text placeholder:text-sv-text-muted text-sm focus:border-sv-brand focus:ring-1 focus:ring-sv-brand outline-none transition-colors"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
      </div>

      {activeTab === 'MEMBERS' && (
        !isMounted ? (
          <TableSkeleton rows={5} columns={5} />
        ) : filteredMembers.length === 0 ? (
          <div className="bg-sv-bg border border-sv-border rounded-2xl p-16 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-orange-500/10 text-orange-400 flex items-center justify-center text-3xl mb-6"><FiUserCheck /></div>
            <h3 className="text-2xl font-bold text-white mb-2">No Members Found</h3>
            <button onClick={openCreateModal} className="bg-orange-500 hover:bg-orange-600 text-white rounded-lg px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer border-none mt-4">
              <FiPlus /> Register First Member
            </button>
          </div>
        ) : (
          <div className="bg-sv-bg border border-sv-border rounded-2xl overflow-hidden">
            <div className="overflow-x-auto max-h-[60vh] overflow-y-auto">
              <table className="w-full min-w-[800px] relative">
                <thead className="sticky top-0 bg-sv-bg z-10">
                  <tr>
                    <th className="bg-sv-surface text-gray-500 text-xs uppercase tracking-wider font-semibold px-6 py-4 text-left border-b border-sv-border w-[30%]">Member Profile</th>
                    <th className="bg-sv-surface text-gray-500 text-xs uppercase tracking-wider font-semibold px-6 py-4 text-left border-b border-sv-border w-[25%]">Contact details</th>
                    <th className="bg-sv-surface text-gray-500 text-xs uppercase tracking-wider font-semibold px-6 py-4 text-left border-b border-sv-border w-[30%]">Active Plans</th>
                    <th className="bg-sv-surface text-gray-500 text-xs uppercase tracking-wider font-semibold px-6 py-4 text-right border-b border-sv-border w-[15%]">Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredMembers.slice((page - 1) * itemsPerPage, page * itemsPerPage).map(member => (
                    <tr key={member.id} className="hover:bg-sv-surface transition-colors">
                      <td className="px-6 py-5 text-sm border-b border-sv-border">
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-full bg-orange-500/10 text-orange-400 font-semibold flex items-center justify-center font-sans text-base">
                            {member.name.charAt(0)}
                          </div>
                          <div>
                            <div className="font-semibold text-white">{member.name}</div>
                            <div className="text-xs text-gray-500 mt-0.5">ID: {member.id} • Joined {formatIST(new Date(member.joinDate), 'MMM d, yyyy')}</div>
                            <div className="text-xs text-orange-400 mt-0.5 font-bold">{member.loyaltyPoints} Loyalty Pts • Wallet: ₹{(member.walletBalance || 0) / 100}</div>
                          </div>
                        </div>
                      </td>
                      <td className="px-6 py-5 text-sm border-b border-sv-border">
                        <div className="text-sm text-gray-300">{member.mobile}</div>
                        <div className="text-xs text-gray-500 mt-0.5">{member.email || 'No email provided'}</div>
                      </td>
                      <td className="px-6 py-5 text-sm border-b border-sv-border">
                        <div className="flex flex-col gap-2">
                          {member.memberships?.length ? member.memberships.map((m: any) => {
                            const isHourly = m.membershipType === 'HOURLY' || m.totalHours != null;
                            const remainingHours = isHourly ? Math.max(0, (m.totalHours || 0) - (m.usedHours || 0)) : null;
                            const isExhausted = isHourly && (remainingHours ?? 0) <= 0;
                            const isActive = m.status === 'ACTIVE' && new Date(m.endDate) >= new Date() && !isExhausted;
                            return (
                              <div key={m.id} className={`text-xs py-1.5 px-3 rounded-md flex justify-between items-center gap-2 ${isActive ? (isHourly ? 'bg-amber-500/10 border border-amber-500/30 text-amber-300' : 'bg-emerald-500/10 border border-emerald-500/20 text-emerald-400') : 'bg-sv-surface border border-sv-border text-gray-500 opacity-65'}`}>
                                <div className="flex flex-col gap-0.5 min-w-0">
                                  <div className="flex items-center flex-wrap gap-1.5">
                                    <span className="font-bold tracking-wide">{m.membershipPlan?.name} ({m.membershipPlan?.sport?.name})</span>
                                    {isHourly && (
                                      <span className={`px-1.5 py-0.5 rounded text-[10px] font-bold ${isExhausted ? 'bg-red-500/20 text-red-400' : (remainingHours ?? 0) <= 2 ? 'bg-amber-500/25 text-amber-300' : 'bg-sv-brand/20 text-orange-300'}`}>
                                        HOURLY · {m.usedHours || 0}/{m.totalHours} hrs
                                      </span>
                                    )}
                                    {m.billNumber && (
                                      <span className="px-1.5 py-0.5 rounded bg-sv-bg border border-sv-border text-[10px] font-mono text-gray-300">
                                        Bill #{m.billNumber}
                                      </span>
                                    )}
                                  </div>
                                  {(m.turf || m.timeSlot) && (
                                    <span className="text-[10px] opacity-80 font-medium">
                                      {m.turf?.name || "Any Court"} {m.timeSlot && `• ${m.timeSlot}`}
                                    </span>
                                  )}
                                </div>
                                <div className="flex items-center gap-3 flex-shrink-0">
                                  <span className="opacity-80 font-medium tracking-tight">
                                    {isExhausted ? 'Exhausted' : `Expires: ${formatIST(new Date(m.endDate), 'MMM d')}`}
                                  </span>
                                  <div className="flex items-center gap-1 border-l border-gray-700/50 pl-3">
                                    <button onClick={() => openEditMembershipModal(m)} className="hover:text-white transition-colors p-1"><FiEdit2 size={12} /></button>
                                    <button onClick={() => handleDeleteMembership(m.id)} className="hover:text-red-400 transition-colors p-1"><FiTrash2 size={12} /></button>
                                  </div>
                                </div>
                              </div>
                            );
                          }) : <span className="text-xs text-red-400 font-semibold bg-red-500/10 border border-red-500/20 px-3 py-1 rounded-md inline-block">No Active Plans</span>}
                        </div>
                      </td>
                      <td className="px-6 py-5 text-sm border-b border-sv-border">
                        <div className="flex gap-2 justify-end">
                          <button onClick={() => openIdCardModal(member)} className="border border-sv-border hover:bg-orange-500/10 hover:text-orange-400 hover:border-orange-500/30 text-gray-400 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors cursor-pointer bg-transparent">ID CARD</button>
                          <button onClick={() => handleResetWallet(member.id)} title="Reset Wallet" className="border border-sv-border hover:bg-yellow-500/10 text-yellow-400 rounded-lg p-1.5 transition-colors cursor-pointer bg-transparent"><FiRefreshCcw /></button>
                          <button onClick={() => openEditModal(member)} title="Edit Member" className="border border-sv-border hover:bg-sv-surface-hover text-gray-400 rounded-lg p-1.5 transition-colors cursor-pointer bg-transparent"><FiEdit2 /></button>
                          <button onClick={() => handleDelete(member.id)} title="Delete Member" className="border border-sv-border hover:bg-red-500/10 text-red-400 rounded-lg p-1.5 transition-colors cursor-pointer bg-transparent"><FiTrash2 /></button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {filteredMembers.length > itemsPerPage && (
              <div className="flex justify-between items-center p-4 border-t border-sv-border bg-sv-surface">
                <div className="text-sm text-gray-500">
                  Showing {(page - 1) * itemsPerPage + 1} to {Math.min(page * itemsPerPage, filteredMembers.length)} of {filteredMembers.length}
                </div>
                <div className="flex gap-2">
                  <button 
                    disabled={page === 1}
                    onClick={() => setPage(p => p - 1)}
                    className="px-3 py-1 bg-sv-surface-raised border border-sv-border text-white rounded disabled:opacity-50"
                  >
                    Previous
                  </button>
                  <button 
                    disabled={page * itemsPerPage >= filteredMembers.length}
                    onClick={() => setPage(p => p + 1)}
                    className="px-3 py-1 bg-sv-surface-raised border border-sv-border text-white rounded disabled:opacity-50"
                  >
                    Next
                  </button>
                </div>
              </div>
            )}
          </div>
        )
      )}

      {activeTab === 'FAMILIES' && (
        !isMounted ? (
          <TableSkeleton rows={5} columns={5} />
        ) : families.length === 0 ? (
          <div className="bg-sv-bg border border-sv-border rounded-2xl p-16 text-center flex flex-col items-center">
            <div className="w-16 h-16 rounded-full bg-orange-500/10 text-orange-400 flex items-center justify-center text-3xl mb-6"><FiUsers /></div>
            <h3 className="text-2xl font-bold text-white mb-2">No Families Setup</h3>
            <button onClick={openFamilyModal} className="bg-orange-500 hover:bg-orange-600 text-white rounded-lg px-5 py-2.5 text-sm font-semibold inline-flex items-center gap-2 transition-colors cursor-pointer border-none mt-4">
              <FiPlus /> Setup First Family
            </button>
          </div>
        ) : (
          <div className="space-y-6">
            {families.map(family => (
              <div key={family.mobile} className="bg-sv-bg border border-sv-border rounded-2xl overflow-hidden">
                <div className="bg-sv-surface border-b border-sv-border px-6 py-4 flex justify-between items-center">
                <div>
                  <h3 className="text-lg font-bold text-white font-sans">{family.mobile}</h3>
                  <p className="text-sm text-gray-500 mt-1">{family.members.length} Family Member(s)</p>
                </div>
                <div className="w-10 h-10 rounded-full bg-blue-500/10 text-blue-400 flex items-center justify-center text-xl"><FiUsers /></div>
              </div>
              <div className="space-y-4 p-4">
                {family.members.map(member => (
                  <div key={member.id} className="flex justify-between items-center bg-sv-surface border border-sv-border p-3 rounded-lg">
                    <div>
                      <div className="font-semibold text-white text-sm">{member.name}</div>
                      <div className="text-xs text-gray-500 mt-0.5">{member.id}</div>
                    </div>
                    <button onClick={() => openIdCardModal(member)} className="text-xs font-semibold text-orange-400 hover:text-orange-300">ID CARD</button>
                  </div>
                ))}
              </div>
            </div>
          ))}
        </div>
        )
      )}

      {/* Edit/Create Member Modal */}
      <Modal
        isOpen={showMemberModal}
        onClose={() => setShowMemberModal(false)}
        size="sm"
        title={editingId ? "Edit Member" : "Register Member"}
        description={editingId ? "Update member contact details." : "Add a new member to the Sportsvilla directory."}
      >
        <form onSubmit={handleMemberSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Full Name <span className="text-sv-error-text">*</span></label>
            <input type="text" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm" value={name} onChange={e => setName(e.target.value)} required placeholder="e.g. John Doe" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Mobile Number <span className="text-sv-error-text">*</span></label>
            <input type="tel" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm tabular-nums" value={mobile} onChange={e => setMobile(e.target.value)} required pattern="[0-9]{10}" placeholder="10-digit mobile" />
          </div>
          <div>
            <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Email (Optional)</label>
            <input type="email" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm" value={email} onChange={e => setEmail(e.target.value)} placeholder="john@example.com" />
          </div>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-sv-border-subtle">
            <Button type="button" variant="ghost" onClick={() => setShowMemberModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={loading}>
              {loading ? "Saving..." : "Save Member"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Family Registration Modal */}
      <Modal
        isOpen={showFamilyModal}
        onClose={() => setShowFamilyModal(false)}
        size="md"
        title="Setup Family Account"
        description="Register multiple family members under one shared primary mobile number."
      >
        <form onSubmit={handleFamilySubmit} className="space-y-5">
          <div>
            <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Primary Mobile Number <span className="text-sv-error-text">*</span></label>
            <input type="tel" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm tabular-nums" value={familyMobile} onChange={e => setFamilyMobile(e.target.value)} required pattern="[0-9]{10}" placeholder="10-digit mobile" />
          </div>

          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="block text-xs font-semibold text-sv-text-secondary">Family Members</label>
              <button type="button" onClick={() => setFamilyMembers([...familyMembers, { name: "", email: "" }])} className="text-xs text-sv-brand hover:text-sv-brand-hover font-semibold inline-flex items-center gap-1 bg-sv-brand-subtle border border-sv-brand/30 px-2.5 py-1.5 rounded-sv-sm cursor-pointer transition-colors">
                <FiPlus /> Add Member
              </button>
            </div>
            <div className="space-y-2.5">
              {familyMembers.map((m, idx) => (
                <div key={idx} className="grid grid-cols-[1fr_1fr_auto] gap-2.5 items-center">
                  <input type="text" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none text-sm" value={m.name} onChange={e => { const nm = [...familyMembers]; nm[idx].name = e.target.value; setFamilyMembers(nm); }} required placeholder={`Member ${idx + 1} Name`} />
                  <input type="email" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none text-sm" value={m.email} onChange={e => { const nm = [...familyMembers]; nm[idx].email = e.target.value; setFamilyMembers(nm); }} placeholder="Email (optional)" />
                  <button type="button" disabled={familyMembers.length <= 1} onClick={() => setFamilyMembers(familyMembers.filter((_, i) => i !== idx))} className="text-sv-text-muted hover:text-sv-error-text disabled:opacity-30 disabled:cursor-not-allowed p-2 rounded-sv-sm hover:bg-sv-surface-hover cursor-pointer transition-colors" aria-label="Remove family member"><FiTrash2 /></button>
                </div>
              ))}
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-sv-border-subtle">
            <Button type="button" variant="ghost" onClick={() => setShowFamilyModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={loading}>
              {loading ? "Creating..." : "Create Family Account"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* Assign Plan Modal (Spacious 2-Column + Inline Hourly Package Creator) */}
      <Modal
        isOpen={showPlanModal}
        onClose={() => setShowPlanModal(false)}
        size="lg"
        title="Assign Plan to Member"
        description="Assign a standard membership or hourly check-in package, or create a new hourly package inline."
      >
        <form onSubmit={handleAssignPlan} className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            {/* Left Column: Member & Family Lookup */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Member Mobile Number <span className="text-sv-error-text">*</span></label>
                <input
                  type="tel"
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm tabular-nums"
                  value={assignMobile}
                  onChange={e => setAssignMobile(e.target.value)}
                  required
                  pattern="[0-9]{10}"
                  placeholder="Enter 10-digit mobile..."
                />
                {assignMobile.length === 10 && (
                  <div className={`mt-2.5 p-3 rounded-sv-sm text-xs font-semibold border ${existingAssignMembers.length > 0 ? "bg-sv-success-subtle border-sv-success-border text-sv-success-text" : "bg-sv-brand-subtle border-sv-brand/30 text-sv-brand"}`}>
                    {existingAssignMembers.length > 0 ? `Found ${existingAssignMembers.length} Family Member(s)` : "New member — will be registered automatically on assignment."}
                  </div>
                )}
              </div>

              {existingAssignMembers.length > 0 && (
                <div className="space-y-2">
                  <div className="flex justify-between items-center">
                    <label className="block text-xs font-semibold text-sv-text-secondary">Select Family Member</label>
                    {selectedAssignPlan?.isFamilyPlan && selectedAssignPlan.familySize && (
                      <span className="text-[11px] font-semibold text-sv-brand bg-sv-brand-subtle border border-sv-brand/30 px-2 py-0.5 rounded-full tabular-nums">
                        {assignMemberIds.length} / {selectedAssignPlan.familySize} selected
                      </span>
                    )}
                  </div>
                  <div className="space-y-1.5 max-h-52 overflow-y-auto styled-scrollbar pr-1">
                    {existingAssignMembers.map(m => {
                      const isChecked = assignMemberIds.includes(m.id);
                      return (
                        <label
                          key={m.id}
                          className={`flex items-center gap-3 p-3 rounded-sv-sm border cursor-pointer transition-colors ${isChecked ? "bg-sv-surface-raised border-sv-status-success text-sv-text" : "bg-sv-bg border-sv-border text-sv-text-secondary hover:bg-sv-surface-hover hover:text-sv-text"}`}
                        >
                          <input
                            type={selectedAssignPlan?.isFamilyPlan ? "checkbox" : "radio"}
                            name="family_member"
                            value={m.id}
                            checked={isChecked}
                            onChange={() => {
                              if (!selectedAssignPlan?.isFamilyPlan) {
                                setAssignMemberIds([m.id]);
                              } else if (isChecked) {
                                setAssignMemberIds(prev => prev.filter(id => id !== m.id));
                              } else {
                                if (selectedAssignPlan.familySize && assignMemberIds.length >= selectedAssignPlan.familySize) {
                                  showAlert("Limit Reached", `This family plan allows a maximum of ${selectedAssignPlan.familySize} members.`, "error");
                                  return;
                                }
                                setAssignMemberIds(prev => [...prev, m.id]);
                              }
                            }}
                            className={`w-4 h-4 accent-emerald-500 ${selectedAssignPlan?.isFamilyPlan ? "rounded" : ""}`}
                          />
                          <div className="min-w-0">
                            <span className="font-medium text-sm block truncate">{m.name}</span>
                            {m.email && <span className="text-[11px] text-sv-text-muted block truncate">{m.email}</span>}
                          </div>
                        </label>
                      );
                    })}
                  </div>
                </div>
              )}

              {existingAssignMembers.length === 0 && assignMobile.length === 10 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Full Name <span className="text-sv-error-text">*</span></label>
                    <input type="text" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none text-sm" value={assignName} onChange={e => setAssignName(e.target.value)} required placeholder="Required" />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Email</label>
                    <input type="email" className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none text-sm" value={assignEmail} onChange={e => setAssignEmail(e.target.value)} placeholder="Optional" />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Bill Number</label>
                <input
                  type="text"
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm font-mono"
                  value={assignBillNumber}
                  onChange={e => setAssignBillNumber(e.target.value)}
                  placeholder="e.g. BILL-2026-1042"
                />
                <p className="text-[11px] text-sv-text-muted mt-1">Staff billing / receipt reference for easy lookup.</p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Assigned Court / Turf</label>
                <select className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm cursor-pointer" value={assignTurfId} onChange={e => setAssignTurfId(e.target.value)}>
                  <option value="" className="bg-sv-surface text-sv-text">-- No Specific Court --</option>
                  {turfs.filter(t => !selectedAssignPlan || t.sports?.some((ts: any) => ts.sportId === selectedAssignPlan.sportId)).map(t => (
                    <option key={t.id} value={t.id} className="bg-sv-surface text-sv-text">{t.name}</option>
                  ))}
                </select>
              </div>
            </div>

            {/* Right Column: Plan / Hourly Package & Schedule */}
            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Membership Type</label>
                <div className="grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setAssignMode("STANDARD");
                      setAssignPlanId("");
                      setAssignMemberIds([]);
                      setShowInlineHourlyCreator(false);
                    }}
                    className={`px-3 py-2.5 rounded-sv-sm border text-xs font-semibold cursor-pointer transition-colors ${
                      assignMode === "STANDARD"
                        ? "bg-sv-brand-subtle border-sv-brand text-sv-brand"
                        : "bg-sv-bg border-sv-border text-sv-text-secondary hover:text-sv-text"
                    }`}
                  >
                    Standard Membership
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setAssignMode("HOURLY");
                      setAssignPlanId("");
                      setAssignMemberIds([]);
                    }}
                    className={`px-3 py-2.5 rounded-sv-sm border text-xs font-semibold cursor-pointer transition-colors ${
                      assignMode === "HOURLY"
                        ? "bg-sv-warning-subtle border-sv-warning text-sv-warning-text"
                        : "bg-sv-bg border-sv-border text-sv-text-secondary hover:text-sv-text"
                    }`}
                  >
                    Hourly Membership
                  </button>
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label className="block text-xs font-semibold text-sv-text-secondary">
                    {assignMode === "HOURLY" ? "Select Hourly Package" : "Select Membership Plan"} <span className="text-sv-error-text">*</span>
                  </label>
                  {assignMode === "HOURLY" && (
                    <button
                      type="button"
                      onClick={() => {
                        setInlineHourlySportId((prev: string) => prev || sports[0]?.id || "");
                        setShowInlineHourlyCreator((prev) => !prev);
                      }}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-sv-warning-text hover:text-amber-200 bg-sv-warning-subtle border border-sv-warning-border px-2.5 py-1 rounded-sv-sm cursor-pointer transition-colors"
                    >
                      <FiPlus size={12} /> {showInlineHourlyCreator ? "Close Creator" : "New Hourly Package"}
                    </button>
                  )}
                </div>

                <select
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand/60 text-sm cursor-pointer"
                  value={assignPlanId}
                  onChange={e => {
                    const nextId = e.target.value;
                    setAssignPlanId(nextId);
                    setAssignMemberIds([]);
                    const chosen = planList.find((p) => p.id === nextId);
                    if (chosen) {
                      setAssignAmountPaid(chosen.price ?? 0);
                      if (chosen.planType === "HOURLY") {
                        setAssignTotalHours(chosen.totalHours || 15);
                        setAssignEndDate(computeEndDateStr(startDate, chosen.durationInDays || 30));
                      }
                    }
                  }}
                  required={!showInlineHourlyCreator}
                >
                  <option value="" className="bg-sv-surface text-sv-text">-- Choose {assignMode === "HOURLY" ? "Hourly Package" : "Plan"} --</option>
                  {filteredAssignPlans.map(p => (
                    <option key={p.id} value={p.id} className="bg-sv-surface text-sv-text">
                      {p.name} - {p.sport?.name} {p.planType === "HOURLY" ? `(${p.totalHours || 0} hrs)` : ""} {p.isFamilyPlan ? `(Family Size: ${p.familySize})` : ""} · ₹{p.price}
                    </option>
                  ))}
                </select>

                {filteredAssignPlans.length === 0 && !showInlineHourlyCreator && (
                  <div className="mt-2 p-3 rounded-sv-sm bg-sv-warning-subtle border border-sv-warning-border flex items-center justify-between gap-3">
                    <p className="text-xs text-sv-warning-text">
                      {assignMode === "HOURLY"
                        ? "No hourly packages created yet."
                        : "No standard plans created yet. Add one under Memberships."}
                    </p>
                    {assignMode === "HOURLY" && (
                      <button
                        type="button"
                        onClick={() => {
                          setInlineHourlySportId(sports[0]?.id || "");
                          setShowInlineHourlyCreator(true);
                        }}
                        className="text-xs font-bold text-sv-bg bg-sv-warning hover:bg-amber-400 px-3 py-1.5 rounded-sv-sm whitespace-nowrap cursor-pointer transition-colors"
                      >
                        Create Now
                      </button>
                    )}
                  </div>
                )}

                {/* Inline Hourly Package Creator (div — never nested form) */}
                {assignMode === "HOURLY" && showInlineHourlyCreator && (
                  <div className="mt-3 p-4 rounded-sv-md bg-sv-surface-raised border border-sv-warning-border space-y-3">
                    <div className="flex items-center justify-between">
                      <p className="text-xs font-bold text-sv-warning-text">Quick-Create Hourly Package</p>
                      <button
                        type="button"
                        onClick={() => setShowInlineHourlyCreator(false)}
                        className="text-sv-text-muted hover:text-sv-text cursor-pointer p-1"
                        aria-label="Close inline hourly package creator"
                      >
                        <FiX size={14} />
                      </button>
                    </div>
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-sv-text-secondary mb-1">Package Name <span className="text-sv-error-text">*</span></label>
                        <input
                          type="text"
                          className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text placeholder:text-sv-text-muted text-sm focus:border-sv-warning focus-visible:outline-none"
                          value={inlineHourlyName}
                          onChange={e => setInlineHourlyName(e.target.value)}
                          placeholder="e.g. Badminton 15 Hours Pack"
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-sv-text-secondary mb-1">Sport <span className="text-sv-error-text">*</span></label>
                        <select
                          className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text [color-scheme:dark] text-sm focus:border-sv-warning focus-visible:outline-none cursor-pointer"
                          value={inlineHourlySportId}
                          onChange={e => setInlineHourlySportId(e.target.value)}
                        >
                          <option value="" className="bg-sv-surface text-sv-text">-- Select Sport --</option>
                          {sports.map((sp: any) => (
                            <option key={sp.id} value={sp.id} className="bg-sv-surface text-sv-text">{sp.name}</option>
                          ))}
                        </select>
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-sv-text-secondary mb-1">Default Hours</label>
                        <input
                          type="number"
                          min={1}
                          className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text text-sm tabular-nums focus:border-sv-warning focus-visible:outline-none"
                          value={inlineHourlyHours}
                          onChange={e => setInlineHourlyHours(Number(e.target.value))}
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-semibold text-sv-text-secondary mb-1">Validity (Days)</label>
                        <input
                          type="number"
                          min={1}
                          className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text text-sm tabular-nums focus:border-sv-warning focus-visible:outline-none"
                          value={inlineHourlyDuration}
                          onChange={e => setInlineHourlyDuration(Number(e.target.value))}
                        />
                      </div>
                      <div className="sm:col-span-2">
                        <label className="block text-[11px] font-semibold text-sv-text-secondary mb-1">Default Price (₹)</label>
                        <input
                          type="number"
                          min={0}
                          className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text text-sm tabular-nums focus:border-sv-warning focus-visible:outline-none"
                          value={inlineHourlyPrice}
                          onChange={e => setInlineHourlyPrice(Number(e.target.value))}
                        />
                      </div>
                    </div>
                    <div className="flex justify-end gap-2 pt-1">
                      <Button type="button" variant="ghost" size="sm" onClick={() => setShowInlineHourlyCreator(false)}>
                        Cancel
                      </Button>
                      <Button type="button" variant="primary" size="sm" isLoading={inlineHourlyCreating} onClick={handleCreateInlineHourlyPlan}>
                        {inlineHourlyCreating ? "Creating..." : "Create & Select"}
                      </Button>
                    </div>
                  </div>
                )}
              </div>

              {assignMode === "HOURLY" && (
                <div className="grid grid-cols-2 gap-3 p-3.5 rounded-sv-sm bg-sv-bg border border-sv-warning-border">
                  <div>
                    <label className="block text-xs font-semibold text-sv-warning-text mb-1.5">Hours / Check-ins</label>
                    <input
                      type="number"
                      min={1}
                      required
                      className="w-full bg-sv-surface border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text tabular-nums focus:border-sv-brand focus-visible:outline-none text-sm"
                      value={assignTotalHours}
                      onChange={e => setAssignTotalHours(Number(e.target.value))}
                    />
                  </div>
                  <div>
                    <label className="block text-xs font-semibold text-sv-warning-text mb-1.5">Amount (₹)</label>
                    <input
                      type="number"
                      min={0}
                      required
                      className="w-full bg-sv-surface border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text tabular-nums focus:border-sv-brand focus-visible:outline-none text-sm"
                      value={assignAmountPaid}
                      onChange={e => setAssignAmountPaid(Number(e.target.value))}
                    />
                  </div>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Allowed Days</label>
                <div className="flex flex-wrap gap-1.5">
                  {[
                    { id: 1, label: "Mon" }, { id: 2, label: "Tue" }, { id: 3, label: "Wed" },
                    { id: 4, label: "Thu" }, { id: 5, label: "Fri" }, { id: 6, label: "Sat" }, { id: 0, label: "Sun" }
                  ].map(day => (
                    <button
                      key={day.id}
                      type="button"
                      onClick={() => {
                        if (assignAllowedDays.includes(day.id)) {
                          setAssignAllowedDays(assignAllowedDays.filter(d => d !== day.id));
                        } else {
                          setAssignAllowedDays([...assignAllowedDays, day.id]);
                        }
                      }}
                      className={`px-2.5 py-1.5 text-xs font-semibold rounded-sv-sm border cursor-pointer transition-colors ${
                        assignAllowedDays.includes(day.id)
                          ? "bg-sv-brand-subtle border-sv-brand/60 text-sv-brand"
                          : "bg-sv-bg border-sv-border text-sv-text-muted hover:border-sv-border-strong hover:text-sv-text"
                      }`}
                    >
                      {day.label}
                    </button>
                  ))}
                </div>
                {assignAllowedDays.length === 0 && <p className="text-sv-error-text text-xs mt-1.5">Select at least one day.</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Start Date</label>
                  <input
                    type="date"
                    className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm tabular-nums"
                    value={startDate}
                    onChange={e => {
                      const nextStart = e.target.value;
                      setStartDate(nextStart);
                      if (assignMode === "HOURLY" && selectedAssignPlan) {
                        setAssignEndDate(computeEndDateStr(nextStart, selectedAssignPlan.durationInDays || 30));
                      }
                    }}
                    required
                  />
                </div>
                {assignMode === "HOURLY" && (
                  <div>
                    <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">End Date</label>
                    <input
                      type="date"
                      className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm tabular-nums"
                      value={assignEndDate}
                      min={startDate}
                      onChange={e => setAssignEndDate(e.target.value)}
                      required
                    />
                  </div>
                )}
                <div>
                  <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Start Time</label>
                  <select
                    className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm cursor-pointer"
                    value={assignStartTime}
                    onChange={e => setAssignStartTime(e.target.value)}
                  >
                    <option value="" className="bg-sv-surface text-sv-text">Any Time</option>
                    {timeOptions.map(t => <option key={t} value={t} className="bg-sv-surface text-sv-text">{t}</option>)}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">End Time</label>
                  <select
                    className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm cursor-pointer"
                    value={assignEndTime}
                    onChange={e => setAssignEndTime(e.target.value)}
                  >
                    <option value="" className="bg-sv-surface text-sv-text">Any Time</option>
                    {timeOptions.map(t => <option key={t} value={t} className="bg-sv-surface text-sv-text">{t}</option>)}
                  </select>
                </div>
              </div>
            </div>
          </div>

          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-sv-border-subtle">
            <Button type="button" variant="ghost" onClick={() => setShowPlanModal(false)}>Cancel</Button>
            <Button type="submit" variant="primary" isLoading={assignLoading} disabled={assignLoading}>
              {assignLoading ? "Assigning..." : "Confirm Assignment"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ID Card Display & Download Modal */}
      <Modal
        isOpen={Boolean(showIdCardModal && idCardData)}
        onClose={() => setShowIdCardModal(false)}
        size="sm"
        title="Digital ID Card"
        description="Share via WhatsApp or export as high-resolution PNG / PDF."
      >
        {idCardData && (
          <div className="space-y-6">
            <div className="flex justify-center w-full">
              <div ref={idCardRef} className="id-card-wrapper" style={{ margin: "0 auto" }}>
                <div className="id-card-texture"></div>
                <div className="id-card-inner">
                  <div className="id-card-header">
                    <div className="id-card-brand-group">
                      <div className="id-card-logo-icon">
                        <svg stroke="currentColor" fill="none" strokeWidth="2.5" viewBox="0 0 24 24" strokeLinecap="round" strokeLinejoin="round" xmlns="http://www.w3.org/2000/svg"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"></polyline></svg>
                      </div>
                      <div className="id-card-brand">SPORTSVILLA</div>
                    </div>
                    <div className="id-card-badge">Pro Member</div>
                  </div>
                  <div className="id-card-body">
                    <div style={{ flex: 1, paddingRight: "16px" }}>
                      <div className="id-card-name">{idCardData.name}</div>
                      <div className="id-card-details-grid">
                        <div className="id-card-detail-group">
                          <div className="id-card-label">Mobile</div>
                          <div className="id-card-value">{idCardData.mobile}</div>
                        </div>
                        <div className="id-card-detail-group">
                          <div className="id-card-label">Member Since</div>
                          <div className="id-card-value">{formatIST(new Date(idCardData.joinDate), "MMM d, yyyy")}</div>
                        </div>
                      </div>
                    </div>
                    <div>
                      {qrCodeData && (
                        <div className="id-card-qr-container">
                          <img src={qrCodeData} alt="QR" className="id-card-qr" />
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>

            <div className="flex flex-col gap-2.5">
              <button onClick={shareWhatsApp} disabled={generatingIdCard} className="w-full bg-emerald-600 hover:bg-emerald-500 text-white rounded-sv-sm px-5 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer border-none disabled:opacity-60">
                <FiMessageCircle /> Send via WhatsApp
              </button>
              <div className="grid grid-cols-2 gap-2.5">
                <button onClick={downloadPNG} disabled={generatingIdCard} className="w-full bg-sv-brand hover:bg-sv-brand-hover text-white rounded-sv-sm px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer border-none disabled:opacity-60">
                  <FiImage /> Download PNG
                </button>
                <button onClick={downloadPDF} disabled={generatingIdCard} className="w-full border border-sv-border hover:bg-sv-surface-hover text-sv-text rounded-sv-sm px-4 py-2.5 text-sm font-semibold inline-flex items-center justify-center gap-2 transition-colors cursor-pointer bg-transparent disabled:opacity-60">
                  <FiDownload /> Download PDF
                </button>
              </div>
            </div>

            <p className="text-center text-xs text-sv-text-muted">
              The WhatsApp link sends members directly to their personalized online portal.
            </p>
          </div>
        )}
      </Modal>

      {/* Edit Membership Modal (Spacious + Scroll-Safe) */}
      <Modal
        isOpen={Boolean(showEditMembershipModal && editingMembership)}
        onClose={() => setShowEditMembershipModal(false)}
        size="md"
        title={
          <span className="inline-flex items-center gap-2">
            <FiEdit2 className="text-sv-brand" /> Edit Membership
          </span>
        }
        description="Update validity dates, bill reference, hours balance, court assignment, or status."
      >
        {editingMembership && (
          <form onSubmit={handleUpdateMembership} className="space-y-5">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Bill Number</label>
                <input
                  type="text"
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text placeholder:text-sv-text-muted focus:border-sv-brand focus-visible:outline-none text-sm font-mono"
                  value={editMembershipBillNumber}
                  onChange={e => setEditMembershipBillNumber(e.target.value)}
                  placeholder="e.g. BILL-2026-1042"
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Status</label>
                <select
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm cursor-pointer"
                  value={editMembershipStatus}
                  onChange={e => setEditMembershipStatus(e.target.value)}
                  required
                >
                  <option value="ACTIVE" className="bg-sv-surface text-sv-text">ACTIVE</option>
                  <option value="EXPIRED" className="bg-sv-surface text-sv-text">EXPIRED</option>
                  <option value="CANCELLED" className="bg-sv-surface text-sv-text">CANCELLED</option>
                </select>
              </div>
            </div>

            {(editingMembership.membershipType === "HOURLY" || editingMembership.totalHours != null) && (
              <div className="grid grid-cols-3 gap-3 p-3.5 rounded-sv-sm bg-sv-bg border border-sv-warning-border">
                <div>
                  <label className="block text-xs font-semibold text-sv-warning-text mb-1.5">Total Hrs</label>
                  <input
                    type="number"
                    min={1}
                    required
                    className="w-full bg-sv-surface border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text tabular-nums focus:border-sv-brand focus-visible:outline-none text-sm"
                    value={editMembershipTotalHours}
                    onChange={e => setEditMembershipTotalHours(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-sv-warning-text mb-1.5">Used Hrs</label>
                  <input
                    type="number"
                    min={0}
                    required
                    className="w-full bg-sv-surface border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text tabular-nums focus:border-sv-brand focus-visible:outline-none text-sm"
                    value={editMembershipUsedHours}
                    onChange={e => setEditMembershipUsedHours(Number(e.target.value))}
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-sv-warning-text mb-1.5">Amount (₹)</label>
                  <input
                    type="number"
                    min={0}
                    className="w-full bg-sv-surface border border-sv-border rounded-sv-sm px-3 py-2 text-sv-text tabular-nums focus:border-sv-brand focus-visible:outline-none text-sm"
                    value={editMembershipAmountPaid}
                    onChange={e => setEditMembershipAmountPaid(Number(e.target.value))}
                  />
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Start Date</label>
                <input
                  type="date"
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm tabular-nums"
                  value={editMembershipStart}
                  onChange={e => setEditMembershipStart(e.target.value)}
                  required
                />
              </div>
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">End Date</label>
                <input
                  type="date"
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm tabular-nums"
                  value={editMembershipEnd}
                  onChange={e => setEditMembershipEnd(e.target.value)}
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Start Time</label>
                <select
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm cursor-pointer"
                  value={editMembershipStartTime}
                  onChange={e => setEditMembershipStartTime(e.target.value)}
                >
                  <option value="" className="bg-sv-surface text-sv-text">Any Time</option>
                  {timeOptions.map(t => <option key={t} value={t} className="bg-sv-surface text-sv-text">{t}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">End Time</label>
                <select
                  className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm cursor-pointer"
                  value={editMembershipEndTime}
                  onChange={e => setEditMembershipEndTime(e.target.value)}
                >
                  <option value="" className="bg-sv-surface text-sv-text">Any Time</option>
                  {timeOptions.map(t => <option key={t} value={t} className="bg-sv-surface text-sv-text">{t}</option>)}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-sv-text-secondary mb-1.5">Assigned Court / Turf</label>
              <select
                className="w-full bg-sv-bg border border-sv-border rounded-sv-sm px-3.5 py-2.5 text-sv-text [color-scheme:dark] focus:border-sv-brand focus-visible:outline-none text-sm cursor-pointer"
                value={editMembershipTurfId}
                onChange={e => setEditMembershipTurfId(e.target.value)}
              >
                <option value="" className="bg-sv-surface text-sv-text">-- No Specific Court --</option>
                {turfs.filter(t => !editingMembership.membershipPlan?.sportId || t.sports?.some((ts: any) => ts.sportId === editingMembership.membershipPlan.sportId)).map(t => (
                  <option key={t.id} value={t.id} className="bg-sv-surface text-sv-text">{t.name}</option>
                ))}
              </select>
            </div>

            <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-sv-border-subtle">
              <Button type="button" variant="ghost" onClick={() => setShowEditMembershipModal(false)}>Cancel</Button>
              <Button type="submit" variant="primary" isLoading={membershipLoading}>
                {membershipLoading ? "Saving..." : "Save Changes"}
              </Button>
            </div>
          </form>
        )}
      </Modal>

    </div>
  );
}
