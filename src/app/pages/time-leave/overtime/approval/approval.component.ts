import { CommonModule } from '@angular/common';
import { Component, OnInit } from '@angular/core';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import type { Overtime, OvertimeStatus, OvertimeType } from '../../../../models/overtime/overtime.model';
import { OvertimeDetailDialogComponent } from '../../../../shared/dialog/overtime-detail-dialog/overtime-detail-dialog.component';
import { OvertimeApiService } from '../../../../services/api/overtime.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';

@Component({
  selector: 'app-approval',
  standalone: true,
  imports: [...MaterialImports, CommonModule, OvertimeDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, OvertimeApiService],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss',
})
export class ApprovalComponent implements OnInit {
  loading = true;
  overtimeRequests: Overtime[] = [];
  selectedOvertime: Overtime | null = null;

  constructor(
    private apiService: OvertimeApiService,
    private toastService: ToastService
  ) {}

  ngOnInit() {
    this.getPendingRequests();
  }

  getPendingRequests() {
    this.loading = true;
    this.apiService.getAllPendingOvertime(null).subscribe({
      next: response => {
        this.overtimeRequests = (response?.data ?? []).map((request: Overtime) => ({
          ...request,
          status: this.normalizeStatus(request.status)
        }));
        console.log("this.overtimeRequests", this.overtimeRequests)
        this.loading = false;
      },
      error: error => {
        this.toastService.show({
          title: error?.error?.code || 'Error',
          message: error?.error?.message || 'Unable to load pending overtime requests.',
          icon: 'danger'
        });
        this.loading = false;
      }
    });
  }

  get pendingRequests(): Overtime[] {
    return this.overtimeRequests.filter(request => request.status === 'Pending');
  }

  get pendingNetMinutes(): number {
    return this.pendingRequests.reduce((total, request) => total + request.netMinutes, 0);
  }

  get pendingTypesCount(): number {
    return new Set(this.pendingRequests.map(request => request.overtimeType)).size;
  }

  overtimeTypeLabel(type: OvertimeType): string {
    const labels: Record<OvertimeType, string> = {
      NORMAL_WORKING_DAY: 'Normal Working Day',
      REST_DAY: 'Rest Day',
      PUBLIC_HOLIDAY: 'Public Holiday'
    };
    return labels[type];
  }

  formatDuration(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) return `${hours}h ${minutes}m`;
    if (hours) return `${hours}h`;
    return `${minutes}m`;
  }

  statusClass(status: OvertimeStatus): string {
    switch (status) {
      case 'Pending': return 'bg-light-info text-info';
      case 'Approved': return 'bg-light-primary text-primary';
      case 'Rejected': return 'bg-light-danger text-danger';
      case 'Paid': return 'bg-light-success text-success';
    }
  }

  openRequestDetails(request: Overtime) {
    this.apiService.getOvertime(request.id).subscribe({
      next: response => {
        const detail = response?.data as Overtime | undefined;
        if (detail) this.selectedOvertime = { ...detail, status: this.normalizeStatus(detail.status) };
      },
      error: error => this.toastService.show({
        title: error?.error?.code || 'Error',
        message: error?.error?.message || 'Unable to load overtime request details.',
        icon: 'danger'
      })
    });
  }

  closeRequestDetails() {
    this.selectedOvertime = null;
  }

  decideRequest() {
    this.closeRequestDetails();
    this.getPendingRequests();
  }

  private normalizeStatus(status: string): OvertimeStatus {
    const statuses: Record<string, OvertimeStatus> = {
      PENDING: 'Pending',
      APPROVED: 'Approved',
      REJECTED: 'Rejected',
      PAID: 'Paid'
    };
    return statuses[status?.toUpperCase()] ?? status as OvertimeStatus;
  }
}
