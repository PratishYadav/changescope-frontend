
import {
  Component,
  OnInit,
  ChangeDetectorRef,
  inject
} from '@angular/core';

import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';

import { ProjectService } from '../../services/project.service';

import {
  Project,
  DependencyGraphNode,
  DependencyGraphEdge
} from '../../models/project.model';

import {
  FullPullRequestAnalysisResponse,
  PullRequestChangedFile,
  PullRequestFileImpact,
  CompatibilityDetail,
  CodeChangeFile,
  SymbolImpactResponse,
  ChangedSymbol,
  AffectedSymbol
} from '../../models/pull-request-analysis.model';

interface PositionedDependencyNode {
  node: DependencyGraphNode;
  x: number;
  y: number;
}

interface PositionedDependencyEdge {
  source: string;
  target: string;
  type: string;
  path: string;
}

@Component({
  selector: 'app-pull-request-analysis',
  standalone: true,
  imports: [CommonModule, FormsModule],
  templateUrl: './pull-request-analysis.html',
  styleUrl: './pull-request-analysis.scss'
})
export class PullRequestAnalysis implements OnInit {

  private readonly projectService = inject(ProjectService);
  private readonly cdr = inject(ChangeDetectorRef);

  // --------------------------------------------------
  // Project properties
  // --------------------------------------------------

  projects: Project[] = [];

  selectedProjectId = '';
  pullRequestUrl = '';

  projectsLoading = false;
  loading = false;

  errorMessage = '';

  // --------------------------------------------------
  // Pull Request analysis result
  // --------------------------------------------------

  result: FullPullRequestAnalysisResponse | null = null;

  // --------------------------------------------------
  // Symbol-level impact analysis
  // --------------------------------------------------

  symbolImpactResult: SymbolImpactResponse | null = null;

  symbolImpactLoading = false;

  symbolImpactError = '';

  expandedSymbols = new Set<string>();

  expandedAffectedSymbols = new Set<string>();

  // --------------------------------------------------
  // Changed file expansion
  // --------------------------------------------------

  expandedFiles = new Set<string>();

  // --------------------------------------------------
  // Existing dependency impact map selection
  // --------------------------------------------------

  selectedGraphNode: {
    filePath: string;
    impactLevel: string;
    depth: number;
  } | null = null;

  // --------------------------------------------------
  // Actual repository dependency graph
  // --------------------------------------------------

  dependencyGraph: DependencyGraphNode[] = [];

  dependencyEdges: DependencyGraphEdge[] = [];

  graphLoading = false;

  graphError = '';

  selectedDependencyNode: DependencyGraphNode | null = null;

  // SVG graph zoom. The scrollable viewport provides horizontal/vertical panning.
  graphZoom = 1;

  // --------------------------------------------------
  // SVG dependency graph layout
  // --------------------------------------------------

  /**
   * Arrange nodes in directed columns using the repository's real edges.
   * Importing files are placed before the files they import.
   */
  get positionedGraphNodes(): PositionedDependencyNode[] {
    return this.createGraphLayout();
  }

  get positionedGraphEdges(): PositionedDependencyEdge[] {
    const positions = new Map<string, PositionedDependencyNode>(
      this.createGraphLayout().map(item => [item.node.id, item] as const)
    );

    return this.dependencyEdges.flatMap(edge => {
      const source = positions.get(edge.source);
      const target = positions.get(edge.target);

      if (!source || !target) {
        return [];
      }

      const startX = source.x + 94;
      const startY = source.y;
      const endX = target.x - 94;
      const endY = target.y;
      const curve = Math.max(55, Math.abs(endX - startX) * 0.45);
      const direction = endX >= startX ? 1 : -1;
      const path = `M ${startX} ${startY} C ${startX + curve * direction} ${startY}, ${endX - curve * direction} ${endY}, ${endX} ${endY}`;

      return [{
        source: edge.source,
        target: edge.target,
        type: edge.type,
        path
      }];
    });
  }

  get graphCanvasWidth(): number {
    const layout = this.createGraphLayout();
    const maxX = layout.reduce((max, item) => Math.max(max, item.x), 0);
    return Math.max(1000, maxX + 180);
  }

