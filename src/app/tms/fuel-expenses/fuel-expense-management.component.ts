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
  LucideFuel,
  LucideBarChart,
  LucideDollarSign,
  LucideFileText,
  LucideCircleCheck,
  LucideRotateCcw,
} from '@lucide/angular';

type FuelTab = 'fuel-entry' | 'consumption' | 'toll' | 'parking' | 'advance' | 'expenses' | 'approval' | 'costing';

@Component({
  selector: 'app-fuel-expense-management',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BreadcrumbComponent,
    LoadingComponent,
    LucideFuel,
    LucideBarChart,
    LucideDollarSign,
    LucideFileText,
    LucideCircleCheck,
    LucideRotateCcw,
  ],
  templateUrl: './fuel-expense-management.component.html',
})
export class FuelExpenseManagementComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<FuelTab>('fuel-entry');
  isLoading = signal<boolean>(false);

  overview = signal<any>({
    fuelEntries: [],
    advances: [],
    expenses: [],
    tripCosting: [],
    lookups: { vehicles: [], trips: [], fuelCards: [], fuelTypes: [], suppliers: [], internalDrivers: [], externalDrivers: [] },
  });

  fuelForm = signal({ vehicle_id: '', trip_id: '', fuel_card_id: '', fuel_type_id: '', quantity_litres: 50, rate_per_litre: 95.5, odometer_reading: 0, payment_mode: 'Fuel Card', receipt_number: '' });
  advForm = signal({ trip_id: '', driver_source: 'INTERNAL', employee_id: '', external_driver_id: '', amount: 2500, payment_mode: 'UPI', remarks: '' });
  expForm = signal({ trip_id: '', vehicle_id: '', expense_category: 'TOLL', amount: 450, location_or_plaza: '', receipt_reference: '', paid_by: 'FASTAG', remarks: '' });

  tabTitles: Record<FuelTab, string> = {
    'fuel-entry': 'Fuel Entry',
    consumption: 'Fuel Consumption',
    toll: 'Toll Entry',
    parking: 'Parking Expenses',
    advance: 'Driver Advance',
    expenses: 'Trip Expenses',
    approval: 'Expense Approval',
    costing: 'Trip Costing',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Fuel & Expense Management' },
    { label: this.tabTitles[this.activeTab()] },
  ]);

  filteredExpenses = computed(() => {
    const tab = this.activeTab();
    const list = this.overview().expenses || [];
    if (tab === 'toll') return list.filter((e: any) => e.expense_category === 'TOLL');
    if (tab === 'parking') return list.filter((e: any) => e.expense_category === 'PARKING');
    if (tab === 'approval') return list.filter((e: any) => e.approval_status === 'PENDING');
    return list;
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const t = p.get('tab') as FuelTab;
      const valid = t && Object.keys(this.tabTitles).includes(t) ? t : 'fuel-entry';
      this.activeTab.set(valid);
      if (valid === 'toll') this.expForm.set({ ...this.expForm(), expense_category: 'TOLL', paid_by: 'FASTAG' });
      if (valid === 'parking') this.expForm.set({ ...this.expForm(), expense_category: 'PARKING', paid_by: 'DRIVER_ADVANCE' });
      this.loadOverview();
    });
  }

  switchTab(tab: FuelTab): void {
    this.activeTab.set(tab);
    if (tab === 'toll') this.expForm.set({ ...this.expForm(), expense_category: 'TOLL', paid_by: 'FASTAG' });
    if (tab === 'parking') this.expForm.set({ ...this.expForm(), expense_category: 'PARKING', paid_by: 'DRIVER_ADVANCE' });
    this.router.navigate([`/${this.role()}/fuel-expenses/${tab}`]);
  }

  loadOverview(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any>>('fuel-expenses/overview').subscribe({
      next: (r) => {
        this.isLoading.set(false);
        if (r.success && r.data) this.overview.set(r.data);
      },
      error: () => this.isLoading.set(false),
    });
  }

  addFuelEntry(): void {
    const f = this.fuelForm();
    if (f.quantity_litres <= 0 || f.rate_per_litre <= 0) {
      this.toast.error('Enter positive quantity & rate');
      return;
    }
    this.api.post<ApiResponse>('fuel-expenses/fuel', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Fuel entry saved');
          this.loadOverview();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Error'),
    });
  }

  issueAdvance(): void {
    const f = this.advForm();
    if (f.amount <= 0) return;
    this.api.post<ApiResponse>('fuel-expenses/advance', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Driver advance issued');
          this.loadOverview();
        }
      },
    });
  }

  settleAdvance(adv: any): void {
    const val = window.prompt('Enter settled amount:', String(adv.amount));
    if (val === null) return;
    this.api.put<ApiResponse>(`fuel-expenses/advance/${adv.id}/settle`, { settled_amount: Number(val) }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Advance updated');
          this.loadOverview();
        }
      },
    });
  }

  addExpense(): void {
    const f = this.expForm();
    if (f.amount <= 0) return;
    this.api.post<ApiResponse>('fuel-expenses/expense', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(r.message || 'Expense recorded');
          this.loadOverview();
        }
      },
    });
  }

  approveExpense(exp: any, decision: 'APPROVED' | 'REJECTED'): void {
    this.api.put<ApiResponse>(`fuel-expenses/expense/${exp.id}/approve`, { decision }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(`Expense ${decision.toLowerCase()}`);
          this.loadOverview();
        }
      },
    });
  }
}
