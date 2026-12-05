import type { AdaptiveWitnessTree, WitnessTreeNode } from "@verispan/core";
import type { WitnessRecord } from "@verispan/schema";

export function collectLeafWitnesses(tree: AdaptiveWitnessTree | null): readonly WitnessRecord[] {
  if (!tree) return [];
  const leaves: WitnessRecord[] = [];
  const visit = (node: WitnessTreeNode) => {
    if (node.children.length === 0) {
      leaves.push(node.witness);
      return;
    }
    for (const child of node.children) {
      visit(child);
    }
  };
  visit(tree.root);
  return leaves;
}

export function isOverlayInvalidatedByResize(
  renderedContainerSize: { width: number; height: number } | null,
  currentContainerSize: { width: number; height: number } | null
): boolean {
  if (!renderedContainerSize || !currentContainerSize) return false;
  return (
    Math.abs(renderedContainerSize.width - currentContainerSize.width) > 2 ||
    Math.abs(renderedContainerSize.height - currentContainerSize.height) > 2
  );
}