  get graphCanvasHeight(): number {
    const layout = this.createGraphLayout();
    const maxY = layout.reduce((max, item) => Math.max(max, item.y), 0);
    return Math.max(560, maxY + 110);
  }

  private createGraphLayout(): PositionedDependencyNode[] {
    if (this.dependencyGraph.length === 0) {
      return [];
    }

    const depthById = new Map<string, number>();
    this.dependencyGraph.forEach(node => depthById.set(node.id, 0));

    // Repeated relaxation assigns a stable left-to-right layer. The iteration
    // cap prevents cyclic imports from causing an endless layout calculation.
    for (let pass = 0; pass < this.dependencyGraph.length; pass++) {
      let changed = false;

      this.dependencyEdges.forEach(edge => {
        const sourceDepth = depthById.get(edge.source);
        const targetDepth = depthById.get(edge.target);

        if (sourceDepth === undefined || targetDepth === undefined) {
          return;
        }

        const nextDepth = Math.min(
          this.dependencyGraph.length - 1,
          sourceDepth + 1
        );

        if (nextDepth > targetDepth) {
          depthById.set(edge.target, nextDepth);
          changed = true;
        }
      });

      if (!changed) {
        break;
      }
    }

    const columns = new Map<number, DependencyGraphNode[]>();

    this.dependencyGraph.forEach(node => {
      const depth = depthById.get(node.id) ?? 0;
      const column = columns.get(depth) ?? [];
      column.push(node);
      columns.set(depth, column);
    });

    const positioned: PositionedDependencyNode[] = [];

    [...columns.keys()].sort((a, b) => a - b).forEach(depth => {
      const column = columns.get(depth) ?? [];
      column.sort((a, b) => a.label.localeCompare(b.label));

      column.forEach((node, index) => {
        positioned.push({
          node,
          x: 145 + depth * 270,
          y: 78 + index * 112
        });
      });
    });

    return positioned;
  }

  zoomGraphIn(): void {
    this.graphZoom = Math.min(1.8, Number((this.graphZoom + 0.15).toFixed(2)));
  }

  zoomGraphOut(): void {
    this.graphZoom = Math.max(0.6, Number((this.graphZoom - 0.15).toFixed(2)));
  }

  fitGraphToView(): void {
    this.graphZoom = 1;
  }

  // --------------------------------------------------
  // Component initialization
  // --------------------------------------------------

  ngOnInit(): void {
    this.loadProjects();
  }

  // Find a graph node by its ID.
  getDependencyNode(nodeId: string): DependencyGraphNode | undefined {
    return this.dependencyGraph.find(node => node.id === nodeId);
  }

  // Display the node label, falling back to its ID.
  getDependencyNodeLabel(nodeId: string): string {
    return this.getDependencyNode(nodeId)?.label || nodeId;
  }

  // Get the visual class for a node ID.
  getGraphNodeClassById(nodeId: string): string {
    const node = this.getDependencyNode(nodeId);

    return node ? this.getGraphNodeClass(node) : 'normal';
  }

  // Select a graph node using its ID.
  selectDependencyNodeById(nodeId: string): void {
    const node = this.getDependencyNode(nodeId);

    if (node) {
      this.selectDependencyNode(node);
    }
  }

  // Count changed graph nodes.
  get changedGraphNodeCount(): number {
    return this.dependencyGraph.filter(
      node => this.isChangedGraphNode(node)
    ).length;
  }

  // Count affected graph nodes.
  get affectedGraphNodeCount(): number {
    return this.dependencyGraph.filter(
      node => this.isAffectedGraphNode(node)
    ).length;
  }

  // --------------------------------------------------
  // Load registered projects
  // --------------------------------------------------

  loadProjects(): void {

    this.projectsLoading = true;
    this.errorMessage = '';

    this.projectService.getProjects().subscribe({

      next: (projects) => {

        this.projects = projects;
        this.projectsLoading = false;

        if (projects.length > 0) {
          this.selectedProjectId = projects[0].id;
        }

        this.cdr.markForCheck();
      },

      error: (error) => {

        this.projectsLoading = false;

        this.errorMessage =
          error.error?.message ||
          error.error?.detail ||
          'Unable to load registered projects.';

        this.cdr.markForCheck();
      }
    });
  }

