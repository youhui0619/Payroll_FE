import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import type { Overtime, OvertimeStatus, OvertimeType } from '../../../../models/overtime/overtime.model';
import { OvertimeDetailDialogComponent } from '../../../../shared/dialog/overtime-detail-dialog/overtime-detail-dialog.component';
import { OvertimeApiService } from '../../../../services/api/overtime.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { MatPaginator } from '@angular/material/paginator';
import { DepartmentsApiService } from '../../../../services/api/departments.service';
import type { Department } from '../../../../models/workforce/department.model';

@Component({
  selector: 'app-approval',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule, OvertimeDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, OvertimeApiService, DepartmentsApiService],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss',
})
export class ApprovalComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  loading = true;
  overtimeRequests: Overtime[] = [];
  departmentList: Department[] = [];
  selectedOvertime: Overtime | null = null;
  filter: { search: string; departmentId: string; startDate: string; endDate: string } = {
    search: '',
    departmentId: '',
    startDate: '',
    endDate: '',
  };
  meta: { total: number; page: number; pageSize: number; summary?: any } = {
    total: 0,
    page: 1,
    pageSize: 10,
  };

  constructor(
    private apiService: OvertimeApiService,
    private toastService: ToastService,
    private departmentApiService: DepartmentsApiService
  ) {}

  ngOnInit() {
    this.getDepartmentList();
    this.getPendingRequests();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getPendingRequests();
    });
  }

  getDepartmentList() {
    this.departmentApiService.getAllDepartments(null).subscribe({
      next: response => {
        this.departmentList = (response?.data ?? []).filter((department: Department) => department.active);
      },
      error: error => this.toastService.show({
        title: error?.error?.code || 'Error',
        message: error?.error?.message || 'Unable to load departments.',
        icon: 'danger'
      })
    });
  }

  getPendingRequests() {
    this.loading = true;
    this.apiService.getAllPendingOvertime({
      ...this.filter,
      status: 'PENDING',
      page: this.meta.page,
      pageSize: this.meta.pageSize,
    }).subscribe({
      next: response => {
        this.overtimeRequests = (response?.data ?? []).map((request: Overtime) => ({
          ...request,
          statusClass: this.getStatusClass(request.status)
        }));
        this.meta = {
          ...this.meta,
          ...(response?.meta ?? {}),
          total: response?.meta?.total ?? this.overtimeRequests.length,
          page: this.meta.page,
          pageSize: this.meta.pageSize,
        };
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
    return this.overtimeRequests.filter(request => request.status === 'PENDING');
  }

  get pendingNetMinutes(): number {
    return this.pendingRequests.reduce((total, request) => total + request.netMinutes, 0);
  }

  get pendingTypesCount(): number {
    return new Set(this.pendingRequests.map(request => request.overtimeType)).size;
  }

  applyFilter(field: 'search' | 'departmentId', value: string) {
    this.filter[field] = value;
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getPendingRequests();
  }

  resetFilter() {
    this.filter = { search: '', departmentId: '', startDate: '', endDate: '' };
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getPendingRequests();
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


  
  getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      PAID: 'bg-light-success text-success',
      CANCELLED: 'bg-light-disabled text-dark'
    };
    return classes[status] ?? 'bg-light-disabled text-dark';
  }

  openRequestDetails(request: Overtime) {
    this.apiService.getOvertime(request.id).subscribe({
      next: response => {
        const detail = response?.data as Overtime | undefined;
        if (detail) this.selectedOvertime = { 
          ...detail, 
          statusClass: this.getStatusClass(request.status)
         };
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
  onStartDateChange(value: Date | null) {
    this.filter.startDate = value
      ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
      : '';
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getPendingRequests();
  }

  onEndDateChange(value: Date | null) {
    this.filter.endDate = value
      ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
      : '';
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getPendingRequests();
  }
}
