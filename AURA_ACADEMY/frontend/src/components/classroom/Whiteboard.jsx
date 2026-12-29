import { useEffect, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from '../../context/AuthContext';
import { API_BASE } from '../../utils/classroom';

const W = 1280;
const H = 720;
const COLORS = ['#111827', '#dc2626', '#2563eb', '#16a34a'];
const SIZES = [2, 5, 10];

const clearCanvas = (canvas) => {
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, W, H);
};

// A segment uses 0-1 coordinates, so it looks the same on every screen size
const paint = (canvas, s) => {
  const ctx = canvas.getContext('2d');
  ctx.strokeStyle = s.tool === 'eraser' ? '#ffffff' : s.color;
  ctx.lineWidth = s.tool === 'eraser' ? s.size * 3 : s.size;
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  ctx.beginPath();
  ctx.moveTo(s.x0 * W, s.y0 * H);
  ctx.lineTo(s.x1 * W, s.y1 * H);
  ctx.stroke();
};

export default function Whiteboard({ roomId, canDraw }) {
  const { user } = useAuth();
  const canvasRef = useRef(null);
  const socketRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(SIZES[1]);
  const [tool, setTool] = useState('pen');
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    clearCanvas(canvas);

    const socket = io(API_BASE, { transports: ['websocket', 'polling'] });
    socketRef.current = socket;

    socket.on('connect', () => {
      setConnected(true);
      clearCanvas(canvas);
      socket.emit('join-whiteboard', {
        roomId,
        userId: user?._id || user?.id,
        userName: [user?.firstName, user?.lastName].filter(Boolean).join(' ') || 'User',
      });
      socket.emit('sync-canvas', { roomId });
    });
    socket.on('disconnect', () => setConnected(false));
    socket.on('canvas-state', ({ drawings = [] }) => {
      clearCanvas(canvas);
      drawings.forEach((d) => paint(canvas, d.data));
    });
    socket.on('draw', (s) => paint(canvas, s));
    socket.on('clear-canvas', () => clearCanvas(canvas));

    return () => {
      socket.disconnect();
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [roomId]);

  const point = (e) => {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: (e.clientX - r.left) / r.width, y: (e.clientY - r.top) / r.height };
  };

  const drawTo = (from, to) => {
    const seg = { roomId, x0: from.x, y0: from.y, x1: to.x, y1: to.y, color, size, tool };
    paint(canvasRef.current, seg);
    socketRef.current?.emit('draw', seg);
  };

  const onDown = (e) => {
    if (!canDraw) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    drawing.current = true;
    last.current = point(e);
    drawTo(last.current, last.current); // a tap makes a dot
  };

  const onMove = (e) => {
    if (!drawing.current) return;
    const p = point(e);
    drawTo(last.current, p);
    last.current = p;
  };

  const onUp = () => {
    drawing.current = false;
  };

  const clearAll = () => {
    clearCanvas(canvasRef.current);
    socketRef.current?.emit('clear-canvas', { roomId });
  };

  const save = () => {
    const a = document.createElement('a');
    a.href = canvasRef.current.toDataURL('image/png');
    a.download = 'whiteboard.png';
    a.click();
  };

  const btn = (active) => (active ? 'btn-primary' : 'btn-secondary');

  return (
    <div className='glass-card p-4 space-y-3'>
      <div className='flex flex-wrap items-center gap-2'>
        <h3 className='text-white font-semibold mr-2'>Whiteboard</h3>
        <span className={`text-xs ${connected ? 'text-neon-cyan' : 'text-neon-orange'}`}>
          {connected ? 'Connected' : 'Connecting...'}
        </span>

        {canDraw ? (
          <div className='flex flex-wrap items-center gap-2 ml-auto'>
            {COLORS.map((c) => (
              <button
                key={c}
                type='button'
                aria-label={`Colour ${c}`}
                onClick={() => { setColor(c); setTool('pen'); }}
                style={{ background: c, width: 26, height: 26, padding: 0, borderRadius: '50%' }}
                className={color === c && tool === 'pen' ? 'ring-2 ring-neon-cyan' : 'ring-1 ring-dark-border'}
              />
            ))}
            {SIZES.map((s) => (
              <button key={s} type='button' className={btn(size === s)} style={{ padding: '4px 10px' }} onClick={() => setSize(s)}>
                {s}px
              </button>
            ))}
            <button type='button' className={btn(tool === 'eraser')} style={{ padding: '4px 12px' }} onClick={() => setTool(tool === 'eraser' ? 'pen' : 'eraser')}>
              Eraser
            </button>
            <button type='button' className='btn-secondary' style={{ padding: '4px 12px' }} onClick={clearAll}>Clear</button>
            <button type='button' className='btn-secondary' style={{ padding: '4px 12px' }} onClick={save}>Save image</button>
          </div>
        ) : (
          <span className='text-xs text-dark-text/60 ml-auto'>View only. Your teacher is drawing.</span>
        )}
      </div>

      <canvas
        ref={canvasRef}
        width={W}
        height={H}
        className='w-full rounded-lg border border-dark-border bg-[#ffffff]'
        style={{ aspectRatio: '16 / 9', touchAction: 'none', cursor: canDraw ? 'crosshair' : 'default' }}
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onUp}
      />
    </div>
  );
}
