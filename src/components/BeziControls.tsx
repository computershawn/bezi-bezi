import { useState, useRef, useEffect, useCallback } from 'react';

import {
  CANV_HT,
  CANV_WD,
  CTRL_SPLINE_NUM_POINTS,
  POINT_RADIUS,
  RADIUS,
} from '../constants';
import { useControls } from '../hooks/useControls';
import { CompValues, CtrlPoint, Point } from '../types';

const chIdx = [[1], null, null, [2, -1], null, [4]];

const a = 240;
const b = 220;
const c = 40;
const d = 300;
const blep0 = [
  {
    x: a,
    y: CANV_HT / 2 - b,
    child: [1],
  },
  {
    x: a + c,
    y: CANV_HT / 2 - b + c,
    child: null,
  },
  {
    x: a + 3 * c,
    y: CANV_HT / 2,
    child: null,
  },
  {
    x: a,
    y: CANV_HT / 2,
    child: [2, -1],
  },
  {
    x: a + c,
    y: CANV_HT / 2 + b + c,
    child: null,
  },
  {
    x: a,
    y: CANV_HT / 2 + b,
    child: [4],
  },
];

const blep1 = [
  {
    x: CANV_WD - a,
    y: CANV_HT / 2 - d,
    child: [1],
  },
  {
    x: CANV_WD - a - c,
    y: CANV_HT / 2 - d - c,
    child: null,
  },
  {
    x: CANV_WD - a - 2 * c,
    y: CANV_HT / 2 - 2 * c,
    child: null,
  },
  {
    x: CANV_WD - a,
    y: CANV_HT / 2,
    child: [2, -1],
  },
  {
    x: CANV_WD - a + c,
    y: CANV_HT / 2 + d - c,
    child: null,
  },
  {
    x: CANV_WD - a,
    y: CANV_HT / 2 + d,
    child: [4],
  },
];

const getBezierSegmentPoints = (
  p0: CtrlPoint,
  p1: CtrlPoint,
  p2: CtrlPoint,
  p3: CtrlPoint,
  num: number,
) => {
  const temp = [];
  for (let i = 0; i <= num; i++) {
    const t = i / num;
    const x =
      Math.pow(1 - t, 3) * p0.x +
      3 * Math.pow(1 - t, 2) * t * p1.x +
      3 * (1 - t) * t * t * p2.x +
      t * t * t * p3.x;
    const y =
      Math.pow(1 - t, 3) * p0.y +
      3 * Math.pow(1 - t, 2) * t * p1.y +
      3 * (1 - t) * t * t * p2.y +
      t * t * t * p3.y;

    temp.push({ x, y });
  }

  return temp;
};

const getBezierSplinePoints = (pts: CtrlPoint[]) => {
  const n = (CTRL_SPLINE_NUM_POINTS - 1) / 2;
  const [p0, p1, p2, p3, p5, p6] = pts;
  const p4: CtrlPoint = {
    x: 2 * p3.x - p2.x,
    y: 2 * p3.y - p2.y,
    child: null,
  };
  const bezierPoints1 = getBezierSegmentPoints(p0, p1, p2, p3, n);
  const tempSet = getBezierSegmentPoints(p3, p4, p5, p6, n);

  // First point in tempSet is a redundant duplicate of last point in bezierPoints2
  // We can use array destructuring to throw out the first point in tempSet
  const bezierPoints2 = tempSet.slice(1);

  return [...bezierPoints1, ...bezierPoints2];
};

