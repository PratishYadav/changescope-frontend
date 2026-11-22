
import { Routes } from '@angular/router';

import { DashboardComponent } from './pages/dashboard/dashboard';
import { ProjectsComponent } from './pages/projects/projects';
import { ImpactAnalysisComponent } from './pages/impact-analysis/impact-analysis';
import { PullRequestAnalysis } from './pages/pull-request-analysis/pull-request-analysis';
export const routes: Routes = [
  {
    path: '',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: 'dashboard',
    component: DashboardComponent
  },
  {
    path: 'projects',
    component: ProjectsComponent
  },
  {
    path: 'analysis',
    component: ImpactAnalysisComponent
  },
  {
    path: 'pull-request',
    component: PullRequestAnalysis
  },
  {
    path: 'settings',
    redirectTo: 'dashboard',
    pathMatch: 'full'
  },
  {
    path: '**',
    redirectTo: 'dashboard'
  }
];
