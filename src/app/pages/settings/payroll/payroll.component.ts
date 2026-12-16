
import { Component, Input, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../../shared/material-imports';
import {
  approvalWorkflowOptions as approvalWorkflowOptionList,
  calculationPrecisionOptions as calculationPrecisionOptionList,
  deductionProrationMethodOptions as deductionProrationMethodOptionList,
  minimumOvertimeDurationOptions as minimumOvertimeDurationOptionList,
  paymentMethodOptions as paymentMethodOptionList,
  payrollCutoffDayOptions as payrollCutoffDayOptionList,
  payrollCurrencyOptions as payrollCurrencyOptionList,
  payrollFrequencyOptions as payrollFrequencyOptionList,
  salaryProrationMethodOptions as salaryProrationMethodOptionList,
  scheduledPayDateOptions as scheduledPayDateOptionList
} from '../../../models/payroll/payroll-settings.model';
import type { PayrollDay, PayrollMinimumOvertimeDuration, PayrollSetting } from '../../../models/payroll/payroll-settings.model';
import { PayrollSettingApiService } from '../../../services/api/payroll-setting.service';
import { ToastService } from '../../../shared/components/toast/toast.service';

@Component({
  selector: 'app-payroll',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule],
  providers: [...MaterialProviders, PayrollSettingApiService],
  templateUrl: './payroll.component.html',
  styleUrl: './payroll.component.scss'
})
export class PayrollComponent implements OnInit {

  private supportedPrefixTokens = new Set([
    'YYYY', 'YY', 'M', 'MM', 'MMM', 'MMMM',
    'EMPLOYEE_ID', 'EMPLOYEE_NO', 'LEAVE_CODE', 'DEPARTMENT_CODE', 'POSITION_CODE'
  ]);

  @ViewChild('payslipNumberFormatInput') payslipNumberFormatInput?: ElementRef<HTMLInputElement>;
  @ViewChild('leaveNumberFormatInput') leaveNumberFormatInput?: ElementRef<HTMLInputElement>;


  constructor(
    private toastService: ToastService,
    private apiService: PayrollSettingApiService,
  ) {}

  @Input() showSubmitButton = true;
  payrollFrequencyOptions = payrollFrequencyOptionList;
  payrollCutoffDayOptions = payrollCutoffDayOptionList;
  scheduledPayDateOptions = scheduledPayDateOptionList;
  payrollCurrencyOptions = payrollCurrencyOptionList;
  salaryProrationMethodOptions = salaryProrationMethodOptionList;
  calculationPrecisionOptions = calculationPrecisionOptionList;
  deductionProrationMethodOptions = deductionProrationMethodOptionList;
  paymentMethodOptions = paymentMethodOptionList;
  approvalWorkflowOptions = approvalWorkflowOptionList;
  minimumOvertimeDurationOptions = minimumOvertimeDurationOptionList;

