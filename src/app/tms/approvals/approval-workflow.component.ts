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
  LucideCircleCheck,
  LucideSlidersHorizontal,
  LucideUsers,
  LucideFileText,
  LucideRotateCcw,
  LucidePlus,
  LucideTrash2,
} from '@lucide/angular';

type ApprovalTab = 'pending' | 'configuration' | 'assignment' | 'history';

@Component({
  selector: 'app-approval-workflow',
  standalone: true,
  imports: [
    CommonModule,
    FormsModule,
    RouterLink,
    BreadcrumbComponent,
    LoadingComponent,
    LucideCircleCheck,
    LucideSlidersHorizontal,
    LucideUsers,
    LucideFileText,
    LucideRotateCcw,
    LucidePlus,
    LucideTrash2,
  ],
  templateUrl: './approval-workflow.component.html',
})
export class ApprovalWorkflowComponent implements OnInit {
  private route = inject(ActivatedRoute);
  private router = inject(Router);
  private api = inject(ApiService);
  private authService = inject(AuthService);
  private toast = inject(StatusToastService);

  role = computed(() => this.authService.primaryRole());
  activeTab = signal<ApprovalTab>('pending');
  isLoading = signal<boolean>(false);

  pendingRequests = signal<any[]>([]);
  historyRequests = signal<any[]>([]);
  configData = signal<any>({ workflows: [], assignments: [], levels: [], roles: [], employees: [], branches: [] });

  wfForm = signal({
    module_type: 'TRIP',
    workflow_name: '',
    branch_id: '',
    min_amount: 0,
    max_amount: 500000,
    total_levels: 1,
    auto_approve_below_amount: 0,
  });

  assignForm = signal({
    workflow_id: '',
    level_id: '',
    approver_type: 'ROLE',
    role_code: 'ADMIN',
    employee_id: '',
    sla_hours: 24,
  });

  tabTitles: Record<ApprovalTab, string> = {
    pending: 'Pending Approvals',
    configuration: 'Approval Workflow Configuration',
    assignment: 'Approval Assignment',
    history: 'Approval History',
  };

  breadcrumbItems = computed<BreadcrumbItem[]>(() => [
    { label: 'Approval Workflow' },
    { label: this.tabTitles[this.activeTab()] },
  ]);

  ngOnInit(): void {
    this.route.paramMap.subscribe((p) => {
      const t = p.get('tab') as ApprovalTab;
      this.activeTab.set(t && Object.keys(this.tabTitles).includes(t) ? t : 'pending');
      this.loadAll();
    });
  }

  switchTab(tab: ApprovalTab): void {
    this.activeTab.set(tab);
    this.router.navigate([`/${this.role()}/approvals/${tab}`]);
  }

  loadAll(): void {
    this.isLoading.set(true);
    this.api.get<ApiResponse<any[]>>('approvals/pending').subscribe({
      next: (r) => {
        if (r.success && r.data) this.pendingRequests.set(r.data);
        this.isLoading.set(false);
      },
      error: () => this.isLoading.set(false),
    });
    this.api.get<ApiResponse<any[]>>('approvals/history').subscribe({
      next: (r) => {
        if (r.success && r.data) this.historyRequests.set(r.data);
      },
    });
    this.api.get<ApiResponse<any>>('approvals/configs').subscribe({
      next: (r) => {
        if (r.success && r.data) this.configData.set(r.data);
      },
    });
  }

  decide(reqItem: any, decision: 'APPROVED' | 'REJECTED'): void {
    const remarks = window.prompt(`Enter optional remarks for ${decision}:`, '') ?? '';
    this.api.post<ApiResponse>(`approvals/${reqItem.id}/decide`, { decision, remarks }).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success(`Request ${decision.toLowerCase()}`);
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Action failed'),
    });
  }

  saveWorkflow(): void {
    const f = this.wfForm();
    if (!f.workflow_name.trim()) {
      this.toast.error('Workflow name is required');
      return;
    }
    this.api.post<ApiResponse>('approvals/configs', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Workflow configuration saved');
          this.wfForm.set({ ...f, workflow_name: '' });
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Save failed'),
    });
  }

  saveAssignment(): void {
    const f = this.assignForm();
    if (!f.workflow_id || !f.level_id) {
      this.toast.error('Select workflow and level');
      return;
    }
    this.api.post<ApiResponse>('approvals/assignments', f).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Approver assigned');
          this.loadAll();
        }
      },
      error: (err) => this.toast.error(err.error?.message || 'Assignment failed'),
    });
  }

  removeAssignment(id: number): void {
    this.api.delete<ApiResponse>(`approvals/assignments/${id}`).subscribe({
      next: (r) => {
        if (r.success) {
          this.toast.success('Assignment deleted');
          this.loadAll();
        }
      },
    });
  }
}
