'use strict';
const { spawn } = require('node:child_process');
const path = require('node:path');
const fs = require('node:fs');

function splitResponse(buffer){
  const match=/^(-|-?\d+ -?\d+)(?: (\d{1,4}) (-?[01]))?$/.exec(buffer.trim());
  return match?[match[1],Math.min(4096,+match[2]||0),+match[3]||0]:['-',0,0];
}
// Probe during recent OS activity to confirm actual caret travel. Never block
// Electron on a slow accessibility provider or keep old window positions.
function createCaretProbe(app, screen, onWheel) {
  const mac = process.platform === 'darwin';
  const executable = path.join(
    app.isPackaged ? process.resourcesPath : path.join(__dirname, '..', 'build'),
    'native',
    mac ? 'QPetCaret' : 'QPetCaret.exe'
  );
  let proc = null,
    inflight = 0,
    discardReply = false,
    nextTry = 0,
    point = null,
    received = 0;
  function stop() {
    const child = proc;
    proc = null;
    point = null;
    inflight = 0;
    if (child) child.kill();
  }
  function start(now) {
    if (now < nextTry || (!mac && process.platform !== 'win32')) return;
    nextTry = now + 15000;
    if (!fs.existsSync(executable)) return;
    const child = (proc = spawn(executable, [], { windowsHide: true, stdio: ['pipe', 'pipe', 'ignore'] }));
    const failed = () => {
      if (proc === child) stop();
    };
    child.once('error', failed);
    child.once('exit', failed);
    child.stdin.on('error', failed);
    child.stdout.on('error', failed);
    let buffer = '';
    child.stdout.setEncoding('ascii');
    child.stdout.on('data', (chunk) => {
      if (child !== proc) return;
      buffer += chunk;
      if (!buffer.includes('\n')) return;
      const [coords,distance,direction] = splitResponse(buffer);
      const match = /^(-?\d+) (-?\d+)$/.exec(coords);
      buffer = '';
      const stale=Date.now()-received>650;
      received = Date.now();
      inflight = 0;
      point = null;
      if(!stale && !discardReply && distance && onWheel)onWheel(received,distance,direction);
      if (match && !discardReply) {
        try {
          const pos = { x: Number(match[1]), y: Number(match[2]) };
          // AX coordinates are already in global top-left screen points.
          point = mac ? pos : screen.screenToDipPoint(pos);
        } catch {}
      }
    });
  }
  function sample(now, active) {
    if (!active) {
      // A pending accessibility query can finish after a focus change.
      if (inflight) discardReply = true;
      point = null;
      if (proc && now - Math.max(inflight, received) > 10000) stop();
      return null;
    }
    if (inflight && now - inflight > 1600) {
      stop();
      nextTry = now + 15000;
    }
    if (!proc) start(now);
    if (proc && !inflight) {
      discardReply = false;
      inflight = now;
      proc.stdin.write(onWheel?'w\n':'\n');
    }
    return now - received < 520 ? point : null;
  }
  return { sample, stop };
}
// Use the same logical coordinates on either side of a monitor boundary.
// Keep small caret steps, and ignore pointer jitter on the fallback path.
function typingAimAt(bounds, caret, cursor, previous) {
  const focus = caret || cursor;
  if (!bounds || !focus) return null;
  const dx = focus.x - bounds.x - bounds.width / 2;
  const dy = focus.y - bounds.y - bounds.height / 2;
  if (!Number.isFinite(dx) || !Number.isFinite(dy)) return null;
  if (
    previous &&
    previous.caret === !!caret &&
    Math.hypot(dx - previous.dx, dy - previous.dy) < (caret ? 2 : 12)
  )
    return previous;
  // Projection onto a screen behind the companion. Unlike a clamped
  // linear range, this still distinguishes points on a distant display.
  return {
    dx,
    dy,
    caret: !!caret,
    tx: (2 / Math.PI) * Math.atan(dx / 335),
    ty: (2 / Math.PI) * Math.atan(dy / Math.hypot(314, 0.45 * dx))
  };
}

module.exports = {splitResponse, createCaretProbe, typingAimAt };
