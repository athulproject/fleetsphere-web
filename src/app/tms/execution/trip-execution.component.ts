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
import {
  LucideNavigation,
  LucideMapPin,
  LucideMap,
  LucidePackage,
  LucideCircleCheck,
  LucideFileText,
  LucideTriangleAlert,
  LucideClock,
  LucideShield,
  LucideRotateCcw,
} from '@lucide/angular';

type ExecTab = 'start' | 'tracking' | 'stops' | 'pickup' | 'delivery' | 'pod' | 'incidents' | 'delays' | 'closure';

@Component({
  selector: 'app-trip-execution',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    BreadcrumbComponent,
    LoadingComponent,
    LucideNavigation,
    LucideMapPin,
    LucideMap,
    LucidePackage,
    LucideCircleCheck,
    LucideFileText,
    LucideTriangleAlert,
    LucideClock,
    LucideShield,
    LucideRotateCcw,
  ],
  templateUrl: './trip-execution.component.html',
})
export class TripExecutionComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<ExecTab>('start');
  isLoading = signal<boolean>(false);

  overview = signal<any>({
    trips: [],
    stops: [],
    tracking: [],
    shipments: [],
    pods: [],
    incidents: [],
    delays: [],
  });

  startOdo = signal<Record<number, number | undefined>>({});
  closeOdo = signal<Record<number, number | undefined>>({});

  trackForm = signal({ trip_id: '', checkpoint_location: '', speed_kmph: 55, odometer_km: '', status_note: '' });
  podForm = signal({ trip_id: '', shipment_id: '', delivery_status: 'DELIVERED', receiver_name: '', receiver_phone: '', otp_or_signature_ref: '', damage_reported: false, failure_reason: '', remarks: '' });
  incForm = signal({ trip_id: '', incident_type: 'Breakdown', severity: 'High', location: '', description: '' });
  delayForm = signal({ trip_id: '', delay_reason: 'Traffic', delay_minutes: 45, impact_level: 'Medium', notes: '' });

  tabTitles: Record<ExecTab, string> = {
    start: 'Trip Start',
    tracking: 'Trip Tracking',
    stops: 'Stop Arrival / Departure',
    pickup: 'Pickup Confirmation',
    delivery: 'Delivery Confirmation',
    pod: 'Proof of Delivery',
    incidents: 'Trip Incident Management',
    delays: 'Delay Management',
    closure: 'Trip Closure',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Trip Execution & Delivery' },
    { label: this.tabTitles[this.activeTab()] },
  ]);

  startableTrips = computed(() => (this.overview().trips || []).filter((t: any) => ['APPROVED', 'DISPATCHED'].includes(t.trip_status)));
  activeTransitTrips = computed(() => (this.overview().trips || []).filter((t: any) => t.trip_status === 'IN_TRANSIT'));

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const t = p.get('tab') as ExecTab;
      this.activeTab.set(t && Object.keys(this.tabTitles).includes(t) ? t : 'start');
      this.loadOverview();
    });
  }

  switchTab(tab: ExecTab): void {
    this.activeTab.set(tab);
    this.router.navigate([`/${this.role()}/execution/${tab}`]);
  }

  loadOverview(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any>>('execution/overview').subscribe({
      next: (r) => {
        this.isLoading.set(false);
        if (r.success && r.data) this.overview.set(r.data);
      },
      error: () => this.isLoading.set(false),
    });
  }

  startTrip(trip: any): void {
    const odo = this.startOdo()[trip.id] ?? trip.start_odometer ?? 0;
    this.api.post<ApiResponse>(`execution/trips/${trip.id}/start`, { start_odometer: odo, checkpoint_location: trip.branch_name || 'Origin Depot' }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(`Trip ${trip.trip_number} started`);
          this.loadOverview();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to start trip'),
    });
  }

  logTracking(): void {
    const f = this.trackForm();
    if (!f.trip_id || !f.checkpoint_location) {
      this.toast.error('Trip and checkpoint location required');
      return;
    }
    this.api.post<ApiResponse>('execution/tracking', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Tracking logged');
          this.trackForm.set({ ...f, checkpoint_location: '', status_note: '' });
          this.loadOverview();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Error'),
    });
  }

  updateStop(stop: any, action: 'ARRIVE' | 'DEPART'): void {
    this.api.put<ApiResponse>(`execution/stops/${stop.id}`, { action }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(`Stop updated (${action})`);
          this.loadOverview();
        }
      },
    });
  }

  confirmPickup(shp: any): void {
    this.api.post<ApiResponse>(`execution/shipments/${shp.id}/pickup`, { notes: 'Loaded & sealed at origin' }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(`Pickup confirmed for ${shp.shipment_number}`);
          this.loadOverview();
        }
      },
    });
  }

  selectShipmentForPod(shp: any): void {
    this.podForm.set({
      ...this.podForm(),
      trip_id: String(shp.trip_id || ''),
      shipment_id: String(shp.id),
    });
    this.switchTab('pod');
  }

  submitPod(): void {
    const f = this.podForm();
    if (!f.trip_id || !f.shipment_id || !f.receiver_name) {
      this.toast.error('Trip, Shipment and Receiver Name required');
      return;
    }
    this.api.post<ApiResponse>('execution/pod', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Proof of Delivery saved');
          this.podForm.set({ ...f, receiver_name: '', receiver_phone: '', otp_or_signature_ref: '', remarks: '' });
          this.loadOverview();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'POD failed'),
    });
  }

  submitIncident(): void {
    const f = this.incForm();
    if (!f.trip_id || !f.description) {
      this.toast.error('Trip and incident description required');
      return;
    }
    this.api.post<ApiResponse>('execution/incidents', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Incident reported');
          this.incForm.set({ ...f, location: '', description: '' });
          this.loadOverview();
        }
      },
    });
  }

  resolveIncident(inc: any): void {
    const notes = window.prompt('Resolution notes:', 'Resolved and cleared for transit') ?? 'Resolved';
    this.api.put<ApiResponse>(`execution/incidents/${inc.id}/resolve`, { resolution_notes: notes }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Incident resolved');
          this.loadOverview();
        }
      },
    });
  }

  submitDelay(): void {
    const f = this.delayForm();
    if (!f.trip_id) {
      this.toast.error('Select a trip');
      return;
    }
    this.api.post<ApiResponse>('execution/delays', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Delay logged');
          this.loadOverview();
        }
      },
    });
  }

  closeTrip(trip: any): void {
    const endOdo = this.closeOdo()[trip.id] ?? (Number(trip.start_odometer || 0) + Number(trip.planned_distance_km || 0));
    this.api.post<ApiResponse>(`execution/trips/${trip.id}/close`, { end_odometer: endOdo }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(`Trip ${trip.trip_number} closed! Vehicle & driver released.`);
          this.loadOverview();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Closure failed'),
    });
  }
}
