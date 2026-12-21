import type { EmployeeOverview } from "../workforce/employee.model";

export type OvertimeType = 'NORMAL_WORKING_DAY' | 'REST_DAY' | 'PUBLIC_HOLIDAY';
export type OvertimeStatus = 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED' | 'PAID';

export interface OvertimeApproval {
  approver: string;
  approvedDate: string | null;
  comments: string;
}

export interface Overtime {
  id: string;
  requestDate: string;
  overtimeDate: string;
  employee?: EmployeeOverview;
  employeeId: string;
  employeeName: string;
  departmentId: string;
  departmentName: string;
  overtimeType: OvertimeType;
  startTime: string;
  endTime: string;
  totalMinutes: number;
  breakDurationMinutes: number;
  netMinutes: number;
  hourlyRateMultiplier: number;
  earningCode: string;
  description: string;
  supportingDocuments: string[];
  status: OvertimeStatus;
  statusClass?: string;
  decisionComment?: string | null;
  decidedAt?: string | null;
  submittedAt: string;
  approval?: OvertimeApproval | null;
}
