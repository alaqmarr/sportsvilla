"use client";
import { useState, useMemo } from "react";
import { useRouter } from "next/navigation";
import { createPlan, updatePlan, deletePlan } from "@/modules/plans/plans.action";
import { useAlert } from "@/components/AlertProvider";
import { FiTrash2, FiEdit2, FiPlus, FiCheck, FiUsers, FiClock, FiLayers } from "react-icons/fi";
import { PageHeader, Card, Badge, Button, Modal, Input, Select } from "@/components/admin/ui";

export default function PlansClient({ initialPlans, sports }: { initialPlans: any[]; sports: any[] }) {
  const { showAlert, showConfirm } = useAlert();
  const router = useRouter();
  const [plans, setPlans] = useState(initialPlans);
  const [activeTab, setActiveTab] = useState<"STANDARD" | "HOURLY">("STANDARD");
  const [showModal, setShowModal] = useState(false);

  const [editingId, setEditingId] = useState("");
  const [name, setName] = useState("");
  const [sportId, setSportId] = useState("");
  const [planType, setPlanType] = useState<"STANDARD" | "HOURLY">("STANDARD");
  const [totalHours, setTotalHours] = useState<number>(15);
  const [durationInDays, setDurationInDays] = useState(30);
  const [price, setPrice] = useState(0);
  const [slotsPerDay, setSlotsPerDay] = useState(1);
  const [isFamilyPlan, setIsFamilyPlan] = useState(false);
  const [familySize, setFamilySize] = useState<number | "">("");
  const [rewardPointsOnPurchase, setRewardPointsOnPurchase] = useState<number>(0);
  const [rewardPointsPerCheckin, setRewardPointsPerCheckin] = useState<number>(0);
  const [loading, setLoading] = useState(false);

  const standardPlans = useMemo(
    () => plans.filter((p) => (p.planType || "STANDARD") !== "HOURLY"),
    [plans]
  );
  const hourlyPlans = useMemo(
    () => plans.filter((p) => p.planType === "HOURLY"),
    [plans]
  );
  const displayedPlans = activeTab === "HOURLY" ? hourlyPlans : standardPlans;

  function openCreateModal() {
    setEditingId("");
    setName("");
    setSportId(sports[0]?.id || "");
    setPlanType(activeTab);
    setTotalHours(15);
    setDurationInDays(30);
    setPrice(1000);
    setSlotsPerDay(activeTab === "HOURLY" ? 15 : 1);
    setIsFamilyPlan(false);
    setFamilySize("");
    setRewardPointsOnPurchase(0);
    setRewardPointsPerCheckin(0);
    setShowModal(true);
  }

  function openEditModal(plan: any) {
    const type: "STANDARD" | "HOURLY" = plan.planType === "HOURLY" ? "HOURLY" : "STANDARD";
    setEditingId(plan.id);
    setName(plan.name);
    setSportId(plan.sportId);
    setPlanType(type);
    setTotalHours(plan.totalHours || 15);
    setDurationInDays(plan.durationInDays);
    setPrice(plan.price);
    setSlotsPerDay(plan.slotsPerDay || 1);
    setIsFamilyPlan(plan.isFamilyPlan || false);
    setFamilySize(plan.familySize || "");
    setRewardPointsOnPurchase(plan.rewardPointsOnPurchase || 0);
    setRewardPointsPerCheckin(plan.rewardPointsPerCheckin || 0);
    setShowModal(true);
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const payload = {
        name,
        sportId,
        planType,
        totalHours: planType === "HOURLY" ? Number(totalHours) : null,
        durationInDays: Number(durationInDays),
        price: Number(price),
        slotsPerDay: planType === "HOURLY" ? Number(totalHours) : Number(slotsPerDay),
        isFamilyPlan,
        familySize: isFamilyPlan ? Number(familySize) : null,
        rewardPointsOnPurchase: Number(rewardPointsOnPurchase),
        rewardPointsPerCheckin: Number(rewardPointsPerCheckin),
      };

      if (editingId) {
        await updatePlan(editingId, payload);
        showAlert("Plan Updated", `The ${planType === "HOURLY" ? "hourly package" : "membership plan"} '${name}' has been updated.`, "success");
      } else {
        await createPlan(payload);
        showAlert("Plan Created", `A new ${planType === "HOURLY" ? "hourly package" : "membership plan"} '${name}' has been added.`, "success");
      }
      setShowModal(false);
      window.location.reload();
    } catch {
      showAlert("Save Failed", "There was an error saving the membership plan. Please verify the details.", "error");
    }
    setLoading(false);
  }

  async function handleDelete(id: string) {
    showConfirm(
      "Confirm Deletion",
      "Are you sure you want to delete this membership plan?",
      async () => {
        try {
          await deletePlan(id);
          setPlans(plans.filter((p) => p.id !== id));
          showAlert("Plan Deleted", "The membership plan has been permanently removed.", "success");
        } catch {
          showAlert("Deletion Blocked", "Cannot delete this plan because there are active members currently enrolled in it.", "error");
        }
      },
      undefined,
      "Delete",
      "Cancel",
      "error"
    );
  }

  return (
    <div className="space-y-6 pb-20 font-sans">
      <PageHeader
        title="Membership Plans"
        subtitle="Manage standard daily-access memberships and staff-assigned hourly packages separately."
        actions={
          <Button onClick={openCreateModal} leftIcon={<FiPlus />} variant="primary">
            {activeTab === "HOURLY" ? "Create Hourly Package" : "Create Standard Plan"}
          </Button>
        }
      />

      {/* Separated tabs for Standard Plans vs Hourly Packages */}
      <div className="inline-flex p-1 bg-sv-surface border border-sv-border rounded-sv-md gap-1">
        <button
          type="button"
          onClick={() => setActiveTab("STANDARD")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-sv-sm text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === "STANDARD"
              ? "bg-sv-brand text-white"
              : "text-sv-text-muted hover:text-sv-text hover:bg-sv-surface-raised"
          }`}
        >
          <FiLayers size={15} />
          Standard Plans ({standardPlans.length})
        </button>
        <button
          type="button"
          onClick={() => setActiveTab("HOURLY")}
          className={`inline-flex items-center gap-2 px-4 py-2 rounded-sv-sm text-sm font-semibold transition-colors cursor-pointer ${
            activeTab === "HOURLY"
              ? "bg-sv-brand text-white"
              : "text-sv-text-muted hover:text-sv-text hover:bg-sv-surface-raised"
          }`}
        >
          <FiClock size={15} />
          Hourly Packages ({hourlyPlans.length})
        </button>
      </div>

      {displayedPlans.length === 0 ? (
        <Card variant="default" className="p-12 text-center">
          <div className="w-12 h-12 rounded-full bg-sv-brand-subtle text-sv-brand mx-auto mb-3 flex items-center justify-center">
            {activeTab === "HOURLY" ? <FiClock size={22} /> : <FiLayers size={22} />}
          </div>
          <h3 className="text-base font-bold text-sv-text mb-1">
            {activeTab === "HOURLY" ? "No Hourly Packages Yet" : "No Standard Plans Yet"}
          </h3>
          <p className="text-sm text-sv-text-muted mb-5 max-w-md mx-auto">
            {activeTab === "HOURLY"
              ? "Create hour-based packages (e.g. 15 hours valid between start and end dates). These are excluded from standard self-service plans."
              : "Create daily check-in subscription plans for your facility sports."}
          </p>
          <Button onClick={openCreateModal} leftIcon={<FiPlus />} variant="primary">
            {activeTab === "HOURLY" ? "Create Hourly Package" : "Create Standard Plan"}
          </Button>
        </Card>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {displayedPlans.map((plan) => {
            const isHourly = plan.planType === "HOURLY";
            return (
              <Card key={plan.id} variant="default" className="flex flex-col justify-between p-6">
                <div>
                  <div className="flex justify-between items-start gap-2">
                    <div className="flex flex-wrap gap-1.5">
                      <Badge variant="info" size="sm">
                        {plan.sport.name}
                      </Badge>
                      {isHourly && (
                        <Badge variant="warning" size="sm">
                          Hourly Package
                        </Badge>
                      )}
                    </div>
                    <div className="flex gap-1.5">
                      <Button variant="ghost" size="icon" onClick={() => openEditModal(plan)} title="Edit">
                        <FiEdit2 size={14} />
                      </Button>
                      <Button variant="danger" size="icon" onClick={() => handleDelete(plan.id)} title="Delete">
                        <FiTrash2 size={14} />
                      </Button>
                    </div>
                  </div>

                  <h3 className="text-lg font-semibold text-sv-text mt-4">{plan.name}</h3>
                  <div className="text-3xl font-bold text-sv-text mt-1 mb-5">
                    ₹{plan.price.toLocaleString()}
                  </div>

                  <ul className="space-y-3 text-sm text-sv-text-secondary">
                    {isHourly ? (
                      <>
                        <li className="flex items-center gap-3 text-sv-text font-medium">
                          <FiClock className="text-sv-warning-text text-lg flex-shrink-0" />
                          {plan.totalHours || 0} Hours / Check-ins included
                        </li>
                        <li className="flex items-center gap-3">
                          <FiCheck className="text-sv-status-success text-lg flex-shrink-0" />
                          Default validity: {plan.durationInDays} days (editable on assignment)
                        </li>
                      </>
                    ) : (
                      <>
                        <li className="flex items-center gap-3">
                          <FiCheck className="text-sv-status-success text-lg flex-shrink-0" />
                          Valid for {plan.durationInDays} days
                        </li>
                        <li className="flex items-center gap-3">
                          <FiCheck className="text-sv-status-success text-lg flex-shrink-0" />
                          {plan.slotsPerDay} Check-In{plan.slotsPerDay > 1 ? "s" : ""} per day limit
                        </li>
                      </>
                    )}
                    <li className="flex items-center gap-3">
                      <FiCheck className="text-sv-status-success text-lg flex-shrink-0" />
                      Access to {plan.sport.name} facilities
                    </li>
                    {plan.isFamilyPlan && (
                      <li className="flex items-center gap-3">
                        <FiUsers className="text-sv-status-info text-lg flex-shrink-0" />
                        Family Plan (Up to {plan.familySize} members)
                      </li>
                    )}
                    {plan.rewardPointsOnPurchase > 0 && (
                      <li className="flex items-center gap-3 text-sv-brand font-medium">
                        <span className="text-lg flex-shrink-0 font-bold">★</span>
                        Earn {plan.rewardPointsOnPurchase} pts on purchase
                      </li>
                    )}
                    {plan.rewardPointsPerCheckin > 0 && (
                      <li className="flex items-center gap-3 text-sv-brand font-medium">
                        <span className="text-lg flex-shrink-0 font-bold">★</span>
                        Earn {plan.rewardPointsPerCheckin} pts per check-in
                      </li>
                    )}
                    <li className="flex items-center gap-3 text-sv-brand font-semibold mt-2 pt-2 border-t border-sv-border-subtle">
                      <FiUsers className="text-lg flex-shrink-0" />
                      {plan._count?.memberships || 0} Active Enrollments
                    </li>
                  </ul>
                </div>

                <div className="mt-6 pt-4 border-t border-sv-border-subtle">
                  <Button
                    variant="secondary"
                    onClick={() => router.push(`/plans/${plan.id}`)}
                    className="w-full"
                  >
                    View Plan Details
                  </Button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        isOpen={showModal}
        onClose={() => setShowModal(false)}
        title={editingId ? "Edit Plan" : "Create New Plan"}
        size="md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-1.5">
            <label className="block text-xs font-semibold text-sv-text-secondary">Plan Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setPlanType("STANDARD")}
                className={`px-3 py-2.5 rounded-sv-sm border text-sm font-semibold transition-colors cursor-pointer ${
                  planType === "STANDARD"
                    ? "bg-sv-brand-subtle border-sv-brand text-sv-brand"
                    : "bg-sv-bg border-sv-border text-sv-text-muted hover:text-sv-text"
                }`}
              >
                Standard Membership
              </button>
              <button
                type="button"
                onClick={() => {
                  setPlanType("HOURLY");
                  if (totalHours < 1) setTotalHours(15);
                }}
                className={`px-3 py-2.5 rounded-sv-sm border text-sm font-semibold transition-colors cursor-pointer ${
                  planType === "HOURLY"
                    ? "bg-sv-warning-subtle border-sv-warning-border text-sv-warning-text"
                    : "bg-sv-bg border-sv-border text-sv-text-muted hover:text-sv-text"
                }`}
              >
                Hourly Package
              </button>
            </div>
            {planType === "HOURLY" && (
              <p className="text-xs text-sv-text-muted">
                Hourly packages are staff-assigned only and excluded from standard self-service plans.
              </p>
            )}
          </div>

          <Input
            label="Plan Name"
            type="text"
            required
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder={planType === "HOURLY" ? "e.g. 15-Hour Swimming Pack" : "e.g. Monthly Pro"}
          />

          <Select
            label="Target Sport"
            required
            value={sportId}
            onChange={(e) => setSportId(e.target.value)}
            options={[
              { label: "-- Select Sport --", value: "" },
              ...sports.map((s) => ({ label: s.name, value: s.id })),
            ]}
          />

          <div className="grid grid-cols-2 gap-4">
            <Input
              label="Price (₹)"
              type="number"
              required
              min={0}
              value={price}
              onChange={(e) => setPrice(Number(e.target.value))}
            />
            <Input
              label={planType === "HOURLY" ? "Default Validity (Days)" : "Duration (Days)"}
              type="number"
              required
              min={1}
              value={durationInDays}
              onChange={(e) => setDurationInDays(Number(e.target.value))}
            />
          </div>

          {planType === "HOURLY" ? (
            <Input
              label="Total Hours / Check-ins Included"
              type="number"
              required
              min={1}
              value={totalHours}
              onChange={(e) => setTotalHours(Number(e.target.value))}
              helperText="e.g. 15 allows 15 total check-ins between the assigned start date and end date."
            />
          ) : (
            <Input
              label="Daily Check-ins Allowed"
              type="number"
              required
              min={1}
              value={slotsPerDay}
              onChange={(e) => setSlotsPerDay(Number(e.target.value))}
              helperText="Maximum number of times a member can mark attendance per day with this plan."
            />
          )}

          <div className="bg-sv-surface-raised border border-sv-border rounded-sv-md p-4 space-y-3">
            <label className="flex items-center gap-3 cursor-pointer">
              <input
                type="checkbox"
                className="w-4 h-4 rounded border-sv-border bg-sv-bg text-sv-brand focus:ring-sv-brand"
                checked={isFamilyPlan}
                onChange={(e) => setIsFamilyPlan(e.target.checked)}
              />
              <div>
                <div className="text-sm font-medium text-sv-text">This is a Family Plan</div>
                <div className="text-xs text-sv-text-muted">Allows multiple family members under a single assignment</div>
              </div>
            </label>

            {isFamilyPlan && (
              <div className="pt-3 border-t border-sv-border-subtle">
                <Input
                  label="Maximum Family Members Allowed"
                  type="number"
                  required={isFamilyPlan}
                  min={2}
                  value={familySize}
                  onChange={(e) => setFamilySize(Number(e.target.value))}
                  placeholder="e.g. 4"
                />
              </div>
            )}
          </div>

          <div className="bg-sv-surface-raised border border-sv-border rounded-sv-md p-4 space-y-3">
            <h4 className="text-xs font-semibold text-sv-brand">Loyalty Rewards</h4>
            <div className="grid grid-cols-2 gap-4">
              <Input
                label="Points on Purchase"
                type="number"
                min={0}
                value={rewardPointsOnPurchase}
                onChange={(e) => setRewardPointsOnPurchase(Number(e.target.value))}
              />
              <Input
                label="Points per Check-in"
                type="number"
                min={0}
                value={rewardPointsPerCheckin}
                onChange={(e) => setRewardPointsPerCheckin(Number(e.target.value))}
              />
            </div>
          </div>

          <Button type="submit" variant="primary" isLoading={loading} className="w-full mt-4">
            {loading ? "Saving..." : "Publish Plan"}
          </Button>
        </form>
      </Modal>
    </div>
  );
}
