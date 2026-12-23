"use client";
import React, { useEffect, useCallback, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { FiX } from "react-icons/fi";

export type ModalSize = "sm" | "md" | "lg" | "xl" | "full";

export interface ModalProps {
  isOpen: boolean;
  onClose: () => void;
  title?: React.ReactNode;
  description?: React.ReactNode;
  size?: ModalSize;
  children: React.ReactNode;
  footer?: React.ReactNode;
  closeOnOverlayClick?: boolean;
  closeOnEsc?: boolean;
  className?: string;
}

const sizeStyles: Record<ModalSize, string> = {
  sm: "max-w-lg",
  md: "max-w-2xl",
  lg: "max-w-3xl",
  xl: "max-w-5xl",
  full: "max-w-[95vw] sm:max-w-6xl",
};

let openModalCount = 0;

export function Modal({
  isOpen,
  onClose,
  title,
  description,
  size = "md",
  children,
  footer,
  closeOnOverlayClick = true,
  closeOnEsc = true,
  className = "",
}: ModalProps) {
  const modalRef = useRef<HTMLDivElement>(null);
  const titleId = useId();
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
  }, []);

  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (closeOnEsc && e.key === "Escape") {
        e.stopPropagation();
        onClose();
      }
    },
    [closeOnEsc, onClose]
  );

  useEffect(() => {
    if (!isOpen) return;

    openModalCount += 1;
    if (openModalCount === 1) {
      document.body.style.overflow = "hidden";
    }
    window.addEventListener("keydown", handleKeyDown);

    return () => {
      openModalCount = Math.max(0, openModalCount - 1);
      if (openModalCount === 0) {
        document.body.style.overflow = "";
      }
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen, handleKeyDown]);

  if (!isOpen || !mounted) return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[110] flex items-center justify-center p-3 sm:p-6 overflow-y-auto bg-black/75 backdrop-blur-sm sv-modal-backdrop"
      onClick={(e) => {
        if (closeOnOverlayClick && e.target === e.currentTarget) {
          onClose();
        }
      }}
      aria-modal="true"
      aria-labelledby={title ? titleId : undefined}
      role="dialog"
    >
      <div
        ref={modalRef}
        className={`w-full bg-sv-surface border border-sv-border ring-1 ring-white/5 rounded-sv-lg shadow-sv-xl flex flex-col max-h-[90dvh] overflow-hidden my-auto sv-modal-panel ${sizeStyles[size]} ${className}`}
      >
        {(title || description) && (
          <div className="px-5 py-4 sm:px-6 sm:py-5 border-b border-sv-border-subtle bg-sv-surface-raised/60 flex items-start justify-between gap-4 flex-shrink-0">
            <div className="space-y-1 min-w-0 flex-1">
              {title && (
                <h3
                  id={titleId}
                  className="text-lg font-bold text-sv-text font-sans tracking-tight"
                >
                  {title}
                </h3>
              )}
              {description && (
                <p className="text-xs sm:text-sm text-sv-text-secondary leading-relaxed">
                  {description}
                </p>
              )}
            </div>

            <button
              type="button"
              onClick={onClose}
              className="w-9 h-9 rounded-sv-sm flex items-center justify-center text-sv-text-secondary hover:text-sv-text hover:bg-sv-surface-hover transition-colors flex-shrink-0 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sv-brand"
              aria-label="Close dialog"
            >
              <FiX className="text-lg" />
            </button>
          </div>
        )}

        <div className="p-5 sm:p-6 overflow-y-auto styled-scrollbar scroll-contain flex-1">
          {children}
        </div>

        {footer && (
          <div className="px-5 py-3.5 sm:px-6 sm:py-4 border-t border-sv-border-subtle bg-sv-surface-raised flex flex-col-reverse sm:flex-row sm:items-center sm:justify-end gap-2.5 flex-shrink-0">
            {footer}
          </div>
        )}
      </div>
    </div>,
    document.body
  );
}
