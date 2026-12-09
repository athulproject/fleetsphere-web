import { inject } from '@angular/core';
import { Routes } from '@angular/router';
import { MainLayout } from './layout/main-layout/main-layout';
import { Login } from './login/login';
import { DashboardHandler } from './dashboard/dashboard-handler/dashboard-handler';
import { DynamicMasterListComponent } from './dynamic-master/dynamic-master-list.component';
import { DynamicMasterFormComponent } from './dynamic-master/dynamic-master-form.component';
import { MenuMasterComponent } from './menu-master/menu-master.component';
import { UserManagementListComponent } from './user-management/user-management-list.component';
import { UserManagementFormComponent } from './user-management/user-management-form.component';
import { SetupModuleComponent } from './setup-module/setup-module.component';
import { ControlPanelComponent } from './control-panel/control-panel.component';
import { ThemeStyleComponent } from './theme-style/theme-style.component';
import { DriverManagementComponent } from './tms/drivers/driver-management.component';
import { OrderShipmentComponent } from './tms/orders/order-shipment.component';
import { TripManagementComponent } from './tms/trips/trip-management.component';
import { ApprovalWorkflowComponent } from './tms/approvals/approval-workflow.component';
import { DispatchManagementComponent } from './tms/dispatch/dispatch-management.component';
import { TripExecutionComponent } from './tms/execution/trip-execution.component';
import { MaintenanceManagementComponent } from './tms/maintenance/maintenance-management.component';
import { FuelExpenseManagementComponent } from './tms/fuel-expenses/fuel-expense-management.component';
import { ReportsAnalyticsComponent } from './tms/reports/reports-analytics.component';
import { NotificationsAlertsComponent } from './tms/alerts/notifications-alerts.component';
import { authGuard } from './core/guards/auth.guard';
import { AuthService } from './core/services/auth.service';

