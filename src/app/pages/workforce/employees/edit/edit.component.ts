import { CommonModule } from '@angular/common';
import { Component, DestroyRef, OnInit, inject } from '@angular/core';
import { FormArray, FormControl, FormGroup, FormRecord, FormsModule, ReactiveFormsModule, Validators } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { ActivatedRoute, Router } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DropzoneComponent } from '../../../../shared/dropzone/dropzone.component';
import type { LeavePolicy, LeaveServiceEntitlementTier } from '../../../../models/leave/leave-policy.model';
import type { LeaveEntitlementPeriod } from '../../../../models/leave/leave.model';
import type { EmployeeOverview } from '../../../../models/workforce/employee.model';
import type { Department } from '../../../../models/workforce/department.model';
import type { Position } from '../../../../models/workforce/position.model';
import type { WorkLocation } from '../../../../models/workforce/work-location.model';
import { bankOptions, countryOptions, emergencyContactRelationshipOptions, employmentStatuses, employmentTypes, genderOptions, maritalStatusOptions, nationalityOptions, overtimeBasisOptions, paymentMethodOptions, raceOptions, religionOptions, salaryTypeOptions, stateOptions, statutoryEntitlementOptions, type OvertimeCalculationBasis } from '../../../../models/workforce/employee.model';
import type { EmploymentStatus, EmploymentType } from '../../../../models/workforce/employment-status.model';
import type {
  CommissionCalculationFrequency,
  CommissionCalculationMethod,
  CommissionIncentiveSetting
} from '../../../../models/commission/commission-incentive-setting.model';
import { NavigationService } from '../../../../services/navigation.service';
import { EmployeesApiService } from '../../../../services/api/employees.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import type { WorkingDayName, WorkingDaySchedule, WorkingSchedule } from '../../../../models/working-schedule/working-schedule.model';
import { DepartmentsApiService } from '../../../../services/api/departments.service';
import { PositionsApiService } from '../../../../services/api/positions.service';
import { WorkLocationApiService } from '../../../../services/api/work-location.service';
import { LeavePolicyApiService } from '../../../../services/api/leave-policy.service';
import { PayrollSettingApiService } from '../../../../services/api/payroll-setting.service';
import { CommissionSettingApiService } from '../../../../services/api/commission-setting.service';
import { WorkScheduleSettingApiService } from '../../../../services/api/working-schedule-setting.service';
import type { PayrollSetting } from '../../../../models/payroll/payroll-settings.model';
import { ClaimTypeApiService } from '../../../../services/api/claim-type.service';
import type { ClaimType } from '../../../../models/claims/claim-type.model';

type LeaveServiceTierForm = FormGroup<{
  serviceFrom: FormControl<number | null>;
  serviceTo: FormControl<number | null>;
  daysPerYear: FormControl<number | null>;
}>;

function createLeaveServiceTierForm(tier: LeaveServiceEntitlementTier): LeaveServiceTierForm {
  return new FormGroup({
    serviceFrom: new FormControl<number | null>(tier.serviceFrom, [Validators.required, Validators.min(0)]),
    serviceTo: new FormControl<number | null>(tier.serviceTo, [Validators.min(0)]),
    daysPerYear: new FormControl<number | null>(tier.daysPerYear, [Validators.required, Validators.min(0)])
  });
}

type EmployeeWorkingDayForm = FormGroup<{
  day: FormControl<WorkingDayName>;
  isWorkingDay: FormControl<boolean>;
  startTime: FormControl<string>;
  endTime: FormControl<string>;
  breakStartTime: FormControl<string>;
  breakEndTime: FormControl<string>;
}>;

function createWorkingDayForm(day: WorkingDaySchedule): EmployeeWorkingDayForm {
  return new FormGroup({
    day: new FormControl(day.day, { nonNullable: true }),
    isWorkingDay: new FormControl(day.isWorkingDay, { nonNullable: true }),
    startTime: new FormControl(day.startTime, { nonNullable: true }),
    endTime: new FormControl(day.endTime, { nonNullable: true }),
    breakStartTime: new FormControl(day.breakStartTime, { nonNullable: true }),
    breakEndTime: new FormControl(day.breakEndTime, { nonNullable: true })
  });
}

function createWorkingScheduleForm(schedule: WorkingSchedule) {
  return new FormGroup({ days: new FormArray(schedule.days.map(createWorkingDayForm)) });
}

@Component({
  selector: 'app-edit',
  imports: [...MaterialImports, CommonModule, FormsModule, ReactiveFormsModule,  DropzoneComponent],
  providers: [...MaterialProviders, EmployeesApiService, DepartmentsApiService, PositionsApiService, WorkLocationApiService, LeavePolicyApiService, PayrollSettingApiService, CommissionSettingApiService, WorkScheduleSettingApiService, ClaimTypeApiService],
  templateUrl: './edit.component.html',
  styleUrl: './edit.component.scss'
})
export class EditComponent implements OnInit {

  constructor(
    private route: ActivatedRoute,
    private destroyRef: DestroyRef,
    private apiService: EmployeesApiService,
    private departmentApiService: DepartmentsApiService,
    private positionApiService: PositionsApiService,
    private workLocationApiService: WorkLocationApiService,
    private leavePolicyApiService: LeavePolicyApiService,
    private payrollSettingApiService: PayrollSettingApiService,
    private commissionSettingApiService: CommissionSettingApiService,
    private workScheduleSettingApiService: WorkScheduleSettingApiService,
    private claimTypeApiService: ClaimTypeApiService,
    private toastService: ToastService,
    private router: Router
  ) {
  }

