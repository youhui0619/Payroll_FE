import { OnInit, Component, AfterViewInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import type { ClaimPaymentMethod, ClaimStatus, ExpenseClaimRecord } from '../../../../models/claims/claim.model';
import { ClaimDetailDialogComponent } from '../../../../shared/dialog/claim-detail-dialog/claim-detail-dialog.component';
import { Department } from '../../../../models/workforce/department.model';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { DepartmentsApiService } from '../../../../services/api/departments.service';
import { ClaimApiService } from '../../../../services/api/claim.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';

type ClaimOverview = ExpenseClaimRecord & { date: string; statusClass: string };

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule, RouterLink, ClaimDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, ClaimApiService, DepartmentsApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit, AfterViewInit {

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: ClaimApiService,
    private departmentApiService: DepartmentsApiService,
    private toastService: ToastService
  ) {}

  loading:boolean = true;
  claimRecordList = new MatTableDataSource<ExpenseClaimRecord>([]);
  departmentList: Department[] = [];

  statuses: ClaimStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'PAID'];
  paymentMethodLabels: Record<ClaimPaymentMethod, string> = {
    PAYROLL: 'Payroll',
    BANK_TRANSFER: 'Bank Transfer',
    CASH: 'Cash'
  };

  selectedClaim: ClaimOverview | null = null;
  filter: { search: string; status: string; departmentId: string } = {
    search: '',
    status: '',
    departmentId: ''
  };
  meta: { total?: number; page?: number; pageSize?: number; sortBy?: string; sortDir?: string } = {
    page: 1,
    pageSize: 10
  };

  ngOnInit() {
    this.getDepartmentList();
    this.getClaimRecordList();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getClaimRecordList();
    });
  }
  

  resetFilter() {
    this.filter = { 
      search: '', 
      status: '',
      departmentId: '' 
    };
    this.meta.page = 1;
    if (this.paginator) this.paginator.pageIndex = 0;
    this.getClaimRecordList();
  }

  getDepartmentList() {
    this.departmentApiService.getAllDepartments(null).subscribe({
      next: response => this.departmentList = (response?.data ?? []).filter((department: Department) => department.active),
      error: error => this.toastService.show({
        title: error?.error?.code || 'Error',
        message: error?.error?.message || 'Unable to load departments.',
        icon: 'danger'
      })
    });
  }
  getClaimRecordList() {
    this.apiService.getAllClaims(this.filter).subscribe({
      next: response => {
        console.log("this.overtimeList", response?.data)
        const requests: ExpenseClaimRecord[] = response?.data ?? [];
        this.claimRecordList.data = requests.map(request => ({
          ...request,
          date: request.date ?? request.claimDate,
          statusClass: this.getStatusClass(request.status)
        }));
        this.meta.total = response?.meta?.total ?? this.claimRecordList.data.length;
        this.loading = false;
      },
      error: error => {
        this.toastService.show({
          title: error?.error?.code || 'Error',
          message: error?.error?.message || 'Unable to load overtime requests.',
          icon: 'danger'
        });
        this.loading = false;
      }
    });
  }
  
  applyFilter(field: 'search' | 'status' | 'departmentId', value: string) {
    this.filter[field] = value;
    this.meta.page = 1;
    if (this.paginator) this.paginator.pageIndex = 0;
    this.getClaimRecordList();
  }

  paymentMethodLabel(method: ClaimPaymentMethod): string {
    return this.paymentMethodLabels[method];
  }


  closeClaimDetails(): void {
    this.selectedClaim = null;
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

    openClaimDetailDialog(id: string | undefined) {
      if (!id) return;
      this.apiService.getClaim(id).subscribe({
        next: response => {
          const request = response?.data as ExpenseClaimRecord;
          this.selectedClaim = {
            ...request,
            date: request.date ?? request.claimDate,
            statusClass: this.getStatusClass(request.status)
          };
        console.log("selectedClaim", this.selectedClaim)
        },
        error: error => this.toastService.show({
          title: error?.error?.code || 'Error',
          message: error?.error?.message || 'Unable to load claim record details.',
          icon: 'danger'
        })
      });
    }
}
