import { CommonModule } from '@angular/common';
import { OnInit, Component, ViewChild, AfterViewInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { RouterLink } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { departments } from '../../../../data/workforce/departments.data';
import { employees } from '../../../../data/workforce/employees.data';
import type { Department, DepartmentStatus } from '../../../../models/workforce/department.model';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { DepartmentsApiService } from '../../../../services/api/departments.service';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [...MaterialImports, CommonModule, FormsModule, RouterLink, SkeletonLoaderComponent],
  providers: [...MaterialProviders, DepartmentsApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit, AfterViewInit {
    
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: DepartmentsApiService,
    private toastService: ToastService
  ) {}

  loading = true;
  departments = new MatTableDataSource<Department>([]);
  filter: any = {};
  statusCounts: Record<any, number> = {
    ACTIVE: 0,
    INACTIVE: 0,
  };
  meta: any = {
    total: 0,
    page: 1,
    pageSize: 10,
    summary: { statusCounts: this.statusCounts }
  };


  ngOnInit() {
    this.resetFilter();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getDepartments();
    });
  }

  resetFilter(){
    this.filter = {
      search: "",
      active: null
    };
    this.meta.page = 1;
    this.meta.pageSize ??= 10;
    if (this.paginator) this.paginator.firstPage();
    this.getDepartments();
  }

  getDepartments(){
    this.loading = true;
    this.apiService.getAllDepartments({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize,
    }).subscribe({
      next: (response) => {
        console.log("response", response)
        this.departments.data = response.data.length > 0 ? response.data : [];
        this.statusCounts = {
          ...this.statusCounts,
          ...(response?.meta?.summary?.statusCounts ?? response?.meta?.statusCounts ?? {}),
        };
        this.meta = {
          ...this.meta,
          ...(response?.meta ?? {}),
          summary: { ...(response?.meta?.summary ?? {}), statusCounts: this.statusCounts },
          total: response?.meta?.total ?? this.departments.data.length,
          page: this.meta.page,
          pageSize: this.meta.pageSize,
        };
        this.loading = false;
        console.log("this.departments", this.departments)
        console.log("this.statusCounts", this.statusCounts)
        console.log("this.meta", this.meta)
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
    this.getDepartments();
  }
  
  
  applyFilter(field: 'search' | 'type' | 'state', value: string) {
    this.filter[field] = value;
    this.resetPage();
    this.getDepartments();
  }

  applyStatus(status: any | null) {
    this.filter.active = status;
    this.resetPage();
    this.getDepartments();
  }

  resetPage() {
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
  }
  
  isStatusSelected(status: any |null): boolean {
    return (this.filter.active ?? null) === status;
  }

  get statusCountTotal(): number {
    return (Object.values(this.statusCounts) as number[]).reduce((total, count) => total + count, 0);
  }

  departmentName(parentDepartmentId: string | null): string {
    return this.departments.data.find(department => department.id === parentDepartmentId)?.name ?? '-';
  }
}