  private navigation = inject(NavigationService);
  private employeeRecordId = '';
  private loadedEmployee: any = null;
  submitting = false;
  loadingLookups = true;
  loadingEmployee = true;
  private pendingLookupRequests = 8;
  private editingLeavePolicyCodes = new Set<string>();
  
  departmentList: Department[] = [];
  positionList: Position[] = [];
  workLocationList: WorkLocation[] = [];
  managers: EmployeeOverview[] = [];
  workLocationSearch = new FormControl<WorkLocation | string>('', { nonNullable: true });
  employmentStatuses = employmentStatuses;
  employmentTypes = employmentTypes;
  leavePolicyList: LeavePolicy[] = [];
  claimTypeList: ClaimType[] = [];
  commissionList: CommissionIncentiveSetting[] = [];
  statutoryEntitlementList: typeof statutoryEntitlementOptions[number][] = [];
  includeOvertime = false;
  includeClaimsAndAllowance = false;
  private workingScheduleSettings: Partial<Record<EmploymentType, WorkingSchedule>> = {};
  overtimeBasisOptions = overtimeBasisOptions;
  stateOptions = stateOptions;
  countryOptions = countryOptions;
  emergencyContactRelationshipOptions = emergencyContactRelationshipOptions;
  paymentMethodOptions = paymentMethodOptions;
  genderOptions = genderOptions;
  nationalityOptions = nationalityOptions;
  raceOptions = raceOptions;
  religionOptions = religionOptions;
  maritalStatusOptions = maritalStatusOptions;
  salaryTypeOptions = salaryTypeOptions;
  bankOptions = bankOptions;

  get selectedWorkLocation(): WorkLocation | undefined {
    const locationId = this.form.controls.employment.controls.locationId.value;
    return this.workLocationList.find(location => location.id === locationId);
  }

  get filteredWorkLocations(): WorkLocation[] {
    const searchValue = this.workLocationSearch.value;
    const query = typeof searchValue === 'string' ? searchValue.trim().toLowerCase() : '';
    return this.workLocationList.filter(location => !query || [
      location.name,
      location.code,
      location.city,
      location.state
    ].some(value => value.toLowerCase().includes(query)));
  }

  workLocationDisplayName = (value: WorkLocation | string | null): string => {
    return value && typeof value === 'object' ? value.name : value ?? '';
  };

  onWorkLocationSelected(location: WorkLocation) {
    this.form.controls.employment.controls.locationId.setValue(location.id);
    this.workLocationSearch.setValue(location);
  }

  onWorkLocationSearchInput() {
    if (typeof this.workLocationSearch.value === 'string') {
      this.form.controls.employment.controls.locationId.setValue('');
    }
  }

  onPaymentMethodChange(method: string) {
    const payroll = this.form.controls.payroll.controls;
    const isBankTransfer = method === 'BANK';
    if (isBankTransfer) {
      payroll.bank.setValidators(Validators.required);
      payroll.bankAccount.setValidators(Validators.required);
    } else {
      payroll.bank.clearValidators();
      payroll.bankAccount.clearValidators();
      payroll.bank.setValue('');
      payroll.bankAccount.setValue('');
    }
    payroll.bank.updateValueAndValidity({ emitEvent: false });
    payroll.bankAccount.updateValueAndValidity({ emitEvent: false });
  }

  form = new FormGroup({
      personal: new FormGroup({
        employeeNo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        name: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        nricPassportNo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        dateOfBirth: new FormControl<Date | null>(null, Validators.required),
        gender: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        nationality: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        race: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        religion: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        maritalStatus: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        email: new FormControl('', { nonNullable: true, validators: [Validators.required, Validators.email] }),
        contactNo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        addressLine1: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        addressLine2: new FormControl(''),
        city: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        postcode: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        state: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        country: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
      }),
      employment: new FormGroup({
        employmentStatus: new FormControl<EmploymentStatus | null>(null, Validators.required),
        employmentType: new FormControl<EmploymentType | null>(null, Validators.required),
        workingSchedule: createWorkingScheduleForm(this.emptyWorkingSchedule()),
        departmentId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        positionId: new FormControl(''),
        managerId: new FormControl(''),
        locationId: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        joinedDate: new FormControl<Date | null>(null, Validators.required),
        confirmationDate: new FormControl<Date | null>(null),
        resignationDate: new FormControl<Date | null>(null),
      }),
      payroll: new FormGroup({
        basicSalary: new FormControl<number | null>(null),
        salaryType: new FormControl('', { nonNullable: true }),
        paymentMethod: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        bank: new FormControl('', { nonNullable: true }),
        bankAccount: new FormControl('', { nonNullable: true }),
        epfEmployeeNo: new FormControl(''),
        epfEmployerNo: new FormControl(''),
        epfRate: new FormControl(''),
        socsoNo: new FormControl(''),
        contributionCategory: new FormControl(''),
        eisStatus: new FormControl(''),
        hrdRegisterNo: new FormControl(''),
        statutoryEntitlementCodes: new FormControl<string[]>([], { nonNullable: true }),
        commissionSettingCodes: new FormControl<string[]>([], { nonNullable: true }),
        claimTypeCodes: new FormControl<string[]>([], { nonNullable: true }),
        includeOvertime: new FormControl(false, { nonNullable: true }),
        overtimeCalculationBasis: new FormControl<OvertimeCalculationBasis>('HOURLY_RATE', { nonNullable: true }),
        overtimeHourlyRate: new FormControl<number | null>(null),
      }),
      taxInformation: new FormGroup({
      }),
      leave: new FormGroup({
        leavePolicyCodes: new FormControl<string[]>(['AL', 'ML'], { nonNullable: true }),
        leaveEntitlementOverrides: new FormRecord<FormControl<number | null>>({}),
        leaveServiceEntitlementTiers: new FormRecord<FormArray<LeaveServiceTierForm>>({}),
        medicalLeaveEntitlement: new FormControl<number | null>(2),
        medicalLeavePeriod: new FormControl<LeaveEntitlementPeriod>('month', { nonNullable: true }),
      }),
      emergencyContact: new FormGroup({
        emergencyContactName: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        emergencyContactRelationship: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        emergencyContactNo: new FormControl('', { nonNullable: true, validators: [Validators.required] }),
        emergencyContactAddressLine1: new FormControl(''),
        emergencyContactAddressLine2: new FormControl(''),
        emergencyContactCity: new FormControl(''),
        emergencyContactPostcode: new FormControl(''),
        emergencyContactState: new FormControl(''),
        emergencyContactCountry: new FormControl(''),
      }),
    });

