import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ActivatedRoute, Router, RouterLink } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { BreadcrumbComponent, BreadcrumbItem } from '../../commonComponents/breadcrumb/breadcrumb';
import { LoadingComponent } from '../../commonComponents/loading/loading';
import type { ApiResponse } from '../../core/models/auth.models';
import { LucideBell, LucideRotateCcw } from '@lucide/angular';

export const ALERT_CATEGORIES = [
  { id: 'vehicle-docs', label: 'Vehicle Doc Expiry' },
  { id: 'driver-licences', label: 'Driver Licence Expiry' },
  { id: 'maintenance', label: 'Maintenance Due' },
  { id: 'trip-approvals', label: 'Trip Approvals' },
  { id: 'trip-delays', label: 'Trip Delays' },
  { id: 'delivery-failures', label: 'Delivery Failures' },
  { id: 'incidents', label: 'Breakdowns & Incidents' },
  { id: 'pending-approvals', label: 'Pending Approvals' },
];

@Component({
  selector: 'app-notifications-alerts',
  standalone: true,
  imports: [CommonModule, RouterLink, BreadcrumbComponent, LoadingComponent, LucideBell, LucideRotateCcw],
  templateUrl: './notifications-alerts.component.html',
})
export class NotificationsAlertsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);

  role = computed(() => this.authService.primaryRole());
  categoriesMeta = ALERT_CATEGORIES;
  activeCategory = signal<string>('vehicle-docs');
  isLoading = signal<boolean>(false);

  alertsData = signal<any>({
    thresholds: { docWindow: 30, licWindow: 30, maintWindow: 15 },
    counts: {},
    categories: {},
  });

  activeRows = computed<any[]>(() => {
    const cats = this.alertsData().categories || {};
    return cats[this.activeCategory()] || [];
  });

  activeColumns = computed<string[]>(() => {
    const r = this.activeRows();
    return r.length > 0 ? Object.keys(r[0]) : [];
  });

  breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const found = this.categoriesMeta.find((c) => c.id === this.activeCategory());
    return [{ label: 'Notifications & Alerts' }, { label: found?.label || 'Alerts' }];
  });

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const t = p.get('tab');
      if (t && this.categoriesMeta.some((c) => c.id === t)) {
        this.activeCategory.set(t);
      } else {
        this.activeCategory.set('vehicle-docs');
      }
      this.loadAlerts();
    });
  }

  selectCategory(id: string): void {
    this.activeCategory.set(id);
    this.router.navigate([`/${this.role()}/alerts/${id}`]);
  }

  loadAlerts(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any>>('alerts').subscribe({
      next: (r) => {
        this.isLoading.set(false);
        if (r.success && r.data) this.alertsData.set(r.data);
      },
      error: () => this.isLoading.set(false),
    });
  }

  getCountForCategory(id: string): number {
    return (this.alertsData().categories?.[id] || []).length;
  }
}