  form = new FormGroup({
    payrollFrequency: new FormControl<PayrollSetting['payrollFrequency'] | null>(null, { nonNullable: true, validators: [Validators.required] }),
    payrollCutoffDay: new FormControl<PayrollSetting['payrollCutoffDay'] | null>(null, { nonNullable: true, validators: [Validators.required] }),
    scheduledPayDate: new FormControl<PayrollSetting['scheduledPayDate'] | null>(null, { nonNullable: true, validators: [Validators.required] }),
    currency: new FormControl<PayrollSetting['currency'] | null>(null, { nonNullable: true, validators: [Validators.required] }),
    salaryProrationMethod: new FormControl<PayrollSetting['salaryProrationMethod'] | null>(null, { nonNullable: true, validators: [Validators.required] }),
    calculationPrecision: new FormControl<PayrollSetting['calculationPrecision'] | null>(null, { nonNullable: true, validators: [Validators.required] }),
    includeBasicSalary: new FormControl(false, { nonNullable: true }),
    includeOvertime: new FormControl(false, { nonNullable: true }),
    includeClaimsAndAllowance: new FormControl(false, { nonNullable: true }),
    includeBonus: new FormControl(false, { nonNullable: true }),
    includeCommissionAndIncentives: new FormControl(false, { nonNullable: true }),
    standardWorkingHoursPerDay: new FormControl<number | null>(null),
    normalWorkingDayMultiplier: new FormControl<number | null>(null),
    normalWorkingDayEarningCode: new FormControl('', { nonNullable: true }),
    configureRestDayRates: new FormControl(false, { nonNullable: true }),
    restDayOvertimeMultiplier: new FormControl<number | null>(null),
    restDayEarningCode: new FormControl('', { nonNullable: true }),
    configurePublicHolidayRates: new FormControl(false, { nonNullable: true }),
    publicHolidayOvertimeMultiplier: new FormControl<number | null>(null),
    publicHolidayEarningCode: new FormControl('', { nonNullable: true }),
    deductionProrationMethod: new FormControl<PayrollSetting['deductionProrationMethod']| null>(null, { nonNullable: true, validators: [Validators.required] }),
    includeEpf: new FormControl(false, { nonNullable: true }),
    includeSocso: new FormControl(false, { nonNullable: true }),
    includeEis: new FormControl(false, { nonNullable: true }),
    includePcb: new FormControl(false, { nonNullable: true }),
    includeHrdCorpLevy: new FormControl(false, { nonNullable: true }),
    paymentMethod: new FormControl<PayrollSetting['paymentMethod']| null>(null, { nonNullable: true, validators: [Validators.required] }),
    automaticallyCalculatePayroll: new FormControl(false, { nonNullable: true }),
    blockApprovalOnValidationErrors: new FormControl(false, { nonNullable: true }),
    lockAfterFinalApproval: new FormControl(false, { nonNullable: true }),
    notifyApprovers: new FormControl(false, { nonNullable: true }),
    minimumOvertimeDuration: new FormControl<PayrollSetting['minimumOvertimeDuration']| null>(null, { nonNullable: true, validators: [Validators.required] }),
    approvalWorkflow: new FormControl<PayrollSetting['approvalWorkflow']| null>(null, { nonNullable: true, validators: [Validators.required] }),
    payslipNumberFormat: new FormControl('PAY-{YYYY}-{MM}-{EMPLOYEE_ID}', { nonNullable: true, validators: [Validators.required] }),
    leaveNumberFormat: new FormControl('LV-{YYYY}-{MM}-{LEAVE_CODE}-{EMPLOYEE_NO}-{NUMBERING:3}', { nonNullable: true, validators: [Validators.required] }),
    basicSalaryNumberFormat: new FormControl('SAL-{YYYY}-{MM}-{EMPLOYEE_ID}-{NUMBERING:3}', { nonNullable: true }),
    overtimeNumberFormat: new FormControl('OT-{YYYY}-{MM}-{EMPLOYEE_ID}-{NUMBERING:3}', { nonNullable: true }),
    claimsAndAllowanceNumberFormat: new FormControl('CLM-{YYYY}-{MM}-{EMPLOYEE_ID}-{NUMBERING:3}', { nonNullable: true }),
    bonusNumberFormat: new FormControl('BON-{YYYY}-{MM}-{EMPLOYEE_ID}-{NUMBERING:3}', { nonNullable: true }),
    commissionAndIncentivesNumberFormat: new FormControl('COM-{YYYY}-{MM}-{EMPLOYEE_ID}-{NUMBERING:3}', { nonNullable: true }),
  });

  payrollSetting: PayrollSetting | null = null;

  payslipFormatTokens = [
    { name: 'Year (YYYY)', value: '{YYYY}' },
    { name: 'Month (MM)', value: '{MM}' },
    { name: 'Employee ID', value: '{EMPLOYEE_ID}' },
    { name: 'Numbering (Default 3 digits)', value: '{NUMBERING:3}' }
  ];
  leaveFormatTokens = [
    { name: 'Year (YYYY)', value: '{YYYY}' },
    { name: 'Month (MM)', value: '{MM}' },
    { name: 'Leave Code', value: '{LEAVE_CODE}' },
    { name: 'Employee ID', value: '{EMPLOYEE_NO}' },
    { name: 'Department Code', value: '{DEPARTMENT_CODE}' },
    { name: 'Position Code', value: '{POSITION_CODE}' },
    { name: 'Numbering (Default 3 digits)', value: '{NUMBERING:3}' }
  ];

  get leaveNumberFormatExample(): string {
    return this.formatNumberExample(this.form.controls.leaveNumberFormat.value);
  }

  get payslipNumberFormatExample(): string {
    return this.formatNumberExample(this.form.controls.payslipNumberFormat.value);
  }

  get basicSalaryNumberFormatExample(): string {
    return this.formatNumberExample(this.form.controls.basicSalaryNumberFormat.value);
  }

  get overtimeNumberFormatExample(): string {
    return this.formatNumberExample(this.form.controls.overtimeNumberFormat.value);
  }

  get claimsAndAllowanceNumberFormatExample(): string {
    return this.formatNumberExample(this.form.controls.claimsAndAllowanceNumberFormat.value);
  }

  get bonusNumberFormatExample(): string {
    return this.formatNumberExample(this.form.controls.bonusNumberFormat.value);
  }

  get commissionAndIncentivesNumberFormatExample(): string {
    return this.formatNumberExample(this.form.controls.commissionAndIncentivesNumberFormat.value);
  }

