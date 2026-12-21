import { Component, OnInit } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../../shared/material-imports';
import { NavigationService } from '../../../../../services/navigation.service';
import { permissionModules } from '../../../../../data/access-control/permission-modules.data';
import { roles } from '../../../../../data/access-control/roles.data';
import type { AccessControlRole, RolePermission, RoleStatus, PermissionControls } from '../../../../../models/access-control/role.model';
import { ToastService } from '../../../../../shared/components/toast/toast.service';

@Component({
  selector: 'app-create-role-permissions',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule],
  providers: [...MaterialProviders],
  templateUrl: './create.component.html',
  styleUrl: './create.component.scss'
})
export class CreateComponent {
  constructor(
    private toastService: ToastService,
    private navigation: NavigationService,
    private router: Router
  ){}

  permissionModules = permissionModules;
  permissionGroups = [...new Set(permissionModules.map(module => module.group))].map(group => ({
    label: group,
    modules: permissionModules
      .map((module, index) => ({ module, index }))
      .filter(item => item.module.group === group)
  }));

  form!: FormGroup<{
    name: FormControl<string>;
    description: FormControl<string>;
    status: FormControl<RoleStatus>;
    permissions: FormArray<FormGroup<PermissionControls>>;
  }>;
  submitting: boolean = false;

  ngOnInit() {
    this.form = new FormGroup({
      name: new FormControl('', { nonNullable: true, validators: [Validators.required]}),
      description: new FormControl('', { nonNullable: true, validators: [Validators.required]}),
      status: new FormControl<RoleStatus>('ACTIVE', { nonNullable: true, validators: [Validators.required]}),
      permissions: new FormArray<FormGroup<PermissionControls>>(
        permissionModules.map(() => this.createPermissionControls())
      )
    });
  }

  get permissionRows(): FormArray<FormGroup<PermissionControls>> {
    return this.form.controls.permissions;
  }

  get allPermissionsSelected(): boolean {
    const values = this.permissionRows.controls.flatMap((row, index) => this.permissionValues(row, index));
    return values.length > 0 && values.every(Boolean);
  }

  get allPermissionsIndeterminate(): boolean {
    const values = this.permissionRows.controls.flatMap((row, index) => this.permissionValues(row, index));
    return values.some(Boolean) && !values.every(Boolean);
  }

  groupPermissionsSelected(groupLabel: string): boolean {
    const group = this.permissionGroups.find(item => item.label === groupLabel);
    const values = group?.modules.flatMap(({ index }) => this.permissionValues(this.permissionRows.at(index), index)) ?? [];
    return values.length > 0 && values.every(Boolean);
  }

  groupPermissionsIndeterminate(groupLabel: string): boolean {
    const group = this.permissionGroups.find(item => item.label === groupLabel);
    const values = group?.modules.flatMap(({ index }) => this.permissionValues(this.permissionRows.at(index), index)) ?? [];
    return values.some(Boolean) && !values.every(Boolean);
  }

  goBack(): Promise<boolean> {
    return this.navigation.back('/settings/access-control/role-permissions/overview');
  }

  setAllPermissions(checked: boolean): void {
    this.permissionRows.controls.forEach((row, index) => this.setPermissionRow(row, index, checked));
  }

  setGroupPermissions(groupLabel: string, checked: boolean): void {
    const group = this.permissionGroups.find(item => item.label === groupLabel);
    group?.modules.forEach(({ index }) => this.setPermissionRow(this.permissionRows.at(index), index, checked));
  }


  private setPermissionRow(row: FormGroup<PermissionControls>, moduleIndex: number, checked: boolean): void {
    const actions = this.permissionModules[moduleIndex].actions;
    row.patchValue({
      view: actions.includes('view') && checked,
      create: actions.includes('create') && checked,
      edit: actions.includes('edit') && checked,
      delete: actions.includes('delete') && checked,
      ...(this.hasApprovalActions(moduleIndex) ? { canApprove: checked, canSkipApprovalOnCreate: checked } : {})
    });
  }

  private permissionValues(row: FormGroup<PermissionControls>, moduleIndex: number): boolean[] {
    const { view, create, edit, delete: canDelete, canApprove, canSkipApprovalOnCreate } = row.getRawValue();
    const actions = this.permissionModules[moduleIndex].actions;
    return [
      ...(actions.includes('view') ? [view] : []),
      ...(actions.includes('create') ? [create] : []),
      ...(actions.includes('edit') ? [edit] : []),
      ...(actions.includes('delete') ? [canDelete] : []),
      ...(this.hasApprovalActions(moduleIndex) ? [canApprove, canSkipApprovalOnCreate] : [])
    ];
  }

  hasPermissionAction(moduleIndex: number, action: 'view' | 'create' | 'edit' | 'delete'): boolean {
    return this.permissionModules[moduleIndex]?.actions.includes(action) ?? false;
  }

  hasApprovalActions(moduleIndex: number): boolean {
    return this.permissionModules[moduleIndex]?.approvalActions === true;
  }

  private createPermissionControls(): FormGroup<PermissionControls> {
    return new FormGroup({
      view: new FormControl(false, { nonNullable: true }),
      create: new FormControl(false, { nonNullable: true }),
      edit: new FormControl(false, { nonNullable: true }),
      delete: new FormControl(false, { nonNullable: true }),
      canApprove: new FormControl(false, { nonNullable: true }),
      canSkipApprovalOnCreate: new FormControl(false, { nonNullable: true })
    });
  }

  onSubmit(form: FormGroup) {
    this.submitting = true;
    const nameControl = this.form.controls.name;
    const normalizedName = nameControl.value.trim();
    nameControl.setValue(normalizedName, { emitEvent: false });

    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    const value = form.getRawValue();
    const permissions: RolePermission[] = permissionModules.map((module, index) => {
      const { view, create, edit, delete: canDelete, canApprove, canSkipApprovalOnCreate } = this.permissionRows.at(index).getRawValue();
      return {
        module: module.key,
        view,
        create,
        edit,
        delete: canDelete,
        ...(module.approvalActions ? { canApprove, canSkipApprovalOnCreate } : {})
      };
    });

    const data: AccessControlRole = {
      id: `ROLE-${String(roles.length + 1).padStart(4, '0')}`,
      name: normalizedName,
      description: value.description.trim(),
      status: value.status,
      permissions
    };

    console.log("data", data)
    this.toastService.show({
      title: 'Success',
      message: 'error.error.message',
      icon: 'danger'
    });
    this.submitting = false;
    return this.router.navigate(['/settings/access-control/role-permissions/overview']);
  }

}
