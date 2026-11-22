import {
  Component,
  OnInit,
  ChangeDetectorRef,
  inject
} from '@angular/core';

import { FormsModule } from '@angular/forms';

import { ProjectService } from '../../services/project.service';

import {
  Project,
  ImpactAnalysisResponse,
  AffectedFile,
  DependencyGraphResponse,
  DependencyGraphNode
} from '../../models/project.model';

interface PositionedNode extends DependencyGraphNode {
  x: number;
  y: number;
}

interface VisualEdge {
  source: string;
  target: string;
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

@Component({
  selector: 'app-impact-analysis',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './impact-analysis.html',
  styleUrl: './impact-analysis.scss'
})
export class ImpactAnalysisComponent implements OnInit {

  private readonly projectService = inject(ProjectService);
  private readonly cdr = inject(ChangeDetectorRef);

  projects: Project[] = [];

  selectedProjectId = '';
  filePath = '';

  impactResult: ImpactAnalysisResponse | null = null;

  graphResult: DependencyGraphResponse | null = null;
  graphNodes: PositionedNode[] = [];
  graphEdges: VisualEdge[] = [];

  selectedNodeId = '';

  loadingProjects = false;
  analyzing = false;
  graphLoading = false;
  graphVisible = false;

  errorMessage = '';
  graphErrorMessage = '';

  ngOnInit(): void {
    this.loadProjects();
  }

  // Load registered repositories
  loadProjects(): void {
    this.loadingProjects = true;
    this.errorMessage = '';

    this.projectService.getProjects().subscribe({
      next: (projects) => {
        this.projects = projects;
        this.loadingProjects = false;

        if (projects.length > 0) {
          this.selectedProjectId = projects[0].id;
        }

        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Project loading failed:', error);

        this.loadingProjects = false;
        this.errorMessage =
          'Unable to load projects. Please check the backend.';

        this.cdr.markForCheck();
      }
    });
  }

  // Analyze impact of changing a source file
  analyzeImpact(): void {
    if (!this.selectedProjectId || !this.filePath.trim()) {
      this.errorMessage =
        'Please select a project and enter a file path.';
      return;
    }

    this.analyzing = true;
    this.errorMessage = '';
    this.impactResult = null;

    this.projectService.analyzeImpact(
      this.selectedProjectId,
      this.filePath.trim()
    ).subscribe({
      next: (result) => {
        this.impactResult = result;
        this.analyzing = false;

        // Refresh graph highlighting if it is already visible
        if (this.graphResult) {
          this.selectGraphNode(result.changedFile);
        }

        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Impact analysis failed:', error);

        this.analyzing = false;

        this.errorMessage =
          error.error?.message ||
          error.error?.detail ||
          'Impact analysis failed. Verify that the repository is cloned and the file path is correct.';

        this.cdr.markForCheck();
      }
    });
  }

  // Load dependency graph for the selected repository
  loadDependencyGraph(): void {
    if (!this.selectedProjectId) {
      this.graphErrorMessage = 'Please select a repository first.';
      return;
    }

    this.graphLoading = true;
    this.graphErrorMessage = '';
    this.graphVisible = true;

    this.projectService.getDependencyGraph(
      this.selectedProjectId
    ).subscribe({
      next: (result) => {
        this.graphResult = result;
        this.createGraphLayout(result);

        const changedFile = this.impactResult?.changedFile;

        if (changedFile && result.nodes.some(node => node.id === changedFile)) {
          this.selectedNodeId = changedFile;
        } else {
          this.selectedNodeId = result.nodes[0]?.id ?? '';
        }

        this.graphLoading = false;
        this.cdr.markForCheck();
      },
      error: (error) => {
        console.error('Dependency graph loading failed:', error);

        this.graphLoading = false;
        this.graphErrorMessage =
          error.error?.message ||
          error.error?.detail ||
          'Unable to load dependency graph. Make sure the repository has been cloned.';

        this.cdr.markForCheck();
      }
    });
  }

  // Arrange graph nodes around a circle for the SVG visualization
  private createGraphLayout(result: DependencyGraphResponse): void {
    const centerX = 600;
    const centerY = 410;
    const radius = result.nodes.length > 12 ? 325 : 250;

    this.graphNodes = result.nodes.map((node, index) => {
      const angle =
        (2 * Math.PI * index / Math.max(result.nodes.length, 1)) -
        Math.PI / 2;

      return {
        ...node,
        x: centerX + radius * Math.cos(angle),
        y: centerY + radius * Math.sin(angle)
      };
    });

    const nodeMap = new Map(
      this.graphNodes.map(node => [node.id, node])
    );

    this.graphEdges = result.edges
      .map(edge => {
        const sourceNode = nodeMap.get(edge.source);
        const targetNode = nodeMap.get(edge.target);

        if (!sourceNode || !targetNode) {
          return null;
        }

        return {
          source: edge.source,
          target: edge.target,
          x1: sourceNode.x,
          y1: sourceNode.y,
          x2: targetNode.x,
          y2: targetNode.y
        };
      })
      .filter((edge): edge is VisualEdge => edge !== null);
  }

  // Select a node in the graph
  selectGraphNode(nodeId: string): void {
    this.selectedNodeId = nodeId;
    this.cdr.markForCheck();
  }

  get selectedGraphNode(): PositionedNode | null {
    return this.graphNodes.find(
      node => node.id === this.selectedNodeId
    ) ?? null;
  }

  get selectedNodeIncoming(): string[] {
    return this.graphResult?.edges
      .filter(edge => edge.target === this.selectedNodeId)
      .map(edge => edge.source) ?? [];
  }

  get selectedNodeOutgoing(): string[] {
    return this.graphResult?.edges
      .filter(edge => edge.source === this.selectedNodeId)
      .map(edge => edge.target) ?? [];
  }

  isChangedFile(nodeId: string): boolean {
    return this.impactResult?.changedFile === nodeId;
  }

  isAffectedFile(nodeId: string): boolean {
    return this.impactResult?.affectedFiles.some(
      file => file.filePath === nodeId
    ) ?? false;
  }

  // Get directly affected files
  get directAffectedFiles(): AffectedFile[] {
    return this.impactResult?.affectedFiles.filter(
      file => file.impactLevel === 'DIRECT'
    ) ?? [];
  }

  // Get indirectly affected files
  get indirectAffectedFiles(): AffectedFile[] {
    return this.impactResult?.affectedFiles.filter(
      file => file.impactLevel === 'INDIRECT'
    ) ?? [];
  }
}