  // --------------------------------------------------
  // Analyze complete Pull Request
  // --------------------------------------------------

  analyzePullRequest(): void {

    this.errorMessage = '';
    this.graphError = '';

    this.result = null;
    this.symbolImpactResult = null;
    this.symbolImpactError = '';
    this.symbolImpactLoading = false;

    this.expandedSymbols.clear();
    this.expandedAffectedSymbols.clear();

    this.expandedFiles.clear();

    this.selectedGraphNode = null;
    this.selectedDependencyNode = null;

    // Clear previous graph data.
    this.dependencyGraph = [];
    this.dependencyEdges = [];

    if (!this.selectedProjectId) {
      this.errorMessage = 'Please select a project.';
      return;
    }

    if (!this.pullRequestUrl.trim()) {
      this.errorMessage = 'Please enter a GitHub Pull Request URL.';
      return;
    }

    this.loading = true;

    const requestUrl = this.pullRequestUrl.trim();

    // Single API call for complete Pull Request analysis.
    this.projectService.analyzeFullPullRequest(
      this.selectedProjectId,
      requestUrl
    ).subscribe({

      next: (response) => {

        this.result = response;
        this.loading = false;

        // Load the actual repository dependency graph.
        this.loadDependencyGraph();

        // Load symbol-level impact analysis independently.
        this.loadSymbolImpact();

        this.cdr.markForCheck();
      },

      error: (error) => {

        this.loading = false;

        this.errorMessage =
          error.error?.message ||
          error.error?.detail ||
          'Unable to analyze Pull Request. Please check the URL and try again.';

        this.cdr.markForCheck();
      }
    });
  }

  // --------------------------------------------------
  // Symbol-level impact analysis
  // --------------------------------------------------

  loadSymbolImpact(): void {

    if (!this.selectedProjectId || !this.pullRequestUrl.trim()) {
      return;
    }

    this.symbolImpactLoading = true;
    this.symbolImpactError = '';
    this.symbolImpactResult = null;

    this.projectService.analyzeSymbolImpact(
      this.selectedProjectId,
      this.pullRequestUrl.trim()
    ).subscribe({

      next: (response) => {

        this.symbolImpactResult = response;
        this.symbolImpactLoading = false;

        this.cdr.markForCheck();
      },

      error: (error) => {

        this.symbolImpactLoading = false;

        this.symbolImpactError =
          error.error?.message ||
          error.error?.detail ||
          'Unable to load symbol-level impact analysis.';

        this.cdr.markForCheck();
      }
    });
  }

  // --------------------------------------------------
  // Load actual repository dependency graph
  // --------------------------------------------------

  loadDependencyGraph(): void {

    if (!this.selectedProjectId) {
      return;
    }

    this.graphLoading = true;
    this.graphError = '';

    this.projectService.getDependencyGraph(
      this.selectedProjectId
    ).subscribe({

      next: (response) => {

        this.dependencyGraph = response.nodes || [];
        this.dependencyEdges = response.edges || [];

        this.graphLoading = false;

        this.cdr.markForCheck();
      },

      error: (error) => {

        this.graphLoading = false;

        this.graphError =
          error.error?.message ||
          error.error?.detail ||
          'Unable to load repository dependency graph.';

        this.cdr.markForCheck();
      }
    });
  }

  // --------------------------------------------------
  // Dependency graph node selection
  // --------------------------------------------------

  selectDependencyNode(node: DependencyGraphNode): void {

    this.selectedDependencyNode = node;

    this.cdr.markForCheck();
  }

  // --------------------------------------------------
  // Check whether a graph node was changed in PR
  // --------------------------------------------------

  isChangedGraphNode(node: DependencyGraphNode): boolean {

    if (!this.result) {
      return false;
    }

    return this.result.pullRequest.changedFiles.some(
      file => file.filePath === node.id
    );
  }

  // --------------------------------------------------
  // Check whether a graph node is affected by PR
  // --------------------------------------------------

