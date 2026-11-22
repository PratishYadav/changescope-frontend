
export interface PullRequestAnalysisRequest {
  pullRequestUrl: string;
}

export interface PullRequestChangedFile {
  filePath: string;
  status: string;
  additions: number;
  deletions: number;
  changes: number;
  patch: string | null;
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

export interface DependencyEvidenceStep {
  sourceFile: string;
  targetFile: string;
  dependencyType: string;
  importedSymbol: string | null;
}

export interface AffectedFile {
  filePath: string;
  impactLevel: string;
  depth: number;
  evidence: DependencyEvidenceStep[];
}

export interface PullRequestFileImpact {
  filePath: string;
  status: string;
  impactLevel: string;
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

export interface CodeChangeDetail {
  changeType: string;
  content: string;
  lineNumber: number;
}

export interface CodeChangeFile {
  filePath: string;
  status: string;
  additions: number;
  deletions: number;
  changes: CodeChangeDetail[];
}

export interface CodeChangeAnalysisResponse {
  projectId: string;
  pullRequestUrl: string;
  totalFilesAnalyzed: number;
  totalChangesDetected: number;
  fileChanges: CodeChangeFile[];
}

export interface CompatibilityDetail {
  changeType: string;
  content: string;
  lineNumber: number;
  compatibility: string;
  explanation: string;
}

export interface FileCompatibility {
  filePath: string;
  overallCompatibility: string;
  changes: CompatibilityDetail[];
}

export interface ChangeCompatibilityResponse {
  projectId: string;
  pullRequestUrl: string;
  totalFilesAnalyzed: number;
  totalChangesAnalyzed: number;
  breakingChanges: number;
  potentiallyBreakingChanges: number;
  backwardCompatibleChanges: number;
  fileCompatibilities: FileCompatibility[];
}

export interface RiskAssessment {
  overallRisk: string;
  compatibilityRisk: string;
  dependencyImpactLevel: string;
  totalAffectedFiles: number;
  breakingChanges: number;
  potentiallyBreakingChanges: number;
  backwardCompatibleChanges: number;
  explanation: string;
}

export interface FullPullRequestAnalysisResponse {
  projectId: string;
  pullRequestUrl: string;
  title: string;
  state: string;
  pullRequest: PullRequestAnalysisResponse;
  dependencyImpact: PullRequestImpactResponse;
  codeChanges: CodeChangeAnalysisResponse;
  compatibility: ChangeCompatibilityResponse;
  riskAssessment: RiskAssessment;
}


export interface SymbolReference {
  kind: string;
  sourceFile: string;
  line: number;
  targetId: string;
  targetName: string;
}

export interface DependencyPathStep {
  fromSymbol: string;
  fromFilePath: string;
  toSymbol: string;
  toFilePath: string;
  relationship: string;
  referenceKind: string;
  referenceFile: string;
  referenceLine: number;
}

export interface AffectedSymbol {
  id: string;
  name: string;
  qualifiedName: string;
  kind: string;
  filePath: string;
  declarationLine: number;
  impactDepth: number;
  impactType: string;
  relationship: string;
  confidence: string;
  explanation: string;
  recommendedAction: string;
  references: SymbolReference[];
  dependencyPath: DependencyPathStep[];
}

export interface ChangedSymbol {
  id: string;
  name: string;
  qualifiedName: string;
  kind: string;
  filePath: string;
  startLine: number;
  endLine: number;
  changeType: string;
  matchedLines: number[];
  mappingConfidence: string;
  directDependencies: number;
  indirectDependencies: number;
  affectedSymbols: AffectedSymbol[];
}

export interface SymbolImpactFile {
  filePath: string;
  status: string;
  patchAvailable: boolean;
  addedLines: number;
  deletedLines: number;
  matchedSymbols: number;
  symbols: ChangedSymbol[];
}

export interface ComparedSymbol {
  id: string;
  name: string;
  qualifiedName: string;
  kind: string;
  filePath: string;
  startLine: number;
  endLine: number;
  declarationText: string;
  type: string;
}

export interface SymbolComparisonChange {
  changeType: string;
  name: string;
  qualifiedName: string;
  kind: string;
  filePath: string;
  before: ComparedSymbol | null;
  after: ComparedSymbol | null;
}

export interface SymbolComparison {
  added: number;
  modified: number;
  deleted: number;
  unchanged: number;
  changes: SymbolComparisonChange[];
}

export interface SymbolImpactResponse {
  projectId: string;
  pullRequestUrl: string;
  title: string;
  baseBranch: string;
  headBranch: string;
  repositorySnapshot: string;
  totalFilesAnalyzed: number;
  totalFilesWithoutPatch: number;
  totalChangedLines: number;
  totalMatchedSymbols: number;
  files: SymbolImpactFile[];
  symbolComparison?: SymbolComparison;
}