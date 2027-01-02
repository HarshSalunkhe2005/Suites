import { useEffect, useRef, useState } from 'react';
import '@fontsource/caveat/latin-600.css';
import { ToolError, userMessage } from '../engine/errors';
import { decode } from '../engine/client';
import Choice from './Choice';
import DropZone from './DropZone';

const INKS = { '#1b1d21': 'Black', '#1c3f94': 'Blue' };

/** Cut away the empty space around the ink. */
function trim(canvas) {
  const { width, height } = canvas;
  const { data } = canvas.getContext('2d').getImageData(0, 0, width, height);
  let [left, top, right, bottom] = [width, height, -1, -1];
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      if (data[(y * width + x) * 4 + 3] < 12) continue;
      left = Math.min(left, x);
      right = Math.max(right, x);
      top = Math.min(top, y);
      bottom = y;
    }
  }
  if (right < 0) return null;
  const out = document.createElement('canvas');
  out.width = right - left + 1;
  out.height = bottom - top + 1;
  out.getContext('2d').drawImage(canvas, -left, -top);
  return out;
}

/** A photo of ink on paper: the paper becomes clear. */
async function fromPhoto(file) {
  const bitmap = await decode(file);
  const scale = Math.min(1, 1200 / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement('canvas');
  canvas.width = Math.round(bitmap.width * scale);
  canvas.height = Math.round(bitmap.height * scale);
  const ctx = canvas.getContext('2d');
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  const image = ctx.getImageData(0, 0, canvas.width, canvas.height);
  const { data } = image;
  const light = [];
  for (let i = 0; i < data.length; i += 4 * 97) light.push((data[i] + data[i + 1] + data[i + 2]) / 3);
  const paper = light.sort((a, b) => a - b)[Math.floor(light.length * 0.6)];
  for (let i = 0; i < data.length; i += 4) {
    const ink = (paper * 0.82 - (data[i] + data[i + 1] + data[i + 2]) / 3) / (paper * 0.3);
    data[i + 3] = Math.min(data[i + 3], Math.max(0, Math.min(1, ink)) * 255);
  }
  ctx.putImageData(image, 0, 0);
  return canvas;
}

async function fromText(text, color) {
  await document.fonts.load('600 120px Caveat');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  ctx.font = '600 120px Caveat, cursive';
  canvas.width = Math.ceil(ctx.measureText(text).width) + 80;
  canvas.height = 220;
  ctx.font = '600 120px Caveat, cursive';
  ctx.fillStyle = color;
  ctx.fillText(text, 40, 140);
  return canvas;
}

export default function SignaturePad({ onDone }) {
  const [how, setHow] = useState('draw');
  const [ink, setInk] = useState('#1b1d21');
  const [name, setName] = useState('');
  const [inked, setInked] = useState(false);
  const [error, setError] = useState('');
  const pad = useRef(null);
  const last = useRef(null);

  useEffect(() => {
    if (how !== 'draw') return;
    const box = pad.current.getBoundingClientRect();
    pad.current.width = box.width * 3;
    pad.current.height = box.height * 3;
  }, [how]);

  const stroke = (e) => {
    if (!last.current) return;
    const box = pad.current.getBoundingClientRect();
    const ctx = pad.current.getContext('2d');
    ctx.strokeStyle = ink;
    ctx.lineWidth = 7;
    ctx.lineCap = 'round';
    const events = e.nativeEvent.getCoalescedEvents?.() ?? [];
    for (const { clientX, clientY } of events.length ? events : [e]) {
      const at = [(clientX - box.left) * 3, (clientY - box.top) * 3];
      ctx.beginPath();
      ctx.moveTo(...(last.current === true ? at : last.current));
      ctx.lineTo(...at);
      ctx.stroke();
      last.current = at;
    }
    setInked(true);
  };
  const wipe = () => {
    pad.current.getContext('2d').clearRect(0, 0, pad.current.width, pad.current.height);
    setInked(false);
  };

  const finish = async (make) => {
    setError('');
    try {
      const canvas = trim(await make());
      if (!canvas) throw new ToolError('No ink was found. Try again, or use a clearer photo.');
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      await onDone(new File([blob], 'signature.png', { type: 'image/png' }));
      if (how === 'draw') wipe();
    } catch (problem) {
      setError(userMessage(problem));
    }
  };

  return (
    <div className="sign">
      <Choice label="Your signature" value={how} onChange={(next) => { setHow(next); setInked(false); }} options={[['draw', 'Draw'], ['type', 'Type'], ['photo', 'Photo']]} />
      {how !== 'photo' && <Choice label="Ink" value={ink} onChange={setInk} options={Object.entries(INKS)} />}
      {how === 'draw' && (
        <>
          <canvas
            ref={pad} className="sign-pad" role="img" aria-label="Signature pad. To sign without a mouse, choose Type."
            onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = true; stroke(e); }}
            onPointerMove={stroke}
            onPointerUp={() => { last.current = null; }}
            onPointerCancel={() => { last.current = null; }}
          />
          <div className="row">
            <button type="button" className="btn btn-plain" disabled={!inked} onClick={wipe}>Wipe</button>
            <button type="button" className="btn btn-plain" disabled={!inked} onClick={() => finish(() => pad.current)}>Place it</button>
          </div>
        </>
      )}
      {how === 'type' && (
        <>
          <label className="field">
            <span className="field-label">Your name</span>
            <input type="text" className="sign-name" maxLength={60} value={name} onChange={(e) => setName(e.target.value)} />
          </label>
          <button type="button" className="btn btn-plain" disabled={!name.trim()} onClick={() => finish(() => fromText(name.trim(), ink))}>Place it</button>
        </>
      )}
      {how === 'photo' && <DropZone light compact kind="image" title="Choose a photo of your signature" onFiles={([file]) => finish(() => fromPhoto(file))} />}
      {error && <p className="problem" role="alert">{error}</p>}
    </div>
  );
}