  isAffectedGraphNode(node: DependencyGraphNode): boolean {

    if (!this.result) {
      return false;
    }

    return this.result.dependencyImpact.fileImpacts.some(
      file =>
        file.affectedFiles.some(
          affected => affected.filePath === node.id
        )
    );
  }

  // --------------------------------------------------
  // Get graph node CSS class
  // --------------------------------------------------

  getGraphNodeClass(node: DependencyGraphNode): string {

    if (this.isChangedGraphNode(node)) {
      return 'changed';
    }

    if (this.isAffectedGraphNode(node)) {
      return 'affected';
    }

    return 'normal';
  }

  // --------------------------------------------------
  // Get dependency edge CSS class
  // --------------------------------------------------

  getGraphEdgeClass(edge: DependencyGraphEdge): string {

    const sourceNode = this.dependencyGraph.find(
      node => node.id === edge.source
    );

    const targetNode = this.dependencyGraph.find(
      node => node.id === edge.target
    );

    if (
      sourceNode &&
      targetNode &&
      (
        this.isChangedGraphNode(sourceNode) ||
        this.isChangedGraphNode(targetNode)
      )
    ) {
      return 'highlighted';
    }

    return 'normal';
  }

  // --------------------------------------------------
  // Expand and collapse changed files
  // --------------------------------------------------

  toggleFile(filePath: string): void {

    if (this.expandedFiles.has(filePath)) {
      this.expandedFiles.delete(filePath);
    } else {
      this.expandedFiles.add(filePath);
    }
  }

  isFileExpanded(filePath: string): boolean {
    return this.expandedFiles.has(filePath);
  }

  // --------------------------------------------------
  // Select node in dependency impact map
  // --------------------------------------------------

  selectGraphNode(node: {
    filePath: string;
    impactLevel: string;
    depth: number;
  }): void {

    this.selectedGraphNode = node;
  }

  // --------------------------------------------------
  // File status labels
  // --------------------------------------------------

  getFileStatusLabel(status: string): string {

    const labels: Record<string, string> = {
      added: 'Added',
      modified: 'Modified',
      removed: 'Deleted',
      renamed: 'Renamed'
    };

    return labels[status] || status;
  }

  // --------------------------------------------------
  // Risk labels and CSS classes
  // --------------------------------------------------

  getRiskLabel(risk: string): string {

    const labels: Record<string, string> = {
      HIGH: 'High Risk',
      MEDIUM: 'Medium Risk',
      LOW: 'Low Risk',
      UNKNOWN: 'Unknown Risk'
    };

    return labels[risk] || risk;
  }

  getRiskClass(risk: string): string {
    return (risk || 'unknown').toLowerCase();
  }

  // --------------------------------------------------
  // Dependency impact labels
  // --------------------------------------------------

  getImpactLabel(level: string): string {

    const labels: Record<string, string> = {
      HIGH: 'High Impact',
      MEDIUM: 'Medium Impact',
      LOW: 'Low Impact',
      NEW_FILE: 'New File',
      NOT_ANALYZED: 'Not Analyzed',
      DIRECT: 'Direct Dependency',
      INDIRECT: 'Indirect Dependency'
    };

    return labels[level] || level;
  }

  getImpactClass(level: string): string {
    return (level || 'unknown').toLowerCase().replace(/_/g, '-');
  }

  // --------------------------------------------------
  // Compatibility labels
  // --------------------------------------------------

  getCompatibilityLabel(value: string): string {

    const labels: Record<string, string> = {
      BREAKING: 'Breaking Change',
      POTENTIALLY_BREAKING: 'Potentially Breaking',
      BACKWARD_COMPATIBLE: 'Backward Compatible'
    };

    return labels[value] || value;
  }

  getCompatibilityClass(value: string): string {
    return (value || 'unknown').toLowerCase().replace(/_/g, '-');
  }

  // --------------------------------------------------
  // Change type labels
  // --------------------------------------------------

  getChangeTypeLabel(type: string): string {

    const labels: Record<string, string> = {
      ADDED: 'Added',
      REMOVED: 'Removed'
    };

    return labels[type] || type;
  }

  // --------------------------------------------------
  // Symbol-level impact UI helpers
  // --------------------------------------------------

