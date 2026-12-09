import { OnInit, Component, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { SkeletonLoaderComponent } from '../../../../shared/components/skeleton-loader/skeleton-loader.component';
import { RouterLink } from '@angular/router';
import { commissionPayrollRecords } from '../../../../data/commission/commission-payroll-records.data';
import type { CommissionPayrollRecord } from '../../../../models/commission/commission-payroll-record.model';
import { MaterialImports, MaterialProviders } from '../../../../shared/material-imports';
import { CommissionDetailDialogComponent } from '../../../../shared/dialog/commission-detail-dialog/commission-detail-dialog.component';
import { CommissionApiService } from '../../../../services/api/commission.service';
import { MatPaginator } from '@angular/material/paginator';
import { MatSort } from '@angular/material/sort';
import { MatTableDataSource } from '@angular/material/table';
import { ToastService } from '../../../../shared/components/toast/toast.service';
import { LeaveApplication } from '../../../../models/leave/leave.model';
import { inject } from '@angular/core';
import { RegionalPreferencesService } from '../../../../services/regional-preferences.service';
import { formatRegionalCurrency } from '../../../../shared/pipes/regional-format.pipes';

@Component({
  selector: 'app-overview',
  standalone: true,
  imports: [...MaterialImports, CommonModule, RouterLink, CommissionDetailDialogComponent, SkeletonLoaderComponent],
  providers: [...MaterialProviders, CommissionApiService],
  templateUrl: './overview.component.html',
  styleUrl: './overview.component.scss'
})
export class OverviewComponent implements OnInit {
  private readonly regionalPreferences = inject(RegionalPreferencesService);
  
  @ViewChild(MatPaginator) paginator!: MatPaginator;
  @ViewChild(MatSort) sort!: MatSort;

  constructor(
    private apiService: CommissionApiService,
    private toastService: ToastService
  ) {}
  
  loading = true;
  commissionList = new MatTableDataSource<CommissionPayrollRecord>([]);
  selectedCommission: CommissionPayrollRecord | null = null;
  filter: any = {};
  meta: any = {};

  ngOnInit() {
    this.resetFilter();
  }

  ngAfterViewInit() {
    this.paginator.page.subscribe(() => {
      this.meta.pageSize = this.paginator.pageSize;
      this.meta.page = this.paginator.pageIndex + 1; 
      console.log(this.meta, this.meta)
      this.getCommissionRecords();
    });
  }

  resetFilter(){
    this.filter = {
      search: "",
      status: null,
      employeeId: null,
      planCode: null,
      from: null,
      to: null
    };
    this.getCommissionRecords();
  }

  getCommissionRecords(){
    this.loading = true;
    this.apiService.getAllCommissionRecords(this.filter).subscribe({
      next: (response) => {
        console.log("response", response)
        this.commissionList.data = (response.data ?? []).map((commission: CommissionPayrollRecord) => ({
          ...commission,
           statusClass: commission.statusClass || this.getStatusClass(commission.status),
        }));
        this.meta.total = response.meta.total
        this.loading = false;
        console.log("commissionList", this.commissionList)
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

  onSortChange(event: { active: string; direction: string }) {
    this.meta.sortBy = event.active;
    this.meta.sortDir = event.direction.toUpperCase() || 'ASC';
    console.log("this.meta sort", this.meta)
    this.getLeaveApplications();
  }
  getLeaveApplications() {
    throw new Error('Method not implemented.');
  }
  
  
  applyFilter(field: 'search' | 'type' | 'state', value: string) {
    this.filter[field] = value;
    this.getLeaveApplications();
  }

  closeDetails(): void {
    this.selectedCommission = null;
  }

  private getStatusClass(status: string): string {
    const classes: Record<string, string> = {
      PENDING: 'bg-light-info text-info',
      APPROVED: 'bg-light-primary text-primary',
      REJECTED: 'bg-light-danger text-danger',
      CANCELLED: 'bg-light-disabled text-dark',
    };

    return classes[status?.toUpperCase()] ?? 'bg-light-disabled text-dark';
  }









  calculationSummary(record: CommissionPayrollRecord): string {
    if (record.calculationBasis !== null && record.rate !== null) {
      return `${formatRegionalCurrency(record.calculationBasis, this.regionalPreferences)} × ${record.rate}%`;
    }
    return record.calculationMethod === 'FIXED_PER_TRANSACTION'
      ? `${formatRegionalCurrency(record.amount, this.regionalPreferences)} per transaction`
      : formatRegionalCurrency(record.amount, this.regionalPreferences);
  }

  payoutTimingLabel(timing: CommissionPayrollRecord['payoutTiming']): string {
    const labels: Record<CommissionPayrollRecord['payoutTiming'], string> = {
      CURRENT_PAYROLL: 'Current payroll cycle',
      NEXT_PAYROLL: 'Next payroll cycle',
      SEPARATE_PAYOUT: 'Separate payout'
    };
    return labels[timing];
  }

  statusLabel(status: CommissionPayrollRecord['status']): string {
    const labels: Record<CommissionPayrollRecord['status'], string> = {
      PENDING_APPROVAL: 'Pending approval',
      READY_FOR_PAYROLL: 'Ready for payroll',
      PAID: 'Paid'
    };
    return labels[status];
  }

  statusClass(status: CommissionPayrollRecord['status']): string {
    const classes: Record<CommissionPayrollRecord['status'], string> = {
      PENDING_APPROVAL: 'chip bg-light-warning text-warning',
      READY_FOR_PAYROLL: 'chip bg-light-primary text-primary',
      PAID: 'chip bg-light-success text-success'
    };
    return classes[status];
  }


  openCommisionDetailDialog(id: string | undefined) {
    if (!id) return;

    this.apiService.getCommissionRecord(id).subscribe({
      next: (response) => {
        console.log("response", response)
        this.selectedCommission = {
          ...response.data,
          statusClass: response.data.statusClass || this.getStatusClass(response.data.status),
        };
        console.log("this.selectedCommission", this.selectedCommission)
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
}
