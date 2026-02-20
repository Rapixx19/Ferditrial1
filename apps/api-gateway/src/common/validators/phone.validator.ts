import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';

/**
 * E.164 phone format regex pattern.
 * Format: + followed by 1-15 digits, starting with 1-9
 * Examples: +1234567890, +442071234567, +861312345678
 */
export const E164_PHONE_REGEX = /^\+[1-9]\d{1,14}$/;

/**
 * Custom decorator for E.164 phone number validation.
 * Use this decorator on phone fields to ensure proper international format.
 */
export function IsE164Phone(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isE164Phone',
      target: object.constructor,
      propertyName: propertyName,
      options: {
        message: `${propertyName} must be in E.164 format (e.g., +1234567890)`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, _args: ValidationArguments): boolean {
          if (value === null || value === undefined || value === '') {
            return true; // Allow empty values (use @IsNotEmpty separately if required)
          }
          if (typeof value !== 'string') {
            return false;
          }
          return E164_PHONE_REGEX.test(value);
        },
      },
    });
  };
}
