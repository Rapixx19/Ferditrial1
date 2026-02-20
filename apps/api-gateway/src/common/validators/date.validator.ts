import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';

/**
 * Custom decorator to validate that a date is not in the past.
 * Useful for appointment start times, event dates, etc.
 */
export function IsNotPastDate(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isNotPastDate',
      target: object.constructor,
      propertyName: propertyName,
      options: {
        message: `${propertyName} cannot be in the past`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, _args: ValidationArguments): boolean {
          if (value === null || value === undefined) {
            return true; // Allow null/undefined (use @IsNotEmpty separately if required)
          }
          const date = new Date(value as string | number | Date);
          if (isNaN(date.getTime())) {
            return false; // Invalid date
          }
          return date.getTime() >= Date.now();
        },
      },
    });
  };
}

/**
 * Custom decorator to validate that a date field is after another date field.
 * Useful for ensuring endTime > startTime.
 *
 * @param property - The name of the property to compare against
 */
export function IsAfterDate(property: string, validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isAfterDate',
      target: object.constructor,
      propertyName: propertyName,
      constraints: [property],
      options: {
        message: `${propertyName} must be after ${property}`,
        ...validationOptions,
      },
      validator: {
        validate(value: unknown, args: ValidationArguments): boolean {
          const [relatedPropertyName] = args.constraints;
          const relatedValue = (args.object as Record<string, unknown>)[relatedPropertyName];

          if (
            value === null ||
            value === undefined ||
            relatedValue === null ||
            relatedValue === undefined
          ) {
            return true; // Allow null/undefined (validation should pass if either is not set)
          }

          const endDate = new Date(value as string | number | Date);
          const startDate = new Date(relatedValue as string | number | Date);

          if (isNaN(endDate.getTime()) || isNaN(startDate.getTime())) {
            return false; // Invalid dates
          }

          return endDate.getTime() > startDate.getTime();
        },
      },
    });
  };
}
