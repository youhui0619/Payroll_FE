import { CommonModule } from '@angular/common';
import { Component, EventEmitter, HostListener, Input, Output } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../material-imports';
import type { LeaveApplication } from '../../../models/leave/leave.model';
@Component({
  selector: 'app-leave-detail-dialog',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule],
  providers: [...MaterialProviders],
  templateUrl: './leave-detail-dialog.component.html',
})
export class LeaveDetailDialogComponent {
  @Input({ required: true }) data!: LeaveApplication;
  @Input() showDecisionActions = false;
  @Output() closed = new EventEmitter<void>();
  @Output() decisionMade = new EventEmitter<{ status: 'Approved' | 'Rejected'; comment: string }>();
  decisionComment = '';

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
