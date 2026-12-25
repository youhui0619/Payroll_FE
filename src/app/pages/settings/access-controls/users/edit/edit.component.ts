import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../../shared/material-imports';
import { NavigationService } from '../../../../../services/navigation.service';
import { ToastService } from '../../../../../shared/components/toast/toast.service';
import { AlertService } from '../../../../../shared/components/alert/alert.service';
import { RoleApiService } from '../../../../../services/api/roles.service';
import { UserApiService } from '../../../../../services/api/user.service';
import type { UserStatus } from '../../../../../models/access-control/user.model';

interface RolePermissionGrant {
  permission?: string;
  key?: string;
  scope?: string;
  scopes?: string[];
  module?: string;
}

interface RoleOption {
  id: string;
  name: string;
  active: boolean;
  permissions: RolePermissionGrant[];
}

@Component({
  selector: 'app-edit-user',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule],
  providers: [...MaterialProviders, RoleApiService, UserApiService],
  templateUrl: './edit.component.html',
  styleUrl: './edit.component.scss'
})
export class EditComponent implements OnInit {
  constructor(
    private toastService: ToastService,
    private navigation: NavigationService,
    private router: Router,
    private route: ActivatedRoute,
    private roleApiService: RoleApiService,
    private userApiService: UserApiService,
    private alertService: AlertService,
    private cdr: ChangeDetectorRef
  ) {}

  user: any;
  id: string | null = null;
  roleOptions: RoleOption[] = [];
  form = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.minLength(8)] }),
    confirmPassword: new FormControl('', { nonNullable: true }),
    roles: new FormControl<string[]>([], { nonNullable: true, validators: [Validators.required] }),
    status: new FormControl<UserStatus>('ACTIVE', { nonNullable: true })
  }, { validators: [this.passwordsMatch] });
  submitting = false;

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      this.id = params.get('id');
      if (this.id) this.getUser(this.id);
    });
  }

  getUser(id: string) {
    this.userApiService.getUser(id).subscribe({
      next: response => {
        this.user = response.data;
        this.form.patchValue({
          fullName: this.user.user?.fullName ?? '',
          email: this.user.user?.email ?? '',
          status: this.user.active ? 'ACTIVE' : 'INACTIVE'
        });
        this.getRoles();
      },
      error: error => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
      }
    });
  }

  getRoles() {
    this.roleApiService.getRoles({ page: 1, pageSize: 100 }).subscribe({
      next: response => {
        const assignedRoleIds = (this.user?.roles ?? []).map((role: any) => role.roleId);
        this.roleOptions = (response?.data ?? []).filter((role: RoleOption) =>
          role.active || assignedRoleIds.includes(role.id)
        );
        this.form.controls.roles.setValue(
          (this.user?.roles ?? []).map((role: any) => role.name)
        );
      },
      error: error => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
      }
    });
  }

  get selectedRoles(): RoleOption[] {
    const selectedNames = this.form.controls.roles.value;
    return this.roleOptions.filter(role => selectedNames.includes(role.name));
  }

  passwordsMatch(control: AbstractControl): ValidationErrors | null {
    const password = control.get('password')?.value;
    const confirmPassword = control.get('confirmPassword')?.value;
    return !password && !confirmPassword || password === confirmPassword
      ? null
      : { passwordMismatch: true };
  }

  logSelectedRoles() {
    console.log('selectedRoles', this.selectedRoles);
  }

  get grantedPermissionGroups(): {
    label: string;
    permissions: { label: string; scopes: string[] }[];
  }[] {
    const groupedPermissions = new Map<string, Map<string, Set<string>>>();
    this.selectedRoles.forEach(role => {
      (role.permissions ?? []).forEach(grant => {
        const key = grant.permission ?? grant.key ?? '';
        if (!key) return;
        const module = grant.module ?? key.split('.')[0];
        const scopes = grant.scopes ?? (grant.scope ? [grant.scope] : []);
        if (!groupedPermissions.has(module)) groupedPermissions.set(module, new Map());
        const modulePermissions = groupedPermissions.get(module)!;
        if (!modulePermissions.has(key)) modulePermissions.set(key, new Set());
        scopes.forEach(scope => modulePermissions.get(key)!.add(scope));
      });
    });

    return [...groupedPermissions.entries()].map(([label, permissions]) => ({
      label,
      permissions: [...permissions.entries()].map(([key, scopes]) => ({ label: key, scopes: [...scopes] }))
    }));
  }

  goBack(): Promise<boolean> {
    return this.navigation.back('/settings/access-control/users/overview');
  }

  onSubmit(form: FormGroup) {
    if (form.invalid || !this.id) {
      form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const userData = {
      fullName: value.fullName.trim(),
      active: value.status === 'ACTIVE'
    };
    const rolesData = {
      roles: this.selectedRoles.map(role => ({ roleId: role.id }))
    };

    this.submitting = true;
    this.userApiService.updateUser(userData, this.id).subscribe({
      next: () => this.userApiService.updateUserRoles(rolesData, this.id).subscribe({
        next: response => {
          this.toastService.show({
            title: 'Success',
            message: response?.message ?? 'User has been updated.',
            icon: 'success'
          });
          this.submitting = false;
          this.router.navigate(['/settings/access-control/users/overview']);
        },
        error: error => this.showUpdateError(error)
      }),
      error: error => this.showUpdateError(error)
    });
  }

  showUpdateError(error: any) {
    const errorResponse = error?.error;
    this.toastService.show({
      title: errorResponse?.code || 'Error',
      message: errorResponse?.message || 'Something went wrong.',
      icon: 'danger'
    });
    this.submitting = false;
  }

  updateStatus(user: any) {
    const isActive = user.active;
    const action = isActive ? 'deactivated' : 'activated';
    const actionLabel = isActive ? 'Deactivate' : 'Activate';

    this.alertService.show({
      title: `${actionLabel} User`,
      content: `Are you sure you want to ${actionLabel.toLowerCase()} this user?`,
      approveLabel: 'Continue',
      rejectLabel: 'Cancel',
      onApprove: () => {
        this.userApiService.updateUserStatus(user.id).subscribe({
          next: (response) => {
            this.user = response.data;
            this.form.controls.status.setValue(this.user.active ? 'ACTIVE' : 'INACTIVE');
            this.cdr.markForCheck();
            this.toastService.show({
              title: 'Success',
              message: `User has been ${action}.`,
              icon: 'success'
            });
            setTimeout(() => this.alertService.close(), 1000);
          },
          error: (error) => {
            this.toastService.show({
              title: error.error.code,
              message: error.error.message,
              icon: 'danger'
            });
          }
        });
      },
      onReject: () => this.alertService.close()
    });
  }
}
