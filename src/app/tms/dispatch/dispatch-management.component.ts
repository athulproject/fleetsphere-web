import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { StatusToastService } from '../../commonComponents/status-toastify/status-toastify.service';
import { BreadcrumbComponent, BreadcrumbItem } from '../../commonComponents/breadcrumb/breadcrumb';
import { LoadingComponent } from '../../commonComponents/loading/loading';
import type { ApiResponse } from '../../core/models/auth.models';
import { LucideSend, LucideClock, LucideCircleCheck, LucideFileText, LucideRotateCcw } from '@lucide/angular';

type DispatchTab = 'planning' | 'pending' | 'confirmation' | 'history';

@Component({
  selector: 'app-dispatch-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    BreadcrumbComponent,
    LoadingComponent,
    LucideSend,
    LucideClock,
    LucideCircleCheck,
    LucideFileText,
    LucideRotateCcw,
  ],
  templateUrl: './dispatch-management.component.html',
})
export class DispatchManagementComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<DispatchTab>('planning');
  isLoading = signal<boolean>(false);

  dispatches = signal<any[]>([]);
  unqueuedTrips = signal<any[]>([]);

  selectedDispatch = signal<any | null>(null);
  confirmForm = signal({ seal_number: '', vehicle_checklist_notes: '', remarks: '', force_override: false });

  tabTitles: Record<DispatchTab, string> = {
    planning: 'Dispatch Planning',
    pending: 'Pending Dispatch',
    confirmation: 'Dispatch Confirmation',
    history: 'Dispatch History',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Dispatch Management' },
    { label: this.tabTitles[this.activeTab()] },
  ]);

  visibleDispatches = computed(() => {
    const tab = this.activeTab();
    const list = this.dispatches();
    if (tab === 'pending' || tab === 'confirmation') return list.filter((d) => d.dispatch_status === 'PENDING');
    if (tab === 'history') return list.filter((d) => d.dispatch_status !== 'PENDING');
    return list;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const t = p.get('tab') as DispatchTab;
      this.activeTab.set(t && Object.keys(this.tabTitles).includes(t) ? t : 'planning');
      this.loadAll();
    });
  }

  switchTab(tab: DispatchTab): void {
    this.activeTab.set(tab);
    this.router.navigate([`/${this.role()}/dispatch/${tab}`]);
  }

  loadAll(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any>>('dispatch').subscribe({
      next: (r) => {
        this.isLoading.set(false);
        if (r.success && r.data) {
          this.dispatches.set(r.data.dispatches || []);
          this.unqueuedTrips.set(r.data.unqueuedApprovedTrips || []);
        }
      },
      error: () => this.isLoading.set(false),
    });
  }

  queueTripForDispatch(trip: any): void {
    this.api.post<ApiResponse>('dispatch/plan', { trip_id: trip.trip_id, dispatch_planned_at: trip.planned_start_at }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Trip queued in Dispatch');
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to plan dispatch'),
    });
  }

  openConfirmModal(d: any): void {
    this.selectedDispatch.set(d);
    this.confirmForm.set({ seal_number: '', vehicle_checklist_notes: 'Checklist verified at gate', remarks: '', force_override: false });
  }

  submitConfirm(): void {
    const d = this.selectedDispatch();
    if (!d) return;
    this.api.post<ApiResponse>(`dispatch/${d.id}/confirm`, this.confirmForm()).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Dispatch confirmed! Trip ready to start.');
          this.selectedDispatch.set(null);
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Dispatch blocked by policy'),
    });
  }
}
