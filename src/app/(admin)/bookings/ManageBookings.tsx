"use client";
import React, { useState, useEffect, useMemo } from "react";
import { fetchAllBookingsByDate, cancelBooking, updateBookingPayment, previewExtension, confirmExtension, getUpiId, addPayment, updateDisplaySession, rescheduleBooking } from "@/modules/bookings/bookings.action";
import { useAlert } from "@/components/AlertProvider";
import QRCodeLib from "qrcode";
import { formatIST, todayIST } from "@/core/utils/dateUtils";
import { FiXCircle, FiCheckCircle, FiClock, FiCreditCard, FiTrash2, FiMaximize2, FiUser, FiMapPin, FiX, FiCheck, FiMonitor, FiPrinter, FiCalendar, FiFileText } from "react-icons/fi";

import { useNfcReader } from "@/hooks/useNfcReader";
import { playNfcSound } from "@/core/utils/soundUtils";
import { TableSkeleton } from "@/components/ui/Skeleton";
import { AnimatePresence, motion } from "framer-motion";
import { Button, Badge, Card, EmptyState } from "@/components/admin/ui";

export default function ManageBookings() {
  const { showAlert, showConfirm } = useAlert();
  const [date, setDate] = useState(todayIST());
  const [searchQuery, setSearchQuery] = useState('');
  const [bookings, setBookings] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  
  const [upiSettings, setUpiSettings] = useState({ upiId: "", businessName: "" });
  const [payModal, setPayModal] = useState<{ show: boolean, booking: any | null, qrData: string }>({ show: false, booking: null, qrData: "" });
  const [cashAmount, setCashAmount] = useState<number | "">(0);
  const [onlineAmount, setOnlineAmount] = useState<number | "">(0);
  const [isProcessing, setIsProcessing] = useState(false);
  const [paymentMode, setPaymentMode] = useState<"SPLIT" | "SPORTSVILLA_CARD">("SPLIT");
  const [nfcCardUid, setNfcCardUid] = useState<string>("");
  const [nfcStatus, setNfcStatus] = useState<string | null>(null);
  const [nfcError, setNfcError] = useState<string | null>(null);

  // Extension Modal State
  const [extModal, setExtModal] = useState<{
    show: boolean;
    bookingId: string;
    duration: number;
    preview: any;
    loading: boolean;
    confirming: boolean;
  }>({ show: false, bookingId: "", duration: 30, preview: null, loading: false, confirming: false });

  // Reschedule Modal State
  const [rescheduleModal, setRescheduleModal] = useState<{
    show: boolean;
    booking: any | null;
    newDate: string;
    newTime: string;
    loading: boolean;
  }>({ show: false, booking: null, newDate: "", newTime: "", loading: false });

  useEffect(() => {
    getUpiId().then(setUpiSettings);
  }, []);

  useEffect(() => {
    loadBookings();
  }, [date]);

  async function loadBookings() {
    setLoading(true);
    try {
      const data = await fetchAllBookingsByDate(date);
      setBookings(data);
    } catch (e) {
      showAlert("Error", "Failed to load bookings", "error");
    }
    setLoading(false);
  }

  async function handleCancel(id: string) {
    showConfirm(
      "Confirm Cancellation",
      "Are you sure you want to cancel this booking?",
      async () => {
        try {
          await cancelBooking(id);
          showAlert("Success", "Booking cancelled", "success");
          loadBookings();
        } catch (e: any) {
          showAlert("Error", e.message || "Failed to cancel", "error");
        }
      },
      undefined,
      "Cancel",
      "Keep",
      "error"
    );
  }

  const handleExportCSV = () => {
    let csv = "ID,Turf,Member,Mobile,Date,Start,End,Status,Payment,Price\n";
    bookings.forEach(b => {
      const dateStr = formatIST(new Date(b.startTime), 'yyyy-MM-dd');
      const startStr = formatIST(new Date(b.startTime), 'HH:mm');
      const endStr = formatIST(new Date(b.endTime), 'HH:mm');
      csv += `"${b.id}","${b.turf?.name}","${b.member?.name}","${b.member?.mobile}","${dateStr}","${startStr}","${endStr}","${b.status}","${b.paymentStatus}",${b.price}\n`;
    });
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = window.URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `sportsvilla_bookings_${date}.csv`;
    a.click();
    window.URL.revokeObjectURL(url);
  };

  async function handleTogglePayment(id: string) {
    const b = bookings.find(b => b.id === id);
    if (b) openPayModal(b);
  }

  async function handleMarkAsPaid(id: string) {
    setIsProcessing(true);
    try {
      await updateBookingPayment(id, "PAID");
      showAlert("Payment Updated", "Booking marked as PAID successfully.", "success");
      closePayModal();
      loadBookings();
    } catch (e: any) {
      showAlert("Error", e.message || "Failed to mark booking as paid.", "error");
    } finally {
      setIsProcessing(false);
    }
  }

  async function handleMarkAsDue(id: string) {
    showConfirm(
      "Mark as Due",
      "Are you sure you want to mark this booking as DUE (Unpaid)?",
      async () => {
        setIsProcessing(true);
        try {
          await updateBookingPayment(id, "UNPAID");
          showAlert("Payment Updated", "Booking marked as DUE successfully.", "success");
          closePayModal();
          loadBookings();
        } catch (e: any) {
          showAlert("Error", e.message || "Failed to mark booking as due.", "error");
        } finally {
          setIsProcessing(false);
        }
      },
      undefined,
      "Mark as Due",
      "Keep Current",
      "warning"
    );
  }

  async function openExtensionModal(id: string) {
    setExtModal({ show: true, bookingId: id, duration: 30, preview: null, loading: true, confirming: false });
    try {
      const res = await previewExtension(id, 30);
      setExtModal(prev => ({ ...prev, preview: res, loading: false }));
    } catch (e: any) {
      showAlert("Error", e.message, "error");
      setExtModal(prev => ({ ...prev, show: false }));
    }
  }

  async function handleDurationChange(mins: number) {
    setExtModal(prev => ({ ...prev, duration: mins, loading: true }));
    try {
      const res = await previewExtension(extModal.bookingId, mins);
      setExtModal(prev => ({ ...prev, preview: res, loading: false }));
    } catch (e: any) {
      showAlert("Error", e.message, "error");
      setExtModal(prev => ({ ...prev, loading: false }));
    }
  }

  async function confirmExtensionAction() {
    if (!extModal.preview || !extModal.preview.available) return;
    setExtModal(prev => ({ ...prev, confirming: true }));
    try {
      await confirmExtension(extModal.bookingId, extModal.preview.allocations);
      showAlert("Success", "Booking extended successfully.", "success");
      setExtModal({ show: false, bookingId: "", duration: 30, preview: null, loading: false, confirming: false });
      loadBookings();
    } catch (e: any) {
      showAlert("Error", e.message, "error");
      setExtModal(prev => ({ ...prev, confirming: false }));
    }
  }

  async function handleRescheduleSubmit() {
    if (!rescheduleModal.booking || !rescheduleModal.newDate || !rescheduleModal.newTime) {
      showAlert("Error", "Please select a valid date and time", "error");
      return;
    }
    setRescheduleModal(prev => ({ ...prev, loading: true }));
    try {
      const b = rescheduleModal.booking;
      const durationMs = new Date(b.endTime).getTime() - new Date(b.startTime).getTime();
      
      const newStart = new Date(`${rescheduleModal.newDate}T${rescheduleModal.newTime}:00+05:30`);
      const newEnd = new Date(newStart.getTime() + durationMs);

      await rescheduleBooking(b.id, b.turfId, newStart, newEnd);
      showAlert("Success", "Booking rescheduled successfully.", "success");
      setRescheduleModal({ show: false, booking: null, newDate: "", newTime: "", loading: false });
      loadBookings();
    } catch (e: any) {
      showAlert("Error", e.message || "Failed to reschedule booking", "error");
      setRescheduleModal(prev => ({ ...prev, loading: false }));
    }
  }

  const {
    isListening: isNfcListening,
    isWebNfcSupported,
    isWebNfcActive,
    enableWebNfc,
  } = useNfcReader({
    enabled: payModal.show && paymentMode === "SPORTSVILLA_CARD",
    playBeepOnScan: true,
    onScan: async (cardUid) => {
      setNfcCardUid(cardUid);
      setNfcError(null);
      setNfcStatus(`Card ${cardUid} detected! Processing payment...`);
      await handleNfcPayment(cardUid);
    },
  });

  async function handleNfcPayment(overrideUid?: string) {
    if (!payModal.booking) return;
    const uid = (overrideUid || nfcCardUid || "").trim();
    if (!uid) {
      setNfcError("Please scan or enter card UID.");
      playNfcSound("error");
      return;
    }

    const totalPaid = payModal.booking.payments?.reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
    const balance = Math.max(0, payModal.booking.price - (payModal.booking.discountAmount || 0) - totalPaid);
    if (balance <= 0) {
      showAlert("Notice", "Booking is already fully paid.", "error");
      return;
    }

    setIsProcessing(true);
    setNfcError(null);
    setNfcStatus(`Deducting ₹${balance.toFixed(2)} with card ${uid}...`);

    try {
      await addPayment(payModal.booking.id, balance, "SPORTSVILLA_CARD", uid);
      playNfcSound("success");
      showAlert("Success", `Payment of ₹${balance.toFixed(2)} recorded via SportsVilla Card!`, "success");
      closePayModal();
      loadBookings();
    } catch (err: any) {
      console.error("NFC payment error:", err);
      playNfcSound("error");
      setNfcError(err.message || "Failed to process card payment.");
      setNfcStatus(null);
    } finally {
      setIsProcessing(false);
    }
  }

  async function openPayModal(booking: any) {
    setCashAmount(0);
    setOnlineAmount(0);
    setPaymentMode("SPLIT");
    setNfcCardUid("");
    setNfcStatus(null);
    setNfcError(null);
    let qrUrl = "";
    
    const totalPaid = booking.payments?.reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
    const balance = Math.max(0, booking.price - (booking.discountAmount || 0) - totalPaid);

    if (upiSettings.upiId && balance > 0) {
      const transactionNote = `Booking: ${booking.turf?.name}`;
      const upiUrl = `upi://pay?pa=${upiSettings.upiId}&pn=${encodeURIComponent(upiSettings.businessName)}&am=${balance}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;
      qrUrl = await QRCodeLib.toDataURL(upiUrl, { width: 300, margin: 1 });
    }
    setPayModal({ show: true, booking, qrData: qrUrl });
  }

  function closePayModal() {
    updateDisplaySession({ status: "IDLE" }).catch(() => {});
    setPaymentMode("SPLIT");
    setNfcCardUid("");
    setNfcStatus(null);
    setNfcError(null);
    setPayModal({ show: false, booking: null, qrData: "" });
  }

  useEffect(() => {
    if (!payModal.show || !payModal.booking || !upiSettings.upiId) return;

    const generateDynamicQR = async () => {
      const totalPaid = payModal.booking.payments?.reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
      const initialBalance = Math.max(0, payModal.booking.price - (payModal.booking.discountAmount || 0) - totalPaid);
      
      const amountForQR = (Number(onlineAmount) || 0) > 0 
        ? (Number(onlineAmount) || 0) 
        : Math.max(0, initialBalance - (Number(cashAmount) || 0));

      if (amountForQR > 0) {
        const transactionNote = `Booking: ${payModal.booking.turf?.name}`;
        const upiUrl = `upi://pay?pa=${upiSettings.upiId}&pn=${encodeURIComponent(upiSettings.businessName)}&am=${amountForQR}&tn=${encodeURIComponent(transactionNote)}&cu=INR`;
        const qrUrl = await QRCodeLib.toDataURL(upiUrl, { width: 300, margin: 1 });
        setPayModal(prev => ({ ...prev, qrData: qrUrl }));
      } else {
        setPayModal(prev => ({ ...prev, qrData: "" }));
      }
    };

    generateDynamicQR();
  }, [cashAmount, onlineAmount, payModal.booking, payModal.show, upiSettings]);

  async function handleRecordPayment() {
    if (!payModal.booking) return;
    if ((Number(cashAmount) || 0) === 0 && (Number(onlineAmount) || 0) === 0) return showAlert("Error", "Please enter an amount.", "error");

    setIsProcessing(true);
    try {
      if ((Number(cashAmount) || 0) > 0) await addPayment(payModal.booking.id, Number(cashAmount), "CASH");
      if ((Number(onlineAmount) || 0) > 0) await addPayment(payModal.booking.id, Number(onlineAmount), "ONLINE");

      const totalPaid = payModal.booking.payments?.reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
      const initialBalance = Math.max(0, payModal.booking.price - (payModal.booking.discountAmount || 0) - totalPaid);
      
      if ((Number(cashAmount) || 0) + (Number(onlineAmount) || 0) >= initialBalance) {
        await updateDisplaySession({
          status: "PAID",
          memberName: payModal.booking.member?.name || "Member"
        });
      } else {
        await updateDisplaySession({ status: "IDLE" });
      }

      showAlert("Success", "Payment recorded successfully.", "success");
      setPayModal({ show: false, booking: null, qrData: "" });
      loadBookings();
    } catch (e: any) {
      showAlert("Error", "Failed to record payment.", "error");
    }
    setIsProcessing(false);
  }

  async function handleCastToDisplay() {
    if (!payModal.booking) return;
    const totalPaid = payModal.booking.payments?.reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
    const balance = Math.max(0, payModal.booking.price - (payModal.booking.discountAmount || 0) - totalPaid);
    
    await updateDisplaySession({
      status: "AWAITING_PAYMENT",
      amount: balance,
      memberName: payModal.booking.member?.name || "Member",
      qrData: payModal.qrData
    });
    showAlert("Cast to Screen", "Updated Customer Facing Display.", "success");
  }

  const groupedBookings = useMemo(() => {
    const groups: { [key: string]: any[] } = {
      'ONGOING': [],
      'UPCOMING': [],
      'COMPLETED': [],
      'CANCELLED': []
    };
    
    const now = new Date().getTime();
    
    const filteredBookings = bookings.filter(b => {
      if (!searchQuery) return true;
      const q = searchQuery.toLowerCase();
      return (
        b.member?.name?.toLowerCase().includes(q) ||
        b.member?.mobile?.includes(q) ||
        b.turf?.name?.toLowerCase().includes(q)
      );
    });

    [...filteredBookings].sort((a, b) => new Date(a.startTime).getTime() - new Date(b.startTime).getTime()).forEach(b => {
      const start = new Date(b.startTime).getTime();
      const end = new Date(b.endTime).getTime();
      
      if (b.status === 'CANCELLED') {
        groups['CANCELLED'].push(b);
      } else if (now > end) {
        groups['COMPLETED'].push(b);
      } else if (now >= start && now <= end) {
        groups['ONGOING'].push(b);
      } else {
        groups['UPCOMING'].push(b);
      }
    });
    
    return groups;
  }, [bookings, searchQuery]);

  function getDisplayStatus(b: any) {
    if (b.status === 'CANCELLED') return { text: 'CANCELLED', color: 'bg-red-500/10 text-red-400 border-red-500/20' };
    
    const now = new Date().getTime();
    const start = new Date(b.startTime).getTime();
    const end = new Date(b.endTime).getTime();

    if (now > end) return { text: 'COMPLETED', color: 'bg-gray-500/10 text-gray-500 border-gray-500/20' };
    if (now >= start && now <= end) return { text: 'ONGOING', color: 'bg-blue-500/10 text-blue-400 border-blue-500/20 shadow-[0_0_10px_rgba(59,130,246,0.15)]' };
    return { text: 'UPCOMING', color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20' };
  }

  return (
    <div className="animate-in fade-in duration-300">
      <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold font-sans text-white">Manage Bookings</h2>
          <p className="text-gray-500 text-sm mt-1">View and manage all bookings for a specific day.</p>
        </div>
        <div className="flex items-center gap-3">
          <input
            type="text"
            placeholder="Search Name, Mobile, or Turf..."
            value={searchQuery}
            onChange={e => setSearchQuery(e.target.value)}
            className="bg-transparent border-b border-sv-border border-[#2a2d3e] px-2 py-2 text-white focus:border-sv-brand focus:outline-none transition-colors"
          />
          <Button variant="secondary" size="sm" onClick={handleExportCSV} leftIcon={<FiFileText />}>
            Export
          </Button>
          <input 
            type="date" 
            value={date}
            onChange={e => setDate(e.target.value)}
            className="bg-transparent border-b border-sv-border border-[#2a2d3e] px-2 py-2 text-white focus:border-sv-brand focus:outline-none transition-colors"
          />
        </div>
      </div>

      <Card variant="default" className="overflow-hidden mt-6">
        <div className="overflow-x-auto styled-scrollbar min-w-full">
          <table className="w-full text-left border-collapse">
            <thead className="sticky top-0 bg-sv-bg z-10">
              <tr className="border-b border-sv-border border-[#2a2d3e]">
                <th className="px-6 py-4 text-xs uppercase tracking-wider font-semibold text-gray-500">Time & Court</th>
                <th className="px-6 py-4 text-xs uppercase tracking-wider font-semibold text-gray-500">Member</th>
                <th className="px-6 py-4 text-xs uppercase tracking-wider font-semibold text-gray-500">Status</th>
                <th className="px-6 py-4 text-xs uppercase tracking-wider font-semibold text-gray-500">Payment</th>
                <th className="px-6 py-4 text-xs uppercase tracking-wider font-semibold text-gray-500 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-sv-border-subtle">
              {loading ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10">
                    <TableSkeleton rows={6} cols={6} />
                  </td>
                </tr>
              ) : bookings.length === 0 ? (
                <tr>
                  <td colSpan={5} className="px-6 py-10 text-center text-gray-500">No bookings found for this date.</td>
                </tr>
              ) : (
                [
                  { title: "Ongoing Bookings", key: "ONGOING", color: "text-blue-400" },
                  { title: "Upcoming Bookings", key: "UPCOMING", color: "text-emerald-400" },
                  { title: "Completed Bookings", key: "COMPLETED", color: "text-gray-400" },
                  { title: "Cancelled Bookings", key: "CANCELLED", color: "text-red-400" }
                ].map(section => {
                  const sectionBookings = groupedBookings[section.key];
                  if (sectionBookings.length === 0) return null;
                  
                  return (
                    <React.Fragment key={section.key}>
                      <tr className="border-b border-sv-border border-[#2a2d3e]">
                        <td colSpan={5} className="px-6 py-4 font-bold text-sm bg-sv-bg">
                          <span className={section.color}>{section.title}</span> 
                          <span className="ml-2 text-xs bg-sv-surface-raised px-2 py-0.5 rounded-full text-gray-400">{sectionBookings.length}</span>
                        </td>
                      </tr>
                      {sectionBookings.map((b) => (
                        <tr key={b.id} className="hover:bg-sv-surface-hover/50 transition-colors border-b border-sv-border-subtle">
                          <td className="px-6 py-4">
                            <div className="font-bold text-white mb-1 flex items-center gap-2">
                              <FiClock className="text-gray-400" />
                              {formatIST(new Date(b.startTime), 'h:mm a')} - {formatIST(new Date(b.endTime), 'h:mm a')}
                            </div>
                            <div className="text-sm text-gray-400 flex items-center gap-1.5">
                              <FiMapPin className="text-emerald-400" /> {b.turf?.name} ({b.sport?.name})
                            </div>
                          </td>
                          <td className="px-6 py-4">
                            <div className="font-medium text-white flex items-center gap-2">
                              <FiUser className="text-gray-400" /> {b.member?.name}
                            </div>
                            <div className="text-xs text-gray-500 mt-1">{b.member?.mobile}</div>
                            {b.tickets && b.tickets.length > 0 && (
                              <div className="mt-2">
                                <div className="text-[10px] font-bold px-2 py-1 rounded bg-sv-surface-raised border border-[#2a2d3e] border-sv-border border-[#2a2d3e] inline-block text-gray-300">
                                  {b.tickets.filter((t:any) => t.status === "CHECKED_IN").length} / {b.tickets.length} CHECKED IN
                                </div>
                                {b.tickets.filter((t:any) => t.status === "CHECKED_IN" && t.usedAt).map((t:any, idx:number) => (
                                  <div key={idx} className="text-[10px] text-emerald-400 mt-1 pl-1">
                                    • {t.guestName || b.member?.name || 'Guest'}: {formatIST(new Date(t.usedAt), 'h:mm a')}
                                  </div>
                                ))}
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4">
                            <span className={`px-2 py-1 rounded-md text-[10px] font-bold tracking-wider uppercase border border-[#2a2d3e] ${getDisplayStatus(b).color}`}>
                              {getDisplayStatus(b).text}
                            </span>
                          </td>
                          <td className="px-6 py-4">
                            <button 
                              onClick={() => handleTogglePayment(b.id)}
                              className={`px-3 py-1.5 rounded-lg text-xs font-bold uppercase transition-all border border-[#2a2d3e] cursor-pointer hover:scale-[1.02] ${
                                b.paymentStatus === 'PAID' ? 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20 hover:bg-emerald-500/20' :
                                b.paymentStatus === 'PARTIAL' ? 'bg-blue-500/10 text-blue-400 border-blue-500/20 hover:bg-blue-500/20' :
                                'bg-orange-500/10 text-orange-400 border-orange-500/20 hover:bg-orange-500/20'
                              }`}
                              title="Click to view details or change status (Paid / Due)"
                            >
                              {b.paymentStatus === 'UNPAID' ? 'DUE' : b.paymentStatus} (₹{Number((b.payments?.reduce((s:number,p:any)=>s+p.amount,0) || 0).toFixed(2))} / ₹{Number((b.price - (b.discountAmount || 0)).toFixed(2))})
                            </button>
                            {b.discountAmount > 0 && (
                              <div className="text-[10px] text-orange-400 mt-1 font-medium">
                                -₹{Number(b.discountAmount.toFixed(2))} Discount (Redeemed: {b.pointsRedeemed} pts)
                              </div>
                            )}
                          </td>
                          <td className="px-6 py-4 text-right">
                            <div className="flex items-center justify-end gap-2">
                              {b.status !== 'CANCELLED' && (
                                <>
                                  <button 
                                    onClick={() => openPayModal(b)}
                                    className={`p-2 bg-sv-bg border border-[#2a2d3e] border-sv-border rounded-lg transition-colors ${
                                      b.paymentStatus === 'PAID' ? 'text-emerald-400 hover:border-emerald-500/50' : 'text-orange-400 hover:border-orange-500/50'
                                    }`}
                                    title={b.paymentStatus === 'PAID' ? "Manage Payment (Mark as Due)" : "Record Payment (Mark as Paid)"}
                                  >
                                    <FiCreditCard size={16} />
                                  </button>
                                  <button 
                                    onClick={() => window.open(`/print/ticket/${b.id}`, '_blank')}
                                    className="p-2 bg-sv-bg border border-[#2a2d3e] border-sv-border border-[#2a2d3e] text-purple-400 hover:border-purple-500/50 rounded-lg transition-colors"
                                    title="Print Ticket"
                                  >
                                    <FiPrinter size={16} />
                                  </button>
                                  <button 
                                    onClick={() => openExtensionModal(b.id)}
                                    className="p-2 bg-sv-bg border border-[#2a2d3e] border-sv-border border-[#2a2d3e] text-blue-400 hover:border-blue-500/50 rounded-lg transition-colors"
                                    title="Extend Slot"
                                  >
                                    <FiMaximize2 size={16} />
                                  </button>
                                  <button 
                                    onClick={() => setRescheduleModal({ show: true, booking: b, newDate: formatIST(new Date(b.startTime), 'yyyy-MM-dd'), newTime: formatIST(new Date(b.startTime), 'HH:mm'), loading: false })}
                                    className="p-2 bg-sv-bg border border-[#2a2d3e] border-sv-border border-[#2a2d3e] text-yellow-400 hover:border-yellow-500/50 rounded-lg transition-colors"
                                    title="Reschedule Booking"
                                  >
                                    <FiCalendar size={16} />
                                  </button>
                                  <button 
                                    onClick={() => handleCancel(b.id)}
                                    className="p-2 bg-sv-bg border border-[#2a2d3e] border-sv-border border-[#2a2d3e] text-red-400 hover:border-red-500/50 rounded-lg transition-colors"
                                    title="Cancel Booking"
                                  >
                                    <FiTrash2 size={16} />
                                  </button>
                                </>
                              )}
                            </div>
                          </td>
                        </tr>
                      ))}
                    </React.Fragment>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </Card>
      <AnimatePresence>
      {payModal.show && payModal.booking && (() => {
        const totalPaid = payModal.booking.payments?.reduce((sum: number, p: any) => sum + p.amount, 0) || 0;
        const netPrice = payModal.booking.price - (payModal.booking.discountAmount || 0);
        const balance = Math.max(0, netPrice - totalPaid);
        return (
          <motion.div 
            key="pay-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4"
          >
            <div className="absolute inset-0" onClick={closePayModal} />
            <motion.div 
              key="pay-modal-content"
              initial={{ scale: 0.95, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.95, opacity: 0 }}
              className="bg-sv-bg rounded-xl w-full max-w-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row my-8 relative z-10 border border-[#2a2d3e] border-sv-border-subtle"
            >
              <button 
                onClick={closePayModal}
                className="absolute top-4 right-4 text-gray-500 hover:text-white z-10"
              >
                <FiX size={24} />
              </button>
              
              <div className="flex-1 p-6 border-b md:border-b-0 md:border-r border-sv-border border-[#2a2d3e]">
                <h3 className="text-xl font-bold font-sans text-white mb-2">Record Payment</h3>
                <p className="text-sm text-gray-400 mb-6">{payModal.booking.member?.name}</p>
                
                <div className="bg-sv-surface-raised rounded-xl p-4 mb-6">
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-gray-400 font-medium text-sm">Total Booking Value</span>
                    <span className="text-white font-bold">₹{Number(payModal.booking.price.toFixed(2))}</span>
                  </div>
                  {payModal.booking.discountAmount > 0 && (
                    <div className="flex justify-between items-center mb-2">
                      <span className="text-orange-400 font-medium text-sm">Points Discount</span>
                      <span className="text-orange-400 font-bold">-₹{Number(payModal.booking.discountAmount.toFixed(2))}</span>
                    </div>
                  )}
                  <div className="flex justify-between items-center mb-2">
                    <span className="text-emerald-400 font-medium text-sm">Amount Paid</span>
                    <span className="text-emerald-400 font-bold">₹{Number(totalPaid.toFixed(2))}</span>
                  </div>
                  <div className="flex justify-between items-center pt-2 border-t border-sv-border border-[#2a2d3e]">
                    <span className="text-orange-400 font-bold">Remaining Balance</span>
                    <span className="text-orange-400 font-bold text-xl">₹{Number(balance.toFixed(2))}</span>
                  </div>
                </div>

                {/* Payment Status Action Bar */}
                <div className="bg-sv-surface p-3.5 rounded-xl border border-sv-border mb-5">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-semibold uppercase tracking-wider text-gray-400">Payment Status</span>
                    <span className={`text-[11px] font-bold uppercase px-2 py-0.5 rounded ${
                      payModal.booking.paymentStatus === 'PAID' ? 'bg-emerald-500/20 text-emerald-400' :
                      payModal.booking.paymentStatus === 'PARTIAL' ? 'bg-blue-500/20 text-blue-400' :
                      'bg-orange-500/20 text-orange-400'
                    }`}>
                      {payModal.booking.paymentStatus === 'UNPAID' ? 'DUE (UNPAID)' : payModal.booking.paymentStatus}
                    </span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => handleMarkAsPaid(payModal.booking.id)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        payModal.booking.paymentStatus === "PAID"
                          ? "bg-emerald-600 text-white shadow ring-2 ring-emerald-400/40"
                          : "bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 hover:bg-emerald-500/20"
                      }`}
                    >
                      <FiCheckCircle size={14} />
                      {payModal.booking.paymentStatus === "PAID" ? "Marked as Paid" : "Mark as Paid"}
                    </button>
                    <button
                      type="button"
                      disabled={isProcessing}
                      onClick={() => handleMarkAsDue(payModal.booking.id)}
                      className={`py-2 px-3 rounded-lg text-xs font-bold transition-all flex items-center justify-center gap-1.5 ${
                        payModal.booking.paymentStatus === "UNPAID"
                          ? "bg-orange-600 text-white shadow ring-2 ring-orange-400/40"
                          : "bg-orange-500/10 text-orange-400 border border-orange-500/30 hover:bg-orange-500/20"
                      }`}
                    >
                      <FiClock size={14} />
                      {payModal.booking.paymentStatus === "UNPAID" ? "Marked as Due" : "Mark as Due"}
                    </button>
                  </div>
                </div>

                {/* Payment Method Selector */}
                <div className="flex bg-sv-bg p-1 rounded-xl border border-[#2a2d3e] border-sv-border border-[#2a2d3e] mb-4">
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMode("SPLIT");
                      setNfcError(null);
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-bold transition-all ${
                      paymentMode === "SPLIT"
                        ? "bg-emerald-500 text-white shadow"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    Cash / UPI
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setPaymentMode("SPORTSVILLA_CARD");
                      setNfcError(null);
                      setNfcStatus(null);
                    }}
                    className={`flex-1 py-2 px-3 rounded-lg text-sm font-bold transition-all flex items-center justify-center gap-2 ${
                      paymentMode === "SPORTSVILLA_CARD"
                        ? "bg-orange-500 text-white shadow"
                        : "text-gray-400 hover:text-white"
                    }`}
                  >
                    <FiCreditCard size={16} /> SportsVilla Card
                  </button>
                </div>

                {paymentMode === "SPORTSVILLA_CARD" ? (
                  <div className="space-y-4 mb-6">
                    <div className="bg-sv-bg border border-[#2a2d3e] border-orange-500/30 rounded-xl p-5 text-center flex flex-col items-center">
                      <div className="relative mb-3 flex items-center justify-center">
                        <div className="w-16 h-16 rounded-full bg-orange-500/10 border border-[#2a2d3e] border-orange-500/30 flex items-center justify-center text-orange-400 animate-pulse">
                          <FiCreditCard size={28} />
                        </div>
                      </div>
                      <p className="text-white font-bold mb-1">Tap SportsVilla Card</p>
                      <p className="text-xs text-gray-400 max-w-[260px] mb-3">
                        Hold member card near NFC USB reader or device to collect ₹{Number(balance.toFixed(2))}
                      </p>

                      {isNfcListening && (
                        <div className="inline-flex items-center gap-2 px-3 py-1 bg-emerald-500/10 border border-[#2a2d3e] border-emerald-500/30 rounded-full text-xs font-semibold text-emerald-400 mb-2">
                          <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
                          Reader Active & Listening
                        </div>
                      )}

                      {isWebNfcSupported && !isWebNfcActive && (
                        <button
                          type="button"
                          onClick={enableWebNfc}
                          className="text-xs text-orange-400 underline hover:text-orange-300 mb-2"
                        >
                          Enable Tablet Web NFC
                        </button>
                      )}
                    </div>

                    {nfcError && (
                      <div className="p-3 bg-red-500/10 border border-[#2a2d3e] border-red-500/30 rounded-lg text-xs text-red-400 font-medium">
                        {nfcError}
                      </div>
                    )}

                    {nfcStatus && (
                      <div className="p-3 bg-orange-500/10 border border-[#2a2d3e] border-orange-500/30 rounded-lg text-xs text-orange-400 font-medium">
                        {nfcStatus}
                      </div>
                    )}

                    <div>
                      <label className="block text-xs uppercase tracking-wider font-semibold text-gray-500 mb-2">
                        Card UID (Manual / Scanner)
                      </label>
                      <div className="flex gap-2">
                        <input
                          type="text"
                          value={nfcCardUid}
                          onChange={(e) => setNfcCardUid(e.target.value.toUpperCase().trim())}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") handleNfcPayment();
                          }}
                          placeholder="04A1B2C3"
                          className="flex-1 bg-sv-surface-raised border border-[#2a2d3e] border-sv-border border-[#2a2d3e] rounded-lg px-4 py-3 text-white font-mono uppercase focus:border-sv-brand/50 focus:ring-2 focus:ring-sv-brand focus:outline-none"
                        />
                        <button
                          type="button"
                          onClick={() => handleNfcPayment()}
                          disabled={!nfcCardUid || isProcessing}
                          className="bg-orange-500 hover:bg-orange-600 text-white font-bold px-5 rounded-lg disabled:opacity-50 transition-colors flex items-center justify-center gap-2"
                        >
                          {isProcessing ? "Charging..." : `Charge ₹${Number(balance.toFixed(2))}`}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="space-y-4 mb-6">
                      {balance > 0 && (
                        <div className="flex gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setCashAmount(balance);
                              setOnlineAmount(0);
                            }}
                            className="text-[11px] text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20 px-2.5 py-1 rounded border border-emerald-500/30 font-medium transition-colors cursor-pointer"
                          >
                            Fill Cash (₹{balance.toFixed(2)})
                          </button>
                          <button
                            type="button"
                            onClick={() => {
                              setOnlineAmount(balance);
                              setCashAmount(0);
                            }}
                            className="text-[11px] text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 px-2.5 py-1 rounded border border-blue-500/30 font-medium transition-colors cursor-pointer"
                          >
                            Fill Online (₹{balance.toFixed(2)})
                          </button>
                        </div>
                      )}
                      <div className="flex gap-4">
                        <div className="flex-1">
                          <label className="block text-xs uppercase tracking-wider font-semibold text-gray-500 mb-2">Cash (₹)</label>
                          <input 
                            type="text" 
                            inputMode="numeric"
                            pattern="[0-9]*"
                            className="w-full bg-transparent border-b border-sv-border border-[#2a2d3e] px-2 py-3 text-white focus:border-sv-brand focus:outline-none transition-colors"
                            value={cashAmount}
                            onChange={e => {
                              const valStr = e.target.value.replace(/\D/g, '');
                              if (valStr === '') {
                                setCashAmount('');
                                return;
                              }
                              const val = parseInt(valStr, 10);
                              setCashAmount(val);
                              if (val + (Number(onlineAmount) || 0) > balance) {
                                setOnlineAmount(Math.max(0, balance - val));
                              }
                            }}
                            placeholder="0"
                          />
                        </div>
                        <div className="flex-1">
                          <label className="block text-xs uppercase tracking-wider font-semibold text-gray-500 mb-2">Online (₹)</label>
                          <input 
                            type="text" 
                            inputMode="numeric"
                            pattern="[0-9]*"
                            className="w-full bg-transparent border-b border-sv-border border-[#2a2d3e] px-2 py-3 text-white focus:border-sv-brand focus:outline-none transition-colors"
                            value={onlineAmount}
                            onChange={e => {
                              const valStr = e.target.value.replace(/\D/g, '');
                              if (valStr === '') {
                                setOnlineAmount('');
                                return;
                              }
                              const val = parseInt(valStr, 10);
                              setOnlineAmount(val);
                              if (val + (Number(cashAmount) || 0) > balance) {
                                setCashAmount(Math.max(0, balance - val));
                              }
                            }}
                            placeholder="0"
                          />
                        </div>
                      </div>
                    </div>

                    <div className="flex gap-3">
                      <button 
                        onClick={handleCastToDisplay}
                        className="flex-1 bg-sv-surface-raised border border-[#2a2d3e] border-emerald-500/30 hover:bg-emerald-500/10 text-emerald-400 rounded-lg py-3 font-bold transition-colors flex items-center justify-center gap-2"
                      >
                        <FiMonitor /> Cast
                      </button>
                      <button 
                        onClick={handleRecordPayment}
                        disabled={isProcessing}
                        className="flex-[2] bg-emerald-500 hover:bg-emerald-600 text-white rounded-lg py-3 font-bold transition-colors border-none disabled:opacity-50"
                      >
                        {isProcessing ? "Saving..." : "Record Payment"}
                      </button>
                    </div>
                  </>
                )}
              </div>

              {/* Right Side: QR Code */}
              <div className="flex-1 bg-sv-bg p-6 flex flex-col items-center justify-center text-center">
                {upiSettings.upiId && balance > 0 ? (
                  <>
                    <p className="text-xs font-bold text-gray-500 uppercase tracking-widest mb-4">Scan to Pay via UPI</p>
                    {payModal.qrData ? (
                      <div className="bg-[#161923] p-3 rounded-xl mb-4">
                        <img src={payModal.qrData} alt="UPI QR Code" className="w-48 h-48" />
                      </div>
                    ) : (
                      <div className="w-48 h-48 bg-[#2a2d3e] animate-pulse rounded-xl mb-4"></div>
                    )}
                    <p className="text-sm font-semibold text-gray-300">{upiSettings.businessName}</p>
                    <p className="text-xs text-gray-500">{upiSettings.upiId}</p>
                  </>
                ) : balance <= 0 ? (
                  <div className="text-emerald-500 flex flex-col items-center">
                    <FiCheckCircle size={64} className="mb-4" />
                    <p className="text-xl font-bold">Fully Paid</p>
                  </div>
                ) : (
                  <p className="text-sm text-orange-400">UPI not configured.</p>
                )}
              </div>
            </motion.div>
          </motion.div>
        );
      })()}
      </AnimatePresence>

      {/* Extension Modal */}
      <AnimatePresence>
      {extModal.show && (
        <motion.div 
          key="ext-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4 overflow-y-auto"
        >
          <motion.div 
            key="ext-modal-content"
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-sv-surface border border-[#2a2d3e] border-sv-border border-[#2a2d3e] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col my-8"
          >
            <div className="p-6 border-b border-sv-border border-[#2a2d3e] flex justify-between items-center">
              <h2 className="text-xl font-bold font-sans text-white">Extend Booking</h2>
              <button className="text-gray-500 hover:text-white" onClick={() => setExtModal(prev => ({ ...prev, show: false }))}><FiX size={24} /></button>
            </div>
            
            <div className="p-6">
              <label className="block text-xs uppercase tracking-wider font-semibold text-gray-500 mb-3">Extension Duration</label>
              <div className="grid grid-cols-3 gap-3 mb-6">
                {[30, 60, 90, 120].map(mins => (
                  <button
                    key={mins}
                    onClick={() => handleDurationChange(mins)}
                    className={`py-2 rounded-lg font-bold text-sm border border-[#2a2d3e] transition-colors ${extModal.duration === mins ? 'bg-blue-500/10 border-blue-500/50 text-blue-400' : 'bg-sv-bg border-sv-border border-[#2a2d3e] text-gray-400 hover:bg-sv-surface-hover'}`}
                  >
                    {mins} mins
                  </button>
                ))}
              </div>

              {extModal.loading ? (
                <div className="flex justify-center items-center py-8">
                  <div className="w-6 h-6 border-2 border-blue-500/30 border-t-blue-500 rounded-full animate-spin"></div>
                </div>
              ) : extModal.preview ? (
                extModal.preview.available ? (
                  <div className="space-y-4 mb-6">
                    <div className="p-4 rounded-xl border border-[#2a2d3e] bg-emerald-500/10 border-emerald-500/20">
                      <p className="text-sm font-semibold mb-1 text-white">Court Available</p>
                      <p className="text-xs text-emerald-400">
                        We found availability for your extension. Review the court breakdown below.
                      </p>
                    </div>

                    <div className="space-y-2">
                      {extModal.preview.allocations.map((alloc: any, idx: number) => (
                        <div key={idx} className="bg-sv-bg rounded-xl p-4 border border-[#2a2d3e] border-sv-border border-[#2a2d3e]">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-white font-bold">{alloc.turfName}</span>
                            <span className="text-xs px-2 py-1 bg-sv-surface-raised rounded text-gray-400 border border-[#2a2d3e] border-sv-border border-[#2a2d3e]">
                              {alloc.isSameCourt ? 'Current' : 'Alternative'}
                            </span>
                          </div>
                          <div className="text-sm text-emerald-400 font-semibold mb-2">
                            {formatIST(new Date(alloc.startTime), 'h:mm a')} - {formatIST(new Date(alloc.endTime), 'h:mm a')}
                          </div>
                          <div className="text-xs text-gray-500">
                            Amount: ₹{Number(alloc.price.toFixed(2))}
                          </div>
                        </div>
                      ))}
                    </div>

                    <div className="flex justify-between items-center pt-4 border-t border-sv-border border-[#2a2d3e]">
                      <span className="text-gray-400 text-sm">Total Additional Amount</span>
                      <span className="text-xl font-bold text-emerald-400">₹{Number(extModal.preview.totalPrice.toFixed(2))}</span>
                    </div>
                  </div>
                ) : (
                  <div className="bg-red-500/10 border border-[#2a2d3e] border-red-500/20 rounded-xl p-4 mb-6">
                    <p className="text-red-400 text-sm text-center font-semibold">{extModal.preview.message}</p>
                  </div>
                )
              ) : null}

              <button 
                onClick={confirmExtensionAction}
                disabled={extModal.loading || extModal.confirming || !extModal.preview?.available}
                className="w-full bg-blue-500 hover:bg-emerald-600 hover:bg-emerald-700 text-white rounded-lg py-3.5 font-bold text-lg transition-colors border-none cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {extModal.confirming ? "Confirming..." : <><FiCheck /> Confirm Extension</>}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>

      {/* Reschedule Modal */}
      <AnimatePresence>
      {rescheduleModal.show && rescheduleModal.booking && (
        <motion.div 
          key="reschedule-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 bg-black/80 backdrop-blur-sm flex items-center justify-center z-[100] p-4 overflow-y-auto"
        >
          <motion.div 
            key="reschedule-modal-content"
            initial={{ scale: 0.95, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.95, opacity: 0 }}
            className="bg-sv-surface border border-[#2a2d3e] border-sv-border border-[#2a2d3e] rounded-2xl w-full max-w-md shadow-2xl overflow-hidden flex flex-col my-8"
          >
            <div className="p-6 border-b border-sv-border border-[#2a2d3e] flex justify-between items-center">
              <h2 className="text-xl font-bold font-sans text-white">Reschedule Booking</h2>
              <button className="text-gray-500 hover:text-white" onClick={() => setRescheduleModal(prev => ({ ...prev, show: false }))}><FiX size={24} /></button>
            </div>
            
            <div className="p-6">
              <div className="mb-4 bg-sv-bg p-4 rounded-xl border border-[#2a2d3e] border-sv-border border-[#2a2d3e]">
                <p className="text-sm text-gray-400">Current Slot</p>
                <p className="text-white font-bold">{formatIST(new Date(rescheduleModal.booking.startTime), 'MMM d, yyyy h:mm a')}</p>
              </div>

              <div className="space-y-4 mb-6">
                <div>
                  <label className="block text-xs uppercase tracking-wider font-semibold text-gray-500 mb-2">New Date</label>
                  <input 
                    type="date" 
                    value={rescheduleModal.newDate}
                    onChange={e => setRescheduleModal(prev => ({ ...prev, newDate: e.target.value }))}
                    className="w-full bg-sv-surface-raised border border-[#2a2d3e] border-sv-border border-[#2a2d3e] rounded-lg px-4 py-3 text-white focus:border-sv-warning-border border-[#2a2d3e] focus:ring-2 focus:ring-sv-brand focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs uppercase tracking-wider font-semibold text-gray-500 mb-2">New Start Time</label>
                  <input 
                    type="time" 
                    value={rescheduleModal.newTime}
                    onChange={e => setRescheduleModal(prev => ({ ...prev, newTime: e.target.value }))}
                    className="w-full bg-sv-surface-raised border border-[#2a2d3e] border-sv-border border-[#2a2d3e] rounded-lg px-4 py-3 text-white focus:border-sv-warning-border border-[#2a2d3e] focus:ring-2 focus:ring-sv-brand focus:outline-none"
                  />
                </div>
              </div>

              <button 
                onClick={handleRescheduleSubmit}
                disabled={rescheduleModal.loading}
                className="w-full bg-yellow-500 hover:bg-yellow-600 text-white rounded-lg py-3.5 font-bold text-lg transition-colors border-none cursor-pointer flex items-center justify-center gap-2 disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {rescheduleModal.loading ? "Checking..." : <><FiCalendar /> Confirm Reschedule</>}
              </button>
            </div>
          </motion.div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  );
}
