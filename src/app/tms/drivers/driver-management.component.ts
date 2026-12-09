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
  LucideUserCheck,
  LucideClock,
  LucideBriefcase,
  LucideAward,
  LucideSearch,
  LucideRotateCcw,
  LucidePlus,
  LucideFileText,
  LucideCreditCard,
} from '@lucide/angular';

@Component({
  selector: 'app-driver-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BreadcrumbComponent,
    LoadingComponent,
    LucideUserCheck,
    LucideClock,
    LucideBriefcase,
    LucideAward,
    LucideSearch,
    LucideRotateCcw,
    LucidePlus,
    LucideFileText,
    LucideCreditCard,
  ],
  templateUrl: './driver-management.component.html',
})
export class DriverManagementComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<'profile' | 'availability' | 'assignments' | 'performance'>('profile');

  isLoading = signal<boolean>(false);
  isSaving = signal<boolean>(false);

  sourceFilter = signal<'ALL' | 'INTERNAL' | 'EXTERNAL'>('ALL');
  searchQuery = signal<string>('');

  profiles = signal<any[]>([]);
  assignmentHistory = signal<any[]>([]);
  performanceLogs = signal<any[]>([]);
  branches = signal<any[]>([]);

  // Availability update modal/inline state
  selectedDriverForAvail = signal<any | null>(null);
  availForm = signal<{ availability_status: string; current_branch_id: string; remarks: string }>({
    availability_status: 'AVAILABLE',
    current_branch_id: '',
    remarks: '',
  });

  // Performance log form
  showPerfForm = signal<boolean>(false);
  perfForm = signal({
    driver_key: '',
    on_time_score: 95,
    safety_score: 98,
    fuel_efficiency_score: 92,
    customer_rating: 4.8,
    incidents_count: 0,
    delays_count: 0,
    remarks: '',
  });

  tabLabels: Record<string, string> = {
    profile: 'Driver Profile',
    availability: 'Driver Availability',
    assignments: 'Driver Assignment History',
    performance: 'Driver Performance',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Driver Management' },
    { label: this.tabLabels[this.activeTab()] || 'Drivers' },
  ]);

  filteredProfiles = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    const src = this.sourceFilter();
    return this.profiles().filter((p) => {
      if (src !== 'ALL' && p.driver_source !== src) return false;
      if (!q) return true;
      return (
        String(p.driver_name || '').toLowerCase().includes(q) ||
        String(p.driver_code || '').toLowerCase().includes(q) ||
        String(p.licence_number || '').toLowerCase().includes(q) ||
        String(p.vendor_name || '').toLowerCase().includes(q)
      );
    });
  });

  stats = computed(() => {
    const list = this.profiles();
    return {
      total: list.length,
      internal: list.filter((x) => x.driver_source === 'INTERNAL').length,
      external: list.filter((x) => x.driver_source === 'EXTERNAL').length,
      available: list.filter((x) => x.availability_status === 'AVAILABLE').length,
    };
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const tab = params.get('tab') as any;
      if (tab && ['profile', 'availability', 'assignments', 'performance'].includes(tab)) {
        this.activeTab.set(tab);
      } else {
        this.activeTab.set('profile');
      }
      this.loadAll();
    });
  }

  switchTab(tab: 'profile' | 'availability' | 'assignments' | 'performance'): void {
    this.activeTab.set(tab);
    this.router.navigate([`/${this.role()}/drivers/${tab}`]);
  }

  loadAll(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any[]>>('drivers/profiles').subscribe({
      next: (res) => {
        if (res.success && res.data) this.profiles.set(res.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });

    this.api.get<ApiResponse<any[]>>('drivers/assignment-history').subscribe({
      next: (res) => {
        if (res.success && res.data) this.assignmentHistory.set(res.data);
      },
    });

    this.api.get<ApiResponse<any[]>>('drivers/performance').subscribe({
      next: (res) => {
        if (res.success && res.data) this.performanceLogs.set(res.data);
      },
    });

    this.api.get<ApiResponse<any>>('orders/lookups').subscribe({
      next: (res) => {
        if (res.success && res.data?.branches) this.branches.set(res.data.branches);
      },
    });
  }

  openAvailabilityEditor(driver: any): void {
    this.selectedDriverForAvail.set(driver);
    this.availForm.set({
      availability_status: driver.availability_status || 'AVAILABLE',
      current_branch_id: '',
      remarks: '',
    });
  }

  saveAvailability(): void {
    const drv = this.selectedDriverForAvail();
    if (!drv) return;
    this.isSaving.set(true);
    this.api
      .put<ApiResponse>('drivers/availability', {
        driver_source: drv.driver_source,
        driver_id: drv.driver_id,
        ...this.availForm(),
      })
      .subscribe({
        next: (res) => {
          this.isSaving.set(false);
          if (res.success) {
            this.toast.success('Driver availability updated');
            this.selectedDriverForAvail.set(null);
            this.loadAll();
          }
        },
        error: (err) => {
          this.isSaving.set(false);
          this.toast.error(err.error?.message || 'Failed to update availability');
        },
      });
  }

  submitPerformance(): void {
    const f = this.perfForm();
    if (!f.driver_key) {
      this.toast.error('Select a driver first');
      return;
    }
    const [src, idStr] = f.driver_key.split(':');
    this.isSaving.set(true);
    this.api
      .post<ApiResponse>('drivers/performance', {
        driver_source: src,
        driver_id: Number(idStr),
        on_time_score: f.on_time_score,
        safety_score: f.safety_score,
        fuel_efficiency_score: f.fuel_efficiency_score,
        customer_rating: f.customer_rating,
        incidents_count: f.incidents_count,
        delays_count: f.delays_count,
        remarks: f.remarks,
      })
      .subscribe({
        next: (res) => {
          this.isSaving.set(false);
          if (res.success) {
            this.toast.success('Performance evaluation recorded');
            this.showPerfForm.set(false);
            this.loadAll();
          }
        },
        error: (err) => {
          this.isSaving.set(false);
          this.toast.error(err.error?.message || 'Failed to record evaluation');
        },
      });
  }

  statusBadge(status: string): string {
    switch (status) {
      case 'AVAILABLE':
        return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'ON_TRIP':
        return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'ON_LEAVE':
      case 'OFF_DUTY':
        return 'bg-amber-50 text-amber-700 border-amber-200';
      default:
        return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  }
}
