import { CommonModule } from '@angular/common';
import { Component, ViewChild } from '@angular/core';
import { FormControl, FormGroup, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import type { CommissionPaymentMode } from '../../../../models/commission/commission-payroll-record.model';
import type { EmployeeOverview } from '../../../../models/workforce/employee.model';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { EmployeesApiService } from '../../../../services/api/employees.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { CommissionApiService } from '../../../../services/api/commission.service';

@Component({
  selector: 'app-create',
  standalone: true,
  imports: [...MaterialImports, CommonModule, ReactiveFormsModule],
  providers: [...MaterialProviders, EmployeesApiService, CommissionApiService],
  templateUrl: './create.component.html',
  styleUrl: './create.component.scss'
})
export class CreateComponent {
  @ViewChild(FormGroupDirective) formDirective!: FormGroupDirective;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private employeeApiService: EmployeesApiService,
    private toastService: ToastService,
    private apiService: CommissionApiService
  ) {}

  employeeList: EmployeeOverview[] = [];
  employeeSearch = new FormControl<EmployeeOverview | string>('');
  preselectedEmployeeId = '';
  submitting = false;
  paymentModes: { value: CommissionPaymentMode; label: string }[] = [
    { value: 'ONE_TIME', label: 'One time' },
    { value: 'RECURRING', label: 'Recurring' }
  ];

  form = new FormGroup({
    employeeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    paymentMode: new FormControl<CommissionPaymentMode | null>(null, Validators.required),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    referenceId: new FormControl('', { nonNullable: true }),
    amount: new FormControl<number | null>(null, [Validators.required, Validators.min(0.01)]),
    effectiveFrom: new FormControl<Date | null>(null, Validators.required),
    effectiveTo: new FormControl<Date | null>(null)
  });

  ngOnInit() {
    this.getEmployeeList();
    this.route.queryParamMap.subscribe(params => {
      this.preselectedEmployeeId = params.get('employeeId') ?? '';
      this.applyPreselectedEmployee();
    });
  }

  getEmployeeList() {
    this.employeeApiService.getAllEmployees(null).subscribe({
      next: response => {
        this.employeeList = response?.data ?? [];
        this.applyPreselectedEmployee();
      },
      error: error => this.toastService.show({
        title: error?.error?.code || 'Error',
        message: error?.error?.message || 'Unable to load employees.',
        icon: 'danger'
      })
    });
  }

  private applyPreselectedEmployee() {
    if (!this.preselectedEmployeeId || !this.employeeList.length) return;
    if (this.form.controls.employeeId.value === this.preselectedEmployeeId) return;
    const employee = this.employeeList.find(item => item.id === this.preselectedEmployeeId);
    if (employee) this.onEmployeeSelected(employee);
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

  onEmployeeSelected(employee: EmployeeOverview) {
    this.form.controls.employeeId.setValue(employee.id);
    this.employeeSearch.setValue(employee);
  }

  onEmployeeSearchInput() {
    if (typeof this.employeeSearch.value === 'string') {
      this.form.controls.employeeId.setValue('');
    }
  }

  onPaymentModeChange() {
    const isRecurring = this.form.controls.paymentMode.value === 'RECURRING';
    const effectiveTo = this.form.controls.effectiveTo;

    if (isRecurring) {
      effectiveTo.setValidators(Validators.required);
    } else {
      effectiveTo.clearValidators();
      effectiveTo.setValue(null);
      effectiveTo.markAsUntouched();
    }

    effectiveTo.updateValueAndValidity();
  }

  onSubmit() {
    this.submitting = true;
    this.onPaymentModeChange();
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.submitting = false;
      return;
    }

    const value = this.form.getRawValue();
    const data = {
      ...value,
      effectiveFrom: this.formatDate(value.effectiveFrom),
      effectiveTo: this.formatDate(value.effectiveTo)
    };

    this.apiService.createCommissionRecord(data).subscribe({
      next: () => {
        this.toastService.show({
          title: 'Success',
          message: 'Commission has been created.',
          icon: 'success'
        });
        this.formDirective.resetForm();
        this.employeeSearch.setValue('');
        this.onPaymentModeChange();
        this.submitting = false;
        setTimeout(() => this.router.navigate(['/payroll/commission-incentives/overview']), 1000);
      },
      error: error => {
        const errorResponse = error?.error;
        if (errorResponse?.errors?.length) {
          errorResponse.errors.forEach((err: { message: string }) => this.toastService.show({
            title: errorResponse.code || 'Error',
            message: err.message,
            icon: 'danger'
          }));
        } else {
          this.toastService.show({
            title: errorResponse?.code || 'Error',
            message: errorResponse?.message || 'Something went wrong.',
            icon: 'danger'
          });
        }
        this.submitting = false;
      }
    });
  }

  formatDate(date: Date | string | null): string | null {
    if (!date) return null;
    const parsedDate = date instanceof Date ? date : new Date(date);
    if (isNaN(parsedDate.getTime())) return null;
    const year = parsedDate.getFullYear();
    const month = String(parsedDate.getMonth() + 1).padStart(2, '0');
    const day = String(parsedDate.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }
}
