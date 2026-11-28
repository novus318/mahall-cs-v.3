"use client";

import { useCallback, useEffect, useMemo, useState } from 'react';
import {
    ReactFlow,
    ReactFlowProvider,
    Controls,
    Background,
    BackgroundVariant,
    useNodesState,
    useEdgesState,
    useReactFlow,
    useNodesInitialized,
    Position,
    type Node,
    type Edge,
} from '@xyflow/react';
import '@xyflow/react/dist/style.css';

import MemberNode from '@/components/dashboard/MemberNode';
import MarriageNode from '@/components/dashboard/MarriageNode';
import HouseTreeNode from '@/components/dashboard/HouseTreeNode';
import {
    EDGE_STYLES,
    buildFamilyGraph,
    buildHouseGraph,
    layoutFamilyGraph,
    layoutHouseGraph,
    type PositionedTreeNode,
    type TreeEdge,
    type TreeFamily,
    type TreeHouse,
    type TreeMember,
} from '@/lib/family-tree';

const nodeTypes = {
    member: MemberNode,
    marriage: MarriageNode,
    houseRoot: HouseTreeNode,
    houseNode: HouseTreeNode,
    familyRoot: HouseTreeNode,
};

export interface FamilyTreeProps {
    /** `family` = Family -> Houses -> Household, `house` = House -> Household */
    mode: 'family' | 'house';
    family?: TreeFamily | null;
    houses?: TreeHouse[];
    house?: TreeHouse | null;
    members: TreeMember[];
    onMemberClick?: (memberId: string) => void;
    /** Called for every clicked node (house nodes included). */
    onNodeClick?: (node: Node) => void;
    className?: string;
}

const toFlowNode = (node: PositionedTreeNode): Node => ({
    id: node.id,
    type:
        node.kind === 'member'
            ? 'member'
            : node.kind === 'marriage'
              ? 'marriage'
              : node.kind === 'family'
                ? 'familyRoot'
                : 'houseNode',
    position: node.position,
    data: node.data,
    style: { width: node.width, height: node.height },
    sourcePosition: Position.Bottom,
    targetPosition: Position.Top,
});

const toFlowEdge = (edge: TreeEdge): Edge => {
    const style = EDGE_STYLES[edge.kind];
    return {
        id: edge.id,
        source: edge.source,
        target: edge.target,
        sourceHandle: edge.sourceHandle,
        targetHandle: edge.targetHandle,
        type: 'smoothstep',
        style: {
            stroke: style.stroke,
            strokeWidth: style.strokeWidth,
            ...(style.dashed ? { strokeDasharray: '5 5' } : {}),
        },
    };
};

/**
 * Interactive family tree.
 *
 * Relationship construction (buildFamilyGraph / buildHouseGraph) and layout
 * (layoutFamilyGraph / layoutHouseGraph) are kept completely separate from
 * presentation, so the graph can be rebuilt deterministically whenever the
 * underlying data changes.
 */
export function FamilyTree({
    mode,
    family,
    houses,
    house,
    members,
    onMemberClick,
    onNodeClick,
    className,
}: FamilyTreeProps) {
    const graph = useMemo(() => {
        if (mode === 'family') {
            return buildFamilyGraph(
                family ?? { _id: 'family', name: 'Family' },
                houses ?? [],
                members
            );
        }
        return buildHouseGraph(house ?? { _id: 'house', name: 'House' }, members);
    }, [mode, family, houses, house, members]);

    const flow = useMemo(() => {
        const positioned =
            mode === 'family' ? layoutFamilyGraph(graph) : layoutHouseGraph(graph);
        return {
            nodes: positioned.nodes.map(toFlowNode),
            edges: positioned.edges.map(toFlowEdge),
        };
    }, [graph, mode]);

    const [nodes, setNodes, onNodesChange] = useNodesState<Node>(flow.nodes);
    const [edges, setEdges, onEdgesChange] = useEdgesState<Edge>(flow.edges);

    // Bumped whenever the underlying data changes so the canvas can re-fit.
    // It is deliberately NOT tied to the nodes state, otherwise every drag
    // would reset the zoom / pan of the user.
    const [fitKey, setFitKey] = useState(0);

    // Push the freshly computed graph into React Flow whenever the data changes
    useEffect(() => {
        setNodes(flow.nodes);
        setEdges(flow.edges);
        setFitKey((value) => value + 1);
    }, [flow, setNodes, setEdges]);

    const handleNodeClick = useCallback(
        (_: unknown, node: Node) => {
            if (node.data?.kind === 'member' && onMemberClick) {
                onMemberClick(String(node.data?.memberId ?? node.id));
            }
            onNodeClick?.(node);
        },
        [onMemberClick, onNodeClick]
    );

    return (
        <ReactFlowProvider>
            <FamilyTreeCanvas
                nodes={nodes}
                edges={edges}
                onNodesChange={onNodesChange}
                onEdgesChange={onEdgesChange}
                onNodeClick={handleNodeClick}
                fitKey={fitKey}
                className={className}
            />
        </ReactFlowProvider>
    );
}

function FamilyTreeCanvas({
    nodes,
    edges,
    onNodesChange,
    onEdgesChange,
    onNodeClick,
    fitKey,
    className,
}: {
    nodes: Node[];
    edges: Edge[];
    onNodesChange: any;
    onEdgesChange: any;
    onNodeClick: any;
    fitKey: number;
    className?: string;
}) {
    const { fitView } = useReactFlow();
    const nodesInitialized = useNodesInitialized();

    // Re-fit whenever the graph content changes (add / edit / delete / head change)
    useEffect(() => {
        if (!nodesInitialized) return;
        const handle = window.setTimeout(() => {
            fitView({ padding: 0.16, duration: 320, maxZoom: 1.1 });
        }, 60);
        return () => window.clearTimeout(handle);
    }, [nodesInitialized, fitKey, fitView]);

    return (
        <ReactFlow
            nodes={nodes}
            edges={edges}
            onNodesChange={onNodesChange}
            onEdgesChange={onEdgesChange}
            nodeTypes={nodeTypes}
            onNodeClick={onNodeClick}
            nodesDraggable
            nodesConnectable={false}
            elementsSelectable
            fitView
            fitViewOptions={{ padding: 0.16, maxZoom: 1.1 }}
            minZoom={0.15}
            maxZoom={1.6}
            proOptions={{ hideAttribution: true }}
            attributionPosition="bottom-right"
            className={className}
        >
            <Controls
                showInteractive={false}
                className="!rounded-lg !border-border !bg-card !shadow-sm"
            />
            <Background
                variant={BackgroundVariant.Dots}
                gap={22}
                size={1}
                color="var(--tree-grid)"
            />
        </ReactFlow>
    );
}

export default FamilyTree;
