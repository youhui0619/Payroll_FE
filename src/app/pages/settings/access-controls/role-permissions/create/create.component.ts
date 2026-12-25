import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../../shared/material-imports';
import { NavigationService } from '../../../../../services/navigation.service';
import type { RoleStatus } from '../../../../../models/access-control/role.model';
import { ToastService } from '../../../../../shared/components/toast/toast.service';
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
  selector: 'app-create-role-permissions',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule, CommonModule],
  providers: [...MaterialProviders, RoleApiService],
  templateUrl: './create.component.html',
  styleUrl: './create.component.scss'
})
export class CreateComponent {
  constructor(
    private apiService: RoleApiService,
    private toastService: ToastService,
    private navigation: NavigationService,
    private router: Router
  ){}

  permissionList: PermissionItem[] = [];
  permissionGroups: PermissionGroup[] = [];
  selectedPermissions: PermissionItem[] = [];

  form!: FormGroup<{
    name: FormControl<string>;
    description: FormControl<string>;
    permissions: FormGroup;
  }>;
  submitting: boolean = false;

  ngOnInit() {
    this.form = new FormGroup({
      name: new FormControl('', { nonNullable: true, validators: [Validators.required]}),
      description: new FormControl('', { nonNullable: true, validators: [Validators.required]}),
      permissions: new FormGroup<Record<string, FormControl<boolean>>>({})
    });
    this.getPermissions()
  }



  getPermissions(){
    this.apiService.getPermissions().subscribe({
      next: (response) => {
        this.permissionList = Array.isArray(response.data) ? response.data : [];
        this.permissionGroups = [...new Set(this.permissionList.map(permission => permission.module))].map(module => ({
          label: module,
          permissions: this.permissionList.filter(permission => permission.module === module)
        }));
        const controls: Record<string, FormControl<boolean>> = {};
        this.permissionList.forEach(permission => controls[permission.key] = new FormControl(false, { nonNullable: true }));
        this.form.setControl('permissions', new FormGroup(controls));
        this.selectedPermissions = [];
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

  get allPermissionsSelected(): boolean {
    const values = Object.values(this.form.controls.permissions.getRawValue()) as boolean[];
    return values.length > 0 && values.every(Boolean);
  }

  get allPermissionsIndeterminate(): boolean {
    const values = Object.values(this.form.controls.permissions.getRawValue()) as boolean[];
    return values.some(Boolean) && !values.every(Boolean);
  }

  groupPermissionsSelected(groupLabel: string): boolean {
    const values = this.permissionGroups.find(item => item.label === groupLabel)?.permissions.map(permission => this.form.controls.permissions.controls[permission.key].value) ?? [];
    return values.length > 0 && values.every(Boolean);
  }

  groupPermissionsIndeterminate(groupLabel: string): boolean {
    const values = this.permissionGroups.find(item => item.label === groupLabel)?.permissions.map(permission => this.form.controls.permissions.controls[permission.key].value) ?? [];
    return values.some(Boolean) && !values.every(Boolean);
  }

  goBack(): Promise<boolean> {
    return this.navigation.back('/settings/access-control/role-permissions/overview');
  }

  setAllPermissions(checked: boolean): void {
    this.permissionList.forEach(permission => this.form.controls.permissions.controls[permission.key].setValue(checked));
    this.syncSelectedPermissions();
  }

  setGroupPermissions(groupLabel: string, checked: boolean): void {
    const group = this.permissionGroups.find(item => item.label === groupLabel);
    group?.permissions.forEach(permission => this.form.controls.permissions.controls[permission.key].setValue(checked));
    this.syncSelectedPermissions();
  }

  togglePermission(key: string, checked: boolean): void {
    this.form.controls.permissions.controls[key]?.setValue(checked);
    this.syncSelectedPermissions();
  }

  private syncSelectedPermissions(): void {
    this.selectedPermissions = this.permissionList
      .filter(permission => this.form.controls.permissions.controls[permission.key]?.value);
  }

  onSubmit(form: FormGroup) {
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const data = {
      name: value.name.trim(),
      description: value.description.trim(),
      permissions: [...this.selectedPermissions]
    };
    this.submitting = true;
    console.log("data", data)
    this.apiService.createRole(data).subscribe({
      next: (response) => {
        this.toastService.show({
          title: 'Success',
          message: response?.message ?? 'Role created successfully.',
          icon: 'success'
        });
        this.submitting = false;
        this.router.navigate(['/settings/access-control/role-permissions/overview']);
      },
      error: (error) => {
        this.toastService.show({
          title: error?.error?.code ?? 'Error',
          message: error?.error?.message ?? 'Unable to create role.',
          icon: 'danger'
        });
        this.submitting = false;
      }
    });
  }

}
