import { Component, OnInit, inject, signal, computed } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';
import { ApiService } from '../../core/services/api.service';
import { AuthService } from '../../core/services/auth.service';
import { BreadcrumbComponent, BreadcrumbItem } from '../../commonComponents/breadcrumb/breadcrumb';
import { LoadingComponent } from '../../commonComponents/loading/loading';
import type { ApiResponse } from '../../core/models/auth.models';
import { LucideBarChart, LucideDownload, LucideRotateCcw } from '@lucide/angular';

export const REPORT_CATALOG = [
  { id: 'vehicle-utilization', label: 'Vehicle Utilization' },
  { id: 'vehicle-availability', label: 'Vehicle Availability' },
  { id: 'driver-performance', label: 'Driver Performance' },
  { id: 'trip-summary', label: 'Trip Summary' },
  { id: 'trip-delay', label: 'Trip Delay' },
  { id: 'delivery-performance', label: 'Delivery Performance' },
  { id: 'fuel-consumption', label: 'Fuel Consumption' },
  { id: 'maintenance', label: 'Maintenance' },
  { id: 'trip-cost', label: 'Trip Cost' },
  { id: 'branch-region', label: 'Branch / Region Performance' },
  { id: 'expense', label: 'Expense Reports' },
];

@Component({
  selector: 'app-reports-analytics',
  standalone: true,
  imports: [CommonModule, FormsModule, BreadcrumbComponent, LoadingComponent, LucideBarChart, LucideDownload, LucideRotateCcw],
  templateUrl: './reports-analytics.component.html',
})
export class ReportsAnalyticsComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);

  role = computed(() => this.authService.primaryRole());
  catalog = REPORT_CATALOG;
  activeReport = signal<string>('vehicle-utilization');
  isLoading = signal<boolean>(false);

  filters = signal({ fromDate: '', toDate: '', branchId: '', regionId: '' });
  lookups = signal<any>({ branches: [], regions: [] });
  summary = signal<Record<string, any>>({});
  rows = signal<any[]>([]);

  columns = computed<string[]>(() => {
    const r = this.rows();
    return r.length > 0 ? Object.keys(r[0]) : [];
  });

  summaryEntries = computed(() => Object.entries(this.summary()));

  breadcrumbItems = computed<BreadcrumbItem[]>(() => {
    const found = this.catalog.find((c) => c.id === this.activeReport());
    return [{ label: 'Reports & Analytics' }, { label: found?.label || 'Report' }];
  });

  ngOnInit(): void {
    this.api.get<ApiResponse<any>>('reports/filters').subscribe({
      next: (r) => {
        if (r.success && r.data) this.lookups.set(r.data);
      },
    });
    this.route.paramMap.subscribe((p) => {
      const t = p.get('tab');
      if (t && this.catalog.some((c) => c.id === t)) {
        this.activeReport.set(t);
      } else {
        this.activeReport.set('vehicle-utilization');
      }
      this.runReport();
    });
  }

  selectReport(id: string): void {
    this.activeReport.set(id);
    this.router.navigate([`/${this.role()}/reports/${id}`]);
  }

  runReport(): void {
    this.isLoading.set(true);
    const f = this.filters();
    const qs = new URLSearchParams();
    if (f.fromDate) qs.set('fromDate', f.fromDate);
    if (f.toDate) qs.set('toDate', f.toDate);
    if (f.branchId) qs.set('branchId', f.branchId);
    if (f.regionId) qs.set('regionId', f.regionId);
    const q = qs.toString() ? `?${qs.toString()}` : '';

    this.api.get<ApiResponse<any>>(`reports/${this.activeReport()}${q}`).subscribe({
      next: (r) => {
        this.isLoading.set(false);
        if (r.success && r.data) {
          this.summary.set(r.data.summary || {});
          this.rows.set(r.data.rows || []);
        }
      },
      error: () => this.isLoading.set(false),
    });
  }

  exportCsv(): void {
    const data = this.rows();
    if (data.length === 0) return;
    const cols = this.columns();
    const csv = [
      cols.join(','),
      ...data.map((row) => cols.map((c) => `"${String(row[c] ?? '').replace(/"/g, '""')}"`).join(',')),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `fleetsphere-${this.activeReport()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }
}
