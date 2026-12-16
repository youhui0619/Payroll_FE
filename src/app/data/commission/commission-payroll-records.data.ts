import { employees } from '../workforce/employees.data';
import type { CommissionPayrollRecord } from '../../models/commission/commission-payroll-record.model';

function record(
  id: string,
  employeeId: string,
  planCode: string,
  planName: string,
  payrollEarningCode: string,
  calculationMethod: NonNullable<CommissionPayrollRecord['calculationMethod']>,
  calculationFrequency: NonNullable<CommissionPayrollRecord['calculationFrequency']>,
  payoutTiming: NonNullable<CommissionPayrollRecord['payoutTiming']>,
  rate: number | null,
  calculationBasis: number | null,
  amount: number,
  referenceId: string,
  notes: string,
  createdDate: string,
  status: CommissionPayrollRecord['status'],
  approvedBy: string | null,
  approvedAt: string | null,
  approvalComment: string
): CommissionPayrollRecord {
  const employee = employees.find(item => item.employeeNo === employeeId);
  if (!employee) throw new Error(`Commission record ${id} references a missing employee.`);

  return {
    id,
    employeeId,
    employeeName: employee.name,
    employeeNo: employee.employeeNo,
    paymentMode: 'ONE_TIME',
    planCode,
    planName,
    payrollEarningCode,
    calculationMethod,
    calculationFrequency,
    payoutTiming,
    calculationBasis,
    rate,
    amount,
    referenceId,
    notes,
    createdDate,
    approval: {
      approver: approvedBy,
      approvedDate: approvedAt,
      comments: approvalComment
    },
    approvedBy,
    approvedAt,
    approvalComment,
    status
  };
}

export const commissionPayrollRecords: CommissionPayrollRecord[] = [
  record('CPR-0001', 'EMP-0046', 'SALES-COMM', 'Sales Commission', 'COMM-SALES', 'PERCENTAGE_OF_REVENUE', 'MONTHLY', 'CURRENT_PAYROLL', 5, 24000, 1200, 'INV-2026-1046', 'Monthly revenue commission.', '2026-10-02', 'PENDING', null, null, 'Awaiting manager review.'),
  record('CPR-0002', 'EMP-0046', 'NEW-CLIENT', 'New Client Acquisition', 'COMM-NEW', 'FIXED_PER_TRANSACTION', 'PER_TRANSACTION', 'SEPARATE_PAYOUT', null, null, 250, 'CLIENT-ACQ-046', 'New customer acquired through sales initiative.', '2026-10-05', 'APPROVED', 'Sarah Lim', '2026-10-06T09:30:00', 'Verified against the new client onboarding record.'),
  record('CPR-0003', 'EMP-0042', 'QTR-PERF', 'Quarterly Performance Incentive', 'INC-QTR', 'TARGET_BASED', 'QUARTERLY', 'NEXT_PAYROLL', null, null, 500, 'QTR-TARGET-FIN', 'Quarterly team target incentive.', '2026-10-08', 'PENDING', null, null, 'Awaiting department head approval.'),
  record('CPR-0004', 'EMP-0043', 'QTR-PERF', 'Quarterly Performance Incentive', 'INC-QTR', 'TARGET_BASED', 'QUARTERLY', 'NEXT_PAYROLL', null, null, 500, 'QTR-TARGET-OPS', 'Quarterly team target incentive.', '2026-10-09', 'PAID', 'Daniel Tan', '2026-10-10T14:15:00', 'Approved after confirming the quarterly target was met.'),
  record('CPR-0005', 'EMP-0047', 'QTR-PERF', 'Quarterly Performance Incentive', 'INC-QTR', 'TARGET_BASED', 'QUARTERLY', 'NEXT_PAYROLL', null, null, 500, 'QTR-TARGET-MKT', 'Quarterly team target incentive.', '2026-10-10', 'APPROVED', 'Sarah Lim', '2026-10-11T11:00:00', 'Target achievement confirmed by the marketing lead.')
];
