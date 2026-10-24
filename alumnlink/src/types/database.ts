/**
 * FILE: src/types/database.ts
 * PURPOSE: Hand-written row types mirroring supabase/migrations/001_schema.sql plus enum unions.
 * TYPE: type
 * CALLED BY: lib/*, components/*, app/* (type-only imports)
 * CALLS: none
 * EXPORTS: enum unions (UserRole, …) and Row types for every table
 * CONTROL FLOW: compile-time only
 * SIZE: medium
 */
export type UserRole = 'SUPER_ADMIN' | 'UNIV_ADMIN' | 'COLLEGE_ADMIN' | 'FACULTY' | 'TPO' | 'STUDENT' | 'ALUMNI';
export type InstitutionType = 'UNIVERSITY' | 'COLLEGE';
export type VerificationStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'NEEDS_CORRECTION';
export type ConnectionStatus = 'PENDING' | 'ACCEPTED' | 'REJECTED';
export type JobStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CLOSED';
export type EventStatus = 'DRAFT' | 'PENDING' | 'APPROVED' | 'REJECTED' | 'COMPLETED';
export type InviteStatus = 'PENDING' | 'ACCEPTED' | 'EXPIRED' | 'REVOKED';
export type PaymentProvider = 'RAZORPAY' | 'CASHFREE' | 'PAYU' | 'STRIPE' | 'MANUAL_UPI';
export type PaymentStatus = 'CREATED' | 'PENDING' | 'PAID' | 'FAILED' | 'REFUNDED';
export type PrivacyLevel = 'PUBLIC' | 'VERIFIED_USERS' | 'CONNECTIONS' | 'ONLY_ME';

export interface Institution {
  id: string; name: string; type: InstitutionType; parent_institution_id: string | null;
  city: string | null; state: string | null; logo_url: string | null; status: string; created_at: string;
}
export interface Department { id: string; college_id: string; name: string; created_at: string }
export interface AppUser {
  id: string; email: string; name: string | null; photo_url: string | null; phone: string | null;
  headline: string | null; bio: string | null; created_at: string; updated_at: string | null;
}
export interface UserRoleRow {
  id: string; user_id: string; role: UserRole; institution_id: string | null; college_id: string | null;
  department_id: string | null; is_active: boolean; created_at: string;
}
export interface Invite {
  id: string; email: string; role: UserRole; institution_id: string | null; college_id: string | null;
  department_id: string | null; token: string; status: InviteStatus; invited_by: string | null; expires_at: string; created_at: string;
}
export interface Student {
  user_id: string; college_id: string; department_id: string | null; enrollment_no: string | null;
  admission_year: number | null; grad_year: number | null; created_at: string;
}
export interface Alumni {
  user_id: string; college_id: string; department_id: string | null; batch_year: number | null;
  employment_status: string | null; company: string | null; designation: string | null; location: string | null;
  skills: string[] | null; created_at: string;
}
export interface VerificationRequest {
  id: string; user_id: string; college_id: string; submitted_data: Record<string, string | number | null>;
  id_card_path: string | null; status: VerificationStatus; review_notes: string | null;
  reviewed_by: string | null; reviewed_at: string | null; created_at: string;
}
export interface Connection { id: string; sender_id: string; receiver_id: string; status: ConnectionStatus; created_at: string }
export interface Conversation { id: string; last_message_at: string | null; created_at: string }
export interface ConversationMember { conversation_id: string; user_id: string; last_read_at: string | null; created_at: string }
export interface Message { id: string; conversation_id: string; sender_id: string; body: string; created_at: string }
export interface Job {
  id: string; posted_by: string; college_id: string; title: string; company: string; description: string;
  location: string | null; salary_range: string | null; apply_url: string | null; status: JobStatus;
  reviewed_by: string | null; reviewed_at: string | null; created_at: string;
}
export interface EventRow {
  id: string; college_id: string; department_id: string | null; created_by: string; title: string; description: string;
  location: string | null; starts_at: string; ends_at: string | null; visibility: string; status: EventStatus;
  banner_path: string | null; created_at: string;
}
export interface Notification { id: string; user_id: string; type: string; payload: { title?: string; body?: string; url?: string }; is_read: boolean; created_at: string }
export interface Donation {
  id: string; donor_id: string; college_id: string; campaign: string | null; amount_paise: number; currency: string;
  provider: PaymentProvider; provider_order_id: string | null; provider_payment_id: string | null; status: PaymentStatus;
  receipt_email_sent: boolean; meta: Record<string, string> | null; created_at: string;
}
export interface PaymentGateway {
  id: string; college_id: string | null; provider: PaymentProvider; is_enabled: boolean; display_name: string | null;
  config: { vpa?: string; payee_name?: string } | null; created_at: string;
}
export interface AuditLog { id: string; actor_id: string | null; action: string; entity: string; entity_id: string | null; meta: Record<string, unknown> | null; created_at: string }
export interface PublicStats { verified_users: number; universities: number; colleges: number; open_jobs: number; upcoming_events: number; connections: number }
export interface DirectoryEntry { id: string; name: string | null; headline: string | null; photo_url: string | null; role: UserRole; college_id: string; college_name: string; batch_year: number | null; company: string | null; department: string | null }
