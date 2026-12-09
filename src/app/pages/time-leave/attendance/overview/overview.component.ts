import { CommonModule } from '@angular/common';
import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, OnInit, ViewChild } from '@angular/core';
import { FormsModule, ReactiveFormsModule } from '@angular/forms';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { RouterLink } from '@angular/router';
import { CalendarDay, LeaveApplication, LeaveRecord } from '../../../../models/leave/leave.model';
import type { Employee } from '../../../../models/workforce/employee.model';
import { employees as employeeDirectory } from '../../../../data/workforce/employees.data';
import { overtimeRequests } from '../../../../data/overtime/overtime-requests.data';
import { attendanceRecords } from '../../../../data/attendance/attendance.data';
import { dailyAttendanceRecords } from '../../../../data/attendance/daily-attendance.data';
import { LeaveDetailDialogComponent } from '../../../../shared/dialog/leave-detail-dialog/leave-detail-dialog.component';
import { OvertimeDetailDialogComponent } from '../../../../shared/dialog/overtime-detail-dialog/overtime-detail-dialog.component';
import type { Overtime } from '../../../../models/overtime/overtime.model';
import { AttendanceMonthDetailDialogComponent, type DailyAttendanceRow } from '../../../../shared/dialog/attendance-month-detail-dialog/attendance-month-detail-dialog.component';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { LeaveApplicationApiService } from '../../../../services/api/leave-applications.service';
import { AttendanceApiService } from '../../../../services/api/attendance.service';
import { ToastService } from '../../../../shared/components/toast/toast.service';

