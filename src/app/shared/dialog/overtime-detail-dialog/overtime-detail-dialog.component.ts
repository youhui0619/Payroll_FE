import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../material-imports';
import type { Overtime, OvertimeStatus, OvertimeType } from '../../../models/overtime/overtime.model';
import { ToastService } from '../../components/toast/toast.service';
import { OvertimeApiService } from '../../../services/api/overtime.service';

@Component({
  selector: 'app-overtime-detail-dialog',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule],
  providers: [...MaterialProviders],
  templateUrl: './overtime-detail-dialog.component.html',
})
export class OvertimeDetailDialogComponent {
  @Input({ required: true }) overtime!: Overtime;
  @Input() showDecisionActions = false;
  @Output() closed = new EventEmitter<void>();
  @Output() decisionMade = new EventEmitter<{ status: 'Approved' | 'Rejected'; comment: string }>();

  decisionComment = '';

  constructor(
    private apiService: OvertimeApiService,
    private toastService: ToastService
  ) {}

  get statusClass(): string {
    const classes: Record<OvertimeStatus, string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      CANCELLED: 'bg-light-disabled text-dark',
      PAID: 'bg-light-success text-success'
    };
    return classes[this.overtime.status];
  }

  get overtimeTypeLabel(): string {
    const labels: Record<OvertimeType, string> = {
      NORMAL_WORKING_DAY: 'Normal Working Day',
      REST_DAY: 'Rest Day',
      PUBLIC_HOLIDAY: 'Public Holiday'
    };
    return labels[this.overtime.overtimeType];
  }

  formatDuration(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) return `${hours} hours ${minutes} minutes`;
    if (hours) return `${hours} hours`;
    return `${minutes} minutes`;
  }

  close(): void {
    this.closed.emit();
  }

  
  decide(status: 'APPROVE' | 'REJECT', id: string) {
    const value = {
      decision: status,
      comment: this.decisionComment
    }
    this.apiService.overtimeDecision(id, value).subscribe({
      next: () => {
        this.toastService.show({
        title: 'Success',
        message: 'Overtime request has been ' + (status === 'APPROVE' ? 'approved.' : 'rejected.'),
        icon: 'success'
      });
        this.decisionMade.emit({
          status: status === 'APPROVE' ? 'Approved' : 'Rejected',
          comment: this.decisionComment
        });
        this.close();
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
  onEscape(): void {
    this.close();
  }
}
