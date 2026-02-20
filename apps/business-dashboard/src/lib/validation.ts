/**
 * Form validation utilities
 * Provides common validation functions and patterns for form inputs
 */

// =============================================================================
// VALIDATION PATTERNS
// =============================================================================

export const patterns = {
  email: /^[^\s@]+@[^\s@]+\.[^\s@]+$/,
  phone: /^[+]?[(]?[0-9]{3}[)]?[-\s.]?[0-9]{3}[-\s.]?[0-9]{4,6}$/,
  url: /^(https?:\/\/)?([\da-z.-]+)\.([a-z.]{2,6})([/\w .-]*)*\/?$/,
  postalCode: /^\d{5}(-\d{4})?$/,
  creditCard: /^(?:4[0-9]{12}(?:[0-9]{3})?|5[1-5][0-9]{14}|3[47][0-9]{13}|6(?:011|5[0-9]{2})[0-9]{12})$/,
  alphanumeric: /^[a-zA-Z0-9]+$/,
  alphabetic: /^[a-zA-Z]+$/,
  numeric: /^[0-9]+$/,
  strongPassword: /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[@$!%*?&])[A-Za-z\d@$!%*?&]{8,}$/,
};

// =============================================================================
// VALIDATION RESULT TYPE
// =============================================================================

export interface ValidationResult {
  isValid: boolean;
  error?: string;
}

// =============================================================================
// FIELD VALIDATORS
// =============================================================================

/**
 * Validates that a field is not empty
 */
export function required(value: unknown, fieldName = 'This field'): ValidationResult {
  if (value === null || value === undefined) {
    return { isValid: false, error: `${fieldName} is required` };
  }
  if (typeof value === 'string' && value.trim() === '') {
    return { isValid: false, error: `${fieldName} is required` };
  }
  if (Array.isArray(value) && value.length === 0) {
    return { isValid: false, error: `${fieldName} is required` };
  }
  return { isValid: true };
}

/**
 * Validates email format
 */
export function email(value: string, _fieldName = 'Email'): ValidationResult {
  if (!value) return { isValid: true }; // Use required() for required check
  if (!patterns.email.test(value)) {
    return { isValid: false, error: `Please enter a valid email address` };
  }
  return { isValid: true };
}

/**
 * Validates phone number format
 */
export function phone(value: string, _fieldName = 'Phone'): ValidationResult {
  if (!value) return { isValid: true };
  // Remove common formatting characters for validation
  const cleaned = value.replace(/[\s\-().+]/g, '');
  if (cleaned.length < 10 || cleaned.length > 15) {
    return { isValid: false, error: `Please enter a valid phone number` };
  }
  if (!/^\d+$/.test(cleaned)) {
    return { isValid: false, error: `Phone number should only contain digits` };
  }
  return { isValid: true };
}

/**
 * Validates URL format
 */
export function url(value: string, _fieldName = 'URL'): ValidationResult {
  if (!value) return { isValid: true };
  try {
    new URL(value.startsWith('http') ? value : `https://${value}`);
    return { isValid: true };
  } catch {
    return { isValid: false, error: `Please enter a valid URL` };
  }
}

/**
 * Validates minimum length
 */
export function minLength(min: number, fieldName = 'This field') {
  return (value: string): ValidationResult => {
    if (!value) return { isValid: true };
    if (value.length < min) {
      return { isValid: false, error: `${fieldName} must be at least ${min} characters` };
    }
    return { isValid: true };
  };
}

/**
 * Validates maximum length
 */
export function maxLength(max: number, fieldName = 'This field') {
  return (value: string): ValidationResult => {
    if (!value) return { isValid: true };
    if (value.length > max) {
      return { isValid: false, error: `${fieldName} must be no more than ${max} characters` };
    }
    return { isValid: true };
  };
}

/**
 * Validates minimum value (for numbers)
 */
export function minValue(min: number, fieldName = 'Value') {
  return (value: number | string): ValidationResult => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num)) return { isValid: true };
    if (num < min) {
      return { isValid: false, error: `${fieldName} must be at least ${min}` };
    }
    return { isValid: true };
  };
}

