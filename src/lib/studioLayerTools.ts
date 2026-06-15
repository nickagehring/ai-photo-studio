export const MOVE_LAYER_TOOL_ID = "move-layer";

export function isMoveLayerToolId(toolId: string | null): boolean {
  return toolId === MOVE_LAYER_TOOL_ID;
}
