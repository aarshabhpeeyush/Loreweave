import { Handle, Position } from '@xyflow/react';

/** Four connection handles; the canvas uses loose connection mode so any side can link to any side. */
export function NodeHandles({ color }: { color: string }) {
  const style = { background: color };
  return (
    <>
      <Handle id="top" type="source" position={Position.Top} style={style} />
      <Handle id="right" type="source" position={Position.Right} style={style} />
      <Handle id="bottom" type="source" position={Position.Bottom} style={style} />
      <Handle id="left" type="source" position={Position.Left} style={style} />
    </>
  );
}
