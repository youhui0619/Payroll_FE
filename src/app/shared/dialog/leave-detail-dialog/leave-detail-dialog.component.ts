import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../material-imports';
import type { LeaveApplication } from '../../../models/leave/leave.model';
import { LeaveApplicationApiService } from '../../../services/api/leave-applications.service';
import { ToastService } from '../../components/toast/toast.service';
@Component({
  selector: 'app-leave-detail-dialog',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule],
  providers: [...MaterialProviders, LeaveApplicationApiService],
  templateUrl: './leave-detail-dialog.component.html',
})
export class LeaveDetailDialogComponent {
  @Input({ required: true }) data!: LeaveApplication;
  @Input() showDecisionActions = false;
  @Output() closed = new EventEmitter<void>();
  @Output() decisionMade = new EventEmitter<{ status: 'Approved' | 'Rejected'; comment: string }>();
  decisionComment = '';

  constructor(
    private apiService: LeaveApplicationApiService,
    private toastService: ToastService
  ) {}

  close(): void {
    this.closed.emit();
  }

  decide(status: any, id: any) {
    const value = {
      decision: status,
      comment: this.decisionComment
    }
    this.apiService.leaveDecision(id, value).subscribe({
      next: (response) => {
        this.toastService.show({
        title: 'Success',
        message: 'Leave has been ' + status.toLowerCase(),
        icon: 'success'
      });
        console.log("response", response)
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

  cancel(id: any) {
    this.apiService.leaveCancel(id).subscribe({
      next: (response) => {
        this.toastService.show({
        title: 'Success',
        message: 'Leave has been rejected',
        icon: 'success'
      });
        console.log("response", response)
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