const BeziControls = ({
  comp,
  points,
  setBeziCtrlPts,
  setBeziCtrlPts1,
}: {
  comp: CompValues | null;
  points: [CtrlPoint[], CtrlPoint[]];
  setBeziCtrlPts: (pts: CtrlPoint[]) => void;
  setBeziCtrlPts1: (pts: CtrlPoint[]) => void;
}) => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const prevCompIdRef = useRef<string | null | undefined>(undefined);
  const [offsets, setOffsets] = useState({ x: 0, y: 0 });
  const [dragIndex, setDragIndex] = useState(-1);
  const [hoverPoint, setHoverPoint] = useState({ group: -1, index: -1 });
  const [childDeltas, setChildDeltas] = useState({ x: 0, y: 0 });
  const { comps, loadingComps, pathsChecked } = useControls();

  const drawBeziers = (pts0: Point[], pts1: Point[]) => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (ctx) {
      ctx.beginPath();
      ctx.strokeStyle = '#FF0000';
      ctx.moveTo(pts0[0].x, pts0[0].y);
      for (let j = 1; j < pts0.length; j++) {
        ctx.lineTo(pts0[j].x, pts0[j].y);
      }
      ctx.stroke();

      ctx.beginPath();
      ctx.strokeStyle = '#0000FF';
      ctx.moveTo(pts1[0].x, pts1[0].y);
      for (let j = 1; j < pts1.length; j++) {
        ctx.lineTo(pts1[j].x, pts1[j].y);
      }
      ctx.stroke();
    }
  };

  const eraser = useCallback(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    if (canvas && ctx) {
      ctx.clearRect(0, 0, canvas.width, canvas.height);
    }
  }, []);

  const userHasNoComps = !loadingComps && comps.length === 0;

  // Load control points from the saved composition when the selected comp changes.
  useEffect(() => {
    const currentCompId = comp?.id || null;

    if (currentCompId !== prevCompIdRef.current) {
      prevCompIdRef.current = currentCompId;

      if (comp?.curveSetPoints) {
        const csp = comp.curveSetPoints;
        setBeziCtrlPts([
          { x: csp.pt1.x, y: csp.pt1.y, child: chIdx[0] },
          { x: csp.pt4.x, y: csp.pt4.y, child: chIdx[1] },
          { x: csp.pt5.x, y: csp.pt5.y, child: chIdx[2] },
          { x: csp.pt2.x, y: csp.pt2.y, child: chIdx[3] },
          { x: csp.pt6.x, y: csp.pt6.y, child: chIdx[4] },
          { x: csp.pt3.x, y: csp.pt3.y, child: chIdx[5] },
        ]);
      }
    }
  }, [comp?.id, comp?.curveSetPoints, setBeziCtrlPts]);

  // Seed random control points once loading is resolved and there are no saved
  // comps and no points have been set yet (covers signed-out users and
  // signed-in users who have deleted all their compositions).
  // useEffect(() => {
  //   if (userHasNoComps && points[0].length === 0) {
  //     const randPts = chIdx.map((c) => ({
  //       x: Math.random() * CANV_WD,
  //       y: Math.random() * CANV_HT,
  //       child: c,
  //     }));
  //     setBeziCtrlPts(randPts);
  //   }
  //   if (userHasNoComps && points[1].length === 0) {
  //     const randPts = chIdx.map((c) => ({
  //       x: Math.random() * CANV_WD,
  //       y: Math.random() * CANV_HT,
  //       child: c,
  //     }));
  //     setBeziCtrlPts1(randPts);
  //   }
  // }, [userHasNoComps, points, setBeziCtrlPts, setBeziCtrlPts1]);

  // Temporarily hard-code control point placement
  useEffect(() => {
    if (userHasNoComps && points[0].length === 0) {
      setBeziCtrlPts(blep0);
    }
    if (userHasNoComps && points[1].length === 0) {
      setBeziCtrlPts1(blep1);
    }
  }, [userHasNoComps, points, setBeziCtrlPts, setBeziCtrlPts1]);

  useEffect(() => {
    const canvas = canvasRef.current;
    const ctx = canvas?.getContext('2d');
    const renderBezierControls = (groupIndex: number) => {
      if (ctx) {
        points[groupIndex].forEach((pt, i) => {
          // Circle around currently hovered point
          if (i === hoverPoint.index && groupIndex === hoverPoint.group) {
            ctx.strokeStyle = '#00ffff';
            ctx.fillStyle = '#00ffff10';
            ctx.beginPath();
            ctx.arc(pt.x, pt.y, RADIUS, 0, 2 * Math.PI);
            ctx.stroke();
            ctx.fill();
          }
          // Circle around anchors and control points
          ctx.strokeStyle = '#00ffff';
          ctx.fillStyle = '#00ffffff';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, POINT_RADIUS, 0, 2 * Math.PI);
          ctx.stroke();
          if (pt.child !== null) {
            ctx.fill();
          }
          if (pt.child !== null) {
            // Circle from anchor to control point
            const childIndex = pt.child[0];
            const px = pt.x;
            const py = pt.y;
            const child0x = points[groupIndex][childIndex].x;
            const child0y = points[groupIndex][childIndex].y;
            const dx = px - child0x;
            const dy = py - child0y;
            const r = Math.sqrt(dx * dx + dy * dy);
            ctx.strokeStyle = '#00000020';
            ctx.beginPath();
            ctx.arc(px, py, r, 0, 2 * Math.PI);
            ctx.stroke();

            // Line from anchor to control point
            ctx.beginPath();
            ctx.strokeStyle = '#ff00ff';
            ctx.moveTo(px, py);
            ctx.lineTo(child0x, child0y);
            ctx.stroke();

            if (pt.child.length > 1) {
              // Line from anchor to unused control point
              const child1x = 2 * px - child0x;
              const child1y = 2 * py - child0y;
              ctx.beginPath();
              ctx.strokeStyle = '#ff00ff80';
              ctx.moveTo(pt.x, pt.y);
              ctx.lineTo(child1x, child1y);
              ctx.stroke();

              // Circle around unused control point
              ctx.fillStyle = '#ff00ff70';
              ctx.beginPath();
              ctx.arc(child1x, child1y, 0.5 * POINT_RADIUS, 0, 2 * Math.PI);
              ctx.fill();
            }
          }
        });
      }
    };

    if (ctx && points[0]?.length && points[1]?.length) {
      eraser();
      renderBezierControls(0);
      renderBezierControls(1);
      const spline0Points = getBezierSplinePoints(points[0]);
      const spline1Points = getBezierSplinePoints(points[1]);
      drawBeziers(spline0Points, spline1Points);
    }
  }, [eraser, hoverPoint, points]);

  // const getNearest = (mouseX: number, mouseY: number, boundRadius: number) => {
  //   if (points[0].length === 0) return -1;

  //   let dx = mouseX - points[0][0].x;
  //   let dy = mouseY - points[0][0].y;
  //   let d = Math.sqrt(dx * dx + dy * dy);
  //   let index = d <= boundRadius ? 0 : -1;

  //   for (let i = 1; i < points[0].length; i++) {
  //     dx = mouseX - points[0][i].x;
  //     dy = mouseY - points[0][i].y;
  //     const dist = Math.sqrt(dx * dx + dy * dy);
  //     if (dist < d) {
  //       d = dist;
  //       index = i;
  //     }
  //   }

  //   if (d <= boundRadius) {
  //     return index;
  //   }

  //   return -1;
  // };

  const getNearest = (mouseX: number, mouseY: number, boundRadius: number) => {
    if (points[0].length === 0 || points[1].length === 0) {
      return { group: -1, index: -1 };
    }

    let dx0 = mouseX - points[0][0].x;
    let dy0 = mouseY - points[0][0].y;
    let d0 = Math.sqrt(dx0 * dx0 + dy0 * dy0);
    let index = d0 <= boundRadius ? 0 : -1;

    for (let i = 1; i < points[0].length; i++) {
      dx0 = mouseX - points[0][i].x;
      dy0 = mouseY - points[0][i].y;
      const dist = Math.sqrt(dx0 * dx0 + dy0 * dy0);
      if (dist < d0) {
        d0 = dist;
        index = i;
      }
    }

    if (d0 <= boundRadius) {
      return { group: 0, index };
    }

    let dx1 = mouseX - points[1][0].x;
    let dy1 = mouseY - points[1][0].y;
    let d1 = Math.sqrt(dx1 * dx1 + dy1 * dy1);
    index = d1 <= boundRadius ? 0 : -1;

    for (let i = 1; i < points[1].length; i++) {
      dx1 = mouseX - points[1][i].x;
      dy1 = mouseY - points[1][i].y;
      const dist = Math.sqrt(dx1 * dx1 + dy1 * dy1);
      if (dist < d1) {
        d1 = dist;
        index = i;
      }
    }

    if (d1 <= boundRadius) {
      return { group: 1, index };
    }

    return { group: -1, index: -1 };
  };

  // const handleMouseDown = (ev: React.MouseEvent<HTMLCanvasElement>) => {
  //   const canvas = canvasRef.current;
  //   if (!canvas) return null;

  //   const rect = canvas.getBoundingClientRect();
  //   const mouseX = ev.clientX - rect.left;
  //   const mouseY = ev.clientY - rect.top;

  //   const nearest = getNearest(mouseX, mouseY, RADIUS);
  //   if (nearest.index !== -1) {
  //     setDragIndex(nearest.index);
  //     setOffsets({
  //       x: mouseX - points[0][nearest.index].x,
  //       y: mouseY - points[0][nearest.index].y,
  //     });

  //     if (points[0][nearest.index].child !== null) {
  //       const j = points[0][nearest.index].child[0];
  //       const x1 = points[0][nearest.index].x;
  //       const x0 = points[0][j].x;
  //       const y1 = points[0][nearest.index].y;
  //       const y0 = points[0][j].y;
  //       setChildDeltas({ x: x1 - x0, y: y1 - y0 });
  //     }
  //   }
  // };
  const handleMouseDown = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const mouseX = ev.clientX - rect.left;
    const mouseY = ev.clientY - rect.top;

    // const nearest = getNearest(mouseX, mouseY, RADIUS);
    const { group, index } = getNearest(mouseX, mouseY, RADIUS);

    if (group !== -1 && index !== -1) {
      setDragIndex(index);
      setOffsets({
        x: mouseX - points[group][index].x,
        y: mouseY - points[group][index].y,
      });

      if (points[group][index].child !== null) {
        const j = points[group][index].child[0];
        const x1 = points[group][index].x;
        const x0 = points[group][j].x;
        const y1 = points[group][index].y;
        const y0 = points[group][j].y;
        setChildDeltas({ x: x1 - x0, y: y1 - y0 });
      }
    }
  };

  const handleMouseMove = (ev: React.MouseEvent<HTMLCanvasElement>) => {
    const canvas = canvasRef.current;
    if (!canvas) return null;

    const rect = canvas.getBoundingClientRect();
    const mouseX = ev.clientX - rect.left;
    const mouseY = ev.clientY - rect.top;
    const nearest = getNearest(mouseX, mouseY, RADIUS);
    setHoverPoint(nearest);

    if (dragIndex !== -1) {
      const rect = canvas.getBoundingClientRect();
      const mouseX = ev.clientX - rect.left;
      const mouseY = ev.clientY - rect.top;

      // Update coordinates of the current point
      const temp = points[nearest.group].map((pt, i) => {
        if (i !== dragIndex) {
          return pt;
        }

        return {
          ...pt,
          x: mouseX - offsets.x,
          y: mouseY - offsets.y,
        };
      });

      // Update coordinates of the current point's child if applicable
      const currentPoint = points[nearest.group][dragIndex];
      if (currentPoint.child !== null) {
        const childIndex = currentPoint.child[0];
        temp[childIndex].x = currentPoint.x - childDeltas.x;
        temp[childIndex].y = currentPoint.y - childDeltas.y;
      }

      if (nearest.group === 0) {
        setBeziCtrlPts(temp);
      }

      if (nearest.group === 1) {
        setBeziCtrlPts1(temp);
      }
    }
  };

  const handleMouseUp = () => {
    setDragIndex(-1);
  };

  const left = 60;

  return (
    <canvas
      ref={canvasRef}
      width={CANV_WD}
      height={CANV_HT}
      style={{
        position: 'absolute',
        top: '8px',
        left: `${left}px`,
        display: pathsChecked ? 'block' : 'none',
      }}
      onMouseDown={handleMouseDown}
      onMouseMove={handleMouseMove}
      onMouseUp={handleMouseUp}
    />
  );
};

export default BeziControls;
