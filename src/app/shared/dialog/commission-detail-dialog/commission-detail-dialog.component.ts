import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { employees } from '../../../data/workforce/employees.data';
import type { CommissionPayrollRecord } from '../../../models/commission/commission-payroll-record.model';
import { MaterialImports, MaterialProviders } from '../../material-imports';
import { RegionalPreferencesService } from '../../../services/regional-preferences.service';
import { formatRegionalCurrency } from '../../pipes/regional-format.pipes';

@Component({
  selector: 'app-commission-detail-dialog',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule],
  providers: [...MaterialProviders],
  templateUrl: './commission-detail-dialog.component.html',
})
export class CommissionDetailDialogComponent {
  private readonly regionalPreferences = inject(RegionalPreferencesService);
  @Input({ required: true }) record!: CommissionPayrollRecord;
  @Input() showDecisionActions = false;
  @Output() closed = new EventEmitter<void>();
  @Output() decisionMade = new EventEmitter<{ status: 'Approved' | 'Rejected'; comment: string }>();
  decisionComment = '';

  get employee() {
    return employees.find(employee =>
      employee.employeeNo === this.record.employeeId || employee.id === this.record.employeeId
    ) ?? {
      name: this.record.employeeName || this.record.employeeId,
      employeeNo: this.record.employeeId,
      department: '-',
      position: '-',
      contactNo: '-',
      nricPassportNo: '-'
    };
  }

  get statusLabel(): string {
    const labels: Record<CommissionPayrollRecord['status'], string> = {
      PENDING_APPROVAL: 'Pending approval',
      READY_FOR_PAYROLL: 'Ready for payroll',
      PAID: 'Paid'
    };
    return labels[this.record.status];
  }

  get statusClass(): string {
    const classes: Record<CommissionPayrollRecord['status'], string> = {
      PENDING_APPROVAL: 'bg-light-warning text-warning',
      READY_FOR_PAYROLL: 'bg-light-primary text-primary',
      PAID: 'bg-light-success text-success'
    };
    return classes[this.record.status];
  }

  get calculationMethodLabel(): string {
    const labels: Record<CommissionPayrollRecord['calculationMethod'], string> = {
      PERCENTAGE_OF_SALES: 'Percentage of sales',
      PERCENTAGE_OF_REVENUE: 'Percentage of revenue',
      PERCENTAGE_OF_PROFIT: 'Percentage of profit',
      FIXED_PER_TRANSACTION: 'Fixed amount per transaction',
      TIERED_RATE: 'Tiered rate',
      TARGET_BASED: 'Target based',
      FIXED_AMOUNT: 'Fixed amount'
    };
    return labels[this.record.calculationMethod];
  }

  get frequencyLabel(): string {
    const labels: Record<CommissionPayrollRecord['calculationFrequency'], string> = {
      PER_TRANSACTION: 'Per transaction',
      WEEKLY: 'Weekly',
      BIWEEKLY: 'Biweekly',
      MONTHLY: 'Monthly',
      QUARTERLY: 'Quarterly'
    };
    return labels[this.record.calculationFrequency];
  }

  get payoutTimingLabel(): string {
    const labels: Record<CommissionPayrollRecord['payoutTiming'], string> = {
      CURRENT_PAYROLL: 'Current payroll cycle',
      NEXT_PAYROLL: 'Next payroll cycle',
      SEPARATE_PAYOUT: 'Separate payout'
    };
    return labels[this.record.payoutTiming];
  }

  get calculationBasisLabel(): string {
    if (this.record.calculationBasis === null) return '-';
    const basis = formatRegionalCurrency(this.record.calculationBasis, this.regionalPreferences);
    return this.record.rate === null ? basis : `${basis} × ${this.record.rate}%`;
  }

  close(): void {
    this.closed.emit();
  }

  decide(status: 'Approved' | 'Rejected'): void {
    this.decisionMade.emit({ status, comment: this.decisionComment.trim() });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}
