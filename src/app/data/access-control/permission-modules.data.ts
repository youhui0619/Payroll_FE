import type { PermissionModule } from '../../models/access-control/role.model';

export const permissionModules: PermissionModule[] = [
  { key: 'dashboard', label: 'Dashboard', group: 'General', actions: ['view'] },
  { key: 'employees', label: 'Employees', group: 'Workforce', actions: ['view', 'create', 'edit'] },
  { key: 'departments', label: 'Departments', group: 'Workforce', actions: ['view', 'create', 'edit'] },
  { key: 'positions', label: 'Positions', group: 'Workforce', actions: ['view', 'create', 'edit'] },
  { key: 'workLocations', label: 'Work locations', group: 'Workforce', actions: ['view', 'create', 'edit'] },
  { key: 'attendance', label: 'Attendance', group: 'Time & Leave', actions: ['view'] },
  { key: 'leave', label: 'Leave', group: 'Time & Leave', actions: ['view', 'create', 'edit'], approvalActions: true },
  { key: 'overtime', label: 'Overtime', group: 'Time & Leave', actions: ['view', 'create'], approvalActions: true },
  { key: 'payroll', label: 'Payroll', group: 'Payroll', actions: ['view'] },
  { key: 'payslips', label: 'Payslips', group: 'Payroll', actions: ['view'] },
  { key: 'employeeExpenses', label: 'Claims & Allowances', group: 'Payroll', actions: ['view', 'create'], approvalActions: true },
  { key: 'commissions', label: 'Commission & incentives', group: 'Payroll', actions: ['view', 'create', 'edit'], approvalActions: true },
  { key: 'companySettings', label: 'Company and system settings', group: 'Settings', actions: ['view', 'create', 'edit'] },
  { key: 'accessControl', label: 'Users and access control', group: 'Settings', actions: ['view', 'create', 'edit'] },
];
