import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { commissionPayrollRecords } from '../../../../data/commission/commission-payroll-records.data';
import type { CommissionPayrollRecord } from '../../../../models/commission/commission-payroll-record.model';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { CommissionDetailDialogComponent } from '../../../../shared/dialog/commission-detail-dialog/commission-detail-dialog.component';

@Component({
  selector: 'app-approval',
  standalone: true,
  imports: [...MaterialImports, CommonModule, CommissionDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss'
})
export class ApprovalComponent implements OnInit {
  loading = true;

  ngOnInit(): void {
    window.setTimeout(() => this.loading = false, 3000);
  }

  readonly commissionRecords = commissionPayrollRecords;
  selectedRecord: CommissionPayrollRecord | null = null;

  get pendingRecords(): CommissionPayrollRecord[] {
    return this.commissionRecords.filter(record => record.status === 'PENDING');
  }

  get pendingAmount(): number {
    return this.pendingRecords.reduce((total, record) => total + record.amount, 0);
  }

  statusLabel(status: CommissionPayrollRecord['status']): string {
    const labels: Record<CommissionPayrollRecord['status'], string> = {
      PENDING: 'Pending',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      CANCELLED: 'Cancelled',
      PAID: 'Paid'
    };
    return labels[status];
  }

  statusClass(status: CommissionPayrollRecord['status']): string {
    const classes: Record<CommissionPayrollRecord['status'], string> = {
      PENDING: 'chip bg-light-warning text-warning',
      APPROVED: 'chip bg-light-primary text-primary',
      REJECTED: 'chip bg-light-danger text-danger',
      CANCELLED: 'chip bg-light-disabled text-dark',
      PAID: 'chip bg-light-success text-success'
    };
    return classes[status];
  }

  openDetails(record: CommissionPayrollRecord): void {
    this.selectedRecord = record;
  }

  closeDetails(): void {
    this.selectedRecord = null;
  }
}
