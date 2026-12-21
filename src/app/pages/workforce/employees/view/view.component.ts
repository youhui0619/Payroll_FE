import { CommonModule } from '@angular/common';
import { ChangeDetectorRef, Component, NgZone, AfterViewInit, OnInit, ViewChild } from '@angular/core';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { FullCalendarModule, CalendarOptions } from '@fullcalendar/angular';
import type { EventInput } from 'fullcalendar';
import dayGridPlugin from '@fullcalendar/angular/daygrid';
import interactionPlugin from '@fullcalendar/angular/interaction';
import themePlugin from "@fullcalendar/angular/themes/monarch";
import { attendanceRecords } from '../../../../data/attendance/attendance.data';
import { leavePolicies } from '../../../../data/leave/leave-policies.data';
import { LeaveApplication } from '../../../../models/leave/leave.model';
import type { ClaimStatus, ExpenseClaimRecord } from '../../../../models/claims/claim.model';
import type { LeavePolicy } from '../../../../models/leave/leave-policy.model';
import type { Employee, EmployeeOverview, OvertimeCalculationBasis } from '../../../../models/workforce/employee.model';
import type { WorkLocation } from '../../../../models/workforce/work-location.model';
import type { Overtime, OvertimeStatus, OvertimeType } from '../../../../models/overtime/overtime.model';
import { LeaveDetailDialogComponent } from '../../../../shared/dialog/leave-detail-dialog/leave-detail-dialog.component';
import { ClaimDetailDialogComponent } from '../../../../shared/dialog/claim-detail-dialog/claim-detail-dialog.component';
import { OvertimeDetailDialogComponent } from '../../../../shared/dialog/overtime-detail-dialog/overtime-detail-dialog.component';
import { EmployeesApiService } from '../../../../services/api/employees.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { AlertService } from '../../../../shared/components/alert/alert.service';
import { LeaveApplicationApiService } from '../../../../services/api/leave-applications.service';
import { OvertimeApiService } from '../../../../services/api/overtime.service';
import { RegionalPreferencesService } from '../../../../services/regional-preferences.service';
import { formatRegionalTime } from '../../../../shared/pipes/regional-format.pipes';

import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';

type EmployeeLocation = Pick<WorkLocation, 'id' | 'code' | 'name'> & Partial<Omit<WorkLocation, 'id' | 'code' | 'name'>>;
type EmployeeView = Omit<Employee, 'department' | 'position'>
  & Pick<EmployeeOverview, 'department' | 'position'>
  & { location: EmployeeLocation | null };
type EmployeeOvertime = Overtime & Pick<LeaveApplication, 'statusClass'>;

function dayAfter(dateString: string): string {
  const [year, month, day] = dateString.split('-').map(Number);
  return new Date(Date.UTC(year, month - 1, day + 1)).toISOString().slice(0, 10);
}

const leaveEventColors: Record<string, { background: string; text: string }> = {
  annual: { background: '#fef5e9', text: '#fbba03' },
  medical: { background: '#faeff3', text: '#fd4855' },
  emergency: { background: '#fef3c7', text: '#92400e' },
  unpaid: { background: '#efeaf9', text: '#6b32fe' }
};

@Component({
  selector: 'app-view',
  imports: [...MaterialImports, CommonModule, FullCalendarModule, RouterLink, LeaveDetailDialogComponent, ClaimDetailDialogComponent, OvertimeDetailDialogComponent],
  providers: [...MaterialProviders, EmployeesApiService, LeaveApplicationApiService, OvertimeApiService],
  templateUrl: './view.component.html',
  styleUrl: './view.component.scss'
})
export class ViewComponent implements OnInit {
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

 constructor(
    private router: Router,
    private route: ActivatedRoute,
    private apiService: EmployeesApiService,
    private leaveApiService: LeaveApplicationApiService,
    private overtimeApiService: OvertimeApiService,
    private toastService: ToastService,
    private alertService: AlertService,
    private cdr: ChangeDetectorRef,
    private ngZone: NgZone,
    private regionalPreferences: RegionalPreferencesService
  ) {}


  employee!: EmployeeView;
  employeeCalendar: any;
  attendance: any;
  attendanceSummary: any;
  params: any;
  id: any = '';
  year = new Date().getFullYear();
  month = new Date().getMonth();
  employeeLeaveBalances:any;
  leaveApplicationList = new MatTableDataSource<LeaveApplication>([]);
  overtimeList = new MatTableDataSource<Overtime>([]);
  claimRecordList = new MatTableDataSource<Overtime>([]);

