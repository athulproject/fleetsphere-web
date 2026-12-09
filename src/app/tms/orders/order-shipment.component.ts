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
  LucidePackage,
  LucideLayers,
  LucideGitBranch,
  LucideCalendar,
  LucideCircleX,
  LucidePlus,
  LucideSearch,
  LucideRotateCcw,
} from '@lucide/angular';

type OrderTab =
  | 'transport-orders'
  | 'shipments'
  | 'load-planning'
  | 'allocation'
  | 'pickup-scheduling'
  | 'delivery-scheduling'
  | 'cancellation';

@Component({
  selector: 'app-order-shipment',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BreadcrumbComponent,
    LoadingComponent,
    LucidePackage,
    LucideLayers,
    LucideGitBranch,
    LucideCalendar,
    LucideCircleX,
    LucidePlus,
    LucideSearch,
    LucideRotateCcw,
  ],
  templateUrl: './order-shipment.component.html',
})
export class OrderShipmentComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<OrderTab>('transport-orders');
  isLoading = signal<boolean>(false);
  isSaving = signal<boolean>(false);
  searchQuery = signal<string>('');

  orders = signal<any[]>([]);
  shipments = signal<any[]>([]);
  lookups = signal<any>({
    customers: [],
    locations: [],
    cities: [],
    branches: [],
    regions: [],
    vendors: [],
    cargoTypes: [],
    uoms: [],
    companyVehicles: [],
    vendorVehicles: [],
  });

  // Create Order Modal/Form
  showOrderForm = signal<boolean>(false);
  orderForm = signal({
    customer_id: '',
    pickup_location_id: '',
    delivery_location_id: '',
    origin_city_id: '',
    destination_city_id: '',
    allocated_branch_id: '',
    service_mode: 'OWN_FLEET',
    preferred_vendor_id: '',
    priority: 'Normal',
    requested_pickup_date: '',
    requested_delivery_date: '',
    quoted_freight_amount: 0,
    cargo_type_id: '',
    uom_id: '',
    item_description: '',
    quantity: 1,
    total_weight: 5,
    total_volume: 400,
    special_instructions: '',
  });

  // Create Shipment Form
  showShipmentForm = signal<boolean>(false);
  shipmentForm = signal({
    order_id: '',
    cargo_type_id: '',
    uom_id: '',
    item_description: '',
    quantity: 1,
    weight_tons: 2,
    volume_cft: 200,
    package_count: 1,
  });

  // Load Planning state
  selectedShipmentIds = signal<number[]>([]);
  loadPlanMode = signal<'COMPANY' | 'TRANSPORTER'>('COMPANY');
  loadPlanVehicleId = signal<string>('');
  loadPlanResult = signal<any | null>(null);

  // Allocation / Scheduling / Cancellation actions
  actionOrder = signal<any | null>(null);
  allocForm = signal({ allocated_branch_id: '', allocated_region_id: '', service_mode: 'OWN_FLEET', preferred_vendor_id: '' });
  schedForm = signal({ requested_pickup_date: '', requested_delivery_date: '' });
  cancelReason = signal<string>('');

  tabTitles: Record<OrderTab, string> = {
    'transport-orders': 'Transport Orders',
    shipments: 'Shipment Management',
    'load-planning': 'Load Planning',
    allocation: 'Order Allocation',
    'pickup-scheduling': 'Pickup Scheduling',
    'delivery-scheduling': 'Delivery Scheduling',
    cancellation: 'Order Cancellation',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Order & Shipment Management' },
    { label: this.tabTitles[this.activeTab()] },
  ]);

  filteredOrders = computed(() => {
    const q = this.searchQuery().trim().toLowerCase();
    return this.orders().filter((o) => {
      if (!q) return true;
      return (
        String(o.order_number || '').toLowerCase().includes(q) ||
        String(o.customer_name || '').toLowerCase().includes(q) ||
        String(o.order_status || '').toLowerCase().includes(q)
      );
    });
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((params) => {
      const t = params.get('tab') as OrderTab;
      if (t && Object.keys(this.tabTitles).includes(t)) {
        this.activeTab.set(t);
      } else {
        this.activeTab.set('transport-orders');
      }
      this.loadAll();
    });
  }

  switchTab(tab: OrderTab): void {
    this.activeTab.set(tab);
    this.actionOrder.set(null);
    this.router.navigate([`/${this.role()}/orders/${tab}`]);
  }

  loadAll(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any>>('orders/lookups').subscribe({
      next: (res) => {
        if (res.success && res.data) this.lookups.set(res.data);
      },
    });
    this.api.get<ApiResponse<any[]>>('orders').subscribe({
      next: (res) => {
        if (res.success && res.data) this.orders.set(res.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
    this.api.get<ApiResponse<any[]>>('shipments').subscribe({
      next: (res) => {
        if (res.success && res.data) this.shipments.set(res.data);
      },
    });
  }

  createOrder(): void {
    const f = this.orderForm();
    if (!f.customer_id) {
      this.toast.error('Please select a Customer');
      return;
    }
    this.isSaving.set(true);
    this.api.post<ApiResponse>('orders', f).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res.success) {
          this.toast.success('Transport Order created');
          this.showOrderForm.set(false);
          this.loadAll();
        }
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err.error?.message || 'Error creating order');
      },
    });
  }

  createShipment(): void {
    const f = this.shipmentForm();
    if (!f.order_id || !f.item_description) {
      this.toast.error('Order and item description are required');
      return;
    }
    this.isSaving.set(true);
    this.api.post<ApiResponse>('shipments', f).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res.success) {
          this.toast.success('Shipment added');
          this.showShipmentForm.set(false);
          this.loadAll();
        }
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err.error?.message || 'Error creating shipment');
      },
    });
  }

  toggleShipmentSelect(id: number): void {
    const cur = this.selectedShipmentIds();
    if (cur.includes(id)) {
      this.selectedShipmentIds.set(cur.filter((x) => x !== id));
    } else {
      this.selectedShipmentIds.set([...cur, id]);
    }
  }

  runLoadPlanCheck(): void {
    if (this.selectedShipmentIds().length === 0 || !this.loadPlanVehicleId()) {
      this.toast.error('Select shipments and a target vehicle');
      return;
    }
    const mode = this.loadPlanMode();
    this.api
      .post<ApiResponse>('orders/load-plan-check', {
        ownership_mode: mode,
        vehicle_id: mode === 'COMPANY' ? Number(this.loadPlanVehicleId()) : null,
        vendor_vehicle_id: mode === 'TRANSPORTER' ? Number(this.loadPlanVehicleId()) : null,
        shipment_ids: this.selectedShipmentIds(),
      })
      .subscribe({
        next: (res) => {
          if (res.success) this.loadPlanResult.set(res.data);
        },
        error: (err) => this.toast.error(err.error?.message || 'Load check failed'),
      });
  }

  openOrderAction(order: any): void {
    this.actionOrder.set(order);
    this.allocForm.set({
      allocated_branch_id: order.allocated_branch_id || '',
      allocated_region_id: order.allocated_region_id || '',
      service_mode: order.service_mode || 'OWN_FLEET',
      preferred_vendor_id: order.preferred_vendor_id || '',
    });
    this.schedForm.set({
      requested_pickup_date: order.requested_pickup_date ? String(order.requested_pickup_date).slice(0, 16) : '',
      requested_delivery_date: order.requested_delivery_date ? String(order.requested_delivery_date).slice(0, 16) : '',
    });
    this.cancelReason.set('');
  }

  submitAllocation(): void {
    const o = this.actionOrder();
    if (!o) return;
    this.isSaving.set(true);
    this.api.put<ApiResponse>(`orders/${o.id}/allocate`, this.allocForm()).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res.success) {
          this.toast.success('Order allocated');
          this.actionOrder.set(null);
          this.loadAll();
        }
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err.error?.message || 'Allocation failed');
      },
    });
  }

  submitSchedule(): void {
    const o = this.actionOrder();
    if (!o) return;
    this.isSaving.set(true);
    this.api.put<ApiResponse>(`orders/${o.id}/schedule`, this.schedForm()).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res.success) {
          this.toast.success('Schedule updated');
          this.actionOrder.set(null);
          this.loadAll();
        }
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err.error?.message || 'Scheduling failed');
      },
    });
  }

  submitCancellation(): void {
    const o = this.actionOrder();
    if (!o || !this.cancelReason().trim()) {
      this.toast.error('Cancellation reason is mandatory');
      return;
    }
    this.isSaving.set(true);
    this.api.put<ApiResponse>(`orders/${o.id}/cancel`, { cancellation_reason: this.cancelReason() }).subscribe({
      next: (res) => {
        this.isSaving.set(false);
        if (res.success) {
          this.toast.success('Order cancelled');
          this.actionOrder.set(null);
          this.loadAll();
        }
      },
      error: (err) => {
        this.isSaving.set(false);
        this.toast.error(err.error?.message || 'Cancellation failed');
      },
    });
  }

  statusColor(status: string): string {
    switch (status) {
      case 'DELIVERED': return 'bg-emerald-50 text-emerald-700 border-emerald-200';
      case 'IN_TRANSIT': return 'bg-blue-50 text-blue-700 border-blue-200';
      case 'SCHEDULED':
      case 'ALLOCATED': return 'bg-indigo-50 text-indigo-700 border-indigo-200';
      case 'CANCELLED': return 'bg-rose-50 text-rose-700 border-rose-200';
      default: return 'bg-amber-50 text-amber-700 border-amber-200';
    }
  }
}
