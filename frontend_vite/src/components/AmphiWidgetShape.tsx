import React from 'react';
import { BaseBoxShapeUtil, HTMLContainer, DefaultSizeStyle, T, Rectangle2d } from '@tldraw/editor';
import type { TLBaseShape } from '@tldraw/editor';
import { Move, Maximize2, Minimize2, X } from 'lucide-react';

export type AmphiWidgetShape = TLBaseShape<'amphiWidget', {
  w: number;
  h: number;
  widgetType: string;
  widgetTitle: string;
  minimized: boolean;
  size: 's' | 'm' | 'l' | 'xl';
}>;

export class AmphiWidgetShapeUtil extends BaseBoxShapeUtil<AmphiWidgetShape> {
  static override type = 'amphiWidget' as const;

  static override props = {
    w: T.number,
    h: T.number,
    widgetType: T.string,
    widgetTitle: T.string,
    minimized: T.boolean,
    size: DefaultSizeStyle
  };

  override getDefaultProps(): AmphiWidgetShape['props'] {
    return {
      w: 150,
      h: 150,
      widgetType: 'theory',
      widgetTitle: 'Theory',
      minimized: false,
      size: 's'
    };
  }

  override onBeforeUpdate(prev: AmphiWidgetShape, next: AmphiWidgetShape) {
    if (prev.props.size !== next.props.size) {
      let newDim = 150;
      if (next.props.size === 'm') newDim = 300;
      else if (next.props.size === 'l') newDim = 500;
      else if (next.props.size === 'xl') newDim = 800;
      return { ...next, props: { ...next.props, w: newDim, h: newDim } };
    }
    return next;
  }

  override getGeometry(shape: AmphiWidgetShape) {
    return new Rectangle2d({
      width: shape.props.w,
      height: shape.props.minimized ? 40 : shape.props.h,
      isFilled: true
    });
  }

  override getIndicatorPath(shape: AmphiWidgetShape) {
    const path = new Path2D();
    const h = shape.props.minimized ? 40 : shape.props.h;
    path.rect(0, 0, shape.props.w, h);
    return path;
  }

  override component(shape: AmphiWidgetShape) {
    const handleMinimize = (e: React.PointerEvent | React.MouseEvent) => {
      e.stopPropagation();
      this.editor.updateShape({
        id: shape.id,
        type: 'amphiWidget',
        props: { minimized: !shape.props.minimized }
      });
    };

    const handleClose = (e: React.PointerEvent | React.MouseEvent) => {
      e.stopPropagation();
      this.editor.deleteShape(shape.id);
    };

    return (
      <HTMLContainer
        id={shape.id}
        style={{
          width: shape.props.w,
          height: shape.props.minimized ? 40 : shape.props.h,
          pointerEvents: 'all'
        }}
        className="bg-slate-900/95 border border-slate-800 rounded-2xl overflow-hidden flex flex-col shadow-xl"
      >
        <div className="flex-none h-10 px-3 bg-slate-900/50 border-b border-slate-800 flex items-center justify-between cursor-move text-slate-300">
          <div className="flex items-center gap-2">
            <Move size={14} className="text-slate-500" />
            <span className="text-xs font-medium uppercase tracking-wider">{shape.props.widgetTitle}</span>
          </div>
          <div className="flex items-center gap-2">
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleMinimize}
              className="p-1 hover:bg-slate-800 rounded text-slate-400 hover:text-slate-300 transition-colors"
            >
              {shape.props.minimized ? <Maximize2 size={14} /> : <Minimize2 size={14} />}
            </button>
            <button
              onPointerDown={(e) => e.stopPropagation()}
              onClick={handleClose}
              className="p-1 hover:bg-rose-500/20 rounded text-slate-400 hover:text-rose-400 transition-colors"
            >
              <X size={14} />
            </button>
          </div>
        </div>

        {!shape.props.minimized && (
          <div
            className="flex-1 p-4 overflow-auto flex flex-col items-center justify-center text-center gap-2"
            onPointerDown={(e) => e.stopPropagation()}
            onWheel={(e) => e.stopPropagation()}
          >
            <p className="text-xs text-slate-400">Widget: {shape.props.widgetType}</p>
            <p className="text-xs text-slate-500">Use the tldraw style panel (S/M/L/XL) to resize.</p>
          </div>
        )}
      </HTMLContainer>
    );
  }

  override indicator(shape: AmphiWidgetShape) {
    return (
      <rect 
        width={shape.props.w} 
        height={shape.props.minimized ? 40 : shape.props.h} 
        rx={16} 
        ry={16} 
      />
    );
  }
}
