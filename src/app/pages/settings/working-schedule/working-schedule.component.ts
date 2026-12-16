import { Component, Input, OnInit } from '@angular/core';
import { FormArray, FormControl, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { WORKING_SCHEDULE } from '../../../data/working-schedule/working-schedule.data';
import { employmentTypes } from '../../../data/workforce/options/employment-options.data';
import type { WorkingDayName, WorkingDaySchedule, WorkingSchedule, WorkingScheduleSettings } from '../../../models/working-schedule/working-schedule.model';
import type { EmploymentType } from '../../../models/workforce/employment-status.model';
import { MaterialImports, MaterialProviders } from '../../../shared/material-imports';
import { WorkScheduleSettingApiService } from '../../../services/api/working-schedule-setting.service';
import { ToastService } from '../../../shared/components/toast/toast.service';

export type WorkingDayFormGroup = FormGroup<{
  day: FormControl<WorkingDayName>;
  isWorkingDay: FormControl<boolean>;
  startTime: FormControl<string>;
  endTime: FormControl<string>;
  breakStartTime: FormControl<string>;
  breakEndTime: FormControl<string>;
}>;

type WorkingScheduleFormGroup = FormGroup<{ days: FormArray<WorkingDayFormGroup> }>;

type EmploymentTypeScheduleFormGroup = FormGroup<{
  employmentType: FormControl<EmploymentType>;
  schedule: WorkingScheduleFormGroup;
}>;

export type WorkingScheduleSettingsFormGroup = FormGroup<{
  allEmploymentTypesSameSchedule: FormControl<boolean>;
  commonWorkingSchedule: WorkingScheduleFormGroup;
  workingSchedule: FormArray<EmploymentTypeScheduleFormGroup>;
}>;

const workingDays: WorkingDayName[] = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

function createWorkingDayForm(day: WorkingDaySchedule): WorkingDayFormGroup {
  const form = new FormGroup({
    day: new FormControl<WorkingDayName>(day.day, { nonNullable: true }),
    isWorkingDay: new FormControl(day.isWorkingDay, { nonNullable: true }),
    startTime: new FormControl(day.startTime, { nonNullable: true, validators: [Validators.required] }),
    endTime: new FormControl(day.endTime, { nonNullable: true, validators: [Validators.required] }),
    breakStartTime: new FormControl(day.breakStartTime, { nonNullable: true }),
    breakEndTime: new FormControl(day.breakEndTime, { nonNullable: true })
  });
  if (!day.isWorkingDay) setWorkingDayControlsEnabled(form, false);
  return form;
}

function createScheduleForm(schedule: WorkingSchedule): WorkingScheduleFormGroup {
  const scheduleByDay = new Map(schedule.days.map(day => [day.day, day]));
  return new FormGroup({
    days: new FormArray<WorkingDayFormGroup>(workingDays.map(day => createWorkingDayForm(scheduleByDay.get(day) ?? {
      day,
      isWorkingDay: false,
      startTime: '09:00',
      endTime: '18:00',
      breakStartTime: '',
      breakEndTime: ''
    })))
  });
}

function setWorkingDayControlsEnabled(day: WorkingDayFormGroup, enabled: boolean): void {
  [day.controls.startTime, day.controls.endTime, day.controls.breakStartTime, day.controls.breakEndTime]
    .forEach(control => enabled ? control.enable() : control.disable());
}

function setScheduleControlsEnabled(schedule: WorkingScheduleFormGroup, enabled: boolean): void {
  if (!enabled) {
    schedule.disable();
    return;
  }
  schedule.enable();
  schedule.controls.days.controls.forEach(day => {
    setWorkingDayControlsEnabled(day, day.controls.isWorkingDay.value);
  });
}

function schedulesMatch(first: WorkingSchedule, second: WorkingSchedule): boolean {
  return workingDays.every(dayName => {
    const firstDay = first.days.find(day => day.day === dayName);
    const secondDay = second.days.find(day => day.day === dayName);
    return !!firstDay && !!secondDay
      && firstDay.isWorkingDay === secondDay.isWorkingDay
      && firstDay.startTime === secondDay.startTime
      && firstDay.endTime === secondDay.endTime
      && firstDay.breakStartTime === secondDay.breakStartTime
      && firstDay.breakEndTime === secondDay.breakEndTime;
  });
}

function cloneSchedule(schedule: WorkingSchedule): WorkingSchedule {
  return { days: schedule.days.map(day => ({ ...day })) };
}

export function createWorkingScheduleSettingsForm(settings: WorkingScheduleSettings): WorkingScheduleSettingsFormGroup {
  const firstEmploymentType = employmentTypes[0].value;
  const firstSchedule = settings[firstEmploymentType];
  const allEmploymentTypesSameSchedule = employmentTypes.every(({ value }) => schedulesMatch(firstSchedule, settings[value]));
  const form = new FormGroup({
    allEmploymentTypesSameSchedule: new FormControl(allEmploymentTypesSameSchedule, { nonNullable: true }),
    commonWorkingSchedule: createScheduleForm(firstSchedule),
    workingSchedule: new FormArray<EmploymentTypeScheduleFormGroup>(employmentTypes.map(({ value }) => new FormGroup({
      employmentType: new FormControl<EmploymentType>(value, { nonNullable: true }),
      schedule: createScheduleForm(settings[value])
    })))
  });

  if (allEmploymentTypesSameSchedule) {
    form.controls.workingSchedule.disable({ emitEvent: false });
    setScheduleControlsEnabled(form.controls.commonWorkingSchedule, true);
  } else {
    form.controls.commonWorkingSchedule.disable({ emitEvent: false });
    form.controls.workingSchedule.controls.forEach(item => setScheduleControlsEnabled(item.controls.schedule, true));
  }
  return form;
}

@Component({
  selector: 'app-working-schedule',
  standalone: true,
  imports: [...MaterialImports, ReactiveFormsModule],
  providers: [...MaterialProviders, WorkScheduleSettingApiService],
  templateUrl: './working-schedule.component.html',
  styleUrl: './working-schedule.component.scss'
})
export class WorkingScheduleComponent implements OnInit {

  constructor(
    private toastService: ToastService,
    private apiService: WorkScheduleSettingApiService
  ) {}

  @Input() showHeader = true;
  @Input() showSubmitButton = true;
  form = createWorkingScheduleSettingsForm(WORKING_SCHEDULE);
  employmentTypes = employmentTypes;
  workingDays = workingDays;
  loading = true;
  submitting = false;

  ngOnInit(): void {
    this.apiService.getWorkingScheduleSetting().subscribe({
      next: response => {
        const responseData = response?.data;
        const settings = responseData?.workingScheduleSettings
          ?? responseData?.workingSchedule
          ?? responseData?.workingSchedules
          ?? responseData;
        const hasAllEmploymentTypeSchedules = settings && typeof settings === 'object'
          && employmentTypes.every(({ value }) => Array.isArray(settings[value]?.days));

        if (!hasAllEmploymentTypeSchedules) {
          this.toastService.show({
            title: 'Error',
            message: 'Working schedule settings were not found in the response.',
            icon: 'danger'
          });
          this.loading = false;
          return;
        }

        this.form = createWorkingScheduleSettingsForm(settings as WorkingScheduleSettings);
        this.loading = false;
      },
      error: error => {
        const errorResponse = error?.error;
        this.toastService.show({
          title: errorResponse?.code || 'Error',
          message: errorResponse?.message || 'Could not load working schedule settings.',
          icon: 'danger'
        });
        this.loading = false;
      }
    });
  }

  get employmentTypeScheduleControls() {
    return this.form.controls.workingSchedule.controls;
  }

  get commonScheduleDayControls() {
    return this.form.controls.commonWorkingSchedule.controls.days.controls;
  }

  

  employmentScheduleDayControls(scheduleIndex: number) {
    return this.employmentTypeScheduleControls[scheduleIndex].controls.schedule.controls.days.controls;
  }

  setAllEmploymentTypesSameSchedule(sameSchedule: boolean): void {
    const commonSchedule = this.form.controls.commonWorkingSchedule;
    const schedules = this.form.controls.workingSchedule;

    if (sameSchedule) {
      const firstSchedule = this.employmentTypeScheduleControls[0].controls.schedule;
      firstSchedule.controls.days.controls.forEach((day, index) => {
        commonSchedule.controls.days.controls[index].patchValue(day.getRawValue());
      });
      setScheduleControlsEnabled(commonSchedule, true);
      schedules.disable();
    } else {
      setScheduleControlsEnabled(commonSchedule, false);
      schedules.enable();
      this.employmentTypeScheduleControls.forEach(item => setScheduleControlsEnabled(item.controls.schedule, true));
    }

    this.form.controls.allEmploymentTypesSameSchedule.setValue(sameSchedule);
  }

  setWorkingDayEnabled(day: WorkingDayFormGroup, enabled: boolean): void {
    day.controls.isWorkingDay.setValue(enabled);
    setWorkingDayControlsEnabled(day, enabled);
  }

  onSubmit(form: FormGroup) {
    if (form.invalid) {
      form.markAllAsTouched();
      return;
    }

    const { allEmploymentTypesSameSchedule, commonWorkingSchedule, workingSchedule } = this.form.getRawValue();
    const data = Object.fromEntries(
      allEmploymentTypesSameSchedule
        ? employmentTypes.map(({ value }) => [value, cloneSchedule(commonWorkingSchedule)])
        : workingSchedule.map(({ employmentType, schedule }) => [employmentType, schedule])
    ) as Record<EmploymentType, WorkingSchedule>;

    this.submitting = true;
    this.apiService.updateWorkingScheduleSetting(data).subscribe({
      next: () => {
        this.form.markAsPristine();
        this.toastService.show({
          title: 'Success',
          message: 'Working schedule has been updated.',
          icon: 'success'
        });
        this.submitting = false;
      },
      error: error => {
        const errorResponse = error?.error;
        if (errorResponse?.errors?.length) {
          errorResponse.errors.forEach((item: { message?: string }) => {
            this.toastService.show({
              title: errorResponse.code || 'Error',
              message: item.message || 'Could not update working schedule.',
              icon: 'danger'
            });
          });
        } else {
          this.toastService.show({
            title: errorResponse?.code || 'Error',
            message: errorResponse?.message || 'Could not update working schedule.',
            icon: 'danger'
          });
        }
        this.submitting = false;
      }
    });
  }
}
