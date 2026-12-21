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
import { DepartmentsApiService } from '../../../../services/api/departments.service';
import { Department } from '../../../../models/workforce/department.model';
import { LeavePolicyApiService } from '../../../../services/api/leave-policy.service';
import { LeavePolicy } from '../../../../models/leave/leave-policy.model';

interface EmployeeLeavePolicyBalance {
  policyId?: string;
  code?: string;
  name?: string;
  entitled?: number | null;
  taken?: number | null;
  balance?: number | null;
}

@Component({
  selector: 'app-overview',
  imports: [...MaterialImports, CommonModule, FormsModule, ReactiveFormsModule, FullCalendarModule, LeaveDetailDialogComponent, RouterLink, SkeletonLoaderComponent],
  providers: [...MaterialProviders, LeaveApplicationApiService, DepartmentsApiService, LeavePolicyApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: LeaveApplicationApiService,
    private departmentApiService: DepartmentsApiService,
    private leavePolicyApiService: LeavePolicyApiService,
    private toastService: ToastService
  ) {}

  loading = true;
  departmentList: Department[] = [];
  leavePolicyList: LeavePolicy[] = [];
  readonly years = Array.from({ length: 5 }, (_, index) => new Date().getFullYear() - index);
  readonly months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' }
  ];
  leaveOverview = new MatTableDataSource<any>([]);
  selectedLeave: LeaveApplication | null = null;
  filter: any = {};
  meta: any = { total: 0, page: 1, pageSize: 10 };
  selectedLeaveColumns: string[] = [];

  get selectedLeavePolicies(): LeavePolicy[] {
    return this.leavePolicyList.filter(policy => this.selectedLeaveColumns.includes(policy.id));
  }

  get asAtDate(): Date {
    const year = Number(this.filter.year) || new Date().getFullYear();
    const month = Number(this.filter.month) || 12;
    return new Date(year, month, 0);
  }


  ngOnInit() {
    this.resetFilter();
    this.getDepartmentList();
    this.getLeavePolicyList();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      console.log(this.meta, this.meta)
      this.getLeaveOverview();
    });
  }

  resetFilter(){
    this.filter = {
      search: "",
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      departmentId: "",
      active: true
    };
    this.meta.page = 1;
    this.meta.pageSize ??= 10;
    if (this.paginator) this.paginator.firstPage();
    this.getLeaveOverview();
  }

  getDepartmentList(){
    this.departmentApiService.getAllDepartments(null).subscribe({
      next: (response) => {
        const departments: Department[] = response?.data ?? [];
        this.departmentList = departments.filter(department => department.active);
        console.log("departmentList:", this.departmentList);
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

  getLeavePolicyList(){
    this.leavePolicyApiService.getAllLeavePolicies(null).subscribe({
      next: (response) => {
        const leavePolicies: LeavePolicy[] = response?.data ?? [];
        this.leavePolicyList = leavePolicies.filter(leavePolicy => leavePolicy.active);
        const activePolicyIds = new Set(this.leavePolicyList.map(policy => policy.id));
        const existingSelection = this.selectedLeaveColumns.filter(id => activePolicyIds.has(id));
        if (existingSelection.length > 0) {
          this.selectedLeaveColumns = existingSelection;
        } else {
          const annualPolicy = this.leavePolicyList.find(policy => policy.code?.trim().toUpperCase() === 'AL')
            ?? this.leavePolicyList.find(policy => policy.name?.trim().toLowerCase() === 'annual leave');
          const medicalPolicy = this.leavePolicyList.find(policy => policy.code?.trim().toUpperCase() === 'ML')
            ?? this.leavePolicyList.find(policy => policy.name?.trim().toLowerCase() === 'medical leave');
          this.selectedLeaveColumns = [annualPolicy?.id, medicalPolicy?.id]
            .filter((id): id is string => Boolean(id));
        }
        console.log("leavePolicyList:", this.leavePolicyList);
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

  getLeaveOverview(){
    this.loading = true;
    this.apiService.getLeaveOverview({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize,
    }).subscribe({
      next: (response) => {
        console.log("response", response)
        this.leaveOverview.data = response?.data ?? [];
        this.meta = {
          ...this.meta,
          ...(response?.meta ?? {}),
          total: response?.meta?.total ?? this.leaveOverview.data.length,
          page: this.meta.page,
          pageSize: this.meta.pageSize,
        };
        this.loading = false;
        console.log("leaveOverview", this.leaveOverview)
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
    this.getLeaveOverview();
  }


  applyFilter(field: 'search' | 'year' | 'month' | 'departmentId', value: string | number) {
    this.filter[field] = value;
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getLeaveOverview();
  }

  leaveBalanceFor(employee: { balances?: Record<string, EmployeeLeavePolicyBalance> }, policy: LeavePolicy): EmployeeLeavePolicyBalance | undefined {
    const balances = employee?.balances;
    if (!balances) return undefined;

    const entries = Object.values(balances);
    const policyId = policy.policyId || policy.id;
    return entries.find(balance => balance.policyId === policyId)
      ?? balances[policy.code]
      ?? entries.find(balance => balance.code === policy.code)
      ?? entries.find(balance => balance.code?.trim() === policy.code.trim() && balance.name === policy.name);
  }

  initials(name: string | null | undefined) {
    return (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  }
}
