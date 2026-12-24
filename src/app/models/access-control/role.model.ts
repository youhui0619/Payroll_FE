import { FormControl } from "@angular/forms";

export type RoleStatus = 'ACTIVE' | 'INACTIVE';

export interface RolePermission {
  module: string;
  view: boolean;
  create: boolean;
  edit: boolean;
  delete: boolean;
  canApprove?: boolean;
  canSkipApprovalOnCreate?: boolean;
}

export interface PermissionItem {
  key: string;
  kind: string;
  label: string;
  module: string;
  scopes: string[];
}

export interface AccessControlRole {
  id: string;
  key: string;
  name: string;
  description: string;
  active: boolean;
  createdAt: string;
  updatedAt: string;
  defaultForNewUsers: boolean;
  memberCount: number;
  permissions: PermissionItem[];
}

/** Role shape used by the static UI fixtures and legacy action-based screens. */
export interface LegacyAccessControlRole {
  id: string;
  name: string;
  description: string;
  status: RoleStatus;
  permissions: RolePermission[];
}

export interface PermissionModule {
  key: string;
  label: string;
  group: string;
  actions: PermissionAction[];
  approvalActions?: boolean;
}

export type PermissionAction = 'view' | 'create' | 'edit' | 'delete';


export type PermissionControls = {
  view: FormControl<boolean>;
  create: FormControl<boolean>;
  edit: FormControl<boolean>;
  delete: FormControl<boolean>;
  canApprove: FormControl<boolean>;
  canSkipApprovalOnCreate: FormControl<boolean>;
};
