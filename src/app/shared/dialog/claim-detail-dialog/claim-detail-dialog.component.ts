import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../material-imports';
import { getEmployee } from '../../../data/workforce/employees.data';
import type { ClaimPaymentMethod, ClaimStatus, ExpenseClaimRecord } from '../../../models/claims/claim.model';
import type { Employee } from '../../../models/workforce/employee.model';

@Component({
  selector: 'app-claim-detail-dialog',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule],
  providers: [...MaterialProviders],
  templateUrl: './claim-detail-dialog.component.html',
})
export class ClaimDetailDialogComponent {
  @Input({ required: true }) claim!: ExpenseClaimRecord;
  @Input() showDecisionActions = false;
  @Output() closed = new EventEmitter<void>();
  @Output() decisionMade = new EventEmitter<{ status: Extract<ClaimStatus, 'APPROVED' | 'REJECTED'>; comment: string }>();
  decisionComment = '';

  get employee(): Employee | null {
    try {
      return getEmployee(this.claim.employeeId);
    } catch {
      return null;
    }
  }

  get statusClass(): string {
    switch (this.claim.status) {
      case 'PENDING': return 'bg-light-warning text-warning';
      case 'APPROVED': return 'bg-light-primary text-primary';
      case 'REJECTED': return 'bg-light-danger text-danger';
      case 'PAID': return 'bg-light-success text-success';
    }
  }

  claimTypeLabel(type: string): string {
    return ""
    //return getClaimTypeLabel(type);
  }

  paymentMethodLabel(method: ClaimPaymentMethod): string {
    const labels: Record<ClaimPaymentMethod, string> = {
      PAYROLL: 'Payroll',
      BANK_TRANSFER: 'Bank Transfer',
      CASH: 'Cash'
    };
    return labels[method];
  }

  close(): void {
    this.closed.emit();
  }

  decide(status: Extract<ClaimStatus, 'APPROVED' | 'REJECTED'>): void {
    this.decisionMade.emit({ status, comment: this.decisionComment.trim() });
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }
}
