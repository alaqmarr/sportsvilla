"use client";
import { createContext, useContext, useState, useEffect, useCallback, ReactNode } from "react";
import { usePathname } from "next/navigation";
import { FiCheckCircle, FiXCircle, FiInfo, FiAlertTriangle, FiX } from "react-icons/fi";

type AlertType = "success" | "error" | "info" | "warning";

interface AlertAction {
  label: string;
  onClick: () => unknown;
  style?: "primary" | "secondary" | "danger";
}

interface AlertState {
  title: string;
  message: string;
  type: AlertType;
  actions?: AlertAction[];
  hideCloseBtn?: boolean;
}

interface AlertContextType {
  showAlert: (
    titleOrMessage: string,
    messageOrType?: string,
    type?: AlertType,
    options?: { actions?: AlertAction[]; hideCloseBtn?: boolean }
  ) => void;
  showConfirm: (
    title: string,
    message: string,
    onConfirm: () => void,
    onCancel?: () => void,
    confirmText?: string,
    cancelText?: string,
    type?: AlertType
  ) => void;
}

const AlertContext = createContext<AlertContextType | undefined>(undefined);

export function AlertProvider({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const isPlayRoute = Boolean(pathname?.startsWith("/play"));

  const [alert, setAlert] = useState<AlertState | null>(null);
  const [pendingActionIdx, setPendingActionIdx] = useState<number | null>(null);

  const showAlert = useCallback(
    (
      titleOrMessage: string,
      messageOrType?: string,
      type?: AlertType,
      options?: { actions?: AlertAction[]; hideCloseBtn?: boolean }
    ) => {
      let title = "";
      let message = "";
      let alertType: AlertType = "info";

      if (type !== undefined) {
        title = titleOrMessage;
        message = messageOrType as string;
        alertType = type;
      } else if (
        messageOrType === "success" ||
        messageOrType === "error" ||
        messageOrType === "info" ||
        messageOrType === "warning"
      ) {
        message = titleOrMessage;
        alertType = messageOrType as AlertType;
        title =
          alertType === "success"
            ? "Success"
            : alertType === "error"
            ? "Error"
            : alertType === "warning"
            ? "Warning"
            : "Information";
      } else if (messageOrType) {
        title = titleOrMessage;
        message = messageOrType;
        alertType = "info";
      } else {
        message = titleOrMessage;
        alertType = "info";
        title = "Information";
      }
      setPendingActionIdx(null);
      setAlert({
        title,
        message,
        type: alertType,
        actions: options?.actions,
        hideCloseBtn: options?.hideCloseBtn,
      });
    },
    []
  );

  const showConfirm = useCallback(
    (
      title: string,
      message: string,
      onConfirm: () => void,
      onCancel?: () => void,
      confirmText = "Confirm",
      cancelText = "Cancel",
      type: AlertType = "warning"
    ) => {
      setPendingActionIdx(null);
      setAlert({
        title,
        message,
        type,
        hideCloseBtn: true,
        actions: [
          {
            label: cancelText,
            style: "secondary",
            onClick: onCancel || (() => {}),
          },
          {
            label: confirmText,
            style: type === "error" || type === "warning" ? "danger" : "primary",
            onClick: onConfirm,
          },
        ],
      });
    },
    []
  );

  const closeAlert = useCallback(() => {
    if (pendingActionIdx !== null) return;
    setAlert(null);
  }, [pendingActionIdx]);

  // Only auto-dismiss passive alerts — NEVER auto-dismiss dialogs that expect a user action.
  useEffect(() => {
    if (alert && alert.type !== "error" && (!alert.actions || alert.actions.length === 0)) {
      const timer = setTimeout(() => {
        setAlert(null);
      }, 3500);
      return () => clearTimeout(timer);
    }
  }, [alert]);

  useEffect(() => {
    if (!alert) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && pendingActionIdx === null) {
        e.stopPropagation();
        setAlert(null);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [alert, pendingActionIdx]);

  const iconPalette = isPlayRoute
    ? {
        success: "bg-emerald-50 text-emerald-600 border-emerald-200",
        error: "bg-red-50 text-red-600 border-red-200",
        warning: "bg-amber-50 text-amber-600 border-amber-200",
        info: "bg-blue-50 text-blue-600 border-blue-200",
      }
    : {
        success: "bg-sv-success-subtle text-sv-success-text border-sv-success-border",
        error: "bg-sv-error-subtle text-sv-error-text border-sv-error-border",
        warning: "bg-sv-warning-subtle text-sv-warning-text border-sv-warning-border",
        info: "bg-sv-info-subtle text-sv-info-text border-sv-info-border",
      };

  const surfaceClasses = isPlayRoute
    ? "bg-play-surface border border-play-border text-play-text shadow-xl"
    : "bg-sv-surface border border-sv-border ring-1 ring-white/5 text-sv-text shadow-sv-xl";

  const messageClasses = isPlayRoute ? "text-play-text-secondary" : "text-sv-text-secondary";
  const closeIconClasses = isPlayRoute
    ? "text-play-text-muted hover:text-play-text hover:bg-play-surface-hover focus-visible:ring-play-brand"
    : "text-sv-text-secondary hover:text-sv-text hover:bg-sv-surface-hover focus-visible:ring-sv-brand";
  const footerDividerClasses = isPlayRoute
    ? "border-t border-play-border-subtle bg-play-surface-alt/60"
    : "border-t border-sv-border-subtle bg-sv-surface-raised/80";

  return (
    <AlertContext.Provider value={{ showAlert, showConfirm }}>
      {children}
      {alert && (
        <div
          className="fixed inset-0 bg-black/70 backdrop-blur-sm flex items-center justify-center z-[99999] p-4 sm:p-6 sv-modal-backdrop"
          role="alertdialog"
          aria-modal="true"
          onClick={(e) => {
            if (e.target === e.currentTarget && pendingActionIdx === null && (!alert.actions || alert.actions.length === 0)) {
              closeAlert();
            }
          }}
        >
          <div className={`w-full max-w-md sm:max-w-lg rounded-2xl overflow-hidden sv-modal-panel ${surfaceClasses}`}>
            <div className="p-6 sm:p-7 flex items-start gap-4">
              <div
                className={`w-12 h-12 rounded-xl border flex items-center justify-center flex-shrink-0 ${iconPalette[alert.type]}`}
              >
                {alert.type === "success" && <FiCheckCircle size={24} />}
                {alert.type === "error" && <FiXCircle size={24} />}
                {alert.type === "warning" && <FiAlertTriangle size={24} />}
                {alert.type === "info" && <FiInfo size={24} />}
              </div>

              <div className="flex-1 min-w-0">
                <h2 className="text-lg font-bold font-sans tracking-tight mb-1.5">
                  {alert.title}
                </h2>
                <p className={`text-sm leading-relaxed break-words ${messageClasses}`}>
                  {alert.message}
                </p>
              </div>

              {!alert.hideCloseBtn && (
                <button
                  type="button"
                  onClick={closeAlert}
                  aria-label="Close alert"
                  className={`w-8 h-8 rounded-lg flex items-center justify-center flex-shrink-0 transition-colors cursor-pointer focus-visible:outline-none focus-visible:ring-2 ${closeIconClasses}`}
                >
                  <FiX size={18} />
                </button>
              )}
            </div>

            <div className={`px-6 py-4 flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 ${footerDividerClasses}`}>
              {!alert.hideCloseBtn && (!alert.actions || alert.actions.length === 0) && (
                <button
                  type="button"
                  className={`w-full sm:w-auto rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer transition-colors focus-visible:outline-none focus-visible:ring-2 ${
                    alert.type === "error"
                      ? isPlayRoute
                        ? "border border-red-300 text-red-700 hover:bg-red-50 focus-visible:ring-red-500"
                        : "border border-sv-error-border text-sv-error-text hover:bg-sv-error-subtle focus-visible:ring-sv-status-error"
                      : isPlayRoute
                      ? "bg-play-surface border border-play-border hover:bg-play-surface-hover text-play-text focus-visible:ring-play-brand"
                      : "bg-sv-surface border border-sv-border hover:bg-sv-surface-hover text-sv-text focus-visible:ring-sv-brand"
                  }`}
                  onClick={closeAlert}
                >
                  Dismiss
                </button>
              )}

              {alert.actions?.map((action, idx) => {
                let btnClass = "";
                if (action.style === "danger") {
                  btnClass = "bg-red-600 hover:bg-red-500 text-white border border-transparent focus-visible:ring-red-500";
                } else if (action.style === "secondary") {
                  btnClass = isPlayRoute
                    ? "bg-play-surface border border-play-border hover:bg-play-surface-hover text-play-text focus-visible:ring-play-brand"
                    : "bg-sv-surface border border-sv-border hover:bg-sv-surface-hover text-sv-text focus-visible:ring-sv-brand";
                } else {
                  btnClass = isPlayRoute
                    ? "bg-play-brand hover:bg-play-brand-hover text-white border border-transparent focus-visible:ring-play-brand"
                    : "bg-sv-brand hover:bg-sv-brand-hover text-white border border-transparent focus-visible:ring-sv-brand";
                }
                const isPending = pendingActionIdx === idx;
                return (
                  <button
                    key={idx}
                    type="button"
                    disabled={pendingActionIdx !== null}
                    className={`w-full sm:w-auto rounded-lg px-5 py-2.5 text-sm font-semibold cursor-pointer transition-colors disabled:opacity-60 disabled:cursor-not-allowed focus-visible:outline-none focus-visible:ring-2 ${btnClass}`}
                    onClick={async () => {
                      setPendingActionIdx(idx);
                      try {
                        const result = action.onClick();
                        if (result instanceof Promise) {
                          await result;
                        }
                      } finally {
                        setPendingActionIdx(null);
                        setAlert(null);
                      }
                    }}
                  >
                    {isPending ? "Working..." : action.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      )}
    </AlertContext.Provider>
  );
}

export function useAlert() {
  const context = useContext(AlertContext);
  if (!context) throw new Error("useAlert must be used within AlertProvider");
  return context;
}
