import { registerDecorator, ValidationOptions, ValidationArguments } from 'class-validator';

/**
 * Custom decorator to validate HTTPS-only URLs.
 * In production environments, webhook URLs should only use HTTPS for security.
 */
export function IsHttpsUrl(validationOptions?: ValidationOptions) {
  return function (object: object, propertyName: string) {
    registerDecorator({
      name: 'isHttpsUrl',
      target: object.constructor,
      propertyName: propertyName,
      options: {
        message: `${propertyName} must be a valid HTTPS URL in production`,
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

          try {
            const url = new URL(value);

            // In production, require HTTPS
            if (process.env.NODE_ENV === 'production') {
              return url.protocol === 'https:';
            }

            // In development/test, allow both HTTP and HTTPS
            return url.protocol === 'http:' || url.protocol === 'https:';
          } catch {
            return false; // Invalid URL
          }
        },
      },
    });
  };
}