  private formatNumberExample(formatValue: string | null | undefined): string {
    const format = (formatValue ?? '').trim();
    if (!format) return 'Enter a format to see an example.';

    const samples: Record<string, string> = {
      YYYY: '2026',
      YY: '26',
      M: '11',
      MM: '11',
      MMM: 'Nov',
      MMMM: 'November',
      EMPLOYEE_ID: 'EMP-0042',
      LEAVE_CODE: 'AL',
      EMPLOYEE_NO: 'EMP-0042',
      DEPARTMENT_CODE: 'FIN',
      POSITION_CODE: 'FIN-EXEC',
      NUMBERING: '001'
    };

    return format.replace(/\{([^}:]+)(?::([^}]+))?\}/g, (token, name: string, width?: string) => {
      if (name === 'NUMBERING') {
        const digits = Number(width ?? 3);
        return Number.isInteger(digits) && digits >= 1 && digits <= 12 ? '1'.padStart(digits, '0') : token;
      }
      return samples[name] ?? token;
    });
  }

  earningFormatTokens = [
    { name: 'Year (YYYY)', value: '{YYYY}' },
    { name: 'Month (MM)', value: '{MM}' },
    { name: 'Employee ID', value: '{EMPLOYEE_ID}' },
    { name: 'Numbering (3 digits)', value: '{NUMBERING:3}' }
  ];

  submitting: boolean = false;
  
  ngOnInit() {
    this.setupEarningPrefixValidation();
    this.getPayrollSetting()
  }

  private setupEarningPrefixValidation(): void {
    const earningPrefixes = [
      { toggle: this.form.controls.includeBasicSalary, prefix: this.form.controls.basicSalaryNumberFormat },
      { toggle: this.form.controls.includeOvertime, prefix: this.form.controls.overtimeNumberFormat },
      { toggle: this.form.controls.includeClaimsAndAllowance, prefix: this.form.controls.claimsAndAllowanceNumberFormat },
      { toggle: this.form.controls.includeBonus, prefix: this.form.controls.bonusNumberFormat },
      { toggle: this.form.controls.includeCommissionAndIncentives, prefix: this.form.controls.commissionAndIncentivesNumberFormat }
    ];

    for (const { toggle, prefix } of earningPrefixes) {
      const updateRequiredValidator = (required: boolean) => {
        if (required) prefix.setValidators([Validators.required]);
        else prefix.clearValidators();
        prefix.updateValueAndValidity({ emitEvent: false });
      };

      updateRequiredValidator(toggle.value);
      toggle.valueChanges.subscribe(updateRequiredValidator);
    }
  }

  getPayrollSetting(){
    this.apiService.getPayrollSetting().subscribe({
      next: (response) => {
        this.payrollSetting = response.data;
        console.log("payrollSetting:", this.payrollSetting);
        if(this.payrollSetting){
          this.form.patchValue({
            ...this.payrollSetting,
            minimumOvertimeDuration: this.normalizeMinimumOvertimeDuration(this.payrollSetting.minimumOvertimeDuration)
          });
          for (const controlName of [
            'payslipNumberFormat',
            'leaveNumberFormat',
            'basicSalaryNumberFormat',
            'overtimeNumberFormat',
            'claimsAndAllowanceNumberFormat',
            'bonusNumberFormat',
            'commissionAndIncentivesNumberFormat'
          ] as const) {
            const control = this.form.controls[controlName];
            const value = control.value ?? '';
            control.setValue(value.replace(/\{NUMBERING\}/g, '{NUMBERING:3}'), { emitEvent: false });
          }
        }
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

  private normalizeMinimumOvertimeDuration(value: PayrollMinimumOvertimeDuration | string | number | null | undefined): PayrollMinimumOvertimeDuration {
    const normalized = String(value ?? 'NONE').trim().toUpperCase().replace(/[\s-]+/g, '_');
    if (['NONE', 'NO_MINIMUM', '0'].includes(normalized)) return 'NONE';
    if (['15', '30', '60'].includes(normalized)) return `${normalized}_MINUTES` as PayrollMinimumOvertimeDuration;
    if (['15_MINUTES', '30_MINUTES', '60_MINUTES'].includes(normalized)) return normalized as PayrollMinimumOvertimeDuration;
    return 'NONE';
  }

  private insertFormatToken(token: string, input: HTMLInputElement | undefined, control: FormControl<string>): void {
    const currentValue = control.value;
    const start = input?.selectionStart ?? currentValue.length;
    const end = input?.selectionEnd ?? start;
    const nextValue = `${currentValue.slice(0, start)}${token}${currentValue.slice(end)}`;

    control.setValue(nextValue);
    control.markAsDirty();
    input?.focus();
    input?.setSelectionRange(start + token.length, start + token.length);
  }

  insertPayslipFormatToken(token: string): void {
    this.insertFormatToken(token, this.payslipNumberFormatInput?.nativeElement, this.form.controls.payslipNumberFormat);
  }

  insertLeaveFormatToken(token: string): void {
    this.insertFormatToken(token, this.leaveNumberFormatInput?.nativeElement, this.form.controls.leaveNumberFormat);
  }

  insertEarningFormatToken(token: string, input: HTMLInputElement, control: FormControl<string>): void {
    this.insertFormatToken(token, input, control);
  }

  private getPrefixFormatIssues(): string[] {
    const fields: Array<{ label: string; control: FormControl<string>; enabled?: boolean }> = [
      { label: 'Payslip number format', control: this.form.controls.payslipNumberFormat },
      { label: 'Leave number format', control: this.form.controls.leaveNumberFormat },
      { label: 'Basic salary number format', control: this.form.controls.basicSalaryNumberFormat, enabled: this.form.controls.includeBasicSalary.value },
      { label: 'Overtime number format', control: this.form.controls.overtimeNumberFormat, enabled: this.form.controls.includeOvertime.value },
      { label: 'Claims and allowance number format', control: this.form.controls.claimsAndAllowanceNumberFormat, enabled: this.form.controls.includeClaimsAndAllowance.value },
      { label: 'Bonus number format', control: this.form.controls.bonusNumberFormat, enabled: this.form.controls.includeBonus.value },
      { label: 'Commission and incentives number format', control: this.form.controls.commissionAndIncentivesNumberFormat, enabled: this.form.controls.includeCommissionAndIncentives.value }
    ];
    const issues: string[] = [];

    for (const { label, control, enabled } of fields) {
      if (enabled === false) continue;
      const value = control.value;
      const tokens = [...value.matchAll(/\{([^{}]*)\}/g)];
      const unknownTokens = new Set<string>();
      let invalidNumbering = false;

      for (const [, token] of tokens) {
        if (token === 'NUMBERING') continue;
        const numberingMatch = token.match(/^NUMBERING:(.*)$/);
        if (numberingMatch) {
          const width = numberingMatch[1];
          if (!/^\d+$/.test(width) || Number(width) < 1 || Number(width) > 12) invalidNumbering = true;
        } else if (!this.supportedPrefixTokens.has(token)) {
          unknownTokens.add(token);
        }
      }

      const unmatchedBraces = /[{}]/.test(value.replace(/\{([^{}]*)\}/g, ''));
      if (unknownTokens.size) issues.push(`${label}: unknown token(s) {${[...unknownTokens].join('}, {')}}.`);
      if (invalidNumbering) issues.push(`${label}: numbering must be between 1 and 12 digits, for example {NUMBERING:3}.`);
      if (unmatchedBraces) issues.push(`${label}: check for unmatched or nested braces.`);
    }

    return issues;
  }

  onSubmit(form: FormGroup) {
    if (form.invalid) {
      const invalidControls = Object.entries(form.controls)
        .filter(([, control]) => control.invalid)
        .map(([name, control]) => ({ name, value: control.value, errors: control.errors }));
      console.table(invalidControls);
      form.markAllAsTouched();
      return;
    }

    const prefixFormatIssues = this.getPrefixFormatIssues();
    if (prefixFormatIssues.length) {
      this.toastService.show({
        title: 'Check payroll prefix formats',
        message: prefixFormatIssues.join(' '),
        icon: 'danger'
      });
      return;
    }

    this.submitting = true;
    const data: Record<string, unknown> = {
      ...form.value,
    };

    const earningPrefixControls: Array<{ enabled: boolean; field: string }> = [
      { enabled: this.form.controls.includeBasicSalary.value, field: 'basicSalaryNumberFormat' },
      { enabled: this.form.controls.includeOvertime.value, field: 'overtimeNumberFormat' },
      { enabled: this.form.controls.includeClaimsAndAllowance.value, field: 'claimsAndAllowanceNumberFormat' },
      { enabled: this.form.controls.includeBonus.value, field: 'bonusNumberFormat' },
      { enabled: this.form.controls.includeCommissionAndIncentives.value, field: 'commissionAndIncentivesNumberFormat' },
    ];
    earningPrefixControls
      .filter(({ enabled }) => !enabled)
      .forEach(({ field }) => delete data[field]);

    console.log("data", data)
    this.apiService.updatePayrollSetting(data).subscribe({
      next: (response) => {
        this.form.markAsPristine();
        this.toastService.show({
          title: "Success",
          message: "Payroll setting has been updated.",
          icon: 'success'
        });

        this.submitting = false;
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
  }
}