/**
 * Validates maximum value (for numbers)
 */
export function maxValue(max: number, fieldName = 'Value') {
  return (value: number | string): ValidationResult => {
    const num = typeof value === 'string' ? parseFloat(value) : value;
    if (isNaN(num)) return { isValid: true };
    if (num > max) {
      return { isValid: false, error: `${fieldName} must be no more than ${max}` };
    }
    return { isValid: true };
  };
}

/**
 * Validates password strength
 */
export function password(value: string): ValidationResult {
  if (!value) return { isValid: true };

  const errors: string[] = [];

  if (value.length < 8) {
    errors.push('at least 8 characters');
  }
  if (!/[a-z]/.test(value)) {
    errors.push('a lowercase letter');
  }
  if (!/[A-Z]/.test(value)) {
    errors.push('an uppercase letter');
  }
  if (!/\d/.test(value)) {
    errors.push('a number');
  }
  if (!/[!@#$%^&*(),.?":{}|<>]/.test(value)) {
    errors.push('a special character');
  }

  if (errors.length > 0) {
    return {
      isValid: false,
      error: `Password must contain ${errors.join(', ')}`,
    };
  }

  return { isValid: true };
}

/**
 * Validates that two fields match (e.g., password confirmation)
 */
export function matches(compareValue: string, fieldName = 'Fields') {
  return (value: string): ValidationResult => {
    if (value !== compareValue) {
      return { isValid: false, error: `${fieldName} do not match` };
    }
    return { isValid: true };
  };
}

/**
 * Validates a date is in the future
 */
export function futureDate(value: string | Date, fieldName = 'Date'): ValidationResult {
  if (!value) return { isValid: true };
  const date = typeof value === 'string' ? new Date(value) : value;
  const now = new Date();
  now.setHours(0, 0, 0, 0);

  if (date < now) {
    return { isValid: false, error: `${fieldName} must be in the future` };
  }
  return { isValid: true };
}

/**
 * Validates a date is in the past
 */
export function pastDate(value: string | Date, fieldName = 'Date'): ValidationResult {
  if (!value) return { isValid: true };
  const date = typeof value === 'string' ? new Date(value) : value;
  const now = new Date();

  if (date > now) {
    return { isValid: false, error: `${fieldName} must be in the past` };
  }
  return { isValid: true };
}

// =============================================================================
// FORM VALIDATION HELPER
// =============================================================================

export type ValidatorFn = (value: unknown) => ValidationResult;

export interface FieldValidation {
  [fieldName: string]: ValidatorFn[];
}

export interface FormErrors {
  [fieldName: string]: string | undefined;
}

/**
 * Validates all fields in a form
 */
export function validateForm<T extends Record<string, unknown>>(
  values: T,
  validations: FieldValidation
): { isValid: boolean; errors: FormErrors } {
  const errors: FormErrors = {};
  let isValid = true;

  for (const [fieldName, validators] of Object.entries(validations)) {
    const value = values[fieldName];

    for (const validator of validators) {
      const result = validator(value);
      if (!result.isValid) {
        errors[fieldName] = result.error;
        isValid = false;
        break; // Stop at first error for this field
      }
    }
  }

  return { isValid, errors };
}

// =============================================================================
// INPUT FORMATTERS
// =============================================================================

/**
 * Formats phone number as user types
 */
export function formatPhoneNumber(value: string): string {
  // Remove all non-digits
  const cleaned = value.replace(/\D/g, '');

  // Format as (XXX) XXX-XXXX
  if (cleaned.length <= 3) {
    return cleaned;
  }
  if (cleaned.length <= 6) {
    return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3)}`;
  }
  return `(${cleaned.slice(0, 3)}) ${cleaned.slice(3, 6)}-${cleaned.slice(6, 10)}`;
}

/**
 * Formats currency input
 */
export function formatCurrency(value: string | number): string {
  const num = typeof value === 'string' ? parseFloat(value.replace(/[^0-9.-]+/g, '')) : value;
  if (isNaN(num)) return '';
  return num.toLocaleString('en-US', {
    style: 'currency',
    currency: 'USD',
    minimumFractionDigits: 2,
  });
}

/**
 * Formats credit card number with spaces
 */
export function formatCreditCard(value: string): string {
  const cleaned = value.replace(/\D/g, '');
  const groups = cleaned.match(/.{1,4}/g);
  return groups ? groups.join(' ') : cleaned;
}

// =============================================================================
// HOOK FOR FORM VALIDATION
// =============================================================================

import { useState, useCallback } from 'react';

export interface UseFormValidationOptions<T> {
  initialValues: T;
  validations: FieldValidation;
  onSubmit: (values: T) => void | Promise<void>;
}

export interface UseFormValidationReturn<T> {
  values: T;
  errors: FormErrors;
  touched: Record<string, boolean>;
  isValid: boolean;
  isSubmitting: boolean;
  handleChange: (field: keyof T) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => void;
  handleBlur: (field: keyof T) => () => void;
  handleSubmit: (e: React.FormEvent) => Promise<void>;
  setFieldValue: (field: keyof T, value: unknown) => void;
  setFieldError: (field: keyof T, error: string | undefined) => void;
  reset: () => void;
}

export function useFormValidation<T extends Record<string, unknown>>({
  initialValues,
  validations,
  onSubmit,
}: UseFormValidationOptions<T>): UseFormValidationReturn<T> {
  const [values, setValues] = useState<T>(initialValues);
  const [errors, setErrors] = useState<FormErrors>({});
  const [touched, setTouched] = useState<Record<string, boolean>>({});
  const [isSubmitting, setIsSubmitting] = useState(false);

  const validateField = useCallback((field: string, value: unknown): string | undefined => {
    const fieldValidators = validations[field];
    if (!fieldValidators) return undefined;

    for (const validator of fieldValidators) {
      const result = validator(value);
      if (!result.isValid) {
        return result.error;
      }
    }
    return undefined;
  }, [validations]);

  const handleChange = useCallback((field: keyof T) => {
    return (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement>) => {
      const value = e.target.type === 'checkbox' ? (e.target as HTMLInputElement).checked : e.target.value;
      setValues(prev => ({ ...prev, [field]: value }));

      // Validate on change if field has been touched
      if (touched[field as string]) {
        const error = validateField(field as string, value);
        setErrors(prev => ({ ...prev, [field]: error }));
      }
    };
  }, [touched, validateField]);

  const handleBlur = useCallback((field: keyof T) => {
    return () => {
      setTouched(prev => ({ ...prev, [field]: true }));
      const error = validateField(field as string, values[field]);
      setErrors(prev => ({ ...prev, [field]: error }));
    };
  }, [values, validateField]);

  const setFieldValue = useCallback((field: keyof T, value: unknown) => {
    setValues(prev => ({ ...prev, [field]: value }));
    if (touched[field as string]) {
      const error = validateField(field as string, value);
      setErrors(prev => ({ ...prev, [field]: error }));
    }
  }, [touched, validateField]);

  const setFieldError = useCallback((field: keyof T, error: string | undefined) => {
    setErrors(prev => ({ ...prev, [field]: error }));
  }, []);

  const handleSubmit = useCallback(async (e: React.FormEvent) => {
    e.preventDefault();

    // Mark all fields as touched
    const allTouched: Record<string, boolean> = {};
    Object.keys(validations).forEach(key => {
      allTouched[key] = true;
    });
    setTouched(allTouched);

    // Validate all fields
    const { isValid, errors: formErrors } = validateForm(values, validations);
    setErrors(formErrors);

    if (!isValid) return;

    setIsSubmitting(true);
    try {
      await onSubmit(values);
    } finally {
      setIsSubmitting(false);
    }
  }, [values, validations, onSubmit]);

  const reset = useCallback(() => {
    setValues(initialValues);
    setErrors({});
    setTouched({});
    setIsSubmitting(false);
  }, [initialValues]);

  const isValid = Object.keys(errors).length === 0 ||
    Object.values(errors).every(e => e === undefined);

  return {
    values,
    errors,
    touched,
    isValid,
    isSubmitting,
    handleChange,
    handleBlur,
    handleSubmit,
    setFieldValue,
    setFieldError,
    reset,
  };
}
