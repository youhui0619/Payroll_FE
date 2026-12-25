import { AfterViewInit, Component, OnInit, ViewChild } from '@angular/core';
import { FormControl, ReactiveFormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../../shared/material-imports';
import { SkeletonLoaderComponent } from '../../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { UserApiService } from '../../../../../services/api/user.service';
import { RoleApiService } from '../../../../../services/api/roles.service';
import { ToastService } from '../../../../../shared/components/toast/toast.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatTableDataSource } from '@angular/material/table';
import type { UserStatus } from '../../../../../models/access-control/user.model';

interface User {
  id: string;
  name: string;
  email: string;
  roles: string[];
  status: UserStatus;
}

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule, RouterLink, SkeletonLoaderComponent],
  providers: [...MaterialProviders, UserApiService, RoleApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit, AfterViewInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;

  constructor(
    private userApiService: UserApiService,
    private roleApiService: RoleApiService,
    private toastService: ToastService
  ) {}

  loading = true;
  users = new MatTableDataSource<User>([]);
  roleOptions: string[] = [];
  filter: any = {};
  statusCounts: Record<UserStatus, number> = { ACTIVE: 0, INACTIVE: 0 };
  meta: any = { total: 0, page: 1, pageSize: 10, summary: { statusCounts: this.statusCounts } };
  statuses: UserStatus[] = ['ACTIVE', 'INACTIVE'];
   searchControl = new FormControl('', { nonNullable: true });
  selectedRoles: string[] = [];

  ngOnInit(): void {
    this.resetFilter();
    this.getRoleOptions();
  }

  ngAfterViewInit(): void {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1;
      this.getUsers();
    });
  }

  resetFilter(): void {
    this.filter = { search: '', active: null };
    this.searchControl.setValue('', { emitEvent: false });
    this.selectedRoles = [];
    this.meta.page = 1;
    this.meta.pageSize ??= 10;
    if (this.paginator) this.paginator.firstPage();
    this.getUsers();
  }

  getUsers(): void {
    this.loading = true;
    this.userApiService.getUsers({
      ...this.filter,
      page: this.meta.page,
      pageSize: this.meta.pageSize
    }).subscribe({
      next: (response) => {
        this.users.data = (response?.data ?? []).map((user: any) => ({
          id: user.id,
          name: user.user?.fullName ?? user.employee?.name ?? '',
          email: user.user?.email ?? '',
          roles: (user.roles ?? []).map((role: any) => role.name),
          status: user.active ? 'ACTIVE' : 'INACTIVE'
        }));
        this.statusCounts = {
          ...this.statusCounts,
          ...(response?.meta?.summary?.statusCounts ?? response?.meta?.statusCounts ?? {})
        };
        this.meta = {
          ...this.meta,
          ...(response?.meta ?? {}),
          summary: { ...(response?.meta?.summary ?? {}), statusCounts: this.statusCounts },
          total: response?.meta?.total ?? this.users.data.length,
          page: this.meta.page,
          pageSize: this.meta.pageSize
        };
        this.loading = false;
        console.log("this.users", this.users.data)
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
      }
    });
  }

  getRoleOptions(): void {
    this.roleApiService.getRoles({ page: 1, pageSize: 100 }).subscribe({
      next: response => this.roleOptions = (response?.data ?? []).map((role: any) => role.name),
      error: error => this.toastService.show({
        title: error.error.code,
        message: error.error.message,
        icon: 'danger'
      })
    });
  }

  applySearch(): void {
    this.filter.search = this.searchControl.value;
    this.resetPage();
    this.getUsers();
  }

  applyStatus(status: boolean | null): void {
    this.filter.active = status;
    this.resetPage();
    this.getUsers();
  }

  isStatusSelected(status: boolean | null): boolean {
    return (this.filter.active ?? null) === status;
  }

  resetPage(): void {
    this.meta.page = 1;
    if (this.paginator) this.paginator.firstPage();
  }

  get filteredUsers(): User[] {
    return this.selectedRoles.length
      ? this.users.data.filter(user => this.selectedRoles.some(role => user.roles.includes(role)))
      : this.users.data;
  }

  get activeUserCount(): number { return this.statusCounts.ACTIVE; }
  get inactiveUserCount(): number { return this.statusCounts.INACTIVE; }
  get totalUserCount(): number { return this.activeUserCount + this.inactiveUserCount; }
  get roleAssignmentCount(): number { return this.users.data.reduce((count, user) => count + user.roles.length, 0); }

  filteredCountByStatus(status: UserStatus): number {
    return this.statusCounts[status];
  }

  clearFilters(): void {
    this.resetFilter();
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  }
}
