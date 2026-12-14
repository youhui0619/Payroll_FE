import type {
  CommissionCalculationFrequency,
  CommissionCalculationMethod,
  CommissionPayoutTiming
} from './commission-incentive-setting.model';
import type { EmployeeOverview } from '../workforce/employee.model';

export type CommissionPayrollRecordStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'PAID';
export type CommissionPaymentMode = 'ONE_TIME' | 'RECURRING';

export interface CommissionPayrollApproval {
  approver: string | null;
  approvedDate: string | null;
  comments: string;
}

export interface CommissionPayrollRecord {
  statusClass?: string;
  id: string;
  employee?: EmployeeOverview;
  employeeId: string;
  employeeName?: string;
  employeeNo?: string;
  paymentMode: CommissionPaymentMode;
  description?: string;
  effectiveFrom?: string | null;
  effectiveTo?: string | null;
  planCode?: string;
  planName?: string;
  payrollEarningCode?: string;
  calculationMethod?: CommissionCalculationMethod;
  calculationFrequency?: CommissionCalculationFrequency;
  payoutTiming?: CommissionPayoutTiming;
  calculationBasis?: number | null;
  rate?: number | null;
  amount: number;
  referenceId?: string;
  notes?: string;
  createdDate: string;
  commissionDate?: string | null;
  approval?: CommissionPayrollApproval;
  approvedBy?: string | null;
  approvedAt?: string | null;
  approvalComment?: string;
  status: CommissionPayrollRecordStatus;
}
