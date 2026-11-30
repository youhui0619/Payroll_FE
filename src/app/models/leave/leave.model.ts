import type { LeavePolicy } from './leave-policy.model';
import type { EmployeeOverview } from '../workforce/employee.model';

export type LeaveApplicationEmployee = EmployeeOverview & {
  contactNo?: string;
  nricPassportNo?: string;
};

export interface CalendarDay {
  date: number;
  dateKey: string;
  dayName: string;
  isWeekend: boolean;
  isToday: boolean;
}

export interface LeaveRecord {
  employeeId: string;
  startDate: string;
  endDate: string;
  leaveType: string;
  code: string;
  typeClass: string;
  status: string;
  reason: string;
  approval: LeaveApproval;
}

export interface LeaveApplication {
  id?: string;
  employeeId: string;
  employee?: LeaveApplicationEmployee | null;
  requestDate?: string;
  days?: number | string;
  startDate?: string;
  endDate?: string;
  decidedAt?: string | null;
  decisionComment?: string | null;
  policy?: LeavePolicy | null;
  leaveType: string;
  reference: string;
  dateRange: string;
  daysTaken: string;
  status: string;
  statusClass: string;
  iconClass: string;
  reason: string;
  approval: LeaveApproval;
  supportingDocuments?: string[];
}

export interface LeaveApproval {
  approver: string;
  status: string;
  comments: string;
  approvedDate: string | null;
}

export interface EmployeeLeaveBalance {
  entitled: number;
  taken: number;
  balance: number;
}

export type LeaveEntitlementPeriod = 'month' | 'year';

export interface LeaveEntitlement {
  amount: number | null;
  period: LeaveEntitlementPeriod;
}

export interface EmployeeLeaveEntitlements {
  annual: LeaveEntitlement;
  medical: LeaveEntitlement;
}

export interface EmployeeLeaveBalances {
  annual: EmployeeLeaveBalance;
  medical: EmployeeLeaveBalance;
}