export const routes: Routes = [
  { path: '', component: Login },
  {
    path: ':role',
    component: MainLayout,
    canActivate: [authGuard],
    children: [
      { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
      { path: 'dashboard', component: DashboardHandler },
      { path: 'theme-style', component: ThemeStyleComponent },
      { path: 'personalize', redirectTo: 'theme-style', pathMatch: 'full' },
      { path: 'setupmodule', component: SetupModuleComponent },
      { path: 'setup-module', redirectTo: 'setupmodule', pathMatch: 'full' },
      { path: 'ctrl_panel', component: ControlPanelComponent },
      { path: 'ctrl-panel', redirectTo: 'ctrl_panel', pathMatch: 'full' },
      { path: 'control-panel', redirectTo: 'ctrl_panel', pathMatch: 'full' },
      { path: 'user-management', component: UserManagementListComponent },
      { path: 'user-management/create', component: UserManagementFormComponent },
      { path: 'user-management/edit/:id', component: UserManagementFormComponent },
      { path: 'master/menus', component: MenuMasterComponent },
      { path: 'master/:masterCode', component: DynamicMasterListComponent },
      { path: 'master/:masterCode/create', component: DynamicMasterFormComponent },
      { path: 'master/:masterCode/edit/:id', component: DynamicMasterFormComponent },
      { path: 'drivers', redirectTo: 'drivers/profile', pathMatch: 'full' },
      { path: 'drivers/:tab', component: DriverManagementComponent },
      { path: 'orders', redirectTo: 'orders/transport-orders', pathMatch: 'full' },
      { path: 'orders/:tab', component: OrderShipmentComponent },
      { path: 'trips', redirectTo: 'trips/planning', pathMatch: 'full' },
      { path: 'trips/:tab', component: TripManagementComponent },
      { path: 'approvals', redirectTo: 'approvals/pending', pathMatch: 'full' },
      { path: 'approvals/:tab', component: ApprovalWorkflowComponent },
      { path: 'dispatch', redirectTo: 'dispatch/planning', pathMatch: 'full' },
      { path: 'dispatch/:tab', component: DispatchManagementComponent },
      { path: 'execution', redirectTo: 'execution/start', pathMatch: 'full' },
      { path: 'execution/:tab', component: TripExecutionComponent },
      { path: 'maintenance', redirectTo: 'maintenance/schedule', pathMatch: 'full' },
      { path: 'maintenance/:tab', component: MaintenanceManagementComponent },
      { path: 'fuel-expenses', redirectTo: 'fuel-expenses/fuel-entry', pathMatch: 'full' },
      { path: 'fuel-expenses/:tab', component: FuelExpenseManagementComponent },
      { path: 'reports', redirectTo: 'reports/vehicle-utilization', pathMatch: 'full' },
      { path: 'reports/:tab', component: ReportsAnalyticsComponent },
      { path: 'alerts', redirectTo: 'alerts/vehicle-docs', pathMatch: 'full' },
      { path: 'alerts/:tab', component: NotificationsAlertsComponent },
      { path: 'employees', component: DashboardHandler },
      { path: 'attendance', component: DashboardHandler },
      { path: 'payroll', component: DashboardHandler },
      { path: 'documents', component: DashboardHandler },
      { path: 'calendar', component: DashboardHandler },
      { path: 'settings', component: DashboardHandler },
    ],
  },
  // Auto-redirect if accessed without role prefix
  {
    path: 'setupmodule',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/setupmodule`;
    },
    pathMatch: 'full',
  },
  {
    path: 'setup-module',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/setupmodule`;
    },
    pathMatch: 'full',
  },
  {
    path: 'ctrl_panel',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/ctrl_panel`;
    },
    pathMatch: 'full',
  },
  {
    path: 'ctrl-panel',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/ctrl_panel`;
    },
    pathMatch: 'full',
  },
  {
    path: 'control-panel',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/ctrl_panel`;
    },
    pathMatch: 'full',
  },
  {
    path: 'user-management',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/user-management`;
    },
    pathMatch: 'full',
  },
  {
    path: 'user-management/create',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/user-management/create`;
    },
  },
  {
    path: 'user-management/edit/:id',
    redirectTo: (route) => {
      const auth = inject(AuthService);
      const id = route.params['id'];
      return `${auth.primaryRole()}/user-management/edit/${id}`;
    },
  },
  {
    path: 'dashboard',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/dashboard`;
    },
    pathMatch: 'full',
  },
  {
    path: 'dashboard/master/:masterCode',
    redirectTo: (route) => {
      const auth = inject(AuthService);
      const code = route.params['masterCode'];
      return `${auth.primaryRole()}/master/${code}`;
    },
  },
  {
    path: 'master/:masterCode',
    redirectTo: (route) => {
      const auth = inject(AuthService);
      const code = route.params['masterCode'];
      return `${auth.primaryRole()}/master/${code}`;
    },
  },
  {
    path: 'master/:masterCode/create',
    redirectTo: (route) => {
      const auth = inject(AuthService);
      const code = route.params['masterCode'];
      return `${auth.primaryRole()}/master/${code}/create`;
    },
  },
  {
    path: 'master/:masterCode/edit/:id',
    redirectTo: (route) => {
      const auth = inject(AuthService);
      const code = route.params['masterCode'];
      const id = route.params['id'];
      return `${auth.primaryRole()}/master/${code}/edit/${id}`;
    },
  },
  {
    path: 'theme-style',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/theme-style`;
    },
    pathMatch: 'full',
  },
  {
    path: 'personalize',
    redirectTo: () => {
      const auth = inject(AuthService);
      return `${auth.primaryRole()}/theme-style`;
    },
    pathMatch: 'full',
  },
  { path: 'drivers/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/drivers/${r.params['tab']}` },
  { path: 'orders/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/orders/${r.params['tab']}` },
  { path: 'trips/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/trips/${r.params['tab']}` },
  { path: 'approvals/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/approvals/${r.params['tab']}` },
  { path: 'dispatch/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/dispatch/${r.params['tab']}` },
  { path: 'execution/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/execution/${r.params['tab']}` },
  { path: 'maintenance/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/maintenance/${r.params['tab']}` },
  { path: 'fuel-expenses/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/fuel-expenses/${r.params['tab']}` },
  { path: 'reports/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/reports/${r.params['tab']}` },
  { path: 'alerts/:tab', redirectTo: (r) => `${inject(AuthService).primaryRole()}/alerts/${r.params['tab']}` },
  { path: '**', redirectTo: '' },
];
