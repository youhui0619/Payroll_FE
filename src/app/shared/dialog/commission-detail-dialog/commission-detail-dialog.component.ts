import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { employees } from '../../../data/workforce/employees.data';
import type { CommissionPayrollRecord } from '../../../models/commission/commission-payroll-record.model';
import { MaterialImports, MaterialProviders } from '../../material-imports';
import { CommissionApiService } from '../../../services/api/commission.service';
import { ToastService } from '../../components/toast/toast.service';

@Component({
  selector: 'app-commission-detail-dialog',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule],
  providers: [...MaterialProviders],
  templateUrl: './commission-detail-dialog.component.html',
})
export class CommissionDetailDialogComponent {
  @Input({ required: true }) commission!: CommissionPayrollRecord;
  @Input() showDecisionActions = false;
  @Output() closed = new EventEmitter<void>();
  @Output() decisionMade = new EventEmitter<{ status: 'Approved' | 'Rejected'; comment: string }>();
  decisionComment = '';

  constructor(
    private apiService: CommissionApiService,
    private toastService: ToastService
  ) {}
  get employee() {
    const employee = employees.find(employee =>
      employee.employeeNo === this.commission.employeeId || employee.id === this.commission.employeeId
    );
    return {
      name: this.commission.employee?.name || this.commission.employeeName || employee?.name || this.commission.employeeId,
      employeeNo: this.commission.employee?.employeeNo || this.commission.employeeNo || employee?.employeeNo || this.commission.employeeId,
      department: this.commission.employee?.department.name || employee?.department || '-',
      position: this.commission.employee?.position.title || employee?.position || '-',
      contactNo: employee?.contactNo || '-',
      nricPassportNo: employee?.nricPassportNo || '-'
    };
  }

  get statusLabel(): string {
    const labels: Record<CommissionPayrollRecord['status'], string> = {
      PENDING: 'Pending',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      CANCELLED: 'Cancelled',
      PAID: 'Paid'
    };
    return labels[this.commission.status];
  }

  get statusClass(): string {
    const classes: Record<CommissionPayrollRecord['status'], string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      CANCELLED: 'bg-light-disabled text-dark',
      PAID: 'bg-light-success text-success'
    };
    return classes[this.commission.status];
  }

  get paymentModeLabel(): string {
    return this.commission.paymentMode === 'RECURRING' ? 'Recurring' : 'One time';
  }

  close() {
    this.closed.emit();
  }

  
  decide(status: 'APPROVE' | 'REJECT', id: string) {
    const value = {
      decision: status,
      comment: this.decisionComment
    }
    this.apiService.commissionDecision(id, value).subscribe({
      next: () => {
        this.toastService.show({
        title: 'Success',
        message: 'Commission has been ' + (status === 'APPROVE' ? 'approved.' : 'rejected.'),
        icon: 'success'
      });
        this.closed.emit();
      },
      error: (error) => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
      },
    });
  }

  @HostListener('document:keydown.escape')
  onEscape() {
    this.close();
  }

}
