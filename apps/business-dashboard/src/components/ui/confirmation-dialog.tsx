'use client';

import React from 'react';
import { Modal, ModalFooter } from './modal';
import { Button } from './button';
import { cn } from '@/lib/utils';

export interface ConfirmationDialogProps {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  message: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info' | 'success';
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
  isLoading?: boolean;
  isDisabled?: boolean;
  size?: 'sm' | 'md' | 'lg';
  children?: React.ReactNode;
}

const variantConfig = {
  danger: {
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className="w-6 h-6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3.75m-9.303 3.376c-.866 1.5.217 3.374 1.948 3.374h14.71c1.73 0 2.813-1.874 1.948-3.374L13.949 3.378c-.866-1.5-3.032-1.5-3.898 0L2.697 16.126zM12 15.75h.007v.008H12v-.008z"
        />
      </svg>
    ),
    iconBg: 'bg-red-100',
    iconColor: 'text-red-600',
    buttonVariant: 'danger' as const,
  },
  warning: {
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className="w-6 h-6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M12 9v3.75m9-.75a9 9 0 11-18 0 9 9 0 0118 0zm-9 3.75h.008v.008H12v-.008z"
        />
      </svg>
    ),
    iconBg: 'bg-yellow-100',
    iconColor: 'text-yellow-600',
    buttonVariant: 'primary' as const,
  },
  info: {
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className="w-6 h-6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M11.25 11.25l.041-.02a.75.75 0 011.063.852l-.708 2.836a.75.75 0 001.063.853l.041-.021M21 12a9 9 0 11-18 0 9 9 0 0118 0zm-9-3.75h.008v.008H12V8.25z"
        />
      </svg>
    ),
    iconBg: 'bg-blue-100',
    iconColor: 'text-blue-600',
    buttonVariant: 'primary' as const,
  },
  success: {
    icon: (
      <svg
        xmlns="http://www.w3.org/2000/svg"
        fill="none"
        viewBox="0 0 24 24"
        strokeWidth={1.5}
        stroke="currentColor"
        className="w-6 h-6"
      >
        <path
          strokeLinecap="round"
          strokeLinejoin="round"
          d="M9 12.75L11.25 15 15 9.75M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
        />
      </svg>
    ),
    iconBg: 'bg-green-100',
    iconColor: 'text-green-600',
    buttonVariant: 'primary' as const,
  },
};

export function ConfirmationDialog({
  isOpen,
  onClose,
  title,
  message,
  description,
  confirmText,
  cancelText = 'Cancel',
  variant = 'danger',
  onConfirm,
  onCancel,
  isLoading = false,
  isDisabled = false,
  size = 'sm',
  children,
}: ConfirmationDialogProps) {
  const config = variantConfig[variant];

  const handleConfirm = async () => {
    await onConfirm();
    onClose();
  };

  const handleCancel = () => {
    onCancel?.();
    onClose();
  };

  // Default confirm text based on variant
  const defaultConfirmText = {
    danger: 'Delete',
    warning: 'Continue',
    info: 'OK',
    success: 'OK',
  };

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      size={size}
      showCloseButton={false}
      closeOnEsc={!isLoading}
      closeOnOverlayClick={!isLoading}
    >
      <div className="sm:flex sm:items-start">
        {/* Icon */}
        <div
          className={cn(
            'mx-auto flex h-12 w-12 flex-shrink-0 items-center justify-center rounded-full sm:mx-0 sm:h-10 sm:w-10',
            config.iconBg,
          )}
        >
          <span className={config.iconColor}>{config.icon}</span>
        </div>

        {/* Content */}
        <div className="mt-3 text-center sm:ml-4 sm:mt-0 sm:text-left flex-1">
          <h3 className="text-lg font-semibold text-gray-900">{title}</h3>
          <div className="mt-2">
            <p className="text-sm text-gray-500">{message}</p>
            {description && <p className="mt-1 text-sm text-gray-400">{description}</p>}
          </div>
          {children && <div className="mt-4">{children}</div>}
        </div>
      </div>

      <ModalFooter className="mt-5 sm:mt-4">
        <Button variant="outline" onClick={handleCancel} disabled={isLoading || isDisabled}>
          {cancelText}
        </Button>
        <Button
          variant={config.buttonVariant}
          onClick={handleConfirm}
          isLoading={isLoading}
          disabled={isDisabled}
        >
          {confirmText || defaultConfirmText[variant]}
        </Button>
      </ModalFooter>
    </Modal>
  );
}

// Hook for easier usage
export interface UseConfirmationDialogOptions {
  title: string;
  message: string;
  description?: string;
  confirmText?: string;
  cancelText?: string;
  variant?: 'danger' | 'warning' | 'info' | 'success';
  onConfirm: () => void | Promise<void>;
  onCancel?: () => void;
}

export function useConfirmationDialog() {
  const [state, setState] = React.useState<{
    isOpen: boolean;
    options: UseConfirmationDialogOptions | null;
    isLoading: boolean;
  }>({
    isOpen: false,
    options: null,
    isLoading: false,
  });

  const confirm = React.useCallback((options: UseConfirmationDialogOptions) => {
    setState({
      isOpen: true,
      options,
      isLoading: false,
    });
  }, []);

  const close = React.useCallback(() => {
    setState((prev) => ({
      ...prev,
      isOpen: false,
    }));
  }, []);

  const handleConfirm = React.useCallback(async () => {
    if (!state.options) return;

    setState((prev) => ({ ...prev, isLoading: true }));
    try {
      await state.options.onConfirm();
      close();
    } finally {
      setState((prev) => ({ ...prev, isLoading: false }));
    }
  }, [state.options, close]);

  const handleCancel = React.useCallback(() => {
    state.options?.onCancel?.();
    close();
  }, [state.options, close]);

  const ConfirmDialog = React.useMemo(() => {
    if (!state.options) return null;

    return (
      <ConfirmationDialog
        isOpen={state.isOpen}
        onClose={close}
        title={state.options.title}
        message={state.options.message}
        description={state.options.description}
        confirmText={state.options.confirmText}
        cancelText={state.options.cancelText}
        variant={state.options.variant}
        onConfirm={handleConfirm}
        onCancel={handleCancel}
        isLoading={state.isLoading}
      />
    );
  }, [state, close, handleConfirm, handleCancel]);

  return {
    confirm,
    close,
    ConfirmDialog,
    isOpen: state.isOpen,
    isLoading: state.isLoading,
  };
}

export default ConfirmationDialog;
