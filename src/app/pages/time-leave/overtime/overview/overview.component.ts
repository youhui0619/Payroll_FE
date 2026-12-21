import { CommonModule } from '@angular/common';
import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { OvertimeDetailDialogComponent } from '../../../../shared/dialog/overtime-detail-dialog/overtime-detail-dialog.component';
import { OvertimeApiService } from '../../../../services/api/overtime.service';
import { DepartmentsApiService } from '../../../../services/api/departments.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import type { Department } from '../../../../models/workforce/department.model';
import type { Overtime, OvertimeStatus, OvertimeType } from '../../../../models/overtime/overtime.model';

type OvertimeOverview = Overtime & { statusClass: string };

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule, RouterLink, OvertimeDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, OvertimeApiService, DepartmentsApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss',
})
export class OverviewComponent implements OnInit, AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: OvertimeApiService,
    private departmentApiService: DepartmentsApiService,
    private toastService: ToastService
  ) {}

  loading = true;
  overtimeList = new MatTableDataSource<OvertimeOverview>([]);
  departmentList: Department[] = [];
  selectedOvertime: OvertimeOverview | null = null;
  statuses: OvertimeStatus[] = ['PENDING', 'APPROVED', 'REJECTED', 'PAID', 'CANCELLED'];
  statusCounts: Record<string, number> = {
    PENDING: 0,
    APPROVED: 0,
    REJECTED: 0,
    PAID: 0,
  };
  filter: any = {
    search: '',
    status: '',
    departmentId: null,
    startDate: null,
    endDate: null
  };
  meta: { total?: number; page?: number; pageSize?: number; sortBy?: string; sortDir?: string; summary?: any } = {
    total: 0,
    page: 1,
    pageSize: 10
  };

  ngOnInit() {
    this.getDepartmentList();
    this.getOvertimeRequests();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getOvertimeRequests();
    });
  }

  getOvertimeRequests() {
    this.loading = true;
    this.apiService.getAllOvertime({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize,
    }).subscribe({
      next: response => {
        const requests: Overtime[] = response?.data ?? [];
        const visibleRequests = this.filter.status
          ? requests.filter(request => request.status.toUpperCase() === this.filter.status.toUpperCase())
          : requests;
        this.overtimeList.data = visibleRequests.map(request => ({
          ...request,
          statusClass: this.getStatusClass(request.status)
        }));
        this.statusCounts = {
          ...this.statusCounts,
          ...(response?.meta?.summary?.statusCounts ?? response?.meta?.statusCounts ?? {}),
        };
        this.meta = {
          ...this.meta,
          ...(response?.meta ?? {}),
          summary: { ...(response?.meta?.summary ?? {}), statusCounts: this.statusCounts },
          total: this.filter.status
            ? this.statusCounts[this.filter.status.toUpperCase()] ?? this.overtimeList.data.length
            : response?.meta?.total ?? this.overtimeList.data.length,
          page: this.meta.page,
          pageSize: this.meta.pageSize,
        };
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

  get pendingCount(): number {
    return this.statusCounts['PENDING'] ?? 0;
  }

  get approvedCount(): number {
    return this.statusCounts['APPROVED'] ?? 0;
  }

  get totalNetMinutes(): number {
    return this.overtimeList.data.reduce((total, request) => total + request.netMinutes, 0);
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

  onSortChange(event: { active: string; direction: string }) {
    this.meta.sortBy = event.active;
    this.meta.sortDir = event.direction.toUpperCase() || 'ASC';
    this.getOvertimeRequests();
  }

  applyFilter(field: 'search' | 'status' | 'departmentId', value: string) {
    this.filter[field] = value;
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getOvertimeRequests();
  }

  applyStatus(status: OvertimeStatus | '') {
    this.filter.status = status;
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getOvertimeRequests();
  }

  isStatusSelected(status: OvertimeStatus | ''): boolean {
    return this.filter.status === status;
  }

  get statusCountTotal(): number {
    return (Object.values(this.statusCounts) as number[]).reduce((total, count) => total + count, 0);
  }

  resetFilter() {
    this.filter = { search: '', status: '', departmentId: '' };
    this.meta.page = 1;
    this.meta.pageSize ??= 10;
    if (this.paginator) this.paginator.firstPage();
    this.getOvertimeRequests();
  }

  openOvertimeDetailDialog(id: string | undefined) {
    if (!id) return;
    this.apiService.getOvertime(id).subscribe({
      next: response => {
        const request = response?.data as Overtime;
        this.selectedOvertime = {
          ...request,
          statusClass: this.getStatusClass(request.status)
        };
      console.log("selectedOvertime", this.selectedOvertime)
      },
      error: error => this.toastService.show({
        title: error?.error?.code || 'Error',
        message: error?.error?.message || 'Unable to load overtime request details.',
        icon: 'danger'
      })
    });
  }

  closeOvertimeDialog() {
    this.selectedOvertime = null;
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

  onStartDateChange(value: Date | null) {
    this.filter.startDate = value
      ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
      : '';
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getOvertimeRequests();
  }

  onEndDateChange(value: Date | null) {
    this.filter.endDate = value
      ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
      : '';
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getOvertimeRequests();
  }
}
