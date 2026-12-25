import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../../shared/material-imports';
import { NavigationService } from '../../../../../services/navigation.service';
import { ToastService } from '../../../../../shared/components/toast/toast.service';
import { AlertService } from '../../../../../shared/components/alert/alert.service';
import { RoleApiService } from '../../../../../services/api/roles.service';

interface PermissionItem {
  key: string;
  kind: string;
  label: string;
  module: string;
  scopes: string[];
}

interface PermissionGroup {
  label: string;
  permissions: PermissionItem[];
}

@Component({
  selector: 'app-edit-role-permissions',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule, CommonModule],
  providers: [...MaterialProviders, RoleApiService],
  templateUrl: './edit.component.html',
  styleUrl: './edit.component.scss'
})
export class EditComponent implements OnInit {
  constructor(
    private apiService: RoleApiService,
    private toastService: ToastService,
    private navigation: NavigationService,
    private router: Router,
    private route: ActivatedRoute,
    private alertService: AlertService,
    private cdr: ChangeDetectorRef
  ) {}

  role: any;
  id: string | null = null;
  permissionList: PermissionItem[] = [];
  permissionGroups: PermissionGroup[] = [];
  selectedPermissions: PermissionItem[] = [];

  form = new FormGroup({
    name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    permissions: new FormGroup<Record<string, FormControl<boolean>>>({})
  });
  submitting = false;

  ngOnInit() {
    this.route.paramMap.subscribe(params => {
      this.id = params.get('id');
      if (this.id) {
        this.getRole(this.id);
      }
    });
  }

  getRole(id: string) {
    this.apiService.getRole(id).subscribe({
      next: (response) => {
        this.role = response.data;
        this.form.patchValue({
          name: this.role.name,
          description: this.role.description
        });
        this.getPermissions();
      },
      error: (error) => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
      }
    });
  }

  getPermissions() {
    this.apiService.getPermissions().subscribe({
      next: (response) => {
        this.permissionList = Array.isArray(response.data) ? response.data : [];
        this.permissionGroups = [...new Set(this.permissionList.map(permission => permission.module))].map(module => ({
          label: module,
          permissions: this.permissionList.filter(permission => permission.module === module)
        }));

        const selectedKeys = new Set((this.role?.permissions ?? []).map((permission: any) =>
          typeof permission === 'string' ? permission : permission.permission ?? permission.key
        ));
        const controls: Record<string, FormControl<boolean>> = {};
        this.permissionList.forEach(permission => {
          controls[permission.key] = new FormControl(selectedKeys.has(permission.key), { nonNullable: true });
        });
        this.form.setControl('permissions', new FormGroup(controls));
        this.syncSelectedPermissions();
      },
      error: (error) => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
      }
    });
  }

  get allPermissionsSelected(): boolean {
    const values = Object.values(this.form.controls.permissions.getRawValue()) as boolean[];
    return values.length > 0 && values.every(Boolean);
  }

  get allPermissionsIndeterminate(): boolean {
    const values = Object.values(this.form.controls.permissions.getRawValue()) as boolean[];
    return values.some(Boolean) && !values.every(Boolean);
  }

  groupPermissionsSelected(groupLabel: string): boolean {
    const values = this.permissionGroups.find(item => item.label === groupLabel)?.permissions
      .map(permission => this.form.controls.permissions.controls[permission.key].value) ?? [];
    return values.length > 0 && values.every(Boolean);
  }

  groupPermissionsIndeterminate(groupLabel: string): boolean {
    const values = this.permissionGroups.find(item => item.label === groupLabel)?.permissions
      .map(permission => this.form.controls.permissions.controls[permission.key].value) ?? [];
    return values.some(Boolean) && !values.every(Boolean);
  }

  goBack(): Promise<boolean> {
    return this.navigation.back('/settings/access-control/role-permissions/overview');
  }

  setAllPermissions(checked: boolean) {
    this.permissionList.forEach(permission => this.form.controls.permissions.controls[permission.key].setValue(checked));
    this.syncSelectedPermissions();
  }

  setGroupPermissions(groupLabel: string, checked: boolean) {
    const group = this.permissionGroups.find(item => item.label === groupLabel);
    group?.permissions.forEach(permission => this.form.controls.permissions.controls[permission.key].setValue(checked));
    this.syncSelectedPermissions();
  }

  togglePermission(key: string, checked: boolean) {
    this.form.controls.permissions.controls[key]?.setValue(checked);
    this.syncSelectedPermissions();
  }

  private syncSelectedPermissions() {
    this.selectedPermissions = this.permissionList
      .filter(permission => this.form.controls.permissions.controls[permission.key]?.value);
  }

  onSubmit(form: FormGroup) {
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    const value = form.value;
    const data = {
      ...value,
       permissions: [...this.selectedPermissions]
    };
    console.log("data", data)
    this.submitting = true;
    this.apiService.updateRole(data, this.id).subscribe({
        next: (response) => {
          this.toastService.show({
            title: 'Success',
            message: response?.message ?? 'Role has been updated.',
            icon: 'success'
          });
          this.submitting = false;
          setTimeout(() => {
            this.router.navigate(['/settings/access-control/role-permissions/overview']);
          }, 1000);
        },
      error: (error) => this.showUpdateError(error)
    });
  }

  private showUpdateError(error: any) {
    const errorResponse = error?.error;
    if (errorResponse?.errors?.length) {
      errorResponse.errors.forEach((item: any) => {
        this.toastService.show({
          title: errorResponse.code,
          message: item.message,
          icon: 'danger'
        });
      });
    } else {
      this.toastService.show({
        title: errorResponse?.code || 'Error',
        message: errorResponse?.message || 'Something went wrong.',
        icon: 'danger'
      });
    }
    this.submitting = false;
  }

  updateStatus(role: any) {
    const isActive = role.active;
    const action = isActive ? 'deactivated' : 'activated';
    const actionLabel = isActive ? 'Deactivate' : 'Activate';

    this.alertService.show({
      title: `${actionLabel} Role`,
      content: `Are you sure you want to ${actionLabel.toLowerCase()} this role?`,
      approveLabel: 'Continue',
      rejectLabel: 'Cancel',
      onApprove: () => {
        this.apiService.updateRoleStatus(role.id).subscribe({
          next: (response) => {
            this.role = response.data;
            this.cdr.markForCheck();
            this.toastService.show({
              title: 'Success',
              message: `Role has been ${action}.`,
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
