import { OnInit, AfterViewInit, Component, ViewChild } from '@angular/core';
import { SkeletonLoaderComponent } from '../../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { RouterLink } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../../shared/material-imports';
import { roles } from '../../../../../data/access-control/roles.data';
import { users } from '../../../../../data/access-control/users.data';
import { RoleApiService } from '../../../../../services/api/roles.service';
import { ToastService } from '../../../../../shared/components/toast/toast.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { AccessControlRole, RoleStatus } from '../../../../../models/access-control/role.model';
@Component({
  selector: 'app-role-permissions-overview',
  standalone: true,
  imports: [...MaterialImports, RouterLink, SkeletonLoaderComponent],
  providers: [...MaterialProviders, RoleApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit, AfterViewInit {

  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: RoleApiService,
    private toastService: ToastService
  ) {}

  loading = true;
  roles = new MatTableDataSource<AccessControlRole>([]);
  filter: any = {};
  statusCounts: Record<RoleStatus, number> = {
    ACTIVE: 0,
    INACTIVE: 0
  };
  meta: any = { 
    total: 0, 
    page: 1, 
    pageSize: 10, 
    summary: { statusCounts: this.statusCounts } 
  };
  stateList: any = {};


  
  ngOnInit() {
    this.resetFilter();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getRoles();
    });
  }

  resetFilter(){
    this.filter = {
      search: "",
      active: null,
    };
    this.meta.page = 1;
    this.meta.pageSize ??= 10;
    if (this.paginator) this.paginator.firstPage();
    this.getRoles();
  }

  getRoles(){
    this.loading = true;
    this.apiService.getRoles({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize,
    }).subscribe({
      next: (response) => {
        console.log("response", response)
        this.roles.data = response?.data ?? [];
        this.statusCounts = {
          ...this.statusCounts,
          ...(response?.meta?.summary?.statusCounts ?? response?.meta?.statusCounts ?? {}),
        };
        this.meta = {
          ...this.meta,
          ...(response?.meta ?? {}),
          summary: { ...(response?.meta?.summary ?? {}), statusCounts: this.statusCounts },
          total: response?.meta?.total ?? this.roles.data.length,
          page: this.meta.page,
          pageSize: this.meta.pageSize,
        };
        this.loading = false;
        console.log("this.roles", this.roles.data)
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
    this.getRoles();
  }

  applyStatus(status: boolean | null): void {
    this.filter.active = status;
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
    this.getRoles();
  }

  isStatusSelected(status: boolean | null): boolean {
    return (this.filter.active ?? null) === status;
  }

  get statusCountTotal(): number {
    return this.statusCounts.ACTIVE + this.statusCounts.INACTIVE;
  }
  
  assignedUsers(roleName: string): number {
    return users.filter(user => user.roles.includes(roleName)).length;
  }

  grantedPermissionCount(role: AccessControlRole): number {
    return role.permissions.length;
  }
}
