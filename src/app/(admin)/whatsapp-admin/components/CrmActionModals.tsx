import React, { useState, useEffect } from "react";
import { toast } from "react-hot-toast";
import { FiGift, FiUserPlus, FiAward } from "react-icons/fi";
import { Modal, Button, Input, Select } from "@/components/admin/ui";

export function GenerateCouponModal({
  phone,
  members,
  onClose,
  onCouponGenerated,
}: {
  phone: string;
  members: any[];
  onClose: () => void;
  onCouponGenerated: (code: string, amount: number) => void;
}) {
  const [amount, setAmount] = useState(100);
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || "");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/admin/whatsapp-crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "GENERATE_COUPON",
          phone,
          memberId: selectedMemberId,
          discountAmount: amount,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Coupon generated successfully");
        onCouponGenerated(data.coupon.code, amount);
      } else {
        toast.error(data.error || "Failed to generate coupon");
      }
    } catch {
      toast.error("Error generating coupon");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="sm"
      title={
        <span className="inline-flex items-center gap-2">
          <FiGift className="text-sv-brand" /> Generate Coupon
        </span>
      }
      description={`Create a one-time discount code for +91 ${phone}.`}
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {members.length > 1 && (
          <Select
            label="Select Family Member"
            value={selectedMemberId}
            onChange={(e) => setSelectedMemberId(e.target.value)}
            options={members.map((m) => ({ label: m.name, value: m.id }))}
            required
          />
        )}
        <Input
          label="Discount Amount (₹)"
          type="number"
          value={amount}
          onChange={(e) => setAmount(Number(e.target.value))}
          min={1}
          required
          className="tabular-nums"
        />
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-sv-border-subtle">
          <Button variant="ghost" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button variant="primary" type="submit" isLoading={loading}>
            Generate Coupon
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function RegisterUserModal({
  phone,
  onClose,
  onSuccess,
}: {
  phone: string;
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [name, setName] = useState("");
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/admin/whatsapp-crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "REGISTER", phone, name }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("User registered successfully");
        onSuccess();
      } else {
        toast.error(data.error || "Failed to register user");
      }
    } catch {
      toast.error("Error registering user");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="sm"
      title={
        <span className="inline-flex items-center gap-2">
          <FiUserPlus className="text-sv-info-text" /> Register User
        </span>
      }
      description="Create a member profile linked to this WhatsApp number."
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <Input label="Phone Number" type="text" value={phone} disabled className="tabular-nums" />
        <Input
          label="Full Name"
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Rahul Sharma"
          required
        />
        <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-sv-border-subtle">
          <Button variant="ghost" onClick={onClose} type="button">
            Cancel
          </Button>
          <Button variant="primary" type="submit" isLoading={loading}>
            Register User
          </Button>
        </div>
      </form>
    </Modal>
  );
}

export function AssignMembershipModal({
  phone,
  members,
  onClose,
  onSuccess,
}: {
  phone: string;
  members: any[];
  onClose: () => void;
  onSuccess: () => void;
}) {
  const [plans, setPlans] = useState<any[]>([]);
  const [selectedPlan, setSelectedPlan] = useState("");
  const [selectedMemberId, setSelectedMemberId] = useState(members[0]?.id || "");
  const [loading, setLoading] = useState(false);
  const [fetching, setFetching] = useState(true);

  useEffect(() => {
    fetch("/api/admin/whatsapp-crm")
      .then((res) => res.json())
      .then((data) => {
        if (data.success) {
          setPlans(data.plans);
          if (data.plans.length > 0) setSelectedPlan(data.plans[0].id);
        }
        setFetching(false);
      })
      .catch(() => setFetching(false));
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setLoading(true);
    try {
      const res = await fetch("/api/admin/whatsapp-crm", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "ASSIGN_MEMBERSHIP",
          phone,
          memberId: selectedMemberId,
          planId: selectedPlan,
        }),
      });
      const data = await res.json();
      if (data.success) {
        toast.success("Membership assigned successfully");
        onSuccess();
      } else {
        toast.error(data.error || "Failed to assign membership");
      }
    } catch {
      toast.error("Error assigning membership");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Modal
      isOpen
      onClose={onClose}
      size="sm"
      title={
        <span className="inline-flex items-center gap-2">
          <FiAward className="text-sv-success-text" /> Assign Membership
        </span>
      }
      description={`Instantly activate a membership for +91 ${phone} (Admin override).`}
    >
      {fetching ? (
        <div className="py-10 text-center text-sv-text-secondary text-sm">
          Loading plans...
        </div>
      ) : (
        <form onSubmit={handleSubmit} className="space-y-4">
          {members.length > 1 && (
            <Select
              label="Select Family Member"
              value={selectedMemberId}
              onChange={(e) => setSelectedMemberId(e.target.value)}
              options={members.map((m) => ({ label: m.name, value: m.id }))}
              required
            />
          )}
          <Select
            label="Select Plan"
            value={selectedPlan}
            onChange={(e) => setSelectedPlan(e.target.value)}
            required
          >
            <option value="" disabled className="bg-sv-surface text-sv-text">
              Select a plan
            </option>
            {plans.map((p) => (
              <option key={p.id} value={p.id} className="bg-sv-surface text-sv-text">
                {p.name} ({p.durationInDays} days)
              </option>
            ))}
          </Select>
          <div className="flex flex-col-reverse sm:flex-row justify-end gap-2.5 pt-4 border-t border-sv-border-subtle">
            <Button variant="ghost" onClick={onClose} type="button">
              Cancel
            </Button>
            <Button variant="primary" type="submit" isLoading={loading} disabled={!selectedPlan}>
              Assign Membership
            </Button>
          </div>
        </form>
      )}
    </Modal>
  );
}
