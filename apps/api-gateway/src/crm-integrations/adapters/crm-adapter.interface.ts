/**
 * CRM Adapter Interface
 * Defines the contract for all CRM provider adapters
 */

export interface CrmContact {
  externalId: string;
  name: string;
  email: string | null;
  phone: string | null;
  properties: Record<string, unknown>;
  createdAt: Date;
  updatedAt: Date;
}

export interface CrmAppointment {
  externalId: string;
  contactId: string;
  subject: string;
  startTime: Date;
  endTime: Date;
  properties: Record<string, unknown>;
}

export interface SyncResult {
  success: boolean;
  syncedContacts: number;
  syncedAppointments: number;
  errors: string[];
  duration: number;
}

export interface CrmCredentials {
  apiKey?: string;
  accessToken?: string;
  refreshToken?: string;
  clientId?: string;
  clientSecret?: string;
  instanceUrl?: string;
  [key: string]: unknown;
}

export interface CrmAdapter {
  /**
   * Provider name (hubspot, salesforce, etc.)
   */
  readonly provider: string;

  /**
   * Test the connection with the provided credentials
   */
  testConnection(credentials: CrmCredentials): Promise<{ success: boolean; message: string }>;

  /**
   * Fetch contacts from the CRM
   */
  fetchContacts(credentials: CrmCredentials, since?: Date, limit?: number): Promise<CrmContact[]>;

  /**
   * Push a contact to the CRM
   */
  pushContact(
    credentials: CrmCredentials,
    contact: {
      name: string;
      email: string | null;
      phone: string | null;
      properties?: Record<string, unknown>;
    },
  ): Promise<CrmContact>;

  /**
   * Update a contact in the CRM
   */
  updateContact(
    credentials: CrmCredentials,
    externalId: string,
    contact: Partial<{
      name: string;
      email: string | null;
      phone: string | null;
      properties: Record<string, unknown>;
    }>,
  ): Promise<CrmContact>;

  /**
   * Fetch appointments/activities from the CRM
   */
  fetchAppointments?(
    credentials: CrmCredentials,
    contactId?: string,
    since?: Date,
  ): Promise<CrmAppointment[]>;

  /**
   * Push an appointment to the CRM
   */
  pushAppointment?(
    credentials: CrmCredentials,
    appointment: {
      contactId: string;
      subject: string;
      startTime: Date;
      endTime: Date;
      properties?: Record<string, unknown>;
    },
  ): Promise<CrmAppointment>;

  /**
   * Perform a full sync operation
   */
  sync(
    credentials: CrmCredentials,
    options?: {
      direction?: 'push' | 'pull' | 'bidirectional';
      since?: Date;
      fieldMappings?: Record<string, string>;
    },
  ): Promise<SyncResult>;
}
