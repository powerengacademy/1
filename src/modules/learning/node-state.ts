import type { NodeStatus } from './path';

/**
 * @module modules/learning/node-state
 * The DISPLAY state of a curriculum node. Reuses the engine's computed
 * ObjectiveNode.status (no duplicated logic, no new behavior — the path stays
 * open; 'in_preparation' = no content yet, not a prerequisite gate) and only
 * overlays 'needs_review' when servable cards are due. Pure + presentation-only.
 */

export type NodeState = NodeStatus | 'needs_review';

export function displayNodeState(o: {
  status: NodeStatus;
  dueReviewCount: number;
  servable: boolean;
}): NodeState {
  // A mastered node STAYS green — due reviews render as the amber pip on top
  // of the check, never by demoting the whole node back to the orange retry
  // icon (live report: a just-finished objective read as "try again").
  if (o.status === 'mastered') return 'mastered';
  if (o.servable && o.dueReviewCount > 0) return 'needs_review';
  return o.status;
}

export const NODE_STATE_LABEL: Record<NodeState, string> = {
  locked: 'Locked',
  in_preparation: 'In preparation',
  available: 'Not started',
  in_progress: 'In progress',
  mastered: 'Mastered',
  needs_review: 'Review due',
};
