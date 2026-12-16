import React, { useEffect, useRef, useState } from 'react';
import { FestiveGarland, GarlandPhoto } from './PhotoMemories.jsx';

// Measure after the complete commit: the parent section and following grid sibling
// refs are not yet attached during this child component's layout effect.
export function RowGarlands({ sectionRef, gridRef, memories }) {
  const [rows, setRows] = useState([]);
  const frame = useRef(0);
  useEffect(() => {
    const section = sectionRef.current, grid = gridRef.current;
    if (!section || !grid) return;
    function measure() {
      const rootSize = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
      const origin = section.getBoundingClientRect();
      const viewport = document.documentElement.clientWidth;
      const decoration = getComputedStyle(section);
      const photoWidth = (parseFloat(decoration.getPropertyValue('--hanging-photo-width')) || 8.5) * rootSize;
      const gap = (parseFloat(decoration.getPropertyValue('--hanging-photo-gap')) || 3.125) * rootSize;
      const edge = rootSize;
      const groups = [];
      for (const child of grid.children) {
        const rect = child.getBoundingClientRect();
        let row = groups.find(r => Math.abs(r.y - rect.top) < 1);
        if (!row) { row = { y: rect.top, left: rect.left, right: rect.right }; groups.push(row); }
        else { row.left = Math.min(row.left, rect.left); row.right = Math.max(row.right, rect.right); }
      }
      const next = groups.map(r => {
        const leftRoom=r.left-photoWidth-edge, rightRoom=viewport-r.right-photoWidth-edge;
        const minGap=.625*rootSize;
        return {
          top: (r.y - origin.top) / rootSize,
          left: leftRoom >= minGap ? (r.left-photoWidth-Math.min(gap,leftRoom))/rootSize : null,
          right: rightRoom >= minGap ? (r.right+Math.min(gap,rightRoom))/rootSize : null,
        };
      });
      setRows(old => JSON.stringify(old) === JSON.stringify(next) ? old : next);
    }
    const schedule = () => { cancelAnimationFrame(frame.current); frame.current = requestAnimationFrame(measure); };
    measure();
    const observer = new ResizeObserver(schedule);
    observer.observe(section); observer.observe(grid);
    for (const child of grid.children) observer.observe(child);
    window.addEventListener('resize', schedule);
    return () => { observer.disconnect(); window.removeEventListener('resize', schedule); cancelAnimationFrame(frame.current); };
  }, [sectionRef, gridRef]);

  return <div className="row-garlands" aria-hidden="true">
    {rows.map((row, index) => <div className="nomination-row-garland" key={index} style={{ top: 'calc(' + row.top + 'rem - 1rem)' }}>
      <FestiveGarland />
      {index === 1 && row.left !== null && <GarlandPhoto step={memories.step} offset={17 + index * 51} note={index ? 'это было хорошо ♡' : 'свои, родные'} className="row-photo row-photo-left" style={{ left: row.left + 'rem' }} />}
      {index === 0 && row.right !== null && <GarlandPhoto step={memories.step} offset={124 + index * 58} note={index ? 'в наш личный архив' : 'ещё тот самый день'} className="row-photo row-photo-right" style={{ left: row.right + 'rem' }} />}
    </div>)}
  </div>;
}
