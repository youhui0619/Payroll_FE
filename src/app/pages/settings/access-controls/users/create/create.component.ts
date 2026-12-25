import { Component, OnInit } from '@angular/core';
import { AbstractControl, FormControl, FormGroup, ReactiveFormsModule, ValidationErrors, Validators } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../../../../shared/material-imports';
import { NavigationService } from '../../../../../services/navigation.service';
import { Router } from '@angular/router';
import type { UserStatus } from '../../../../../models/access-control/user.model';
import { ToastService } from '../../../../../shared/components/toast/toast.service';
import { RoleApiService } from '../../../../../services/api/roles.service';
import { UserApiService } from '../../../../../services/api/user.service';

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
  selector: 'app-create-user',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule],
  providers: [...MaterialProviders, RoleApiService, UserApiService],
  templateUrl: './create.component.html',
  styleUrl: './create.component.scss'
})
export class CreateComponent implements OnInit {
  constructor(
    private toastService: ToastService,
    private navigation: NavigationService,
    private router: Router,
    private roleApiService: RoleApiService,
    private apiService: UserApiService,
  ){}

  roleOptions: RoleOption[] = [];
  form = new FormGroup({
    fullName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    email: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    password: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.minLength(8)] }),
    confirmPassword: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    roles: new FormControl<string[]>([], { nonNullable: true, validators: [Validators.required] }),
  }, { validators: [this.passwordsMatch] });

  submitting = false;

  ngOnInit() {
    this.getRoles();
  }

  getRoles() {
    this.roleApiService.getRoles({ page: 1, pageSize: 100 }).subscribe({
      next: (response) => {
        console.log('all roles', response?.data ?? []);
        this.roleOptions = (response?.data ?? []).filter((role: RoleOption) => role.active);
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
  
  get selectedRoles(): RoleOption[] {
    const selectedNames = this.form.controls.roles.value;
    return this.roleOptions.filter(role => selectedNames.includes(role.name));
  }

  passwordsMatch(control: AbstractControl): ValidationErrors | null {
    return control.get('password')?.value === control.get('confirmPassword')?.value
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
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    const value = this.form.getRawValue();
    const data = {
      fullName: value.fullName.trim(),
      email: value.email.trim().toLowerCase(),
      password: value.password,
      roles: this.selectedRoles.map(role => ({ roleId: role.id }))
    };

    this.submitting = true;
    this.apiService.createUser(data).subscribe({
      next: (response) => {
        this.toastService.show({
          title: 'Success',
          message: response?.message ?? 'User created successfully.',
          icon: 'success'
        });
        this.submitting = false;
        this.router.navigate(['/settings/access-control/users/overview']);
      },
      error: (error) => {
        this.toastService.show({
          title: error?.error?.code ?? 'Error',
          message: error?.error?.message ?? 'Unable to create user.',
          icon: 'danger'
        });
        this.submitting = false;
      }
    });
  }
}
