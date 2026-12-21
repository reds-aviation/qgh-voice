/*
The contents of this file are subject to the Common Public Attribution License Version 1.0 (the "License"); you may not use this file except in compliance with the License. You may obtain a copy of the License at https://opensource.org/license/cpal_1-0. The License is based on the Mozilla Public License Version 1.1 but Sections 14 and 15 have been added to cover use of software over a computer network and provide for limited attribution for the Original Developer. In addition, Exhibit A has been modified to be consistent with Exhibit B.
Software distributed under the License is distributed on an "AS IS" basis, WITHOUT WARRANTY OF ANY KIND, either express or implied. See the License for the specific language governing rights and limitations under the License.
The Original Code is ATS SIM BOX.
The Original Developer is the Initial Developer.
The Initial Developer of the Original Code is Balaram Reddy. All portions of the code written by Balaram Reddy are Copyright (c) 2026 Balaram Reddy. All Rights Reserved.
Contributor(s): None designated in this initial notice.
No alternative licence is designated for this CPAL version. Historical MIT releases retain the permissions described in COPYRIGHT.md.
*/

(function initialiseTacticalReviewRenderer() {
  'use strict';

  const Core = window.QGHCore || {};
  const normalize = Core.normalize || (value => ((Number(value) % 360) + 360) % 360);
  const radians = Core.radians || (value => Number(value) * Math.PI / 180);
  const padHeading = value => String(normalize(Math.round(Number(value)))).padStart(3, '0');

  function reviewInk(color) {
    return window.ATCScopeVisuals?.reviewInk?.(color, document.documentElement?.dataset?.theme) || color;
  }

  function pointOnBearing(cx, cy, radius, bearing) {
    const angle = radians(bearing);
    return { x: cx + Math.sin(angle) * radius, y: cy - Math.cos(angle) * radius };
  }

  function colourAt(color, progress) {
    const match = /^#?([0-9a-f]{6})$/i.exec(String(color || ''));
    if (!match) return '#007d7d';
    const source = match[1];
    const target = [
      parseInt(source.slice(0, 2), 16),
      parseInt(source.slice(2, 4), 16),
      parseInt(source.slice(4, 6), 16)
    ];
    const start = [218, 227, 224];
    const ratio = Math.max(0, Math.min(1, Number(progress) || 0));
    const channel = index => Math.round(start[index] + (target[index] - start[index]) * ratio);
    return `rgb(${channel(0)}, ${channel(1)}, ${channel(2)})`;
  }

  function lineDash(style) {
    if (style === 'dash') return [10, 7];
    if (style === 'dot') return [2, 6];
    if (style === 'dashdot') return [10, 5, 2, 5];
    return [];
  }

  function drawArrow(context, from, to, color, width) {
    const direction = Math.atan2(to.y - from.y, to.x - from.x);
    const head = 8;
    context.strokeStyle = color;
    context.fillStyle = color;
    context.lineWidth = width;
    context.beginPath();
    context.moveTo(from.x, from.y);
    context.lineTo(to.x, to.y);
    context.stroke();
    context.beginPath();
    context.moveTo(to.x, to.y);
    context.lineTo(to.x - Math.cos(direction - Math.PI / 7) * head, to.y - Math.sin(direction - Math.PI / 7) * head);
    context.lineTo(to.x - Math.cos(direction + Math.PI / 7) * head, to.y - Math.sin(direction + Math.PI / 7) * head);
    context.closePath();
    context.fill();
  }

  function drawCourseLabel(context, cx, cy, distance, bearing, lines, color, width, height, other) {
    const point = pointOnBearing(cx, cy, distance, bearing);
    context.fillStyle = color;
    context.font = '600 11px IBM Plex Sans, Arial';
    context.textAlign = 'left';
    context.textBaseline = 'middle';
    const w = Math.max(...lines.map(line => context.measureText(line).width));
    const h = 14 * lines.length;
    const gap = other ? 20 : 8;
    const left = point.x + (point.x <= cx ? -w - gap : gap);
    const x = viewport.zoom === 1 ? clamp(left, 6, width - w - 6) : left;
    let y = point.y - h / 2;
    // A chart edge can push a label back over its arrow. Offset it toward the centreline.
    if (x !== left && !other) y += (point.y <= cy ? 1 : -1) * (h / 2 + 6);
    // Reciprocal courses share a radial. Keep the two measured text blocks apart.
    if (other && x < other.x + other.width + 4 && x + w + 4 > other.x &&
        y < other.y + other.height + 4 && y + h + 4 > other.y) {
      const above = other.y - h - 4, below = other.y + other.height + 4;
      y = (above >= 4 && (y < other.y || below + h > height - 4)) ? above : below;
    }
    lines.forEach((line, index) => context.fillText(line, x, y + 7 + index * 14));
    return { x, y, width: w, height: h };
  }

  function drawAircraft(context, x, y, heading, color, callsign, focused) {
    if (window.ATCScopeVisuals) {
      window.ATCScopeVisuals.drawAircraftGlyph(context, { x, y, headingDeg: heading, color, outline: '#fffefa', selected: focused, selectionColor: reviewInk(color) });
      return;
    }
    context.save();
    context.translate(x, y);
    context.rotate(radians(heading));
    context.fillStyle = color;
    context.strokeStyle = '#fffefa';
    context.lineWidth = 1.5;
    context.beginPath();
    context.moveTo(0, -6);
    context.lineTo(5, 5);
    context.lineTo(0, 3);
    context.lineTo(-5, 5);
    context.closePath();
    context.fill();
    context.stroke();
    context.restore();

    context.strokeStyle = color;
    context.lineWidth = focused ? 2.5 : 1.5;
    context.beginPath();
    if (focused) { context.arc(x, y, 10, 0, Math.PI * 2); context.stroke(); }
    context.fillStyle = reviewInk('#17262b');
    context.font = '600 10px IBM Plex Sans, Arial';
    context.textAlign = 'center';
    context.textBaseline = 'bottom';
    context.fillText(callsign, x, y - (focused ? 17 : 15));
  }

  function drawFormationCluster(context, x, y, heading, leader, wingmen, focusedId) {
    drawAircraft(
      context, x, y, heading, leader.color || '#007d7d', leader.callsign || leader.id || 'LEAD', leader.id === focusedId
    );
    const offsets = [{ x: 12, y: 8 }, { x: -12, y: 8 }, { x: 0, y: 15 }];
    const symbols = [{ aircraft: leader, x, y, heading }];
    const angle = radians(heading);
    wingmen.forEach((wingman, index) => {
      const offset = offsets[index % offsets.length];
      const wx = x + offset.x * Math.cos(angle) - offset.y * Math.sin(angle);
      const wy = y + offset.x * Math.sin(angle) + offset.y * Math.cos(angle);
      drawAircraft(context, wx, wy, heading, wingman.color || '#52646a', wingman.callsign || wingman.id, wingman.id === focusedId);
      symbols.push({ aircraft: wingman, x: wx, y: wy, heading });
    });
    return symbols;
  }

  function drawTrack(context, path, count, cx, cy, scale, aircraft, focusedId) {
    const visibleSegments = Math.max(0, count - 1);
    if (!visibleSegments) return;
    const bands = Math.min(40, visibleSegments);
    const finalIndex = Math.max(1, path.length - 1);
    context.save();
    const isFocused = Boolean(focusedId && aircraft.id === focusedId);
    context.globalAlpha = (aircraft.formationRole === 'FORMATION' ? .66 : 1) * (focusedId && !isFocused ? .42 : 1);
    context.lineWidth = isFocused ? 3.8 : 3;
    context.lineJoin = 'round';
    context.lineCap = 'round';
    context.setLineDash(aircraft.formationRole === 'FORMATION' ? lineDash('dash') : lineDash(aircraft.lineStyle));

    for (let band = 0; band < bands; band += 1) {
      const fromIndex = Math.floor(band * visibleSegments / bands);
      const toIndex = Math.max(fromIndex + 1, Math.floor((band + 1) * visibleSegments / bands));
      context.strokeStyle = colourAt(aircraft.color, toIndex / finalIndex);
      context.beginPath();
      for (let index = fromIndex; index <= toIndex; index += 1) {
        const point = path[index];
        if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) continue;
        const x = cx + point.x * scale;
        const y = cy + point.y * scale;
        if (index === fromIndex) context.moveTo(x, y);
        else context.lineTo(x, y);
      }
      context.stroke();
    }
    context.setLineDash([]);
    context.restore();
  }

  function modelCount(model, aircraft) {
    const candidate = model.counts && model.counts[aircraft.id];
    const byCallsign = model.counts && model.counts[aircraft.callsign];
    const requested = candidate ?? byCallsign ?? model.count ?? aircraft.path.length;
    return Math.max(1, Math.min(Math.floor(Number(requested) || aircraft.path.length), aircraft.path.length));
  }

  function resolveCanvas(model) {
    if (model.canvas && typeof model.canvas.getContext === 'function') return model.canvas;
    const target = typeof model.canvas === 'string' ? model.canvas : (model.canvasId || 'tactical-plot');
    return document.getElementById(target) || document.getElementById('plot');
  }

  const viewport = {
    enabled: false,
    zoom: 1,
    offsetX: 0,
    offsetY: 0,
    pointers: new Map(),
    dragStart: null,
    pinchStart: null,
    bound: false
  };
  let lastModel = null;

  function clamp(value, minimum, maximum) {
    return Math.max(minimum, Math.min(maximum, value));
  }

  function canvasSize(canvas, model) {
    const bounds = typeof canvas.getBoundingClientRect === 'function' ? canvas.getBoundingClientRect() : null;
    const width = Math.max(280, Math.floor(
      model.width || canvas.clientWidth || (bounds && bounds.width) || 960
    ));
    const height = Math.max(240, Math.floor(
      model.height || canvas.clientHeight || (bounds && bounds.height) || Math.round(width * .8)
    ));
    const pixelRatio = clamp(Number(window.devicePixelRatio) || 1, 1, 2);
    canvas.width = Math.round(width * pixelRatio);
    canvas.height = Math.round(height * pixelRatio);
    const context = canvas.getContext('2d');
    if (context && typeof context.setTransform === 'function') {
      context.setTransform(pixelRatio, 0, 0, pixelRatio, 0, 0);
    }
    return { context, width, height };
  }

  function applyViewport(canvas) {
    if (!canvas) return;
    canvas.style.transform = '';
    if (lastModel) draw(lastModel);
  }

  function pointerDistance(points) {
    const [first, second] = points;
    return Math.hypot(second.x - first.x, second.y - first.y);
  }

  function bindViewport(canvas) {
    const plot = canvas && canvas.parentElement;
    if (!canvas || !plot || viewport.bound) return;
    viewport.bound = true;

    const resetGesture = () => {
      const points = [...viewport.pointers.values()];
      if (points.length === 1) {
        viewport.dragStart = {
          x: points[0].x,
          y: points[0].y,
          offsetX: viewport.offsetX,
          offsetY: viewport.offsetY
        };
        viewport.pinchStart = null;
      } else if (points.length >= 2) {
        viewport.dragStart = null;
        viewport.pinchStart = { distance: pointerDistance(points), zoom: viewport.zoom };
      }
    };

    plot.addEventListener('wheel', event => {
      if (!viewport.enabled) return;
      event.preventDefault();
      viewport.zoom = clamp(viewport.zoom + (event.deltaY < 0 ? .14 : -.14), 1, 4);
      applyViewport(canvas);
    }, { passive: false });

    plot.addEventListener('pointerdown', event => {
      if (!viewport.enabled) return;
      event.preventDefault();
      viewport.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      if (typeof plot.setPointerCapture === 'function') plot.setPointerCapture(event.pointerId);
      plot.classList.add('is-panning');
      resetGesture();
    });

    plot.addEventListener('pointermove', event => {
      if (!viewport.enabled || !viewport.pointers.has(event.pointerId)) return;
      event.preventDefault();
      viewport.pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
      const points = [...viewport.pointers.values()];
      if (points.length === 1 && viewport.dragStart) {
        viewport.offsetX = viewport.dragStart.offsetX + points[0].x - viewport.dragStart.x;
        viewport.offsetY = viewport.dragStart.offsetY + points[0].y - viewport.dragStart.y;
      } else if (points.length >= 2 && viewport.pinchStart) {
        viewport.zoom = clamp(viewport.pinchStart.zoom * (pointerDistance(points) / viewport.pinchStart.distance), 1, 4);
      }
      applyViewport(canvas);
    });

    const finishPointer = event => {
      if (!viewport.pointers.has(event.pointerId)) return;
      viewport.pointers.delete(event.pointerId);
      if (!viewport.pointers.size) plot.classList.remove('is-panning');
      resetGesture();
    };
    plot.addEventListener('pointerup', finishPointer);
    plot.addEventListener('pointercancel', finishPointer);
    canvas.addEventListener('keydown', event => {
      if (!viewport.enabled) return;
      const step = 28;
      let handled = true;
      switch (event.key) {
        case '+':
        case '=':
          viewport.zoom = clamp(viewport.zoom + .14, 1, 4);
          break;
        case '-':
        case '_':
          viewport.zoom = clamp(viewport.zoom - .14, 1, 4);
          break;
        case 'ArrowLeft':
          viewport.offsetX -= step;
          break;
        case 'ArrowRight':
          viewport.offsetX += step;
          break;
        case 'ArrowUp':
          viewport.offsetY -= step;
          break;
        case 'ArrowDown':
          viewport.offsetY += step;
          break;
        case '0':
          fitViewport();
          break;
        default:
          handled = false;
      }
      if (!handled) return;
      event.preventDefault();
      if (event.key !== '0') applyViewport(canvas);
    });
  }

  function fitViewport() {
    const canvas = document.getElementById('tTacticalPlot');
    const plot = canvas && canvas.parentElement;
    viewport.zoom = 1;
    viewport.offsetX = 0;
    viewport.offsetY = 0;
    viewport.pointers.clear();
    viewport.dragStart = null;
    viewport.pinchStart = null;
    if (plot) plot.classList.remove('is-panning');
    applyViewport(canvas);
  }

  function setZoomEnabled(enabled) {
    const canvas = document.getElementById('tTacticalPlot');
    const plot = canvas && canvas.parentElement;
    viewport.enabled = Boolean(enabled);
    if (!viewport.enabled) fitViewport();
    if (plot) plot.classList.toggle('zoom-enabled', viewport.enabled);
  }

  function draw(model) {
    if (!model || !model.cfg || !Array.isArray(model.aircraft) || !model.aircraft.length) return false;
    const canvas = resolveCanvas(model);
    if (!canvas || typeof canvas.getContext !== 'function') return false;
    lastModel = model;
    bindViewport(canvas);
    const { context, width, height } = canvasSize(canvas, model);
    if (!context) return false;

    const aircraft = model.aircraft.filter(item => Array.isArray(item.path) && item.path.length);
    if (!aircraft.length) return false;

    const maxPointRange = aircraft.flatMap(item => item.path).reduce((maximum, point) => {
      return point && Number.isFinite(point.x) && Number.isFinite(point.y)
        ? Math.max(maximum, Math.hypot(point.x, point.y))
        : maximum;
    }, 0);
    const maxRange = Math.max(35, Math.ceil(Math.max(Number(model.maxRange) || 0, maxPointRange) / 5) * 5);
    const cx = width / 2 + viewport.offsetX;
    const cy = height / 2 + viewport.offsetY;
    const scale = Math.min(width, height) * .47 / maxRange * viewport.zoom;
    const outerRadius = maxRange * scale * .95;
    const cfg = model.cfg;
    const finalRadial = normalize(Number(cfg.inbound) + 180);
    const focusedId = model.focusedId || model.activeId || null;

    context.clearRect(0, 0, width, height);
    context.fillStyle = reviewInk('#fffefa');
    context.fillRect(0, 0, width, height);

    context.strokeStyle = reviewInk('#d1d8d4');
    context.lineWidth = 1;
    const ringSpacing = Number(model.ringSpacing) === 5 ? 5 : 10;
    if (window.ATCScopeVisuals) window.ATCScopeVisuals.drawRangeRings(context, { rangeNm: maxRange, spacingNm: ringSpacing,
      cx, cy, scale, width, height, strokeStyle: reviewInk('#d1d8d4'), fillStyle: reviewInk('#617177'), font: '11px IBM Plex Sans, Arial' });
    else for (let ring = ringSpacing; ring <= maxRange + ringSpacing; ring += ringSpacing) {
      const distance = Math.min(ring, maxRange);
      context.beginPath();
      context.arc(cx, cy, distance * scale, 0, Math.PI * 2);
      context.stroke();
      if (distance % 10 === 0 || distance === maxRange) {
        context.fillStyle = reviewInk('#617177');
        context.font = '11px IBM Plex Sans, Arial';
        context.textAlign = 'left';
        context.fillText(`${distance} NM`, cx + 7, cy - distance * scale + 14);
      }
      if (distance === maxRange) break;
    }

    const cardinals = [
      { bearing: 0, label: 'N · 000°' }, { bearing: 90, label: 'E · 090°' },
      { bearing: 180, label: 'S · 180°' }, { bearing: 270, label: 'W · 270°' }
    ];
    context.setLineDash([5, 8]);
    context.strokeStyle = reviewInk('#d7dfdb');
    cardinals.forEach(cardinal => {
      const end = pointOnBearing(cx, cy, outerRadius, cardinal.bearing);
      context.beginPath();
      context.moveTo(cx, cy);
      context.lineTo(end.x, end.y);
      context.stroke();
      const label = pointOnBearing(cx, cy, outerRadius + Math.min(17, height * .025), cardinal.bearing);
      context.fillStyle = reviewInk('#6b7a7d');
      context.font = '600 10px IBM Plex Sans, Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(cardinal.label, label.x, label.y);
    });
    context.setLineDash([]);

    [
      { bearing: 45, label: 'NE' }, { bearing: 135, label: 'SE' },
      { bearing: 225, label: 'SW' }, { bearing: 315, label: 'NW' }
    ].forEach(quadrant => {
      const label = pointOnBearing(cx, cy, outerRadius * .5, quadrant.bearing);
      context.fillStyle = reviewInk('#a0adaa');
      context.font = '600 10px IBM Plex Sans, Arial';
      context.textAlign = 'center';
      context.textBaseline = 'middle';
      context.fillText(quadrant.label, label.x, label.y);
    });

    const outbound = normalize(Number(cfg.outbound));
    const outboundStart = pointOnBearing(cx, cy, outerRadius * .14, outbound);
    const outboundEnd = pointOnBearing(cx, cy, outerRadius * .86, outbound);
    drawArrow(context, outboundStart, outboundEnd, reviewInk('#2d7b79'), 2);
    const compact = width < 540;
    const outboundText = [`OUTBOUND ${padHeading(outbound)}°M`];
    if (!compact) outboundText.push('AWAY FROM VDF');
    const outboundLabel = drawCourseLabel(context, cx, cy, outerRadius * .72, outbound,
      outboundText, reviewInk('#286967'), width, height);

    const inboundStart = pointOnBearing(cx, cy, outerRadius * .9, finalRadial);
    const inboundEnd = pointOnBearing(cx, cy, outerRadius * .17, finalRadial);
    drawArrow(context, inboundStart, inboundEnd, reviewInk('#6b4b96'), 2);
    const inboundLabel = drawCourseLabel(context, cx, cy, outerRadius * .74, finalRadial, [
      `${compact ? 'INBOUND' : 'FINAL / INBOUND'} ${padHeading(cfg.inbound)}°M`,
      `QDR ${padHeading(finalRadial)}°M${compact ? '' : ' · RADIAL FROM VDF'}`
    ], reviewInk('#5b427f'), width, height, outboundLabel);

    if (window.ATCScopeVisuals?.drawRunwayStrip) {
      window.ATCScopeVisuals.drawRunwayStrip(context, { runwayHeadingDeg: Number(cfg.runway) || 0 }, (x, y) => [cx + x * scale, cy - y * scale], scale);
    } else {
      context.save(); context.translate(cx, cy); context.rotate(radians(Number(cfg.runway) || 0));
      context.fillStyle = '#91979c'; context.fillRect(-2.5, -scale * (3 / 1.852) / 2, 5, scale * (3 / 1.852)); context.restore();
    }
    context.fillStyle = reviewInk('#52646a'); context.beginPath(); context.arc(cx, cy, 3, 0, Math.PI * 2); context.fill();
    context.font = '600 11px IBM Plex Sans, Arial'; context.textAlign = 'left';
    context.fillText('ARP / VDF', cx + 8, cy - 10);
    context.fillText(`RWY ${padHeading(Number(cfg.runway) || 0)}°M`, cx + 11, cy + 22);

    const visibleAircraftList = Array.isArray(model.visibleIds)
      ? aircraft.filter(item => model.visibleIds.includes(item.id))
      : aircraft;

    visibleAircraftList.forEach(item => drawTrack(context, item.path, modelCount(model, item), cx, cy, scale, item, focusedId));

    const formationLeader = visibleAircraftList.find(item => item.formationRole === 'LEAD');
    const attachedWingmen = visibleAircraftList.filter(item => item.formationRole === 'FORMATION');
    const symbols = [];

    visibleAircraftList.forEach(item => {
      const count = modelCount(model, item);
      const start = item.path[0];
      const current = item.path[count - 1];
      if (start && item.formationRole !== 'FORMATION') {
        context.fillStyle = item.color || '#007d7d';
        context.beginPath();
        context.arc(cx + start.x * scale, cy + start.y * scale, 6, 0, Math.PI * 2);
        context.fill();
      }
      if (current && item.formationRole !== 'FORMATION' && !(item.formationRole === 'LEAD' && attachedWingmen.length)) {
        const x = cx + current.x * scale, y = cy + current.y * scale;
        drawAircraft(context, x, y, current.heading || 0, item.color || '#007d7d', item.callsign || item.id || 'AIRCRAFT', focusedId === item.id);
        symbols.push({ aircraft: item, x, y, heading: current.heading || 0 });
      }
    });

    if (formationLeader && attachedWingmen.length) {
      const count = modelCount(model, formationLeader);
      const current = formationLeader.path[count - 1];
      if (current) symbols.push(...drawFormationCluster(
        context, cx + current.x * scale, cy + current.y * scale, current.heading || 0,
        formationLeader, attachedWingmen, focusedId
      ));
    }

    const visibleAircraft = visibleAircraftList.length;
    const focused = visibleAircraftList.find(item => item.id === focusedId);
    context.fillStyle = reviewInk('#52646a');
    context.font = '600 10px IBM Plex Sans, Arial';
    context.textAlign = 'left';
    context.fillText(`VISIBLE ${visibleAircraft}/${aircraft.length}`, 22, 24);
    if (focused) {
      context.fillStyle = reviewInk(focused.color || '#007d7d');
      context.fillText(`FOCUS · ${focused.callsign || focused.id}`, 22, 40);
    }

    context.fillStyle = reviewInk('#007d7d');
    context.font = '600 13px IBM Plex Sans, Arial';
    context.textAlign = 'center';
    context.fillText('VDF / OVERHEAD', cx, cy + 5);
    if (window.ATCScopeVisuals) {
      const visuals = window.ATCScopeVisuals;
      context.font = '11px IBM Plex Mono, monospace';
      const labelAircraft = symbols.map(({aircraft: item, x, y, heading}) => {
        const count = modelCount(model, item), current = item.path[count - 1], previous = item.path[count - 2];
        const stepSeconds = window.QGHTacticalCore?.STEP_SECONDS || .25;
        const gs = previous && current ? Math.hypot(current.x - previous.x, current.y - previous.y) * 3600 / stepSeconds : null;
        const details = [`${Math.round(item.level || 0)} FT  ${gs == null ? 'GS —' : `${Math.round(gs)} KT GS`}`];
        if (model.procedure !== 'us') details.push(`${padHeading(heading)} H`);
        return { id: item.id, callsign: item.callsign, x, y, selected: focusedId === item.id, color: reviewInk(item.color || '#007d7d'), details };
      });
      const labels = visuals.aircraftLabels(labelAircraft, { mode: model.labelMode, measure: text => context.measureText?.(text)?.width || text.length * 7 });
      visuals.drawAircraftLabels(context, visuals.placeAircraftLabels(labels, { width, height, aircraft: labelAircraft,
        obstacles: [outboundLabel, inboundLabel, { x: cx - 55, y: cy - 18, width: 130, height: 48 },
          ...visuals.overlayObstacles(canvas, { document, width, height, selectors: '#tReplayElapsed' }),
          { x: 15, y: 10, width: compact ? 110 : 180, height: focused ? 38 : 22 }] }),
        { background: reviewInk('#fffefa') });
    }
    return true;
  }

  window.addEventListener?.('ats-appearance-change', () => {
    if (lastModel) draw(lastModel);
  });

  window.QGHTacticalReview = {
    draw,
    fit: fitViewport,
    setZoomEnabled
  };
})();
