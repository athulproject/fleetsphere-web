import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { StatusToastService } from '../../commonComponents/status-toastify/status-toastify.service';
import { BreadcrumbComponent, BreadcrumbItem } from '../../commonComponents/breadcrumb/breadcrumb';
import { LoadingComponent } from '../../commonComponents/loading/loading';
import type { ApiResponse } from '../../core/models/auth.models';
import {
  LucideCalendar,
  LucideWrench,
  LucideCircleCheck,
  LucideSlidersHorizontal,
  LucideFileText,
  LucideRotateCcw,
} from '@lucide/angular';

type MaintTab = 'schedule' | 'request' | 'approval' | 'work-orders' | 'history' | 'inspection';

@Component({
  selector: 'app-maintenance-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BreadcrumbComponent,
    LoadingComponent,
    LucideCalendar,
    LucideWrench,
    LucideCircleCheck,
    LucideSlidersHorizontal,
    LucideFileText,
    LucideRotateCcw,
  ],
  templateUrl: './maintenance-management.component.html',
})
export class MaintenanceManagementComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<MaintTab>('schedule');
  isLoading = signal<boolean>(false);

  data = signal<any>({ schedules: [], requests: [], workOrders: [], inspections: [], vehicles: [], providers: [], trips: [] });

  schedForm = signal({ vehicle_id: '', service_type: '', interval_km: 10000, interval_days: 180, next_due_date: '', next_due_odometer: '', service_provider_id: '' });
  reqForm = signal({ vehicle_id: '', request_type: 'Preventive', priority: 'Medium', odometer_at_request: 0, issue_description: '', estimated_cost: 0 });
  woForm = signal({ request_id: '', vehicle_id: '', service_provider_id: '', expected_completion_date: '', parts_cost: 0, labor_cost: 0, work_performed: '' });
  inspForm = signal({ vehicle_id: '', inspection_type: 'Pre-Trip', odometer_reading: 0, brakes_ok: true, tyres_ok: true, lights_ok: true, fluids_ok: true, overall_result: 'PASS', remarks: '' });

  tabTitles: Record<MaintTab, string> = {
    schedule: 'Maintenance Schedule',
    request: 'Maintenance Request',
    approval: 'Maintenance Approval',
    'work-orders': 'Maintenance Work Order',
    history: 'Maintenance History',
    inspection: 'Vehicle Inspection',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Vehicle Maintenance' },
    { label: this.tabTitles[this.activeTab()] },
  ]);

  pendingRequests = computed(() => (this.data().requests || []).filter((r: any) => r.approval_status === 'PENDING'));
  completedWorkOrders = computed(() => (this.data().workOrders || []).filter((w: any) => w.work_order_status === 'COMPLETED'));

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const t = p.get('tab') as MaintTab;
      this.activeTab.set(t && Object.keys(this.tabTitles).includes(t) ? t : 'schedule');
      this.loadOverview();
    });
  }

  switchTab(tab: MaintTab): void {
    this.activeTab.set(tab);
    this.router.navigate([`/${this.role()}/maintenance/${tab}`]);
  }

  loadOverview(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any>>('maintenance/overview').subscribe({
      next: (r) => {
        this.isLoading.set(false);
        if (r.success && r.data) this.data.set(r.data);
      },
      error: () => this.isLoading.set(false),
    });
  }

  createSchedule(): void {
    const f = this.schedForm();
    if (!f.vehicle_id || !f.service_type) return;
    this.api.post<ApiResponse>('maintenance/schedules', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Schedule created');
          this.loadOverview();
        }
      },
    });
  }

  createRequest(): void {
    const f = this.reqForm();
    if (!f.vehicle_id || !f.issue_description) return;
    this.api.post<ApiResponse>('maintenance/requests', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Maintenance request submitted');
          this.reqForm.set({ ...f, issue_description: '', estimated_cost: 0 });
          this.loadOverview();
        }
      },
    });
  }

  approveRequest(reqItem: any, decision: 'APPROVED' | 'REJECTED'): void {
    this.api.put<ApiResponse>(`maintenance/requests/${reqItem.id}/approve`, { decision }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(`Request ${decision.toLowerCase()}`);
          this.loadOverview();
        }
      },
    });
  }

  createWorkOrder(): void {
    const f = this.woForm();
    if (!f.vehicle_id) return;
    this.api.post<ApiResponse>('maintenance/work-orders', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Work order created & vehicle placed Under Maintenance');
          this.loadOverview();
        }
      },
    });
  }

  completeWorkOrder(wo: any): void {
    this.api.put<ApiResponse>(`maintenance/work-orders/${wo.id}/complete`, { work_performed: wo.work_performed || 'Serviced & tested' }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Work order completed & vehicle returned to Available');
          this.loadOverview();
        }
      },
    });
  }

  recordInspection(): void {
    const f = this.inspForm();
    if (!f.vehicle_id) return;
    this.api.post<ApiResponse>('maintenance/inspections', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Vehicle inspection recorded');
          this.loadOverview();
        }
      },
    });
  }
}
