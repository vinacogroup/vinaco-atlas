import { useEffect, useRef } from 'react';
import * as d3 from 'd3';
import { GraphNode, GraphEdge } from '../../types/graph';

interface ForceGraphProps {
  nodes: GraphNode[];
  edges: GraphEdge[];
  onNodeClick: (node: GraphNode) => void;
}

/** Neon palette on dark — saturated fills with readable labels */
const colorMap: Record<string, string> = {
  File: '#38bdf8',
  Function: '#4ade80',
  Class: '#fbbf24',
  Interface: '#f472b6',
};

const BG = '#080810';
const LINK_STROKE = 'rgba(34, 211, 238, 0.35)';
const LABEL_FILL = '#cbd5e1';
const NODE_RING = 'rgba(34, 211, 238, 0.85)';

interface SimNode extends d3.SimulationNodeDatum {
  id: string;
  name: string;
  type: string;
}

interface SimLink extends d3.SimulationLinkDatum<SimNode> {
  type: string;
}

export function ForceGraph({ nodes, edges, onNodeClick }: ForceGraphProps) {
  const svgRef = useRef<SVGSVGElement>(null);

  useEffect(() => {
    if (!svgRef.current || nodes.length === 0) return;

    const svg = d3.select(svgRef.current);
    const width = svgRef.current.clientWidth || 800;
    const height = svgRef.current.clientHeight || 600;

    svg.selectAll('*').remove();

    const simNodes: SimNode[] = nodes.map(n => ({
      ...n,
      name: n.name ?? '',
      type: n.type ?? 'Symbol',
    }));
    const nodeIds = new Set(simNodes.map(d => d.id));
    const simLinks: SimLink[] = edges
      .map(e => ({
        source: typeof e.source === 'string' ? e.source : e.source.id,
        target: typeof e.target === 'string' ? e.target : e.target.id,
        type: e.type ?? '',
      }))
      .filter(
        l =>
          nodeIds.has(String(l.source)) &&
          nodeIds.has(String(l.target)) &&
          String(l.source) !== String(l.target),
      );

    const simulation = d3
      .forceSimulation<SimNode>(simNodes)
      .force('link', d3.forceLink<SimNode, SimLink>(simLinks).id(d => d.id).distance(80))
      .force('charge', d3.forceManyBody().strength(-200))
      .force('center', d3.forceCenter(width / 2, height / 2))
      .force('collision', d3.forceCollide().radius(25));

    const g = svg.append('g');

    svg.call(
      d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.1, 4])
        .on('zoom', event => {
          g.attr('transform', event.transform);
        }) as d3.ZoomBehavior<SVGSVGElement, unknown>
    );

    const defs = svg.append('defs');
    const glow = defs
      .append('filter')
      .attr('id', 'node-glow')
      .attr('x', '-40%')
      .attr('y', '-40%')
      .attr('width', '180%')
      .attr('height', '180%');
    glow.append('feGaussianBlur').attr('stdDeviation', 1.2).attr('result', 'blur');
    const feMerge = glow.append('feMerge');
    feMerge.append('feMergeNode').attr('in', 'blur');
    feMerge.append('feMergeNode').attr('in', 'SourceGraphic');

    const link = g
      .append('g')
      .selectAll('line')
      .data(simLinks)
      .join('line')
      .attr('stroke', LINK_STROKE)
      .attr('stroke-opacity', 0.85)
      .attr('stroke-width', 1.25);

    const node = g
      .append('g')
      .selectAll<SVGGElement, SimNode>('g')
      .data(simNodes)
      .join('g')
      .style('cursor', 'pointer')
      .on('click', (_, d) => {
        const originalNode = nodes.find(n => n.id === d.id);
        if (originalNode) onNodeClick(originalNode);
      });

    node
      .append('circle')
      .attr('r', 13)
      .attr('fill', d => colorMap[d.type] || '#64748b')
      .attr('stroke', NODE_RING)
      .attr('stroke-width', 1.5)
      .attr('filter', 'url(#node-glow)');

    node
      .append('text')
      .text(d => {
        const label = d.name ?? '';
        return label.length > 15 ? `${label.slice(0, 15)}…` : label;
      })
      .attr('x', 18)
      .attr('y', 4)
      .attr('font-size', '10px')
      .attr('font-family', 'JetBrains Mono, ui-monospace, monospace')
      .attr('fill', LABEL_FILL);

    simulation.on('tick', () => {
      link
        .attr('x1', d => (d.source as SimNode).x ?? 0)
        .attr('y1', d => (d.source as SimNode).y ?? 0)
        .attr('x2', d => (d.target as SimNode).x ?? 0)
        .attr('y2', d => (d.target as SimNode).y ?? 0);

      node.attr('transform', d => `translate(${d.x ?? 0},${d.y ?? 0})`);
    });

    return () => {
      simulation.stop();
    };
  }, [nodes, edges, onNodeClick]);

  if (nodes.length === 0) {
    return (
      <div className="flex h-full items-center justify-center px-6 text-center text-sm text-slate-400">
        <p>
          No nodes to display.{' '}
          <span className="text-cyan-300/80">Select a repository</span> to load the graph.
        </p>
      </div>
    );
  }

  return <svg ref={svgRef} className="h-full w-full" style={{ backgroundColor: BG }} aria-label="Code graph" />;
}
