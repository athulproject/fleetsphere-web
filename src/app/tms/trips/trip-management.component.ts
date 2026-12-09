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
  LucideCirclePlus,
  LucideTruck,
  LucideUserCheck,
  LucidePackage,
  LucideCircleCheck,
  LucideCircleX,
  LucideClock,
  LucideRotateCcw,
} from '@lucide/angular';

type TripTab =
  | 'planning'
  | 'create'
  | 'vehicle-assignment'
  | 'driver-assignment'
  | 'shipment-assignment'
  | 'approval'
  | 'cancellation'
  | 'history';

@Component({
  selector: 'app-trip-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    BreadcrumbComponent,
    LoadingComponent,
    LucideNavigation,
    LucideCirclePlus,
    LucideTruck,
    LucideUserCheck,
    LucidePackage,
    LucideCircleCheck,
    LucideCircleX,
    LucideClock,
    LucideRotateCcw,
  ],
  templateUrl: './trip-management.component.html',
})
export class TripManagementComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<TripTab>('planning');
  isLoading = signal<boolean>(false);
  isSaving = signal<boolean>(false);

  trips = signal<any[]>([]);
  lookups = signal<any>({
    branches: [],
    regions: [],
    routes: [],
    restrictedRoutes: [],
    companyVehicles: [],
    vendors: [],
    vendorVehicles: [],
    internalDrivers: [],
    externalDrivers: [],
    pendingShipments: [],
  });

  // Create Trip Form
  tripForm = signal({
    branch_id: '',
    region_id: '',
    route_id: '',
    ownership_mode: 'COMPANY' as 'COMPANY' | 'TRANSPORTER',
    vehicle_id: '',
    vendor_id: '',
    vendor_vehicle_id: '',
    driver_source: 'INTERNAL' as 'INTERNAL' | 'EXTERNAL',
    internal_driver_id: '',
    external_driver_id: '',
    planned_start_at: '',
    planned_end_at: '',
    vendor_freight_cost: 0,
    remarks: '',
    shipment_ids: [] as number[],
  });

  // Action target trip
  selectedTrip = signal<any | null>(null);
  assignVehForm = signal({ ownership_mode: 'COMPANY', vehicle_id: '', vendor_id: '', vendor_vehicle_id: '', vendor_freight_cost: 0 });
  assignDrvForm = signal({ driver_source: 'INTERNAL', internal_driver_id: '', external_driver_id: '' });
  assignShpIds = signal<number[]>([]);
  cancelReason = signal<string>('');

  tabTitles: Record<TripTab, string> = {
    planning: 'Trip Planning',
    create: 'Trip Creation',
    'vehicle-assignment': 'Vehicle Assignment',
    'driver-assignment': 'Driver Assignment',
    'shipment-assignment': 'Shipment Assignment',
    approval: 'Trip Approval',
    cancellation: 'Trip Cancellation',
    history: 'Trip History',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Trip Planning & Management' },
    { label: this.tabTitles[this.activeTab()] },
  ]);

  filteredVendorVehicles = computed(() => {
    const vid = this.tripForm().vendor_id || this.assignVehForm().vendor_id;
    const all = this.lookups().vendorVehicles || [];
    return vid ? all.filter((v: any) => String(v.vendor_id) === String(vid)) : all;
  });

  filteredExternalDrivers = computed(() => {
    const vid = this.tripForm().vendor_id || this.assignVehForm().vendor_id;
    const all = this.lookups().externalDrivers || [];
    return vid ? all.filter((d: any) => String(d.vendor_id) === String(vid)) : all;
  });

  routeRestrictionsNotice = computed(() => {
    const rid = this.tripForm().route_id;
    if (!rid) return [];
    return (this.lookups().restrictedRoutes || []).filter((r: any) => String(r.route_id) === String(rid));
  });

  visibleTrips = computed(() => {
    const tab = this.activeTab();
    const list = this.trips();
    if (tab === 'approval') return list.filter((t) => t.trip_status === 'PENDING_APPROVAL' || t.trip_status === 'PLANNED');
    if (tab === 'cancellation') return list.filter((t) => !['COMPLETED', 'CLOSED', 'CANCELLED'].includes(t.trip_status));
    if (tab === 'history') return list.filter((t) => ['COMPLETED', 'CLOSED', 'CANCELLED', 'REJECTED'].includes(t.trip_status));
    return list;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const t = params.get('tab') as TripTab;
      if (t && Object.keys(this.tabTitles).includes(t)) {
        this.activeTab.set(t);
      } else {
        this.activeTab.set('planning');
      }
      this.loadAll();
    });
  }

  switchTab(tab: TripTab): void {
    this.activeTab.set(tab);
    this.selectedTrip.set(null);
    this.router.navigate([`/${this.role()}/trips/${tab}`]);
  }

  loadAll(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any>>('trips/lookups').subscribe({
      next: (res) => {
        if (res.success && res.data) this.lookups.set(res.data);
      },
    });
    this.api.get<ApiResponse<any[]>>('trips').subscribe({
      next: (res) => {
        if (res.success && res.data) this.trips.set(res.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
  }

  toggleTripShipment(id: number, target: 'create' | 'assign'): void {
    if (target === 'create') {
      const cur = this.tripForm().shipment_ids;
      this.tripForm.set({
        ...this.tripForm(),
        shipment_ids: cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id],
      });
    } else {
      const cur = this.assignShpIds();
      this.assignShpIds.set(cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]);
    }
  }

  createTrip(): void {
    const f = this.tripForm();
    if (f.ownership_mode === 'COMPANY' && !f.vehicle_id) {
      this.toast.error('Select a Company Vehicle');
      return;
    }
    if (f.ownership_mode === 'TRANSPORTER' && (!f.vendor_id || !f.vendor_vehicle_id)) {
      this.toast.error('Select Transporter Vendor & Vehicle');
      return;
    }
    this.isSaving.set(true);
    this.api.post<ApiResponse>('trips', f).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res.success) {
          this.toast.success('Trip created successfully');
          this.switchTab('planning');
        }
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err.error?.message || 'Failed to create trip');
      },
    });
  }

  openTripModal(trip: any): void {
    this.selectedTrip.set(trip);
    this.assignVehForm.set({
      ownership_mode: trip.ownership_mode || 'COMPANY',
      vehicle_id: trip.vehicle_id || '',
      vendor_id: trip.vendor_id || '',
      vendor_vehicle_id: trip.vendor_vehicle_id || '',
      vendor_freight_cost: trip.vendor_freight_cost || 0,
    });
    this.assignDrvForm.set({
      driver_source: trip.driver_source || 'INTERNAL',
      internal_driver_id: trip.internal_driver_id || '',
      external_driver_id: trip.external_driver_id || '',
    });
    this.assignShpIds.set([]);
    this.cancelReason.set('');
  }

  saveVehicleAssignment(): void {
    const t = this.selectedTrip();
    if (!t) return;
    this.api.put<ApiResponse>(`trips/${t.id}/assign-vehicle`, this.assignVehForm()).subscribe({
      next: (res) => {
        if (res.success) {
          this.toast.success('Vehicle assigned');
          this.selectedTrip.set(null);
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to assign vehicle'),
    });
  }

  saveDriverAssignment(): void {
    const t = this.selectedTrip();
    if (!t) return;
    this.api.put<ApiResponse>(`trips/${t.id}/assign-driver`, this.assignDrvForm()).subscribe({
      next: (res) => {
        if (res.success) {
          this.toast.success('Driver assigned');
          this.selectedTrip.set(null);
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to assign driver'),
    });
  }

  saveShipmentAssignment(): void {
    const t = this.selectedTrip();
    if (!t || this.assignShpIds().length === 0) return;
    this.api.put<ApiResponse>(`trips/${t.id}/assign-shipments`, { shipment_ids: this.assignShpIds() }).subscribe({
      next: (res) => {
        if (res.success) {
          this.toast.success('Shipments attached to trip');
          this.selectedTrip.set(null);
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Failed to assign shipments'),
    });
  }

  approveTrip(trip: any): void {
    this.api.put<ApiResponse>(`trips/${trip.id}/approve`, { remarks: 'Approved' }).subscribe({
      next: (res) => {
        if (res.success) {
          this.toast.success('Trip approved & queued for dispatch');
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Approval failed'),
    });
  }

  confirmCancelTrip(): void {
    const t = this.selectedTrip();
    if (!t || !this.cancelReason().trim()) {
      this.toast.error('Cancellation reason is required');
      return;
    }
    this.api.put<ApiResponse>(`trips/${t.id}/cancel`, { cancellation_reason: this.cancelReason() }).subscribe({
      next: (res) => {
        if (res.success) {
          this.toast.success('Trip cancelled');
          this.selectedTrip.set(null);
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Cancellation failed'),
    });
  }

  badgeClass(status: string): string {
    switch (status) {
      case 'APPROVED':
      case 'COMPLETED':
      case 'CLOSED': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'IN_TRANSIT':
      case 'DISPATCHED': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'PENDING_APPROVAL':
      case 'PLANNED': return 'bg-amber-50 text-amber-700 border-amber-200';
      default: return 'bg-rose-50 text-rose-700 border-rose-200';
    }
  }
}
