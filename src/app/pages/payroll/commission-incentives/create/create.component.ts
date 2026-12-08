import { CommonModule } from '@angular/common';
import { Component, ViewChild } from '@angular/core';
import { FormControl, FormGroup, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import type { EmployeeOverview } from '../../../../models/workforce/employee.model';
import type {
  CommissionCalculationFrequency,
  CommissionCalculationMethod,
  CommissionIncentiveSetting
} from '../../../../models/commission/commission-incentive-setting.model';
import type { CommissionPayrollRecord } from '../../../../models/commission/commission-payroll-record.model';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { Router, ActivatedRoute } from '@angular/router';
import { EmployeesApiService } from '../../../../services/api/employees.service';
import { LeaveApplicationApiService } from '../../../../services/api/leave-applications.service';
import { LeavePolicyApiService } from '../../../../services/api/leave-policy.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { CommissionApiService } from '../../../../services/api/commission.service';
import { CommissionSettingApiService } from '../../../../services/api/commission-setting.service';

@Component({
  selector: 'app-create',
  standalone: true,
  imports: [...MaterialImports, CommonModule, ReactiveFormsModule],
  providers: [...MaterialProviders, EmployeesApiService, CommissionApiService, CommissionSettingApiService],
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
    private apiService: CommissionApiService,
    private commissionSettingApiService: CommissionSettingApiService
  ) {}

  employeeList: EmployeeOverview[] = [];
  employeeSearch = new FormControl<EmployeeOverview | string>('');
  preselectedEmployeeId = '';
  submitting: boolean = false;
  commissionSettingList: CommissionIncentiveSetting[] = [];







  form = new FormGroup({
    employeeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    settingId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    planCode: new FormControl('', { nonNullable: true }),
    calculationBasis: new FormControl<number | null>(null),
    referenceId: new FormControl('', { nonNullable: true }),
    notes: new FormControl('', { nonNullable: true }),
    createdDate: new FormControl('', { nonNullable: true })
  });


  ngOnInit() {
    this.getEmployeeList();
    this.route.queryParamMap.subscribe(params => {
      this.preselectedEmployeeId = params.get('employeeId') ?? '';
      this.applyPreselectedEmployee();
    });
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

  get selectedCommissionPlan(): CommissionIncentiveSetting | undefined {
    const settingId = this.form.controls.settingId.value;
    return this.commissionSettingList.find(setting => setting.id === settingId || setting.code === settingId);
  }

  calculationMethodLabel(method: CommissionCalculationMethod): string {
    const labels: Record<CommissionCalculationMethod, string> = {
      PERCENTAGE_OF_SALES: 'Percentage of Sales',
      PERCENTAGE_OF_REVENUE: 'Percentage of Revenue',
      PERCENTAGE_OF_PROFIT: 'Percentage of Profit',
      FIXED_PER_TRANSACTION: 'Fixed Amount per Transaction',
      TIERED_RATE: 'Tiered Rate',
      TARGET_BASED: 'Target-Based Calculation',
      FIXED_AMOUNT: 'Fixed Amount'
    };
    return labels[method];
  }

  calculationFrequencyLabel(frequency: CommissionCalculationFrequency): string {
    const labels: Record<CommissionCalculationFrequency, string> = {
      PER_TRANSACTION: 'Per transaction',
      WEEKLY: 'Weekly',
      BIWEEKLY: 'Every two weeks',
      MONTHLY: 'Monthly',
      QUARTERLY: 'Quarterly'
    };
    return labels[frequency];
  }


  onEmployeeSelected(employee: EmployeeOverview): void {
    this.form.controls.employeeId.setValue(employee.id);
    this.form.controls.settingId.setValue('');
    this.getCommissionSettingList(employee);
    this.employeeSearch.setValue(employee);
  }

  onEmployeeSearchInput(): void {
    if (typeof this.employeeSearch.value === 'string') {
      this.form.controls.employeeId.setValue('');
      this.form.controls.settingId.setValue('');
      this.commissionSettingList = [];
    }
  }

  getCommissionSettingList(employee: EmployeeOverview){
    this.commissionSettingApiService.getAllCommissionSettings(null).subscribe({
      next: (response) => {
        // Ignore the response if another employee was selected while it was loading.
        if (this.form.controls.employeeId.value !== employee.id) return;

        this.commissionSettingList = (response?.data ?? []).filter((setting: CommissionIncentiveSetting) => {
          if (!setting.active) return false;

          switch (setting.eligibleEmployees) {
            case 'ALL_EMPLOYEES':
              return true;
            case 'SELECTED_DEPARTMENTS':
              return setting.eligibleDepartmentIds?.includes(employee.department.id) ?? false;
            case 'SELECTED_POSITIONS':
              return setting.eligiblePositionIds?.includes(employee.position.id) ?? false;
            case 'SELECTED_EMPLOYEES':
              return setting.eligibleEmployeeIds?.includes(employee.id) ?? false;
            default:
              return false;
          }
        });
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

    get estimatedCommissionAmount(): number | null {
    const plan = this.selectedCommissionPlan;
    if (!plan) return null;
    if (!this.usesPercentageCalculation) return plan.amount;

    const basis = this.form.controls.calculationBasis.value;
    if (basis === null || plan.rate === null) return null;
    return basis * plan.rate / 100;
  }

  onCommissionPlanChange(): CommissionIncentiveSetting | undefined {
    this.form.controls.calculationBasis.setValue(null);
    this.updateCalculationBasisValidation();
    return this.selectedCommissionPlan;
  }

  private updateCalculationBasisValidation(): FormControl<number | null> {
    const basis = this.form.controls.calculationBasis;
    if (this.usesPercentageCalculation) {
      basis.setValidators([Validators.required, Validators.min(0.01)]);
    } else {
      basis.clearValidators();
      basis.setValue(null, { emitEvent: false });
    }
    basis.updateValueAndValidity({ emitEvent: false });
    return basis;
  }

  onSubmit(form: FormGroup){

    this.submitting = true;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }
    const value = form.value;
    const data = {
      ...value,
      createdDate: this.formatDate(value.createdDate),
    }
    this.apiService.createCommissionRecord(data).subscribe({
      next: (response) => {
        console.log("response", response);

        this.toastService.show({
          title: "Success",
          message: "Commission has been created.",
          icon: 'success'
        });

        this.formDirective.resetForm();
        this.submitting = false;
        setTimeout(() => {
          this.router.navigate(['/payroll/commission-incentives/overview']);
        }, 1000);
      },
      error: (error) => {
        console.log("Error:", error);
        const errorResponse = error?.error;

        if (errorResponse?.errors?.length) {
          errorResponse.errors.forEach((err: any) => {
            this.toastService.show({
              title: errorResponse.code,
              message: err.message,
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
    });
    console.log("data", data)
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

  get usesPercentageCalculation(): boolean {
    const method = this.selectedCommissionPlan?.calculationMethod;
    return method === 'PERCENTAGE_OF_SALES'
      || method === 'PERCENTAGE_OF_REVENUE'
      || method === 'PERCENTAGE_OF_PROFIT'
      || method === 'TIERED_RATE';
  }
}
