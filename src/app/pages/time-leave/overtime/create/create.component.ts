import { CommonModule } from '@angular/common';
import { Component, OnInit, ViewChild } from '@angular/core';
import { FormControl, FormGroup, FormGroupDirective, ReactiveFormsModule, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { DropzoneComponent } from '../../../../shared/dropzone/dropzone.component';
import { DepartmentsApiService } from '../../../../services/api/departments.service';
import { EmployeesApiService } from '../../../../services/api/employees.service';
import { OvertimeApiService } from '../../../../services/api/overtime.service';
import { PayrollSettingApiService } from '../../../../services/api/payroll-setting.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import type { Department } from '../../../../models/workforce/department.model';
import type { EmployeeOverview } from '../../../../models/workforce/employee.model';
import type { PayrollSetting } from '../../../../models/payroll/payroll-settings.model';
import type { OvertimeRequestRecord, OvertimeType } from '../../../../models/overtime/overtime.model';

@Component({
  selector: 'app-create',
  standalone: true,
  imports: [...MaterialImports, CommonModule, ReactiveFormsModule, DropzoneComponent],
  providers: [...MaterialProviders, DepartmentsApiService, EmployeesApiService, OvertimeApiService, PayrollSettingApiService],
  templateUrl: './create.component.html',
  styleUrl: './create.component.scss'
})
export class CreateComponent implements OnInit {
  @ViewChild(FormGroupDirective) formDirective!: FormGroupDirective;

  constructor(
    private router: Router,
    private route: ActivatedRoute,
    private apiService: OvertimeApiService,
    private employeeApiService: EmployeesApiService,
    private departmentApiService: DepartmentsApiService,
    private payrollSettingApiService: PayrollSettingApiService,
    private toastService: ToastService
  ) {}

  departmentList: Department[] = [];
  employeeList: EmployeeOverview[] = [];
  employeeSearch = new FormControl<EmployeeOverview | string>('');
  payrollSetting: PayrollSetting | null = null;
  submitting = false;
  submitted = false;
  createdOvertime: OvertimeRequestRecord | null = null;
  preselectedEmployeeNo = '';
  preselectedDate: Date | null = null;
  breakDurationMinutess = [0, 15, 30, 45, 60];

  form = new FormGroup({
    requestDate: new FormControl<Date | null>(new Date(), Validators.required),
    employeeId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    overtimeDate: new FormControl<Date | null>(null, Validators.required),
    overtimeType: new FormControl<OvertimeType | null>(null, Validators.required),
    startTime: new FormControl<Date | null>(null, Validators.required),
    endTime: new FormControl<Date | null>(null, Validators.required),
    breakDurationMinutes: new FormControl<number | null>(null, Validators.required),
    description: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
    // supportingDocuments: new FormControl<Array<File | string>>([], {
    //   nonNullable: true,
    //   validators: [Validators.minLength(1)]
    // })
  });

  ngOnInit() {
    this.getDepartmentList();
    this.getEmployeeList();
    this.getPayrollSetting();
    this.route.queryParamMap.subscribe(params => {
      this.preselectedEmployeeNo = params.get('employeeId') ?? '';
      this.preselectedDate = this.dateFromKey(params.get('date'));
    });
  }

  get overtimeTypes(): { value: OvertimeType; label: string; multiplier: number | null }[] {
    const setting = this.payrollSetting;
    if (!setting) return [];
    const types: { value: OvertimeType; label: string; multiplier: number | null }[] = [
      { value: 'NORMAL_WORKING_DAY', label: 'Normal Working Day', multiplier: setting.normalWorkingDayMultiplier }
    ];
    if (setting.configureRestDayRates) {
      types.push({ value: 'REST_DAY', label: 'Rest Day', multiplier: setting.restDayOvertimeMultiplier });
    }
    if (setting.configurePublicHolidayRates) {
      types.push({ value: 'PUBLIC_HOLIDAY', label: 'Public Holiday', multiplier: setting.publicHolidayOvertimeMultiplier });
    }
    return types;
  }

  get netOvertimeMinutes(): number {
    const { startTime, endTime, breakDurationMinutes } = this.form.getRawValue();
    if (!startTime || !endTime || breakDurationMinutes === null) return 0;
    let duration = this.minutesSinceMidnight(endTime) - this.minutesSinceMidnight(startTime);
    if (duration < 0) duration += 24 * 60;
    return Math.max(0, duration - breakDurationMinutes);
  }

  get totalOvertimeLabel(): string {
    const { startTime, endTime } = this.form.getRawValue();
    if (!startTime || !endTime) return '0 hours';
    let duration = this.minutesSinceMidnight(endTime) - this.minutesSinceMidnight(startTime);
    if (duration < 0) duration += 24 * 60;
    return this.formatDuration(duration);
  }

  get breakDurationMinutesLabel(): string {
    const minutes = this.form.controls.breakDurationMinutes.value ?? 0;
    return minutes ? `${minutes} minutes` : '0 minutes';
  }

  get overtimeTypeLabel(): string {
    const value = this.form.controls.overtimeType.value;
    const type = this.overtimeTypes.find(option => option.value === value);
    if (!type) return '—';
    const rate = type.multiplier === null ? 'Rate not set' : `${type.multiplier}× hourly rate`;
    return `${type.label} · ${rate}`;
  }

  get netOvertimeLabel(): string {
    return this.formatDuration(this.netOvertimeMinutes);
  }

  get filteredEmployees(): EmployeeOverview[] {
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

  getDepartmentList() {
    this.departmentApiService.getAllDepartments(null).subscribe({
      next: (response) => {
        const departments: Department[] = response?.data ?? [];
        this.departmentList = departments.filter(department => department.active);
        console.log("departmentList:", this.departmentList);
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

  getEmployeeList() {
    this.employeeApiService.getAllEmployees(null).subscribe({
      next: (response) => {
        this.employeeList = response.data || [];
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

  onEmployeeSelected(employee: EmployeeOverview) {
    this.form.controls.employeeId.setValue(employee.id);
    this.employeeSearch.setValue(employee);
  }

  onEmployeeSearchInput() {
    if (typeof this.employeeSearch.value === 'string') {
      this.form.controls.employeeId.setValue('');
    }
  }

  getPayrollSetting() {
    this.payrollSettingApiService.getPayrollSetting().subscribe({
      next: (response) => {
        this.payrollSetting = response.data;
        console.log("payrollSetting:", this.payrollSetting);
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


  formatDate(date: Date | null): string | null {
    if (!date || Number.isNaN(date.getTime())) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  onSubmit(form: FormGroup) {
    this.submitted = true;
    this.createdOvertime = null;
    if (this.submitting) return;
    if (form.invalid) {
      form.markAllAsTouched();
      this.employeeSearch.markAsTouched();
      return;
    }

    const value = form.value;
    const data = {
      ...value,
      requestDate: this.formatDate(value.requestDate),
      overtimeDate: this.formatDate(value.overtimeDate),
      departmentId: this.selectedEmployee?.department.id,
      startTime: this.timeKey(value.startTime),
      endTime: this.timeKey(value.endTime),
      // supportingDocuments: value.supportingDocuments.map((document: { name: any; }) => typeof document === 'string' ? document : document.name)
    };
    console.log("data", data)

    this.submitting = true;
    this.apiService.createOvertime(data).subscribe({
      next: (response) => {
        console.log("response", response);

        this.toastService.show({
          title: "Success",
          message: "Overtime has been created.",
          icon: 'success'
        });

        this.formDirective.resetForm();
        this.submitting = false;
        setTimeout(() => {
          this.router.navigate(['/time-leave/overtime/overview']);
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


  private minutesSinceMidnight(time: Date): number {
    return time.getHours() * 60 + time.getMinutes();
  }

  private formatDuration(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) return `${hours} hours ${minutes} minutes`;
    if (hours) return `${hours} hours`;
    return `${minutes} minutes`;
  }

  private dateFromKey(dateKey: string | null): Date | null {
    if (!dateKey) return null;
    const [year, month, day] = dateKey.split('-').map(Number);
    if (!year || !month || !day) return null;
    return new Date(year, month - 1, day);
  }

  private timeKey(time: Date): string {
    const hours = String(time.getHours()).padStart(2, '0');
    const minutes = String(time.getMinutes()).padStart(2, '0');
    return `${hours}:${minutes}`;
  }
}