@Component({
  selector: 'app-overview',
  imports: [...MaterialImports, CommonModule, FormsModule, ReactiveFormsModule, RouterLink, LeaveDetailDialogComponent, OvertimeDetailDialogComponent, AttendanceMonthDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, AttendanceApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements AfterViewInit, OnInit {
  loading = true;
  selectedLeave: LeaveApplication | null = null;
  selectedOvertime: Overtime | null = null;
  selectedDailyRecordsEmployee: Employee | null = null;
  @ViewChild('calendarScroller') private calendarScroller?: ElementRef<HTMLDivElement>;

  constructor(
    private changeDetector: ChangeDetectorRef,
    private apiService: AttendanceApiService,
    private toastService: ToastService,
  ) {
    this.generateCalendar();
  }

  ngAfterViewInit() {
    requestAnimationFrame(() => this.scrollToTodayColumn());
  }
  currentDate = new Date();

  days: CalendarDay[] = [];
  monthLabel = '';

  attendanceList: any;
  attendanceCalendarEmployeeList: any;
  attendanceCalendar: any;
  filter: any = {};
  meta: any = {};


  ngOnInit() {
    this.resetFilter();
  }


  resetFilter(){
    this.filter = {
      year: new Date().getFullYear(),
      month: new Date().getMonth() + 1,
      departmentId: "",
    };
    this.getAttendanceCalendar()
  }


  getAttendanceCalendar(scrollToFirstDay = false){
    this.loading = true;
    this.apiService.getAllAttendanceCalendar(this.filter).subscribe({
      next: (response) => {
        console.log("response", response)
        this.attendanceCalendarEmployeeList = response.data?.employees ?? [];
        this.attendanceCalendar = response.data ?? {};
        this.loading = false;
        requestAnimationFrame(() => scrollToFirstDay
          ? this.scrollToFirstDayColumn()
          : this.scrollToTodayColumn());
        console.log("attendanceCalendarEmployeeList", this.attendanceCalendarEmployeeList)
        console.log("attendanceCalendar", this.attendanceCalendar)
      },
      error: (error) => {
        this.toastService.show({
          title: error.error.code,
          message: error.error.message,
          icon: 'danger'
        });
        this.loading = false;
      },
    });
  }

  changeMonth(offset: number) {
    this.currentDate = new Date(
      this.currentDate.getFullYear(),
      this.currentDate.getMonth() + offset,
      1
    );

    this.generateCalendar();
    this.refreshAttendanceCalendar(true);
    this.changeDetector.detectChanges();
  }

  setMonth(month: number) {
    this.currentDate = new Date(
      this.currentDate.getFullYear(),
      month - 1,
      1
    );
    this.generateCalendar();
    this.refreshAttendanceCalendar(true);
    this.changeDetector.detectChanges();
  }

  setYear(year: number) {
    this.currentDate = new Date(
      year,
      this.currentDate.getMonth(),
      1
    );
    this.generateCalendar();
    this.refreshAttendanceCalendar(true);
    this.changeDetector.detectChanges();
  }

  goToToday() {
    this.currentDate = new Date();
    this.generateCalendar();
    this.refreshAttendanceCalendar(false);
    this.changeDetector.detectChanges();
    requestAnimationFrame(() => this.scrollToTodayColumn());
  }

  private refreshAttendanceCalendar(scrollToFirstDay = true) {
    this.filter = {
      ...this.filter,
      year: this.currentDate.getFullYear(),
      month: this.currentDate.getMonth() + 1,
    };
    this.getAttendanceCalendar(scrollToFirstDay);
  }






  employees: Employee[] = employeeDirectory;
  selectedDepartments: string[] = [];

  leaveRecords: LeaveRecord[] = attendanceRecords;
  overtimeRecords = overtimeRequests;

  get todayDateKey(): string {
    const today = new Date();
    return [
      today.getFullYear(),
      String(today.getMonth() + 1).padStart(2, '0'),
      String(today.getDate()).padStart(2, '0')
    ].join('-');
  }

  isFutureDate(dateKey: string): boolean {
    return dateKey > this.todayDateKey;
  }

  // get departments(): string[] {
  //   return [...new Set((this.attendanceCalendarEmployeeList ?? [])
  //     .map((employee: any) => employee.department?.name ?? employee.department)
  //     .filter(Boolean))]
  //     .sort((first, second) => first.localeCompare(second));
  // }

  get filteredAttendanceCalendarEmployees() {
    if (this.selectedDepartments.length === 0) return this.attendanceCalendarEmployeeList ?? [];
    return (this.attendanceCalendarEmployeeList ?? []).filter((employee: any) =>
      this.selectedDepartments.includes(employee.department?.name ?? employee.department)
    );
  }

  get filteredEmployees(): Employee[] {
    if (this.selectedDepartments.length === 0) return this.employees;
    return this.employees.filter(employee => this.selectedDepartments.includes(employee.department));
  }

  get selectedEmployeeDailyRows(): DailyAttendanceRow[] {
    const employee = this.selectedDailyRecordsEmployee;
    if (!employee) return [];

    return this.days
      .filter(day => day.dateKey <= this.todayDateKey)
      .map(day => {
      const leave = this.getLeave(employee.employeeNo, day.dateKey);
      const overtime = this.getOvertimeRequest(employee.employeeNo, day.dateKey);
      const attendance = dailyAttendanceRecords.find(record =>
        record.employeeId === employee.employeeNo && record.date === day.dateKey
      );
      const [year, month, date] = day.dateKey.split('-');

      return {
        dateKey: day.dateKey,
        date: `${date}/${month}/${year}`,
        day: day.dayName,
        clockIn: attendance?.clockIn ?? '—',
        clockOut: attendance?.clockOut ?? '—',
        duration: attendance ? this.durationLabel(attendance.durationMinutes) : '—',
        hoursOfWork: attendance ? this.durationLabel(attendance.hoursWorkedMinutes) : '—',
        overtime: attendance?.overtimeMinutes
          ? this.durationLabel(attendance.overtimeMinutes)
          : overtime ? this.durationLabel(overtime.netMinutes) : '—',
        remark: attendance?.remark ?? leave?.leaveType ?? '—'
      };
    });
  }

  openMonthlyRecords(employee: Employee) {
    this.selectedDailyRecordsEmployee = employee;
  }

  closeMonthlyRecords() {
    this.selectedDailyRecordsEmployee = null;
  }

  private durationLabel(totalMinutes: number): string {
    const hours = Math.floor(totalMinutes / 60);
    const minutes = totalMinutes % 60;
    if (hours && minutes) return `${hours}h ${minutes}m`;
    if (hours) return `${hours}h`;
    return `${minutes}m`;
  }

  get medicalLeaveCount(): number {
    return this.countEmployeesOnLeave('Medical Leave');
  }

  get annualLeaveCount(): number {
    return this.countEmployeesOnLeave('Annual Leave');
  }

  get unpaidLeaveCount(): number {
    return this.countEmployeesOnLeave('Unpaid Leave');
  }

  get presentTodayCount(): number {
    return this.filteredEmployees.filter(employee => {
      const hasApprovedLeave = this.hasApprovedLeave(employee.employeeNo, this.todayDateKey);
      // const isPublicHoliday = !!this.getPublicHoliday(employee, this.todayDateKey);
      return !hasApprovedLeave
      // && !isPublicHoliday;
    }).length;
  }

  private countEmployeesOnLeave(leaveType: string): number {
    return new Set(
      this.leaveRecords
        .filter(leave =>
          leave.leaveType === leaveType &&
          leave.status === 'Approved' &&
          this.filteredEmployees.some(employee => employee.employeeNo === leave.employeeId) &&
          leave.startDate <= this.todayDateKey &&
          leave.endDate >= this.todayDateKey
        )
        .map(leave => leave.employeeId)
    ).size;
  }

  private hasApprovedLeave(employeeId: string, dateKey: string): boolean {
    return this.leaveRecords.some(leave =>
      leave.employeeId === employeeId &&
      leave.status === 'Approved' &&
      leave.startDate <= dateKey &&
      leave.endDate >= dateKey
    );
  }

  months = [
    { value: 1, label: 'January' },
    { value: 2, label: 'February' },
    { value: 3, label: 'March' },
    { value: 4, label: 'April' },
    { value: 5, label: 'May' },
    { value: 6, label: 'June' },
    { value: 7, label: 'July' },
    { value: 8, label: 'August' },
    { value: 9, label: 'September' },
    { value: 10, label: 'October' },
    { value: 11, label: 'November' },
    { value: 12, label: 'December' }
  ];
  years = Array.from({ length: 5 }, (_, index) => new Date().getFullYear() - index);



  generateCalendar() {
    const year = this.currentDate.getFullYear();
    const month = this.currentDate.getMonth();

    this.monthLabel = new Date(year, month, 1)
      .toLocaleDateString('en-MY', {
        month: 'long',
        year: 'numeric'
      });

    const totalDays = new Date(year, month + 1, 0).getDate();
    const today = new Date();

    this.days = Array.from({ length: totalDays }, (_, index) => {
      const date = new Date(year, month, index + 1);
      const dateKey = [
        year,
        String(month + 1).padStart(2, '0'),
        String(index + 1).padStart(2, '0')
      ].join('-');

      return {
        date: index + 1,
        dateKey,
        dayName: date.toLocaleDateString('en-MY', {
          weekday: 'short'
        }),
        isWeekend: date.getDay() === 0 || date.getDay() === 6,
        isToday:
          date.getFullYear() === today.getFullYear() &&
          date.getMonth() === today.getMonth() &&
          date.getDate() === today.getDate()
      };
    });
  }

  getLeave(
    employeeId: string,
    dateKey: string
  ): LeaveRecord | undefined {
    return this.leaveRecords.find(leave =>
      leave.employeeId === employeeId &&
      leave.startDate <= dateKey &&
      leave.endDate >= dateKey &&
      leave.status === 'Approved'
    );
  }

  getEmployeeCalendarDay(employee: any, dateKey: string) {
    return employee.days?.find((entry: any) => entry.date === dateKey);
  }

  getOvertimeRequest(employeeId: string, dateKey: string) {
    return this.overtimeRecords.find(request =>
      request.employeeId === employeeId &&
      request.overtimeDate === dateKey &&
      request.status === 'Approved'
    );
  }

  attendanceBadgeClass(employee: Employee, day: CalendarDay): string {
    const calendarDay = this.getEmployeeCalendarDay(employee, day.dateKey);
    if (calendarDay) {
      const hasAnyRecord = !!(
        calendarDay.attendance || calendarDay.leave || calendarDay.overtime || calendarDay.holiday
      );
      if (!hasAnyRecord) return this.isFutureDate(day.dateKey) ? 'no-record future' : 'no-record';

      if (calendarDay.leave) {
        const leaveName = String(calendarDay.leave.policyName ?? '').toLowerCase();
        if (leaveName.includes('medical') || leaveName.includes('sick')) return 'medical';
        if (leaveName.includes('unpaid')) return 'unpaid';
        if (leaveName.includes('emergency')) return 'emergency';
        return 'annual';
      }
      if (calendarDay.overtime) return 'overtime';
      if (calendarDay.attendance) return 'attendance-only';
      if (calendarDay.holiday) return 'public-holiday';
      return 'no-record';
    }

    const leave = this.getLeave(employee.employeeNo, day.dateKey);
    const overtime = this.getOvertimeRequest(employee.employeeNo, day.dateKey);
    if (leave) return leave.typeClass;
    if (overtime) return 'overtime';
    return this.isFutureDate(day.dateKey) ? 'no-record future' : 'no-record';
  }

  attendanceBadgeLabel(employee: Employee, day: CalendarDay): string {
    const calendarDay = this.getEmployeeCalendarDay(employee, day.dateKey);
    if (calendarDay) {
      if (calendarDay.leave) return calendarDay.leave.policyCode ?? 'LV';
      if (calendarDay.overtime) return 'OT';
      if (calendarDay.attendance) return '';
      if (calendarDay.holiday) return 'PH';
      return '';
    }

    const leave = this.getLeave(employee.employeeNo, day.dateKey);
    if (leave) return leave.code;
    if (this.getOvertimeRequest(employee.employeeNo, day.dateKey)) return 'OT';
    // if (this.getPublicHoliday(employee, day.dateKey)) return 'PH';
    return '';
  }

  attendanceBadgeTitle(employee: Employee, day: CalendarDay) {
    const calendarDay = this.getEmployeeCalendarDay(employee, day.dateKey);
    if (calendarDay) {
      if (calendarDay.leave) {
        return `${calendarDay.leave.policyName} · ${calendarDay.leave.status}`;
      }
      if (calendarDay.overtime) {
        return `Overtime · ${calendarDay.overtime.status} · ${calendarDay.overtime.netMinutes} minutes`;
      }
      if (calendarDay.attendance) {
        const clockIn = calendarDay.attendance.clockIn
          ? new Date(calendarDay.attendance.clockIn).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
          : '—';
        const clockOut = calendarDay.attendance.clockOut
          ? new Date(calendarDay.attendance.clockOut).toLocaleTimeString('en-MY', { hour: '2-digit', minute: '2-digit', hour12: false })
          : '—';
        const remark = calendarDay.attendance.remark ? ` · ${calendarDay.attendance.remark}` : '';
        return `Present · ${clockIn}–${clockOut}${remark}`;
      }
      if (calendarDay.holiday) return calendarDay.holiday.name;
      return 'No attendance record';
    }

    const leave = this.getLeave(employee.employeeNo, day.dateKey);
    if (leave) return leave.leaveType;
    const overtime = this.getOvertimeRequest(employee.employeeNo, day.dateKey);
    if (overtime) return `Overtime · ${overtime.status}`;
    return;
    // return this.getPublicHoliday(employee, day.dateKey)?.name ?? 'Attendance actions';
  }

  hasAttendanceRecord(employee: Employee, day: CalendarDay): boolean {
    const calendarDay = this.getEmployeeCalendarDay(employee, day.dateKey);
    if (calendarDay) {
      return !!(calendarDay.attendance || calendarDay.leave || calendarDay.overtime || calendarDay.holiday);
    }

    return !!this.getLeave(employee.employeeNo, day.dateKey)
      || !!this.getOvertimeRequest(employee.employeeNo, day.dateKey)
      // || !!this.getPublicHoliday(employee, day.dateKey);
  }

  onAttendanceBadgeClick(employee: Employee, day: CalendarDay) {
    const calendarDay = this.getEmployeeCalendarDay(employee, day.dateKey);
    if (calendarDay && (calendarDay.attendance || calendarDay.leave || calendarDay.overtime || calendarDay.holiday)) return;

    const leave = this.getLeave(employee.employeeNo, day.dateKey);
    if (leave) {
      this.openLeaveDetails(employee, day, leave);
      return;
    }

    const overtime = this.getOvertimeRequest(employee.employeeNo, day.dateKey);
    if (overtime) this.openOvertimeDetails(overtime);
  }

  openOvertimeDetails(request: Overtime) {
    this.selectedOvertime = request;
  }

  getInitials(name: string): string {
    return name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map(part => part.charAt(0).toUpperCase())
      .join('');
  }

  openLeaveDetails(employee: Employee, day: CalendarDay, leave: LeaveRecord) {
    const durationDays = Math.round(
      (new Date(`${leave.endDate}T00:00:00`).getTime() - new Date(`${leave.startDate}T00:00:00`).getTime()) / 86_400_000
    ) + 1;

    this.selectedLeave = {
      employeeId: employee.employeeNo,
      employee: {
        id: employee.id,
        employeeId: employee.employeeNo,
        employeeNo: employee.employeeNo,
        name: employee.name,
        employmentType: employee.employmentType,
        employmentStatus: employee.employmentStatus,
        department: { id: '', code: '', name: employee.department },
        position: { id: '', code: '', title: employee.position }
      },
      leaveType: leave.leaveType,
      reference: leave.code,
      dateRange: leave.startDate === leave.endDate ? leave.startDate : `${leave.startDate} ~ ${leave.endDate}`,
      daysTaken: `${durationDays} calendar day${durationDays === 1 ? '' : 's'}`,
      startDate: leave.startDate,
      endDate: leave.endDate,
      days: durationDays,
      status: leave.status,
      statusClass: 'bg-light-primary text-primary',
      iconClass: '',
      reason: leave.reason,
      approval: leave.approval
    };
  }


  private scrollToTodayColumn() {
    this.scrollToColumn('[data-today-column]');
  }

  private scrollToFirstDayColumn() {
    this.scrollToColumn('[data-first-day-column]');
  }

  private scrollToColumn(selector: string) {
    const wrapper = this.calendarScroller?.nativeElement;
    const column = wrapper?.querySelector<HTMLElement>(selector);
    if (!wrapper || !column) return;

    const wrapperRect = wrapper.getBoundingClientRect();
    const columnRect = column.getBoundingClientRect();
    const stickyColumn = wrapper.querySelector<HTMLElement>('.sticky-col-employee');
    const stickyWidth = stickyColumn
      ? stickyColumn.getBoundingClientRect().right - wrapperRect.left
      : 240;
    const columnContentLeft = columnRect.left - wrapperRect.left + wrapper.scrollLeft;
    const targetScrollLeft = columnContentLeft - stickyWidth;
    const maxScrollLeft = wrapper.scrollWidth - wrapper.clientWidth;

    wrapper.scrollTo({
      left: Math.max(0, Math.min(targetScrollLeft, maxScrollLeft)),
      behavior: 'smooth'
    });
  }

  initials(name: string): string {
    return name.split(/\s+/).filter(Boolean).slice(0, 2).map(part => part[0]).join('').toUpperCase();
  }
}