  ngOnInit() {
    this.getDepartmentList();
    this.getPositionList();
    this.getWorkLocationList();
    this.getEmployeeList();
    this.getPayrollSetting();
    this.getCommissionList();
    this.getWorkingScheduleSetting();
    this.getClaimTypeList();
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe(params => {
      const employeeId = params.get('id');
      if (employeeId) {
        this.employeeRecordId = employeeId;
        this.getLeavePolicyList(() => this.getEmployeeData(employeeId));
      }
    });
  }

  private emptyWorkingSchedule(): WorkingSchedule {
    const days: WorkingDayName[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
    return { days: days.map(day => ({ day, isWorkingDay: false, startTime: '', endTime: '', breakStartTime: '', breakEndTime: '' })) };
  }

  getDepartmentList() {
    this.departmentApiService.getAllDepartments(null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { this.departmentList = (response?.data ?? []).filter((item: Department) => item.active); this.syncEmployeeLookups(); this.lookupRequestComplete(); },
      error: error => { this.showApiError(error, 'Could not load departments.'); this.lookupRequestComplete(); }
    });
  }

  getEmployeeList() {
    this.apiService.getAllEmployees(null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.managers = (response?.data ?? []).filter((employee: EmployeeOverview) =>
          employee.employmentStatus === 'ACTIVE' && employee.id !== this.employeeRecordId
        );
        this.lookupRequestComplete();
      },
      error: error => {
        this.showApiError(error, 'Could not load employees.');
        this.lookupRequestComplete();
      }
    });
  }

  getPositionList() {
    this.positionApiService.getAllPositions(null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { this.positionList = (response?.data ?? []).filter((item: Position) => item.active); this.syncEmployeeLookups(); this.lookupRequestComplete(); },
      error: error => { this.showApiError(error, 'Could not load positions.'); this.lookupRequestComplete(); }
    });
  }

  getWorkLocationList() {
    this.workLocationApiService.getAllWorkLocations(null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.workLocationList = (response?.data ?? []).filter((item: WorkLocation) => item.active);
        this.syncEmployeeLookups();
        this.lookupRequestComplete();
      },
      error: error => { this.showApiError(error, 'Could not load work locations.'); this.lookupRequestComplete(); }
    });
  }

  getPayrollSetting() {
    this.payrollSettingApiService.getPayrollSetting().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        const setting: PayrollSetting | null = response?.data ?? null;
        this.statutoryEntitlementList = setting ? statutoryEntitlementOptions.filter(option => setting[option.setting]) : [];
        this.includeOvertime = setting?.includeOvertime ?? false;
        this.includeClaimsAndAllowance = setting?.includeClaimsAndAllowance ?? false;
        this.lookupRequestComplete();
      },
      error: error => { this.showApiError(error, 'Could not load payroll settings.'); this.lookupRequestComplete(); }
    });
  }

  getCommissionList() {
    this.commissionSettingApiService.getAllCommissionSettings(null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => { this.commissionList = response?.data ?? []; this.lookupRequestComplete(); },
      error: error => { this.showApiError(error, 'Could not load commission settings.'); this.lookupRequestComplete(); }
    });
  }

  getWorkingScheduleSetting() {
    this.workScheduleSettingApiService.getWorkingScheduleSetting().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        const settings = response?.data?.workingScheduleSettings ?? response?.data?.workingSchedule ?? response?.data?.workingSchedules;
        if (settings && typeof settings === 'object') this.workingScheduleSettings = settings;
        if (this.loadedEmployee && !this.loadedEmployee.workingSchedule) {
          const schedule = this.workingScheduleSettings[this.loadedEmployee.employmentType as EmploymentType];
          if (schedule) this.form.controls.employment.controls.workingSchedule.patchValue(schedule);
        }
        this.lookupRequestComplete();
      },
      error: error => { this.showApiError(error, 'Could not load working schedule settings.'); this.lookupRequestComplete(); }
    });
  }

  private lookupRequestComplete() {
    this.pendingLookupRequests--;
    this.loadingLookups = this.pendingLookupRequests > 0;
  }

  getLeavePolicyList(onLoaded: () => unknown) {
    this.leavePolicyApiService.getAllLeavePolicies(null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.leavePolicyList = (response?.data ?? []).filter((policy: LeavePolicy) => policy.active);
        for (const policy of this.leavePolicyList) this.addLeavePolicyFormControls(policy);
        onLoaded();
      },
      error: error => {
        this.showApiError(error, 'Could not load leave policies.');
        onLoaded();
      }
    });
  }

  getClaimTypeList() {
    this.claimTypeApiService.getAllClaimTypes(null).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        this.claimTypeList = (response?.data ?? []).filter((type: ClaimType) => type.active);
        this.lookupRequestComplete();
        console.log("this.claimTypeList", this.claimTypeList)
      },
      error: error => {
        this.showApiError(error, 'Could not load claim types.');
        this.lookupRequestComplete();
      }
    });
  }

  private syncEmployeeLookups() {
    if (!this.loadedEmployee) return;
    const employee = this.loadedEmployee;
    const employment = this.form.controls.employment.controls;
    const departmentId = employee.departmentId ?? employee.department?.id;
    const positionId = employee.positionId ?? employee.position?.id;
    if (departmentId) employment.departmentId.setValue(departmentId);
    if (positionId) employment.positionId.setValue(positionId);
    const locationId = employee.locationId ?? employee.workLocationId ?? employee.workLocation?.id;
    if (locationId) {
      employment.locationId.setValue(locationId);
      this.workLocationSearch.setValue(this.workLocationList.find(item => item.id === locationId) ?? '', { emitEvent: false });
    }
  }

  private addLeavePolicyFormControls(policy: LeavePolicy) {
    const leave = this.form.controls.leave.controls;
    if (policy.entitlementCalculationMethod === 'SERVICE') {
      const tiers = policy.serviceEntitlementTiers?.length ? policy.serviceEntitlementTiers : [{ serviceFrom: 0, serviceTo: null, daysPerYear: null }];
      leave.leaveServiceEntitlementTiers.addControl(policy.code, new FormArray<LeaveServiceTierForm>(tiers.map(createLeaveServiceTierForm)));
      this.updateLeaveServiceToValidators(policy.code);
    } else {
      leave.leaveEntitlementOverrides.addControl(policy.code, new FormControl<number | null>(policy.defaultEntitlement, [Validators.min(0)]));
    }
  }

  get availablePositions(): Position[] {
    const departmentId = this.form.controls.employment.controls.departmentId.value;
    if (!departmentId) return [];

    return this.positionList.filter(position =>
      position.departmentId === departmentId && this.isEffective(position.effectiveFrom, position.effectiveTo)
    );
  }

  get hasAvailablePositions(): boolean {
    return this.availablePositions.length > 0;
  }

  onEmploymentTypeChange(type: EmploymentType | null) {
    if (!type) return;

    const scheduleDays = this.form.controls.employment.controls.workingSchedule.controls.days;
    const schedule = this.workingScheduleSettings[type];
    if (schedule?.days?.length === scheduleDays.length) {
      schedule.days.forEach((day, index) => scheduleDays.at(index)?.patchValue(day));
    }
  }

  get availableCommissionSettings(): CommissionIncentiveSetting[] {
    const employeeId = this.employeeRecordId;
    const departmentId = this.form.controls.employment.controls.departmentId.value;
    const positionId = this.form.controls.employment.controls.positionId.value;

    return this.commissionList.filter(setting => {
      switch (setting.eligibleEmployees) {
        case 'ALL_EMPLOYEES':
          return true;
        case 'SELECTED_DEPARTMENTS':
          return !!departmentId && setting.eligibleDepartmentIds.includes(departmentId);
        case 'SELECTED_POSITIONS':
          return !!positionId && setting.eligiblePositionIds.includes(positionId);
        case 'SELECTED_EMPLOYEES':
          return !!employeeId && setting.eligibleEmployeeIds.includes(employeeId);
      }
    });
  }

  goBack() {
    return this.navigation.back('/workforce/employees/list');
  }

  isCommissionSelected(code: string): boolean {
    return this.form.controls.payroll.controls.commissionSettingCodes.value.includes(code);
  }

  setCommissionSelected(code: string, selected: boolean) {
    const codes = this.form.controls.payroll.controls.commissionSettingCodes;
    const selectedCodes = new Set(codes.value);

    if (selected) selectedCodes.add(code);
    else selectedCodes.delete(code);

    codes.setValue([...selectedCodes]);
  }

  isClaimTypeSelected(code: string): boolean {
    return this.form.controls.payroll.controls.claimTypeCodes.value.includes(code);
  }

  setClaimTypeSelected(code: string, selected: boolean) {
    const codes = this.form.controls.payroll.controls.claimTypeCodes;
    const selectedCodes = new Set(codes.value);

    if (selected) selectedCodes.add(code);
    else selectedCodes.delete(code);

    codes.setValue([...selectedCodes]);
  }

  setOvertimeIncluded(selected: boolean) {
    const payroll = this.form.controls.payroll.controls;
    payroll.includeOvertime.setValue(selected);
    if (!selected) payroll.overtimeHourlyRate.setValue(null);
    this.syncOvertimeHourlyRateValidation();
  }

  setOvertimeCalculationBasis(basis: OvertimeCalculationBasis) {
    this.form.controls.payroll.controls.overtimeCalculationBasis.setValue(basis);
    if (basis !== 'HOURLY_RATE') this.form.controls.payroll.controls.overtimeHourlyRate.setValue(null);
    this.syncOvertimeHourlyRateValidation();
  }

  get overtimeCalculationBasisLabel(): string {
    const labels: Record<OvertimeCalculationBasis, string> = {
      HOURLY_RATE: 'Hourly rate',
      DAILY_RATE_CONVERTED: 'Daily rate converted to hourly',
      MONTHLY_SALARY_CONVERTED: 'Monthly salary converted to hourly'
    };
    return labels[this.form.controls.payroll.controls.overtimeCalculationBasis.value];
  }

  private syncOvertimeHourlyRateValidation() {
    const payroll = this.form.controls.payroll.controls;
    if (payroll.includeOvertime.value && payroll.overtimeCalculationBasis.value === 'HOURLY_RATE') {
      payroll.overtimeHourlyRate.setValidators([Validators.required, Validators.min(0.01)]);
    } else {
      payroll.overtimeHourlyRate.clearValidators();
    }
    payroll.overtimeHourlyRate.updateValueAndValidity();
  }

  isStatutoryEntitlementSelected(code: string): boolean {
    return this.form.controls.payroll.controls.statutoryEntitlementCodes.value.includes(code);
  }

  setStatutoryEntitlementSelected(code: string, selected: boolean) {
    const codes = this.form.controls.payroll.controls.statutoryEntitlementCodes;
    const selectedCodes = new Set(codes.value);

    if (selected) selectedCodes.add(code);
    else selectedCodes.delete(code);

    codes.setValue([...selectedCodes]);
  }

  commissionCalculationLabel(setting: CommissionIncentiveSetting): string {
    if (setting.calculationMethod === 'PERCENTAGE_OF_REVENUE') return `${setting.rate ?? 0}% of revenue`;
    if (setting.calculationMethod === 'PERCENTAGE_OF_PROFIT') return `${setting.rate ?? 0}% of profit`;
    if (['PERCENTAGE_OF_SALES', 'TIERED_RATE'].includes(setting.calculationMethod)) return `${setting.rate ?? 0}% of sales`;
    return `MYR ${setting.amount ?? 0}`;
  }

  commissionCalculationMethodLabel(method: CommissionCalculationMethod): string {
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

  commissionCalculationFrequencyLabel(frequency: CommissionCalculationFrequency): string {
    const labels: Record<CommissionCalculationFrequency, string> = {
      PER_TRANSACTION: 'Per transaction',
      WEEKLY: 'Weekly',
      BIWEEKLY: 'Every two weeks',
      MONTHLY: 'Monthly',
      QUARTERLY: 'Quarterly'
    };
    return labels[frequency];
  }

  onDepartmentChange() {
    this.form.controls.employment.controls.positionId.setValue('');
  }

  private isEffective(effectiveFrom: string | null, effectiveTo: string | null): boolean {
    const today = new Date().toISOString().slice(0, 10);
    return (!effectiveFrom || effectiveFrom <= today) && (!effectiveTo || effectiveTo >= today);
  }

  private getEmployeeData(employeeId: string) {
    this.apiService.getEmployee(employeeId).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: response => {
        const employee = response?.data;
        console.log('Employee loaded from API:', employee);
        this.loadingEmployee = false;
        if (!employee) {
          this.showApiError(null, 'Employee data was not returned by the server.');
          return;
        }
        this.loadedEmployee = employee;
        const addressParts = (employee.address ?? '').split(', ');
        const [addressLine1 = '', addressLine2 = '', city = '', postcode = '', state = '', country = ''] = addressParts;
        const employeeDepartmentId = employee.departmentId ?? employee.department?.id ?? '';
        const employeePositionId = employee.positionId ?? employee.position?.id ?? '';
        const employeeLocationId = employee.locationId ?? employee.workLocationId ?? employee.workLocation?.id ?? '';

        this.form.patchValue({
      personal: {
        employeeNo: employee.employeeNo ?? employee.employeeId ?? '',
        name: employee.name ?? employee.employeeName ?? '',
        nricPassportNo: employee.nricPassportNo ?? '',
        dateOfBirth: this.toDate(employee.dateOfBirth),
        gender: this.matchOption(employee.gender ?? '', ['MALE', 'FEMALE']) ?? '',
        nationality: this.matchOption(employee.nationality ?? '', nationalityOptions.map(option => option.value)) ?? '',
        race: this.matchOption(employee.race ?? '', raceOptions.map(option => option.value)) ?? '',
        religion: this.matchOption(employee.religion ?? '', religionOptions.map(option => option.value)) ?? '',
        maritalStatus: this.matchOption(employee.maritalStatus ?? '', maritalStatusOptions.map(option => option.value)) ?? '',
        email: employee.email ?? '',
        contactNo: employee.contactNo ?? '',
        addressLine1: employee.addressLine1 ?? addressLine1,
        addressLine2: employee.addressLine2 ?? addressLine2,
        city: employee.city ?? city,
        postcode: employee.postcode ?? postcode,
        state: employee.state ?? state,
        country: employee.country ?? country,
      },
      employment: {
        employmentStatus: this.matchOption(employee.employmentStatus ?? '', this.employmentStatuses.map(option => option.value)),
        employmentType: this.matchOption(employee.employmentType ?? '', this.employmentTypes.map(option => option.value)),
        workingSchedule: employee.workingSchedule ?? this.workingScheduleSettings[employee.employmentType as EmploymentType] ?? this.emptyWorkingSchedule(),
        departmentId: employeeDepartmentId,
        positionId: employeePositionId,
        managerId: employee.managerId ?? employee.reportingManager ?? '',
        locationId: employeeLocationId,
        joinedDate: this.toDate(employee.joinedDate),
        confirmationDate: this.toDate(employee.confirmationDate),
        resignationDate: this.toDate(employee.resignationDate),
      },
      payroll: {
        basicSalary: employee.basicSalary ?? null,
        salaryType: this.matchOption(employee.salaryType ?? '', salaryTypeOptions.map(option => option.value)) ?? '',
        paymentMethod: this.matchOption(employee.paymentMethod ?? '', paymentMethodOptions.map(option => option.value)) ?? '',
        bank: this.matchOption(employee.bank ?? '', bankOptions.map(option => option.value)) ?? '',
        bankAccount: employee.bankAccount ?? '',
        epfEmployeeNo: employee.epfEmployeeNo ?? '',
        epfEmployerNo: employee.epfEmployerNo ?? '',
        epfRate: employee.epfRate ?? '',
        socsoNo: employee.socsoNo ?? '',
        contributionCategory: employee.contributionCategory ?? '',
        eisStatus: employee.eisStatus ?? '',
        hrdRegisterNo: employee.hrdRegisterNo ?? '',
        statutoryEntitlementCodes: employee.statutoryEntitlementCodes ?? this.statutoryEntitlementList.map(option => option.code),
        commissionSettingCodes: employee.commissionSettingCodes ?? [],
        claimTypeCodes: employee.claimTypeCodes ?? [],
        includeOvertime: this.includeOvertime && (employee.includeOvertime ?? false),
        overtimeCalculationBasis: employee.overtimeCalculationBasis ?? 'HOURLY_RATE',
        overtimeHourlyRate: employee.overtimeHourlyRate ?? null,
      },
      leave: {
        leavePolicyCodes: employee.leavePolicyCodes ?? ['AL', 'ML'],
        medicalLeaveEntitlement: employee.medicalLeaveEntitlement ?? 2,
        medicalLeavePeriod: employee.medicalLeavePeriod ?? 'month',
      },
      emergencyContact: {
        emergencyContactName: employee.emergencyContactName ?? employee.contactName ?? '',
        emergencyContactRelationship: this.matchOption(employee.emergencyContactRelationship ?? employee.relationship ?? '', emergencyContactRelationshipOptions.map(option => option.value)) ?? '',
        emergencyContactNo: employee.emergencyContactNo ?? employee.emergencyContact?.contactNo ?? '',
        ...this.splitEmergencyContactAddress(employee.emergencyContactAddress ?? employee.emergencyContact?.address ?? ''),
      },
    });
    this.workLocationSearch.setValue(this.workLocationList.find(location => location.id === employeeLocationId) ?? '');
        this.syncEmployeeLookups();
    for (const policy of this.leavePolicyList) {
      if (policy.entitlementCalculationMethod === 'SERVICE') {
        const customTiers = employee.leaveServiceEntitlementTiers?.[policy.code];
        if (customTiers) {
          const tiers = this.serviceEntitlementTiers(policy.code);
          tiers.clear({ emitEvent: false });
          customTiers.forEach((tier: LeaveServiceEntitlementTier) => tiers.push(createLeaveServiceTierForm(tier), { emitEvent: false }));
          this.updateLeaveServiceToValidators(policy.code);
        }
      } else {
        const override = employee.leaveEntitlementOverrides?.[policy.code];
        if (override !== undefined) {
          this.form.controls.leave.controls.leaveEntitlementOverrides.controls[policy.code].setValue(override);
        }
      }
    }
    this.syncOvertimeHourlyRateValidation();
    this.onPaymentMethodChange(this.form.controls.payroll.controls.paymentMethod.value);
      },
      error: error => { this.loadingEmployee = false; this.showApiError(error, 'Unable to load employee details.'); }
    });
  }

  private formatDate(date: Date | null): string | null {
    if (!date || Number.isNaN(date.getTime())) return null;
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  }

  private splitEmergencyContactAddress(address: string): {
    emergencyContactAddressLine1: string;
    emergencyContactAddressLine2: string;
    emergencyContactCity: string;
    emergencyContactPostcode: string;
    emergencyContactState: string;
    emergencyContactCountry: string;
  } {
    const [addressLine1 = '', addressLine2 = '', city = '', postcode = '', state = '', country = ''] = address.split(', ');
    return {
      emergencyContactAddressLine1: addressLine1,
      emergencyContactAddressLine2: addressLine2,
      emergencyContactCity: city,
      emergencyContactPostcode: postcode,
      emergencyContactState: state,
      emergencyContactCountry: country,
    };
  }

  private showApiError(error: any, fallback: string) {
    const apiError = error?.error;
    if (apiError?.errors?.length) {
      apiError.errors.forEach((item: any) => this.toastService.show({
        title: apiError.code || 'Error',
        message: item.message || fallback,
        icon: 'danger'
      }));
      return;
    }
    this.toastService.show({
      title: apiError?.code || 'Error',
      message: apiError?.message || fallback,
      icon: 'danger'
    });
  }

  private toDate(value: string | null | undefined): Date | null {
    if (!value) return null;
    const [year, month, day] = value.slice(0, 10).split('-').map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  private matchOption<T extends string>(value: string, options: T[]): T | null {
    return options.find(option => option.toLowerCase() === value.trim().toLowerCase()) ?? null;
  }

  leaveYear = new Date().getFullYear();

  get selectedLeavePolicies(): LeavePolicy[] {
    const selectedCodes = new Set(this.form.controls.leave.controls.leavePolicyCodes.value);
    return this.leavePolicyList.filter(policy => selectedCodes.has(policy.code));
  }

  serviceEntitlementTiers(code: string): FormArray<LeaveServiceTierForm> {
    return this.form.controls.leave.controls.leaveServiceEntitlementTiers.controls[code];
  }

  addLeaveServiceTier(code: string) {
    const tiers = this.serviceEntitlementTiers(code);
    const previousTier = tiers.at(tiers.length - 1);
    tiers.push(createLeaveServiceTierForm({
      serviceFrom: previousTier?.controls.serviceTo.value ?? 0,
      serviceTo: null,
      daysPerYear: null
    }));
    this.updateLeaveServiceToValidators(code);
  }

  removeLeaveServiceTier(code: string, index: number) {
    const tiers = this.serviceEntitlementTiers(code);
    if (tiers.length <= 1) return;
    tiers.removeAt(index);
    this.updateLeaveServiceToValidators(code);
  }

  private updateLeaveServiceToValidators(code: string) {
    const tiers = this.serviceEntitlementTiers(code);
    tiers.controls.forEach((tier, index) => {
      tier.controls.serviceTo.setValidators(index < tiers.length - 1
        ? [Validators.required, Validators.min(0)]
        : [Validators.min(0)]);
      tier.controls.serviceTo.updateValueAndValidity({ emitEvent: false });
    });
  }

  isLeavePolicySelected(code: string): boolean {
    return this.form.controls.leave.controls.leavePolicyCodes.value.includes(code);
  }

  setLeavePolicySelected(code: string, selected: boolean) {
    const codes = this.form.controls.leave.controls.leavePolicyCodes;
    const selectedCodes = new Set(codes.value);

    if (selected) selectedCodes.add(code);
    else {
      selectedCodes.delete(code);
      this.editingLeavePolicyCodes.delete(code);
    }

    codes.setValue([...selectedCodes]);
  }

  isEditingLeavePolicy(code: string): boolean {
    return this.editingLeavePolicyCodes.has(code);
  }

  toggleLeavePolicyEditor(code: string) {
    if (this.editingLeavePolicyCodes.has(code)) this.editingLeavePolicyCodes.delete(code);
    else this.editingLeavePolicyCodes.add(code);
  }

  employeeEntitlementLabel(policy: LeavePolicy): string {
    const entitlement = this.employeeLeaveEntitlement(policy);
    if (entitlement === null) return policy.entitlementCalculationMethod === 'SERVICE' ? 'Enter joined date or entitlement' : 'Set employee entitlement';
    return `${entitlement} ${this.entitlementUnitLabel(policy)} per year`;
  }

  employeeEntitlementRulesLabel(policy: LeavePolicy): string {
    if (policy.entitlementCalculationMethod === 'SERVICE') {
      const tiers = this.serviceEntitlementTiers(policy.code).getRawValue()
        .filter(tier => tier.serviceFrom !== null && tier.daysPerYear !== null)
        .map(tier => {
          const range = tier.serviceTo === null
            ? `${tier.serviceFrom}+ years`
            : `${tier.serviceFrom}–${tier.serviceTo} years`;
          return `${range}: ${tier.daysPerYear} ${this.entitlementUnitLabel(policy)} per year`;
        });
      return tiers.length > 0 ? tiers.join(' · ') : 'Based on length of service';
    }
    return this.employeeEntitlementLabel(policy);
  }

  private employeeLeaveEntitlement(policy: LeavePolicy): number | null {
    if (policy.entitlementCalculationMethod !== 'SERVICE') {
      return this.form.controls.leave.controls.leaveEntitlementOverrides.controls[policy.code]?.value ?? null;
    }
    const yearsOfService = this.yearsOfService();
    if (yearsOfService === null) return null;
    const tier = this.serviceEntitlementTiers(policy.code).getRawValue().find(item =>
      item.serviceFrom !== null
      && yearsOfService >= item.serviceFrom
      && (item.serviceTo === null || yearsOfService < item.serviceTo)
    );
    return tier?.daysPerYear ?? null;
  }

  private yearsOfService(): number | null {
    const joinedDate = this.form.controls.employment.controls.joinedDate.value;
    if (!joinedDate || Number.isNaN(joinedDate.getTime())) return null;
    const today = new Date();
    let years = today.getFullYear() - joinedDate.getFullYear();
    if (today.getMonth() < joinedDate.getMonth()
      || (today.getMonth() === joinedDate.getMonth() && today.getDate() < joinedDate.getDate())) years--;
    return Math.max(0, years);
  }

  onSubmit(form: FormGroup) {
    if (this.submitting || this.loadingLookups || this.loadingEmployee || !this.employeeRecordId) return;
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    const availableStatutoryCodes = new Set<string>(this.statutoryEntitlementList.map(option => option.code));
    const selectedStatutoryCodes = this.form.controls.payroll.controls.statutoryEntitlementCodes;
    selectedStatutoryCodes.setValue(selectedStatutoryCodes.value.filter(code => availableStatutoryCodes.has(code)));
    const availableCodes = new Set(this.availableCommissionSettings.map(setting => setting.code));
    const selectedCodes = this.form.controls.payroll.controls.commissionSettingCodes;
    selectedCodes.setValue(selectedCodes.value.filter(code => availableCodes.has(code)));
    const activeClaimTypeCodes = new Set(this.claimTypeList.map(type => type.code));
    const selectedClaimTypeCodes = this.form.controls.payroll.controls.claimTypeCodes;
    selectedClaimTypeCodes.setValue(
      this.includeClaimsAndAllowance
        ? selectedClaimTypeCodes.value.filter(code => activeClaimTypeCodes.has(code))
        : []
    );
    const overtimePayroll = this.form.controls.payroll.controls;
    if (!this.includeOvertime || !overtimePayroll.includeOvertime.value) {
      overtimePayroll.includeOvertime.setValue(false);
      overtimePayroll.overtimeHourlyRate.setValue(null);
    }
    const { personal, employment, payroll, taxInformation, leave, emergencyContact } = this.form.getRawValue();
    const data = {
      employeeNo: personal.employeeNo,
      name: personal.name,
      nricPassportNo: personal.nricPassportNo,
      dateOfBirth: this.formatDate(personal.dateOfBirth),
      gender: personal.gender,
      nationality: personal.nationality,
      race: personal.race,
      religion: personal.religion,
      maritalStatus: personal.maritalStatus,
      email: personal.email,
      contactNo: personal.contactNo,
      address: [personal.addressLine1, personal.addressLine2, personal.city, personal.postcode, personal.state, personal.country]
        .map(value => value?.trim()).filter(Boolean).join(', '),
      employmentStatus: employment.employmentStatus,
      employmentType: employment.employmentType,
      workingSchedule: employment.workingSchedule,
      departmentId: employment.departmentId,
      positionId: employment.positionId || null,
      managerId: employment.managerId || null,
      locationId: employment.locationId || null,
      joinedDate: this.formatDate(employment.joinedDate),
      confirmationDate: this.formatDate(employment.confirmationDate),
      resignationDate: this.formatDate(employment.resignationDate),
      ...payroll,
      basicSalary: Number(payroll.basicSalary),
      ...taxInformation,
      ...leave,
      leaveEntitlementOverrides: Object.fromEntries(Object.entries(leave.leaveEntitlementOverrides)
        .filter(([code]) => leave.leavePolicyCodes.includes(code))),
      leaveServiceEntitlementTiers: Object.fromEntries(Object.entries(leave.leaveServiceEntitlementTiers)
        .filter(([code]) => leave.leavePolicyCodes.includes(code))),
      emergencyContactName: emergencyContact.emergencyContactName,
      emergencyContactRelationship: emergencyContact.emergencyContactRelationship,
      emergencyContactNo: emergencyContact.emergencyContactNo,
    };

    this.submitting = true;
    this.apiService.updateEmployee(this.employeeRecordId, data)
      .pipe(takeUntilDestroyed(this.destroyRef))
      .subscribe({
        next: () => {
          this.toastService.show({ title: 'Success', message: 'Employee record has been updated.', icon: 'success' });
          this.submitting = false;
          setTimeout(() => this.router.navigate(['/workforce/employees/list']), 1000);
        },
        error: error => {
          this.showApiError(error, 'Unable to update employee.');
          this.submitting = false;
        }
      });
  }

  entitlementLabel(policy: LeavePolicy): string {
    if (policy.entitlementCalculationMethod === 'SERVICE') {
      const tiers = policy.serviceEntitlementTiers
        .filter(tier => tier.serviceFrom !== null && tier.daysPerYear !== null)
        .map(tier => {
          const yearRange = tier.serviceTo === null
            ? `${tier.serviceFrom}+ years`
            : `${tier.serviceFrom}–${tier.serviceTo} years`;
          return `${yearRange}: ${tier.daysPerYear} ${this.entitlementUnitLabel(policy)} per year`;
        });
      return tiers.length > 0 ? tiers.join(' · ') : 'Based on length of service';
    }

    if (policy.entitlementGrantMethod === 'MANUAL') return 'Set manually';
    return `${policy.defaultEntitlement ?? 0} ${this.entitlementUnitLabel(policy)} per year`;
  }

  leaveBalanceLabel(policy: LeavePolicy): string {
    const entitlement = this.employeeLeaveEntitlement(policy);
    if (entitlement === null) return policy.entitlementCalculationMethod === 'SERVICE' ? 'Enter joined date' : '—';

    return `${entitlement} ${this.entitlementUnitLabel(policy)}`;
  }

  private entitlementUnitLabel(policy: LeavePolicy): string {
    return policy.entitlementUnit === 'DAILY' ? 'days' : 'hours';
  }
}