  toggleSymbol(symbolId: string): void {
    if (this.expandedSymbols.has(symbolId)) {
      this.expandedSymbols.delete(symbolId);
    } else {
      this.expandedSymbols.add(symbolId);
    }
  }

  isSymbolExpanded(symbolId: string): boolean {
    return this.expandedSymbols.has(symbolId);
  }

  toggleAffectedSymbol(symbolId: string): void {
    if (this.expandedAffectedSymbols.has(symbolId)) {
      this.expandedAffectedSymbols.delete(symbolId);
    } else {
      this.expandedAffectedSymbols.add(symbolId);
    }
  }

  isAffectedSymbolExpanded(symbolId: string): boolean {
    return this.expandedAffectedSymbols.has(symbolId);
  }

  get totalAffectedSymbols(): number {
    return this.symbolImpactResult?.files.reduce(
      (total, file) =>
        total + file.symbols.reduce(
          (count, symbol) => count + symbol.affectedSymbols.length,
          0
        ),
      0
    ) ?? 0;
  }

  get totalDirectSymbolDependencies(): number {
    return this.symbolImpactResult?.files.reduce(
      (total, file) =>
        total + file.symbols.reduce(
          (count, symbol) => count + symbol.directDependencies,
          0
        ),
      0
    ) ?? 0;
  }

  get totalIndirectSymbolDependencies(): number {
    return this.symbolImpactResult?.files.reduce(
      (total, file) =>
        total + file.symbols.reduce(
          (count, symbol) => count + symbol.indirectDependencies,
          0
        ),
      0
    ) ?? 0;
  }

  getConfidenceClass(confidence: string): string {
    return (confidence || 'unknown').toLowerCase().replace(/_/g, '-');
  }

  getSymbolChangeClass(changeType: string): string {
    return (changeType || 'unknown').toLowerCase().replace(/_/g, '-');
  }

  /**
 * Get the authoritative symbol change classification.
 *
 * The base-versus-head comparison is preferred over line mapping.
 * Line mapping remains the fallback for backward compatibility.
 */
getAuthoritativeSymbolChangeType(
  filePath: string,
  symbol: ChangedSymbol
): string {

  const comparison = this.symbolImpactResult?.symbolComparison;

  if (!comparison?.changes?.length) {
    return symbol.changeType;
  }

  // First try matching the exact AST symbol ID.
  const exactMatch = comparison.changes.find(change =>
    change.filePath === filePath &&
    (
      change.after?.id === symbol.id ||
      change.before?.id === symbol.id
    )
  );

  if (exactMatch) {
    return exactMatch.changeType;
  }

  // Fallback for symbols whose IDs differ between revisions.
    const identityMatch = comparison.changes.find(change =>
      change.filePath === filePath &&
      change.qualifiedName === symbol.qualifiedName &&
      change.kind === symbol.kind
    );

    return identityMatch?.changeType ?? symbol.changeType;
  }

  // --------------------------------------------------
  // TrackBy functions
  // --------------------------------------------------

  trackByFilePath(
    index: number,
    file: PullRequestChangedFile
  ): string {
    return file.filePath || String(index);
  }

  trackByImpactPath(
    index: number,
    file: PullRequestFileImpact
  ): string {
    return file.filePath || String(index);
  }

  trackByChangePath(
    index: number,
    file: CodeChangeFile
  ): string {
    return file.filePath || String(index);
  }

  trackByCompatibilityPath(
    index: number,
    file: { filePath: string }
  ): string {
    return file.filePath || String(index);
  }

  trackByCompatibilityChange(
    index: number,
    change: CompatibilityDetail
  ): string {
    return `${change.lineNumber}-${change.changeType}-${index}`;
  }

  trackByDependencyNode(
    index: number,
    node: DependencyGraphNode
  ): string {
    return node.id || String(index);
  }

  trackByPositionedNode(
    index: number,
    item: PositionedDependencyNode
  ): string {
    return item.node.id || String(index);
  }

  trackByDependencyEdge(
    index: number,
    edge: DependencyGraphEdge
  ): string {
    return `${edge.source}-${edge.target}-${index}`;
  }
}


