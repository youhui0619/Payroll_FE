import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import type { ClaimStatus, ExpenseClaimRecord } from '../../../../models/claims/claim.model';
import { ClaimDetailDialogComponent } from '../../../../shared/dialog/claim-detail-dialog/claim-detail-dialog.component';
import { ClaimApiService } from '../../../../services/api/claim.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';

type ClaimApprovalRow = ExpenseClaimRecord & { date: string; statusClass: string };

@Component({
  selector: 'app-approval',
  standalone: true,
  imports: [...MaterialImports, CommonModule, ClaimDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, ClaimApiService],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss'
})
export class ApprovalComponent implements OnInit, AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  loading = true;

  constructor(
    private claimApiService: ClaimApiService,
    private toastService: ToastService
  ) {}

  ngOnInit() {
    this.getPendingClaims();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getPendingClaims();
    });
    this.sort.sortChange.subscribe(() => {
      this.meta.sortBy = this.sort.active;
      this.meta.sortDir = this.sort.direction.toUpperCase() || 'ASC';
      this.meta.page = 1;
      this.paginator.pageIndex = 0;
      this.getPendingClaims();
    });
  }

  pendingClaimList = new MatTableDataSource<ClaimApprovalRow>([]);
  meta: { total?: number; page?: number; pageSize?: number; sortBy?: string; sortDir?: string } = {
    page: 1,
    pageSize: 10
  };
  filter: { search: string; status: string; departmentId: string } = {
    search: '',
    status: '',
    departmentId: ''
  };
  selectedClaim: ExpenseClaimRecord | null = null;

  get pendingClaims(): ClaimApprovalRow[] {
    return this.pendingClaimList.data;
  }

  getPendingClaims() {
    this.loading = true;
    this.claimApiService.getAllPendingClaims({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize,
      sortBy: this.meta.sortBy,
      sortDir: this.meta.sortDir
    }).subscribe({
      next: response => {
        const claims: ExpenseClaimRecord[] = response?.data ?? [];
        this.pendingClaimList.data = claims.map(claim => ({
          ...claim,
          date: claim.date ?? claim.claimDate,
          statusClass: this.getStatusClass(claim.status)
        }));
        this.meta.total = response?.meta?.total ?? this.pendingClaimList.data.length;
        this.loading = false;
      },
      error: error => {
        this.toastService.show({
          title: error?.error?.code || 'Error',
          message: error?.error?.message || 'Unable to load pending claims.',
          icon: 'danger'
        });
        this.loading = false;
      }
    });
  }

  get pendingAmount(): number {
    return this.pendingClaims.reduce((total, claim) => total + claim.amount, 0);
  }

  claimTypeLabel(type: string): string {
    return ""
    // return getClaimTypeLabel(type);
  }

  paymentMethodLabel(method: ExpenseClaimRecord['paymentMethod']): string {
    const labels = { PAYROLL: 'Payroll', BANK_TRANSFER: 'Bank Transfer', CASH: 'Cash' };
    return labels[method];
  }

  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      PAID: 'bg-light-success text-success',
      CANCELLED: 'bg-light-disabled text-dark'
    };
    return classes[status?.toUpperCase()] ?? 'bg-light-disabled text-dark';
  }

  openClaimDetails(claim: ClaimApprovalRow) {
    this.selectedClaim = claim;
  }

  closeClaimDetails() {
    this.selectedClaim = null;
  }

  decideClaim(decision: { status: Extract<ClaimStatus, 'APPROVED' | 'REJECTED'>; comment: string }) {
    const claim = this.selectedClaim;
    if (!claim) return;

    const today = new Date();
    claim.status = decision.status;
    claim.approval = {
      approver: 'Sarah Lim',
      approvedDate: [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-'),
      comments: decision.comment || 'Rejected during claim review.'
    };
    this.pendingClaimList.data = this.pendingClaimList.data.filter(item => item.id !== claim.id);
    this.closeClaimDetails();
  }
}
