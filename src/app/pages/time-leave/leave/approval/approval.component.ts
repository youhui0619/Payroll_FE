import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { FormControl, FormGroup, FormsModule, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { DropzoneComponent } from '../../../../shared/dropzone/dropzone.component';
import { FullCalendarModule, CalendarOptions } from '@fullcalendar/angular';
import interactionPlugin from '@fullcalendar/angular/interaction';
import themePlugin from "@fullcalendar/angular/themes/monarch"; 
import type { LeaveApplication } from '../../../../models/leave/leave.model';
import { LeaveDetailDialogComponent } from '../../../../shared/dialog/leave-detail-dialog/leave-detail-dialog.component';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { LeaveApplicationApiService } from '../../../../services/api/leave-applications.service';

@Component({
  selector: 'app-approval',
  imports: [...MaterialImports, CommonModule, FormsModule, ReactiveFormsModule, FullCalendarModule, LeaveDetailDialogComponent, RouterLink, SkeletonLoaderComponent],
  providers: [...MaterialProviders, LeaveApplicationApiService],
  templateUrl: './approval.component.html',
  styleUrl: './approval.component.scss'
})
export class ApprovalComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: LeaveApplicationApiService,
    private toastService: ToastService
  ) {}
  
  loading = true;
  leaveApplications = new MatTableDataSource<LeaveApplication>([]);
  selectedLeave: LeaveApplication | null = null;
  filter: any = {};
  statusCounts: Record<string, number> = {
    PENDING: 0,
    APPROVED: 0,
    REJECTED: 0,
    CANCELLED: 0,
  };
  meta: any = { total: 0, page: 1, pageSize: 10, summary: { statusCounts: this.statusCounts } };
  
  ngOnInit() {
    this.resetFilter();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getLeaveApplications();
    });
  }

  resetFilter(){
    this.filter = {
      search: "",
      active: null,
      statuses: 'PENDING',
      startDate: "",
      endDate: "",
    };
    this.meta.page = 1;
    this.meta.pageSize ??= 10;
    if (this.paginator) this.paginator.firstPage();
    this.getLeaveApplications();
  }

  getLeaveApplications(){
    this.loading = true;
    this.apiService.getAllPendingLeaveApplications({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize,
    }).subscribe({
      next: (response) => {
        console.log("response", response)
        this.leaveApplications.data = response?.data ?? [];
        this.statusCounts = {
          ...this.statusCounts,
          ...(response?.meta?.summary?.statusCounts ?? response?.meta?.statusCounts ?? {}),
        };
        this.meta = {
          ...this.meta,
          ...(response?.meta ?? {}),
          summary: { ...(response?.meta?.summary ?? {}), statusCounts: this.statusCounts },
          total: response?.meta?.total ?? this.leaveApplications.data.length,
          page: this.meta.page,
          pageSize: this.meta.pageSize,
        };
        this.loading = false;
        console.log("leaveApplications", this.leaveApplications)
      },
      error: (error) => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
        this.loading = false;
      },
    });
  }

  onSortChange(event: { active: string; direction: string }) {
    this.meta.sortBy = event.active;
    this.meta.sortDir = event.direction.toUpperCase() || 'ASC';
    console.log("this.meta sort", this.meta)
    this.getLeaveApplications();
  }
  
  
  applyFilter(field: 'search' | 'type' | 'state', value: string) {
    this.filter[field] = value;
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getLeaveApplications();
  }

  onStartDateChange(value: Date | null) {
    this.filter.startDate = value
      ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
      : '';
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getLeaveApplications();
  }

  onEndDateChange(value: Date | null) {
    this.filter.endDate = value
      ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
      : '';
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getLeaveApplications();
  }
  closeLeaveDialog(): void {
    this.selectedLeave = null;
  }

  openLeaveDetailDialog(id: string | undefined): void {
    if (!id) return;

    this.apiService.getLeaveApplication(id).subscribe({
      next: (response) => {
        console.log("response", response)
        this.selectedLeave = response.data;
        console.log("this.selectedLeave", this.selectedLeave)
      },
      error: (error) => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
        this.loading = false;
      },
    });
  }
}
