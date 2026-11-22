
export interface Project {
  id: string;
  name: string;
  description?: string;
  repositoryUrl: string;
  language: string;
  createdAt: string;
}

export interface ProjectRequest {
  name: string;
  repositoryUrl: string;
  language: string;
}

export interface AffectedFile {
  filePath: string;
  impactLevel: 'DIRECT' | 'INDIRECT';
  depth: number;
}

export interface ImpactAnalysisResponse {
  projectId: string;
  changedFile: string;
  totalAffectedFiles: number;
  affectedFiles: AffectedFile[];
}

export interface DependencyGraphNode {
  id: string;
  label: string;
  type: string;
}

export interface DependencyGraphEdge {
  source: string;
  target: string;
  type: string;
}

export interface DependencyGraphResponse {
  projectId: string;
  totalNodes: number;
  totalEdges: number;
  nodes: DependencyGraphNode[];
  edges: DependencyGraphEdge[];
}

// GitHub Pull Request Analysis

export interface PullRequestAnalysisRequest {
  pullRequestUrl: string;
}

export interface PullRequestChangedFile {
  filePath: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch: string;
}

export interface PullRequestAnalysisResponse {
  projectId: string;
  pullRequestUrl: string;
  title: string;
  state: string;
  baseBranch: string;
  headBranch: string;
  author: string;
  totalFilesChanged: number;
  additions: number;
  deletions: number;
  changedFiles: PullRequestChangedFile[];
}



export interface PullRequestFileImpact {
  filePath: string;
  status: string;
  impactLevel: 'HIGH' | 'MEDIUM' | 'LOW' | 'NEW_FILE' | 'NOT_ANALYZED';
  totalAffectedFiles: number;
  affectedFiles: AffectedFile[];
}

export interface PullRequestImpactResponse {
  projectId: string;
  pullRequestUrl: string;
  title: string;
  totalFilesChanged: number;
  totalAffectedFiles: number;
  additions: number;
  deletions: number;
  fileImpacts: PullRequestFileImpact[];
}
