import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';

/**
 * Minimum password length requirement.
 */
export const MIN_PASSWORD_LENGTH = 12;

/**
 * Password complexity regex pattern.
 * Requires at least:
 * - One uppercase letter
 * - One lowercase letter
 * - One digit
 * - One special character (!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?)
 */
export const PASSWORD_COMPLEXITY_REGEX = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[!@#$%^&*()_+\-=[\]{};':"\\|,.<>/?]).+$/;

/**
 * Custom decorator for password complexity validation.
 * Ensures password contains at least one uppercase, one lowercase, one digit, and one special character.
 */
export function IsStrongPassword(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isStrongPassword',
      target: object.constructor,
      propertyName: propertyName,
      options: {
        message: `${propertyName} must contain at least one uppercase letter, one lowercase letter, one number, and one special character (!@#$%^&*()_+-=[]{};\\':"\\|,.<>/?)`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, _args: ValidationArguments): boolean {
          if (typeof value !== 'string') {
            return false;
          }
          // Check minimum length
          if (value.length < MIN_PASSWORD_LENGTH) {
            return false;
          }
          return PASSWORD_COMPLEXITY_REGEX.test(value);
        },
      },
    });
  };
}
