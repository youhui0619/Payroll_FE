import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { CommissionDetailDialogComponent } from '../../../../shared/dialog/commission-detail-dialog/commission-detail-dialog.component';
import { CommissionApiService } from '../../../../services/api/commission.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import type { CommissionPayrollRecord } from '../../../../models/commission/commission-payroll-record.model';

@Component({
  selector: 'app-approval',
  standalone: true,
  imports: [...MaterialImports, CommonModule, CommissionDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, CommissionApiService],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss'
})
export class ApprovalComponent implements OnInit, AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: CommissionApiService,
    private toastService: ToastService
  ) {}

  loading = true;
  commissionList = new MatTableDataSource<CommissionPayrollRecord>([]);
  selectedCommission: CommissionPayrollRecord | null = null;
  filter: { search: string; status: string; employeeId: string; paymentMode: string; from: string; to: string } = {
    search: '',
    status: '',
    employeeId: '',
    paymentMode: '',
    from: '',
    to: ''
  };
  meta: { total?: number; page: number; pageSize: number; sortBy?: string; sortDir?: string } = {
    page: 1,
    pageSize: 10
  };

  ngOnInit() {
    this.getCommissionRecordsPending();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getCommissionRecordsPending();
    });
    this.sort.sortChange.subscribe(event => this.onSortChange(event));
  }

  get pendingCommissions(): CommissionPayrollRecord[] {
    return this.commissionList.data;
  }

  get pendingAmount(): number {
    return this.pendingCommissions.reduce((total, commission) => total + commission.amount, 0);
  }

  resetFilter() {
    this.filter = {
      search: '',
      status: '',
      employeeId: '',
      paymentMode: '',
      from: '',
      to: ''
    };
    this.meta.page = 1;
    if (this.paginator) this.paginator.pageIndex = 0;
    this.getCommissionRecordsPending();
  }

  getCommissionRecordsPending() {
    this.loading = true;
    this.apiService.getAllCommissionRecordsPending({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize,
      sortBy: this.meta.sortBy,
      sortDir: this.meta.sortDir
    }).subscribe({
      next: response => {
        const commissions: CommissionPayrollRecord[] = response?.data ?? [];
        this.commissionList.data = commissions.map(commission => ({
          ...commission,
          employeeName: commission.employee?.name ?? commission.employeeName,
          employeeNo: commission.employee?.employeeNo ?? commission.employeeNo,
          statusClass: commission.statusClass || this.getStatusClass(commission.status)
        }));
        this.meta.total = response?.meta?.total ?? this.commissionList.data.length;
        this.loading = false;
      },
      error: error => {
        this.toastService.show({
          title: error?.error?.code || 'Error',
          message: error?.error?.message || 'Unable to load pending commission records.',
          icon: 'danger'
        });
        this.loading = false;
      }
    });
  }

  onSortChange(event: { active: string; direction: string }) {
    this.meta.sortBy = event.active;
    this.meta.sortDir = event.direction.toUpperCase() || 'ASC';
    this.meta.page = 1;
    if (this.paginator) this.paginator.pageIndex = 0;
    this.getCommissionRecordsPending();
  }

  applyFilter(field: 'search' | 'status' | 'employeeId' | 'paymentMode' | 'from' | 'to', value: string) {
    this.filter[field] = value;
    this.meta.page = 1;
    if (this.paginator) this.paginator.pageIndex = 0;
    this.getCommissionRecordsPending();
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

  getStatusClass(status: CommissionPayrollRecord['status']): string {
    const classes: Record<CommissionPayrollRecord['status'], string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      CANCELLED: 'bg-light-disabled text-dark',
      PAID: 'bg-light-success text-success'
    };
    return classes[status];
  }

  statusClass(status: CommissionPayrollRecord['status']): string {
    const classes: Record<CommissionPayrollRecord['status'], string> = {
      PENDING: 'chip bg-light-info text-info',
      APPROVED: 'chip bg-light-primary text-primary',
      REJECTED: 'chip bg-light-danger text-danger',
      CANCELLED: 'chip bg-light-disabled text-dark',
      PAID: 'chip bg-light-success text-success'
    };
    return classes[status];
  }

  
  paymentModeLabel(mode: CommissionPayrollRecord['paymentMode']): string {
    return mode === 'RECURRING' ? 'Recurring' : 'One time';
  }

  openDetails(commission: CommissionPayrollRecord) {
    this.selectedCommission = commission;
  }

  closeDetails() {
    this.selectedCommission = null;
    this.getCommissionRecordsPending();
  }
}
