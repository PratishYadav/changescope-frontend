
import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';
import { FullPullRequestAnalysisResponse, SymbolImpactResponse } from '../models/pull-request-analysis.model';


import {
  Project,
  ProjectRequest,
  ImpactAnalysisResponse,
  DependencyGraphResponse,
  PullRequestAnalysisRequest,
  PullRequestAnalysisResponse,
  PullRequestImpactResponse
} from '../models/project.model';

@Injectable({
  providedIn: 'root'
})
export class ProjectService {

  private readonly http = inject(HttpClient);

  private readonly apiUrl = 'http://localhost:8080/api/projects';

  getProjects(): Observable<Project[]> {
    return this.http.get<Project[]>(this.apiUrl);
  }

  registerProject(request: ProjectRequest): Observable<Project> {
    return this.http.post<Project>(this.apiUrl, request);
  }

  analyzeSymbolImpact(
    projectId: string,
    pullRequestUrl: string
  ): Observable<SymbolImpactResponse> {

    return this.http.post<SymbolImpactResponse>(
      `${this.apiUrl}/${projectId}/pull-request/symbol-impact`,
      { pullRequestUrl }
    );
  }

  analyzeFullPullRequest(
    projectId: string,
    pullRequestUrl: string
  ) {
    return this.http.post<FullPullRequestAnalysisResponse>(
      `${this.apiUrl}/${projectId}/pull-request/full-analysis`,
      { pullRequestUrl }
    );
  }

  analyzeImpact(
    projectId: string,
    filePath: string
  ): Observable<ImpactAnalysisResponse> {

    const params = new HttpParams().set('filePath', filePath);

    return this.http.get<ImpactAnalysisResponse>(
      `${this.apiUrl}/${projectId}/impact`,
      { params }
    );
  }

  // Analyze impact of all changed files in a Pull Request
  analyzePullRequestImpact(
    projectId: string,
    request: PullRequestAnalysisRequest
  ): Observable<PullRequestImpactResponse> {

    return this.http.post<PullRequestImpactResponse>(
      `${this.apiUrl}/${projectId}/pull-request/impact`,
      request
    );
  }

  getDependencyGraph(
    projectId: string
  ): Observable<DependencyGraphResponse> {

    return this.http.get<DependencyGraphResponse>(
      `${this.apiUrl}/${projectId}/graph`
    );
  }

  // Analyze GitHub Pull Request
  analyzePullRequest(
    projectId: string,
    request: PullRequestAnalysisRequest
  ): Observable<PullRequestAnalysisResponse> {

    return this.http.post<PullRequestAnalysisResponse>(
      `${this.apiUrl}/${projectId}/pull-request/analyze`,
      request
    );
  }
}
