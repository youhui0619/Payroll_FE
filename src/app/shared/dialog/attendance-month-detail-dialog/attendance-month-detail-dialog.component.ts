import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { MaterialImports, MaterialProviders } from '../../material-imports';
import { LeaveApplicationApiService } from '../../../services/api/leave-applications.service';
import type { LeaveApplication } from '../../../models/leave/leave.model';
import { LeaveDetailDialogComponent } from '../leave-detail-dialog/leave-detail-dialog.component';
import { ToastService } from '../../components/toast/toast.service';
import type { Overtime } from '../../../models/overtime/overtime.model';
import { OvertimeDetailDialogComponent } from '../overtime-detail-dialog/overtime-detail-dialog.component';
import { OvertimeApiService } from '../../../services/api/overtime.service';

@Component({
  selector: 'app-attendance-month-detail-dialog',
  standalone: true,
  imports: [...MaterialImports, CommonModule, LeaveDetailDialogComponent, OvertimeDetailDialogComponent],
  providers: [...MaterialProviders, LeaveApplicationApiService, OvertimeApiService],
  templateUrl: './attendance-month-detail-dialog.component.html',
})
export class AttendanceMonthDetailDialogComponent {
  @Input({ required: true }) data!: any;
  @Input({ required: true }) monthLabel = '';
  @Output() closed = new EventEmitter<void>();

  selectedLeave: LeaveApplication | null = null;
  selectedOvertime: Overtime | null = null;

  constructor(
    private leaveApplicationApiService: LeaveApplicationApiService,
    private overtimeApiService: OvertimeApiService,
    private toastService: ToastService
  ) {}

  close(): void {
    this.closed.emit();
  }

  closeLeaveDialog(): void {
    this.selectedLeave = null;
  }

  openOvertimeDetailDialog(id: string | undefined): void {
    if (!id) return;

    this.overtimeApiService.getOvertime(id).subscribe({
      next: response => {
        const overtime = response?.data as Overtime | undefined;
        if (!overtime) return;
        this.selectedOvertime = {
          ...overtime,
          statusClass: overtime.statusClass || this.getOvertimeStatusClass(overtime.status)
        };
      },
      error: error => this.toastService.show({
        title: error?.error?.code || 'Error',
        message: error?.error?.message || 'Unable to load overtime request details.',
        icon: 'danger'
      })
    });
  }

  closeOvertimeDialog(): void {
    this.selectedOvertime = null;
  }

  @HostListener('document:keydown.escape')
  onEscape(): void {
    this.close();
  }

  formatDuration(minutes: number): string {
    const hours = Math.floor(minutes / 60);
    const remainingMinutes = minutes % 60;
    return `${hours}h ${remainingMinutes}m`;
  }

  formatBreakTime(durationMinutes: number, hoursWorkedMinutes: number): string {
    return this.formatDuration(Math.max(0, durationMinutes - hoursWorkedMinutes));
  }

  isWeekend(date: string): boolean {
    const [year, month, day] = date.split('-').map(Number);
    const dayOfWeek = new Date(year, month - 1, day).getDay();
    return dayOfWeek === 0 || dayOfWeek === 6;
  }

  openLeaveDetailDialog(id: string | undefined): void {
    if (!id) return;

    this.leaveApplicationApiService.getLeaveApplication(id).subscribe({
      next: (response) => {
        this.selectedLeave = {
          ...response.data,
          statusClass: response.data.statusClass || this.getStatusClass(response.data.status),
        };
      },
      error: (error) => {
        this.toastService.show({
          title: error?.error?.code || 'Error',
          message: error?.error?.message || 'Could not load leave details.',
          icon: 'danger'
        });
      },
    });
  }

  private getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      CANCELLED: 'bg-light-disabled text-dark',
    };

    return classes[status?.toUpperCase()] ?? 'bg-light-disabled text-dark';
  }

  private getOvertimeStatusClass(status: Overtime['status']): string {
    const classes: Record<Overtime['status'], string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      CANCELLED: 'bg-light-disabled text-dark',
      PAID: 'bg-light-success text-success'
    };
    return classes[status];
  }


}
