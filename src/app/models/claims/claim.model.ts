import type { Employee } from '../workforce/employee.model';
import type { ClaimType } from './claim-type.model';

export type { ClaimType } from "./claim-type.model";

export type ClaimPaymentMethod = 'PAYROLL' | 'BANK_TRANSFER' | 'CASH';
export type ClaimStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'PAID';

export interface ClaimApproval {
  approver: string;
  approvedDate: string | null;
  comments: string;
}

export interface ExpenseClaimRecord {
  id: string;
  employee?: Employee;
  /** Display date used by overview tables; derived from claimDate when needed. */
  date?: string;
  /** CSS classes for rendering the claim status chip. */
  statusClass?: string;
  claimDate: string;
  employeeId: string;
  employeeName: string;
  departmentId: string;
  departmentName: string;
  /** Claim type summary returned with claim records. */
  type?: Pick<ClaimType, 'id' | 'code' | 'name'>;
  claimType: string;
  description: string;
  amount: number;
  currency: 'MYR';
  paymentMethod: ClaimPaymentMethod;
  supportingDocuments: string[];
  status: ClaimStatus;
  submittedAt: string;
  approval: ClaimApproval;
}
