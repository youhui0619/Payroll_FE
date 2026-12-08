
import { Component } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { departments } from '../../../../data/workforce/departments.data';
import { employees } from '../../../../data/workforce/employees.data';
import { claims } from '../../../../data/claims/claims.data';
import type { ClaimPaymentMethod, ExpenseClaimRecord } from '../../../../models/claims/claim.model';
import type { Employee, EmployeeOverview } from '../../../../models/workforce/employee.model';
import { DropzoneComponent } from '../../../../shared/dropzone/dropzone.component';
import { ClaimApiService } from '../../../../services/api/claim.service';
import { EmployeesApiService } from '../../../../services/api/employees.service';
import { ClaimTypeApiService } from '../../../../services/api/claim-type.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { filter } from 'rxjs';
import { ClaimType } from '../../../../models/claims/claim-type.model';

@Component({
  selector: 'app-create',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule, DropzoneComponent],
  providers: [...MaterialProviders, EmployeesApiService, ClaimTypeApiService],
  templateUrl: './create.component.html',
  styleUrl: './create.component.scss'
})
export class CreateComponent {
  constructor(
    private router: Router,
    private route: ActivatedRoute,
    // private apiService: ClaimApiService,
    private employeeApiService: EmployeesApiService,
    private claimTypeApiService: ClaimTypeApiService,
    private toastService: ToastService
  ) {}


  employeeList: EmployeeOverview[] = [];
  employeeSearch = new FormControl<EmployeeOverview | string>('');
  preselectedEmployeeId = '';
  submitting: boolean = false;
  year = new Date().getFullYear();
  claimTypeList: ClaimType[] = [];
  private allClaimTypes: ClaimType[] = [];
  paymentMethods: { value: ClaimPaymentMethod; label: string }[] = [
    { value: 'PAYROLL', label: 'Payroll' },
    { value: 'BANK_TRANSFER', label: 'Bank Transfer' },
    { value: 'CASH', label: 'Cash' }
  ];

  form = new FormGroup({
    date: new FormControl<Date | null>(null, Validators.required),
    employeeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    typeId: new FormControl<ClaimType | null>(null, Validators.required),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    paymentMethod: new FormControl<ClaimPaymentMethod | null>(null, Validators.required),
    // supportingDocuments: new FormControl<Array<File | string>>([], {
    //   nonNullable: true,
    //   validators: [Validators.minLength(1)]
    // })
  });


  ngOnInit() {
    this.getEmployeeList();
    this.getClaimTypeList();
    this.route.queryParamMap.subscribe(params => {
      this.preselectedEmployeeId = params.get('employeeId') ?? '';
      this.applyPreselectedEmployee();
    });
  }

  goBack() { 
    return this.router.navigate(['/settings/claim-settings/overview'])
  }

  getEmployeeList(){
    this.employeeApiService.getAllEmployees(null).subscribe({
      next: (response) => {
        this.employeeList = response.data || [];
        this.applyPreselectedEmployee();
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

  private applyPreselectedEmployee() {
    if (!this.preselectedEmployeeId || !this.employeeList.length) return;
    if (this.form.controls.employeeId.value === this.preselectedEmployeeId) return;
    const employee = this.employeeList.find(item => item.id === this.preselectedEmployeeId);
    if (employee) this.onEmployeeSelected(employee);
  }

  getClaimTypeList(){
    this.claimTypeList = [];
    this.claimTypeApiService.getAllClaimTypes(null).subscribe({
      next: (response) => {
        // Ignore a late response if the employee has changed since this request started.
      this.allClaimTypes = response.data ?? [];
      this.filterClaimTypesForSelectedEmployee();
      },
      error: (error) => {
        this.toastService.show({
          title: error?.error?.code || 'Error',
          message: error?.error?.message || 'Unable to load claim types.',
          icon: 'danger'
        });
      },
    });
  }


  get filteredEmployees() {
    const searchValue = this.employeeSearch.value;
    const query = typeof searchValue === 'string' ? searchValue.trim().toLowerCase() : '';
    return this.employeeList.filter(employee =>
      !query || [employee.employeeNo, employee.name].some(value => value.toLowerCase().includes(query))
    );
  }

  employeeDisplayName = (value: EmployeeOverview | string | null): string => {
    if (value && typeof value === 'object') return `${value.employeeNo} - ${value.name}`;
    if (!value) return '';
    const employee = this.employeeList.find(item => item.id === value);
    return employee ? `${employee.employeeNo} - ${employee.name}` : value;
  };

  get selectedEmployee(): EmployeeOverview | undefined {
    return this.employeeList.find(employee => employee.id === this.form.controls.employeeId.value);
  }

  onEmployeeSelected(employee: EmployeeOverview): void {
    this.form.controls.employeeId.setValue(employee.id);
    this.employeeSearch.setValue(employee);
    this.filterClaimTypesForSelectedEmployee();
  }

  private filterClaimTypesForSelectedEmployee(): void {
    const commissionSettingCodes = this.selectedEmployee?.commissionSettingCodes ?? [];
    this.claimTypeList = this.allClaimTypes.filter(type =>
      type.active && commissionSettingCodes.includes(type.code)
    );
    console.log("this.claimTypeList", this.claimTypeList, this.allClaimTypes)
  }

  onEmployeeSearchInput(): void {
    if (typeof this.employeeSearch.value === 'string') {
      this.form.controls.employeeId.setValue('');
      this.filterClaimTypesForSelectedEmployee();
    }
  }

  onSubmit(form: any): void {
    this.submitting = true;
    if (form.invalid) {
      form.markAllAsTouched();
      this.employeeSearch.markAsTouched();
      return;
    }

   
  }
}