  leavePolicies: LeavePolicy[] = leavePolicies.filter(policy => policy.active);
  claimRequests: ExpenseClaimRecord[] = [];
  overtimeHistory: Overtime[] = [];
  leaveRequests: LeaveApplication[] = [];
  attendanceEvents: EventInput[] = [];
  publicHolidayEvents: EventInput[] = [];
  selectedTabIndex = 0;
  selectedLeave: LeaveApplication | null = null;
  selectedOvertime: EmployeeOvertime | null = null;
  selectedClaim: ExpenseClaimRecord | null = null;

  ngOnInit() {
    this.params = {
      year: this.year,
      month: this.month + 1
      }
    this.route.paramMap.subscribe(params => {
      this.id = params.get('id');
      if (this.id) {
        this.getEmployee(this.id);
      } else {
        console.error("🚨 No ID found in route!");
      }
    });
  }

  getEmployee(id: any){
    console.log(id)
    this.apiService.getEmployee(id).subscribe({
      next: (response) => {
        this.employee = response.data;
        if(this.employee){
          this.getEmployeeAttendanceCalendar(id, this.params)
          this.getEmployeeLeaveBalances(id, this.year);
          this.getEmployeeLeaveApplications(id);
          this.getEmployeeOvertime(id);
        }
        console.log("employee:", this.employee);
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

  getEmployeeAttendanceCalendar(id: any, param: any){
    this.apiService.getEmployeeAttendanceCalendar(id, param).subscribe({
      next: (response) => {
        this.employeeCalendar = response.data;
        const calendarEmployee = response.data?.employees?.find((employee: any) => employee.employeeId === id);
        this.attendance = calendarEmployee?.days ?? [];
        this.attendanceSummary = calendarEmployee?.summary ?? null;
        this.attendanceEvents = this.toAttendanceEvents(this.attendance);
        this.calendarOptions = {
          ...this.calendarOptions,
          events: [...this.attendanceEvents, ...this.publicHolidayEvents]
        };
        this.cdr.markForCheck();
        console.log("getEmployeeAttendanceCalendar:", response.data);
        console.log("attendance:", this.attendance);
        console.log("attendanceSummary:", this.attendanceSummary);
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

  private toAttendanceEvents(days: any[]): EventInput[] {
    const events: EventInput[] = [];

    for (const day of days ?? []) {
      const date = day?.date;
      if (!date) continue;

      if (day.attendance) {
        const attendance = day.attendance;
        const clockIn = attendance.clockIn ? this.formatCalendarTime(attendance.clockIn) : null;
        const clockOut = attendance.clockOut ? this.formatCalendarTime(attendance.clockOut) : null;
        const timeRange = [clockIn, clockOut].filter(Boolean).join(' – ');
        events.push({
          id: `attendance-${attendance.id ?? date}`,
          title: timeRange ? `Attendance · ${timeRange}` : 'Attendance recorded',
          start: date,
          allDay: true,
          backgroundColor: '#e8f3ff',
          borderColor: '#e8f3ff',
          textColor: '#1769aa',
          extendedProps: {
            eventType: 'attendance',
            remark: attendance.remark,
            hoursWorkedMinutes: attendance.hoursWorkedMinutes,
            durationMinutes: attendance.durationMinutes
          }
        });
      }

      if (day.leave) {
        const leave = day.leave;
        const leaveType = `${leave.policyCode ?? ''} ${leave.policyName ?? ''}`.toLowerCase();
        const typeClass = leaveType.includes('medical') || leave.policyCode === 'ML'
          ? 'medical'
          : leaveType.includes('emergency') || leave.policyCode === 'EL'
            ? 'emergency'
            : leaveType.includes('unpaid') || leave.policyCode === 'UL'
              ? 'unpaid'
              : 'annual';
        const colors = leaveEventColors[typeClass];
        events.push({
          id: `${leave.id ?? date}`,
          title: `${leave.policyName ?? 'Leave'}`,
          start: date,
          allDay: true,
          classNames: [`leave-${typeClass}`, 'bg-light-secondary', 'text-secondary'],
          backgroundColor: 'var(--light-secondary)',
          borderColor: 'var(--light-secondary)',
          textColor: 'var(--secondary)',
          extendedProps: { eventType: 'leave', typeClass, ...leave }
        });
      }

      if (day.overtime) {
        const overtime = day.overtime;
        events.push({
          id: `${overtime.id ?? date}`,
          title: `Overtime · ${this.overtimeDuration(overtime.netMinutes ?? 0)}`,
          start: date,
          allDay: true,
          classNames: ['bg-light-warning', 'text-warning'],
          backgroundColor: 'var(--light-warning)',
          borderColor: 'var(--light-warning)',
          textColor: 'var(--warning)',
          extendedProps: { eventType: 'overtime', ...overtime }
        });
      }

      if (day.holiday) {
        const holiday = day.holiday;
        events.push({
          id: `holiday-${holiday.id ?? date}`,
          title: holiday.name ?? holiday.holidayName ?? 'Public Holiday',
          start: date,
          allDay: true,
          backgroundColor: '#e6f6f5',
          borderColor: '#e6f6f5',
          textColor: '#087f78',
          extendedProps: { eventType: 'public-holiday', holidayName: holiday.name ?? holiday.holidayName }
        });
      }
    }

    return events;
  }

  private formatCalendarTime(value: string): string {
    return formatRegionalTime(value, this.regionalPreferences) ?? '';
  }

  onCalendarDatesSet(dateInfo: { view: { currentStart: Date } }) {
    const displayedDate = dateInfo.view.currentStart;
    const year = displayedDate.getFullYear();
    const month = displayedDate.getMonth() + 1;

    if (this.params?.year === year && this.params?.month === month) return;

    this.year = year;
    this.month = month - 1;
    this.params = { year, month };

    if (this.id) {
     return this.getEmployeeAttendanceCalendar(this.id, this.params);
    }
  }

  getEmployeeLeaveBalances(id: any, year: any){
    console.log(id)
    this.apiService.getEmployeeLeaveBalances(id, year).subscribe({
      next: (response) => {
        this.employeeLeaveBalances = response.data;
        console.log("employeeLeaveBalances:", response.data);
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

  getEmployeeLeaveApplications(id: any){
    const params = {
      employeeId: id
    }
    this.leaveApiService.getAllLeaveApplications(params).subscribe({
      next: (response) => {
        const leaveApplications: LeaveApplication[] = response?.data ?? [];
        this.leaveApplicationList.data = leaveApplications.map((leave: LeaveApplication) => ({
          ...leave,
          statusClass: this.getStatusClass(leave.status)
        }));
        console.log("leaveApplicationList:", this.leaveApplicationList);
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

  getEmployeeOvertime(id: any){
    const params = {
      employeeId: id
    }
    this.overtimeApiService.getAllOvertime(params).subscribe({
      next: (response) => {
        const overtimes: Overtime[] = response?.data ?? [];
        this.overtimeList.data = overtimes.map((overtime: Overtime): Overtime => ({
          ...overtime,
          statusClass: this.getStatusClass(overtime.status)
        }));
        console.log("overtimeList:", this.overtimeList);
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


  initials(name: string | null | undefined) {
    return (name ?? '').split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  }






  selectedOvertimeRequest: Overtime | null = null;

  hasStatutoryEntitlement(code: string): boolean {
    return (this.employee?.statutoryEntitlementCodes ?? []).includes(code);
  }

  overtimeCalculationBasisLabel(basis: OvertimeCalculationBasis): string {
    const labels: Record<OvertimeCalculationBasis, string> = {
      HOURLY_RATE: 'Hourly rate',
      DAILY_RATE_CONVERTED: 'Daily rate converted to hourly',
      MONTHLY_SALARY_CONVERTED: 'Monthly salary converted to hourly'
    };
    return labels[basis];
  }

  get isWideTab(): boolean {
    return this.selectedTabIndex >= 3 && (this.selectedTabIndex <= 5 || (this.employee?.includeOvertime === true && this.selectedTabIndex === 6));
  }

  goBack() {
    return this.router.navigate(['/workforce/employees/list']);
  }

  claimCount(status: ClaimStatus): number {
    return this.claimRequests.filter(claim => claim.status === status).length;
  }

  overtimeCount(status: OvertimeStatus): number {
    return this.overtimeHistory.filter(request => request.status === status).length;
  }

  get overtimeNetMinutes(): number {
    return this.overtimeHistory.reduce((total, request) => total + request.netMinutes, 0);
  }

  overtimeTypeLabel(type: OvertimeType): string {
    const labels: Record<OvertimeType, string> = {
      NORMAL_WORKING_DAY: 'Normal Working Day',
      REST_DAY: 'Rest Day',
      PUBLIC_HOLIDAY: 'Public Holiday'
    };
    return labels[type];
  }

  overtimeDuration(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) return `${hours}h ${minutes}m`;
    if (hours) return `${hours}h`;
    return `${minutes}m`;
  }

  overtimeStatusClass(status: OvertimeStatus): string {
    switch (status) {
      case 'PENDING': return 'bg-light-warning text-warning';
      case 'APPROVED': return 'bg-light-primary text-primary';
      case 'REJECTED': return 'bg-light-danger text-danger';
      case 'CANCELLED': return 'bg-light-disabled text-dark';
      case 'PAID': return 'bg-light-success text-success';
    }
  }

  openOvertimeDetails(request: Overtime) {
    this.selectedOvertimeRequest = request;
  }


  claimTypeLabel(type: string): string {
    return ""
    // return getClaimTypeLabel(type);
  }

  claimStatusClass(status: ClaimStatus): string {
    switch (status) {
      case 'PENDING': return 'bg-light-warning text-warning';
      case 'APPROVED': return 'bg-light-primary text-primary';
      case 'REJECTED': return 'bg-light-danger text-danger';
      case 'PAID': return 'bg-light-success text-success';
    }
  }

  openClaimDetails(claim: ExpenseClaimRecord): void {
    this.selectedClaim = claim;
  }

  decideClaim(decision: { status: Extract<ClaimStatus, 'APPROVED' | 'REJECTED'>; comment: string }): void {
    const claim = this.selectedClaim;
    if (!claim) return;

    const today = new Date();
    claim.status = decision.status;
    claim.approval = {
      approver: 'Sarah Lim',
      approvedDate: [today.getFullYear(), String(today.getMonth() + 1).padStart(2, '0'), String(today.getDate()).padStart(2, '0')].join('-'),
      comments: decision.comment || 'Rejected during claim review.'
    };
    this.selectedClaim = null;
  }

  calendarOptions: CalendarOptions = {
    plugins: [dayGridPlugin, interactionPlugin, themePlugin],
    initialView: 'dayGridMonth',
    headerToolbar: {
      left: 'prev,next today',
      center: 'title',
      right: 'dayGridMonth',
    },
    eventColor: '#087F78',
    fixedWeekCount: false,
    height: 'auto',
    contentHeight: 'auto',
    datesSet: (dateInfo) => this.ngZone.run(() => this.onCalendarDatesSet(dateInfo)),
    events: [...this.attendanceEvents, ...this.publicHolidayEvents],
    eventClick: (info) => this.openCalendarEventDetails(info.event.extendedProps, info.event.startStr),
    eventDidMount: (info) => {
      if (info.event.extendedProps['eventType'] === 'public-holiday') {
        info.el.title = info.event.extendedProps['holidayName'];
        info.el.style.setProperty('--fc-event-bg-color', 'var(--light-info)', 'important');
        info.el.style.setProperty('--fc-event-border-color', 'var(--light-info)', 'important');
        info.el.style.setProperty('--fc-event-text-color', 'var(--info)', 'important');
        info.el.style.setProperty('background-color', 'var(--light-info)', 'important');
        info.el.style.setProperty('border-color', 'var(--light-info)', 'important');
        info.el.style.setProperty('color', 'var(--info)', 'important');
        info.el.querySelectorAll<HTMLElement>('*').forEach(element => {
          element.style.setProperty('color', 'var(--info)', 'important');
        });
        return;
      }
      if (info.event.extendedProps['eventType'] === 'overtime') {
        info.el.classList.add('bg-light-warning', 'text-warning');
        info.el.style.setProperty('--fc-event-bg-color', 'var(--light-warning)', 'important');
        info.el.style.setProperty('--fc-event-border-color', 'var(--light-warning)', 'important');
        info.el.style.setProperty('--fc-event-text-color', 'var(--warning)', 'important');
        info.el.style.setProperty('background-color', 'var(--light-warning)', 'important');
        info.el.style.setProperty('border-color', 'var(--light-warning)', 'important');
        info.el.style.setProperty('color', 'var(--warning)', 'important');
        info.el.querySelectorAll<HTMLElement>('*').forEach(element => {
          element.style.setProperty('color', 'var(--warning)', 'important');
        });
        return;
      }
      if (info.event.extendedProps['eventType'] === 'leave') {
        info.el.classList.add('bg-light-secondary', 'text-secondary');
        info.el.style.setProperty('--fc-event-bg-color', 'var(--light-secondary)', 'important');
        info.el.style.setProperty('--fc-event-border-color', 'var(--light-secondary)', 'important');
        info.el.style.setProperty('--fc-event-text-color', 'var(--secondary)', 'important');
        info.el.style.setProperty('background-color', 'var(--light-secondary)', 'important');
        info.el.style.setProperty('border-color', 'var(--light-secondary)', 'important');
        info.el.style.setProperty('color', 'var(--secondary)', 'important');
        info.el.querySelectorAll<HTMLElement>('*').forEach(element => {
          element.style.setProperty('color', 'var(--secondary)', 'important');
        });
        return;
      }
      if (info.event.extendedProps['eventType'] === 'attendance') {
        return;
      }
      const colors = leaveEventColors[info.event.extendedProps['typeClass']] ?? leaveEventColors['annual'];
      info.el.style.setProperty('--fc-event-bg-color', colors.background, 'important');
      info.el.style.setProperty('--fc-event-border-color', colors.background, 'important');
      info.el.style.setProperty('--fc-event-text-color', colors.text, 'important');
      info.el.style.setProperty('background-color', colors.background, 'important');
      info.el.style.setProperty('border-color', colors.background, 'important');
      info.el.style.setProperty('color', colors.text, 'important');
      info.el.querySelectorAll<HTMLElement>('*').forEach(element => {
        element.style.setProperty('color', colors.text, 'important');
      });
    },
  };

  openLeaveDetails(recordCode: string): void {
    const record = attendanceRecords.find(item =>
      item.employeeId === this.employee.employeeNo && `${item.code}-${item.startDate}` === recordCode && item.status === 'Approved'
    );
    if (!record) return;

    const start = new Date(`${record.startDate}T00:00:00`);
    const end = new Date(`${record.endDate}T00:00:00`);
    const durationDays = Math.round((end.getTime() - start.getTime()) / 86400000) + 1;
    const date = record.startDate === record.endDate
      ? record.startDate
      : `${record.startDate} - ${record.endDate}`;

    this.selectedLeave = {
      employeeId: this.employee.employeeNo,
      employee: {
        id: this.employee.id,
        employeeId: this.employee.employeeNo,
        employeeNo: this.employee.employeeNo,
        name: this.employee.name,
        employmentType: this.employee.employmentType,
        employmentStatus: this.employee.employmentStatus,
        department: this.employee.department,
        position: this.employee.position
      },
      leaveType: record.leaveType,
      reference: record.code,
      dateRange: date,
      daysTaken: `${durationDays} ${durationDays === 1 ? 'day' : 'days'}`,
      startDate: record.startDate,
      endDate: record.endDate,
      days: durationDays,
      status: record.status,
      statusClass: 'bg-light-primary text-primary',
      iconClass: '',
      reason: record.reason,
      approval: record.approval
    };
  }

  private openCalendarEventDetails(event: Record<string, any>, date: string): void {
    if (event['eventType'] === 'leave') {
      this.openLeaveDetailDialog(event['id']);
      return;
    }

    if (event['eventType'] === 'overtime') {
      this.openOvertimeDetailDialog(event['id']);
    }
  }

  openLeaveDetailDialog(id: string | undefined): void {
    if (!id) return;

    this.leaveApiService.getLeaveApplication(id).subscribe({
      next: (response) => {
        console.log("response", response)
        this.selectedLeave = {
          ...response.data,
          statusClass: response.data.statusClass || this.getStatusClass(response.data.status),
        };
        console.log("this.selectedLeave", this.selectedLeave)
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

  openOvertimeDetailDialog(id: string | undefined) {
    if (!id) return;
    this.overtimeApiService.getOvertime(id).subscribe({
      next: response => {
        const request = response?.data as Overtime;
        this.selectedOvertime = {
          ...request,
          statusClass: this.getStatusClass(request.status)
        };
      console.log("selectedOvertime", this.selectedOvertime)
      },
      error: error => this.toastService.show({
        title: error?.error?.code || 'Error',
        message: error?.error?.message || 'Unable to load overtime request details.',
        icon: 'danger'
      })
    });
  }

  private getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      PAID: 'bg-light-success text-success',
      CANCELLED: 'bg-light-disabled text-dark',
    };

    return classes[status?.toUpperCase()] ?? 'bg-light-disabled text-dark';
  }

  formatDuration(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) return `${hours}h ${minutes}m`;
    if (hours) return `${hours}h`;
    return `${minutes}m`;
  }

}
