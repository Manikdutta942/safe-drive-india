import type { CarSpec, RoadZone, SimulationState, WorldEntity } from './types';
import { CANVAS_LOGICAL_HEIGHT } from './simulation';

interface RainDrop {
  x: number;
  y: number;
  len: number;
  speed: number;
}

interface FogBand {
  x: number;
  y: number;
  rx: number;
  ry: number;
  speed: number;
  alpha: number;
}

const SHOP_LABELS = [
  { name: 'CHAI POINT', bg: '#7C2D12', awning: '#F59E0B' },
  { name: 'SHARMA DHABA', bg: '#1E3A8A', awning: '#EF4444' },
  { name: 'BHARAT TYRES', bg: '#1E293B', awning: '#FACC15' },
  { name: 'JANATA MEDICAL', bg: '#065F46', awning: '#F8FAFC' },
];

export class RoadCanvasRenderer {
  private rainPool: RainDrop[] = [];
  private fogPool: FogBand[] = [];

  constructor() {
    for (let i = 0; i < 110; i++) {
      this.rainPool.push({
        x: Math.random(),
        y: Math.random(),
        len: 12 + Math.random() * 14,
        speed: 0.9 + Math.random() * 0.7,
      });
    }
    for (let i = 0; i < 9; i++) {
      this.fogPool.push({
        x: Math.random(),
        y: Math.random(),
        rx: 130 + Math.random() * 140,
        ry: 45 + Math.random() * 40,
        speed: 0.12 + Math.random() * 0.18,
        alpha: 0.18 + Math.random() * 0.16,
      });
    }
  }

  public render(
    ctx: CanvasRenderingContext2D,
    state: SimulationState,
    viewportW: number,
    viewportH: number,
    isBraking: boolean,
    dt: number
  ): void {
    const scale = viewportH / CANVAS_LOGICAL_HEIGHT;
    const logicalW = viewportW / scale;
    const centerX = logicalW / 2;

    ctx.save();
    ctx.scale(scale, scale);

    if (state.screenShake > 0.01) {
      const mag = state.screenShake * 10;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    const curveShift =
      state.mission.weather === 'fog' ? Math.sin(state.curveOffsetPhase) * 24 : 0;
    const roadCenter = centerX + curveShift;

    // 1. Terrain
    this.drawTerrain(ctx, logicalW, state);

    // 2. Roadside trees, shops, streetlights & green Indian highway signboards
    this.drawRoadsideScenery(ctx, roadCenter, logicalW, state);

    // 3. 2-way Highway asphalt, lane dividers, and central yellow/black divider
    this.drawRoadSurface(ctx, roadCenter, state);

    // 4. Road zones + Indian circular white-and-red Speed Limit signboards on left pole
    for (const zone of state.zones) {
      this.drawZone(ctx, roadCenter, state, zone);
    }

    // 5. Skid marks
    for (const sk of state.skidMarks) {
      ctx.strokeStyle = `rgba(15, 15, 18, ${sk.alpha.toFixed(2)})`;
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(roadCenter + sk.x1, sk.y1);
      ctx.lineTo(roadCenter + sk.x2, sk.y2);
      ctx.stroke();
    }

    // 6. Ground hazards
    for (const entity of state.entities) {
      if (entity.kind === 'pothole' || entity.kind === 'speed_breaker') {
        this.drawGroundHazard(ctx, roadCenter, entity, state.mission.weather === 'monsoon');
      }
    }

    // 7. Smart NPC traffic, oncoming vehicles, ambulance, and rare hazards
    for (const entity of state.entities) {
      if (entity.kind !== 'pothole' && entity.kind !== 'speed_breaker') {
        this.drawActorEntity(ctx, roadCenter, entity, state.elapsedSec);
      }
    }

    // 8. Player Car with headlights, brake lights, blinking L/R indicators, soft shadow
    this.drawPlayerCar(ctx, roadCenter, state, isBraking);

    // 9. Weather effects
    this.drawWeatherOverlay(ctx, logicalW, state, dt);

    // 10. Hit flash overlay
    if (state.hitFlashTimer > 0) {
      ctx.fillStyle = `rgba(239, 68, 68, ${Math.min(0.28, state.hitFlashTimer * 1.1).toFixed(2)})`;
      ctx.fillRect(-20, -20, logicalW + 40, CANVAS_LOGICAL_HEIGHT + 40);
    }

    // 11. Floating Callouts
    this.drawCallouts(ctx, roadCenter, state);

    ctx.restore();
  }

  private drawTerrain(ctx: CanvasRenderingContext2D, logicalW: number, state: SimulationState): void {
    const id = state.mission.id;
    let bg = '#1A2E1A';
    if (id === 'mission-3') bg = '#132024';
    else if (id === 'mission-4') bg = '#142620';

    ctx.fillStyle = bg;
    ctx.fillRect(-40, -40, logicalW + 80, CANVAS_LOGICAL_HEIGHT + 80);

    const bandSpacing = 120;
    const offset = state.worldScrollPx % bandSpacing;
    ctx.fillStyle = 'rgba(255,255,255,0.025)';
    for (let y = -bandSpacing + offset; y < CANVAS_LOGICAL_HEIGHT + bandSpacing; y += bandSpacing) {
      ctx.fillRect(0, y, logicalW, 44);
    }
  }

  private drawRoadsideScenery(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    logicalW: number,
    state: SimulationState
  ): void {
    const halfRoad = state.roadWidth / 2;
    const sidewalkW = state.mission.id === 'mission-3' ? 18 : 30;

    // Concrete shoulders / sidewalks
    ctx.fillStyle = state.mission.shoulderTint;
    ctx.fillRect(roadCenter - halfRoad - sidewalkW, 0, sidewalkW, CANVAS_LOGICAL_HEIGHT);
    ctx.fillRect(roadCenter + halfRoad, 0, sidewalkW, CANVAS_LOGICAL_HEIGHT);

    // Curb blocks
    const curbStep = 40;
    const curbOffset = state.worldScrollPx % (curbStep * 2);
    for (let y = -curbStep * 2 + curbOffset; y < CANVAS_LOGICAL_HEIGHT + curbStep; y += curbStep) {
      const idx = Math.floor((y - curbOffset) / curbStep);
      ctx.fillStyle = idx % 2 === 0 ? '#E2E8F0' : '#1E293B';
      ctx.fillRect(roadCenter - halfRoad - 5, y, 5, curbStep);
      ctx.fillRect(roadCenter + halfRoad, y, 5, curbStep);
    }

    const propBlock = 290;
    const baseScroll = Math.floor(state.worldScrollPx / propBlock);
    const offset = state.worldScrollPx % propBlock;

    for (let i = -1; i < 4; i++) {
      const y = i * propBlock + offset;
      const worldIndex = baseScroll - i;
      const shop = SHOP_LABELS[Math.abs(worldIndex) % SHOP_LABELS.length];

      // Left roadside: Trees & occasional local shop
      const leftPropX = roadCenter - halfRoad - sidewalkW - 76;
      if (leftPropX > -90) {
        if (Math.abs(worldIndex) % 3 === 1 && state.mission.id === 'mission-2') {
          ctx.fillStyle = 'rgba(0,0,0,0.32)';
          ctx.fillRect(leftPropX + 6, y + 6, 66, 94);
          ctx.fillStyle = shop.bg;
          ctx.fillRect(leftPropX, y, 66, 94);
          ctx.fillStyle = shop.awning;
          ctx.fillRect(leftPropX + 54, y + 4, 14, 86);
          ctx.save();
          ctx.translate(leftPropX + 30, y + 47);
          ctx.rotate(-Math.PI / 2);
          ctx.fillStyle = '#F8FAFC';
          ctx.font = 'bold 9px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(shop.name, 0, 0);
          ctx.restore();
        } else {
          this.drawTree(ctx, leftPropX + 38, y + 48, 27);
        }
      }

      // Right roadside: Trees & Green Indian Highway Signboards
      const rightPropX = roadCenter + halfRoad + sidewalkW + 22;
      if (rightPropX < logicalW + 90) {
        if (Math.abs(worldIndex) % 3 === 0) {
          this.drawHighwaySignboard(ctx, rightPropX, y + 18, state.mission.highwayLabel);
        } else {
          this.drawTree(ctx, rightPropX + 34, y + 45, 26);
        }
      }

      // Streetlights
      this.drawStreetlight(ctx, roadCenter - halfRoad - 14, y + 140, 1);
      this.drawStreetlight(ctx, roadCenter + halfRoad + 14, y + 25, -1);
    }
  }

  private drawHighwaySignboard(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    label: string
  ): void {
    // Support posts
    ctx.fillStyle = '#94A3B8';
    ctx.fillRect(x + 12, y + 34, 4, 16);
    ctx.fillRect(x + 98, y + 34, 4, 16);

    // Classic Indian Green Highway Board with white border
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    this.roundRect(ctx, x + 3, y + 3, 114, 38, 4);
    ctx.fill();

    ctx.fillStyle = '#065F46';
    this.roundRect(ctx, x, y, 114, 38, 4);
    ctx.fill();

    ctx.strokeStyle = '#F8FAFC';
    ctx.lineWidth = 1.6;
    this.roundRect(ctx, x + 2.5, y + 2.5, 109, 33, 3);
    ctx.stroke();

    ctx.fillStyle = '#FFFFFF';
    ctx.font = 'bold 8.5px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, x + 57, y + 19, 102);
  }

  private drawTree(ctx: CanvasRenderingContext2D, x: number, y: number, r: number): void {
    ctx.fillStyle = 'rgba(0,0,0,0.28)';
    ctx.beginPath();
    ctx.arc(x + 5, y + 6, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#15803D';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#22C55E';
    ctx.beginPath();
    ctx.arc(x - 4, y - 4, r * 0.65, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawStreetlight(ctx: CanvasRenderingContext2D, x: number, y: number, dir: 1 | -1): void {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 14, y);
    ctx.stroke();

    const lx = x + dir * 14;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.beginPath();
    ctx.arc(lx, y, 24, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.36)';
    ctx.beginPath();
    ctx.arc(lx, y, 9, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRoadSurface(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    state: SimulationState
  ): void {
    const halfW = state.roadWidth / 2;
    const leftEdge = roadCenter - halfW;

    // Asphalt base
    ctx.fillStyle = state.mission.roadTint;
    ctx.fillRect(leftEdge, -20, state.roadWidth, CANVAS_LOGICAL_HEIGHT + 40);

    // Wet road sheen for Mumbai-Pune Monsoon
    if (state.mission.weather === 'monsoon') {
      const sheen = ctx.createLinearGradient(leftEdge, 0, roadCenter + halfW, 0);
      sheen.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
      sheen.addColorStop(0.5, 'rgba(148, 163, 184, 0.12)');
      sheen.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
      ctx.fillStyle = sheen;
      ctx.fillRect(leftEdge, 0, state.roadWidth, CANVAS_LOGICAL_HEIGHT);
    }

    // Subtle asphalt texture
    const grainStep = 64;
    const grainOffset = state.worldScrollPx % grainStep;
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let y = -grainStep + grainOffset; y < CANVAS_LOGICAL_HEIGHT + grainStep; y += grainStep) {
      ctx.fillRect(leftEdge + 8, y, state.roadWidth - 16, 2);
    }

    // Outer white edge lines
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(leftEdge + 3, 0, 3, CANVAS_LOGICAL_HEIGHT);
    ctx.fillRect(roadCenter + halfW - 6, 0, 3, CANVAS_LOGICAL_HEIGHT);

    // Dashed lane dividers within each carriageway
    const dashLen = 36;
    const gapLen = 34;
    const cycle = dashLen + gapLen;
    const dashOffset = state.worldScrollPx % cycle;

    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (let lane = 1; lane < state.mission.playerLanes; lane++) {
      const lx = leftEdge + lane * state.laneWidth;
      for (let y = -cycle + dashOffset; y < CANVAS_LOGICAL_HEIGHT + cycle; y += cycle) {
        ctx.fillRect(lx - 2, y, 4, dashLen);
      }
    }

    const oncomingStart = leftEdge + state.mission.playerLanes * state.laneWidth + state.dividerWidth;
    for (let lane = 1; lane < state.mission.oncomingLanes; lane++) {
      const lx = oncomingStart + lane * state.laneWidth;
      for (let y = -cycle + dashOffset; y < CANVAS_LOGICAL_HEIGHT + cycle; y += cycle) {
        ctx.fillRect(lx - 2, y, 4, dashLen);
      }
    }

    // Central 2-Way Highway Divider (yellow & black median + cat-eye studs)
    const divX = leftEdge + state.mission.playerLanes * state.laneWidth;
    ctx.fillStyle = '#1E293B';
    ctx.fillRect(divX, 0, state.dividerWidth, CANVAS_LOGICAL_HEIGHT);

    const divStep = 36;
    const divOffset = state.worldScrollPx % (divStep * 2);
    for (let y = -divStep * 2 + divOffset; y < CANVAS_LOGICAL_HEIGHT + divStep; y += divStep) {
      const idx = Math.floor((y - divOffset) / divStep);
      ctx.fillStyle = idx % 2 === 0 ? '#FACC15' : '#0F172A';
      ctx.fillRect(divX + 2, y, state.dividerWidth - 4, divStep);
    }

    // Amber reflective studs on divider
    ctx.fillStyle = '#FEF08A';
    for (let y = -cycle + dashOffset; y < CANVAS_LOGICAL_HEIGHT + cycle; y += cycle) {
      ctx.fillRect(divX + state.dividerWidth / 2 - 2, y, 4, 4);
    }
  }

  private drawZone(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    state: SimulationState,
    zone: RoadZone
  ): void {
    const leftX = roadCenter - state.roadWidth / 2;
    const playerCarriagewayW = state.mission.playerLanes * state.laneWidth;

    if (zone.kind === 'signal') {
      const stopLineY = zone.y + zone.height * 0.65;
      const oncomingStopLineY = zone.y + zone.height * 0.22;
      const oncomingStartX = leftX + playerCarriagewayW + state.dividerWidth;
      const oncomingW = state.mission.oncomingLanes * state.laneWidth;

      // Zebra crossing & stop line on player side
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      for (let x = leftX + 10; x < leftX + playerCarriagewayW - 14; x += 26) {
        ctx.fillRect(x, stopLineY - 36, 13, 30);
      }
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(leftX + 4, stopLineY, playerCarriagewayW - 6, 5);

      // Zebra crossing & stop line on oncoming side
      if (oncomingW > 0) {
        ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
        for (let x = oncomingStartX + 10; x < oncomingStartX + oncomingW - 14; x += 26) {
          ctx.fillRect(x, oncomingStopLineY + 6, 13, 28);
        }
        ctx.fillStyle = '#F8FAFC';
        ctx.fillRect(oncomingStartX + 2, oncomingStopLineY, oncomingW - 6, 4);
      }

      // Signal poles on left & right roadsides
      const polePositions = [
        { x: leftX - 30, y: stopLineY - 56 },
        { x: leftX + state.roadWidth + 8, y: oncomingStopLineY - 6 },
      ];
      const lights: Array<{ color: string; active: boolean; dy: number }> = [
        { color: '#EF4444', active: zone.signalState === 'red', dy: 10 },
        { color: '#FACC15', active: zone.signalState === 'yellow', dy: 27 },
        { color: '#22C55E', active: zone.signalState === 'green', dy: 44 },
      ];
      for (const pos of polePositions) {
        ctx.fillStyle = '#0F172A';
        ctx.strokeStyle = '#475569';
        ctx.lineWidth = 2;
        ctx.fillRect(pos.x, pos.y, 22, 54);
        ctx.strokeRect(pos.x, pos.y, 22, 54);
        for (const l of lights) {
          ctx.fillStyle = l.active ? l.color : 'rgba(255,255,255,0.12)';
          ctx.beginPath();
          ctx.arc(pos.x + 11, pos.y + l.dy, 6, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    // Zone asphalt tint & circular Indian Red-and-White Speed Limit Signboard on LEFT roadside pole
    const isSchoolOrHosp = zone.kind === 'school' || zone.kind === 'hospital';
    const zoneTint =
      zone.kind === 'school'
        ? 'rgba(245, 158, 11, 0.12)'
        : zone.kind === 'hospital'
          ? 'rgba(56, 189, 248, 0.12)'
          : zone.kind === 'highway'
            ? 'rgba(16, 185, 129, 0.08)'
            : 'rgba(148, 163, 184, 0.08)';

    ctx.fillStyle = zoneTint;
    ctx.fillRect(leftX + 4, zone.y, playerCarriagewayW - 6, zone.height);

    // Asphalt zone text
    const zoneText =
      zone.kind === 'school'
        ? 'SCHOOL ZONE · 30'
        : zone.kind === 'hospital'
          ? 'HOSPITAL · NO HONK · 30'
          : zone.kind === 'city'
            ? 'MARKET / CITY · 40'
            : zone.kind === 'rain_fog'
              ? 'WEATHER ZONE · 50'
              : 'OPEN HIGHWAY · 80';

    ctx.save();
    ctx.fillStyle = isSchoolOrHosp ? 'rgba(251, 191, 36, 0.7)' : 'rgba(226, 232, 240, 0.55)';
    ctx.font = 'bold 13px "Outfit", sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(zoneText, leftX + playerCarriagewayW / 2, zone.y + zone.height * 0.5);
    ctx.restore();

    // Realistic Indian Circular White-and-Red Speed Limit Signboard on Left Roadside Pole
    const poleX = leftX - 24;
    const signY = zone.y + 22;

    // Metallic pole
    ctx.fillStyle = '#CBD5E1';
    ctx.fillRect(poleX - 2, signY, 4, 34);

    // Circular white plate with bold red ring
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(poleX + 2, signY + 2, 18, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = '#FFFFFF';
    ctx.strokeStyle = '#DC2626';
    ctx.lineWidth = 4.5;
    ctx.beginPath();
    ctx.arc(poleX, signY, 17, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = '#0F172A';
    ctx.font = 'bold 13px "JetBrains Mono", monospace';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(zone.speedLimitKmh), poleX, signY + 0.5);
  }

  private drawGroundHazard(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    entity: WorldEntity,
    isMonsoon: boolean
  ): void {
    const cx = roadCenter + entity.x;
    const cy = entity.y;

    if (entity.kind === 'pothole') {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.fillStyle = '#090D16';
      ctx.beginPath();
      ctx.ellipse(0, 0, entity.width * 0.5, entity.height * 0.48, 0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = isMonsoon ? '#38BDF8' : '#475569';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.restore();
    } else if (entity.kind === 'speed_breaker') {
      ctx.save();
      ctx.translate(cx, cy);
      const w = entity.width;
      const h = entity.height;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#FACC15';
      for (let x = -w / 2 + 4; x < w / 2 - 12; x += 40) {
        ctx.fillRect(x, -h / 2 + 2, 20, h - 4);
      }
      ctx.restore();
    }
  }

  private drawActorEntity(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    entity: WorldEntity,
    elapsedSec: number
  ): void {
    const cx = roadCenter + entity.x;
    const cy = entity.y;

    ctx.save();
    ctx.translate(cx, cy);

    if (entity.kind === 'drunk_pedestrian') {
      const wobble = Math.sin(entity.wobblePhase) * 0.25;
      ctx.rotate(wobble);
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(2, 3, 9, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = entity.color;
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#FDBA74';
      ctx.beginPath();
      ctx.arc(0, 0, 5, 0, Math.PI * 2);
      ctx.fill();
      this.drawWarningTag(ctx, entity.alertedByHorn ? 'OK' : '!', entity.alertedByHorn ? '#10B981' : '#F59E0B');
      ctx.restore();
      return;
    }

    if (entity.kind === 'stray_cow') {
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.ellipse(3, 4, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#F5F5F4';
      ctx.beginPath();
      ctx.ellipse(0, 0, 15, 9, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#44403C';
      ctx.beginPath();
      ctx.arc(-4, -2, 4.5, 0, Math.PI * 2);
      ctx.arc(5, 3, 4, 0, Math.PI * 2);
      ctx.fill();
      this.drawWarningTag(ctx, entity.alertedByHorn ? 'OK' : 'COW !', entity.alertedByHorn ? '#10B981' : '#F59E0B');
      ctx.restore();
      return;
    }

    if (entity.kind === 'stray_dog') {
      ctx.fillStyle = 'rgba(0,0,0,0.3)';
      ctx.beginPath();
      ctx.ellipse(2, 3, 10, 6, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#D97706';
      ctx.beginPath();
      ctx.ellipse(0, 0, 10, 5, 0, 0, Math.PI * 2);
      ctx.fill();
      this.drawWarningTag(ctx, entity.alertedByHorn ? 'OK' : 'DOG !', entity.alertedByHorn ? '#10B981' : '#F59E0B');
      ctx.restore();
      return;
    }

    const isOncoming = entity.isOncomingSide || entity.kind === 'wrong_side_bike';
    if (isOncoming) {
      ctx.rotate(Math.PI);
    }

    const w = entity.width;
    const h = entity.height;

    // Soft drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.36)';
    this.roundRect(ctx, -w / 2 + 4, -h / 2 + 5, w, h, 8);
    ctx.fill();

    if (entity.kind === 'ambulance') {
      // White Ambulance with Red Cross + Flashing Red/Blue Lightbar
      ctx.fillStyle = '#F8FAFC';
      this.roundRect(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.strokeStyle = '#DC2626';
      ctx.lineWidth = 2;
      ctx.stroke();

      // Windshield
      ctx.fillStyle = '#0F172A';
      this.roundRect(ctx, -w / 2 + 4, -h / 2 + 8, w - 8, 12, 3);
      ctx.fill();

      // Red medical cross on roof
      ctx.fillStyle = '#DC2626';
      ctx.fillRect(-3, 2, 6, 18);
      ctx.fillRect(-9, 8, 18, 6);

      // Alternating red/blue beacon
      const flashRed = Math.floor(elapsedSec * 10) % 2 === 0;
      ctx.fillStyle = flashRed ? '#EF4444' : '#3B82F6';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 24, (w - 12) / 2, 5);
      ctx.fillStyle = flashRed ? '#3B82F6' : '#EF4444';
      ctx.fillRect(0, -h / 2 + 24, (w - 12) / 2, 5);

      ctx.fillStyle = 'rgba(254, 240, 138, 0.35)';
      ctx.beginPath();
      ctx.moveTo(-w * 0.3, -h / 2);
      ctx.lineTo(w * 0.3, -h / 2);
      ctx.lineTo(w * 1.1, -h / 2 - 90);
      ctx.lineTo(-w * 1.1, -h / 2 - 90);
      ctx.closePath();
      ctx.fill();
    } else if (entity.kind === 'traffic_truck') {
      ctx.fillStyle = '#B45309';
      this.roundRect(ctx, -w / 2, -h / 2 + 24, w, h - 24, 4);
      ctx.fill();
      ctx.fillStyle = entity.color;
      this.roundRect(ctx, -w / 2 + 2, -h / 2, w - 4, 26, 6);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 5, w - 12, 9);
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-w / 2 + 4, 8, w - 8, 5);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(-w / 2 + 4, 20, w - 8, 4);
    } else if (entity.kind === 'traffic_auto') {
      ctx.fillStyle = '#16A34A';
      this.roundRect(ctx, -w / 2, -h / 2 + 6, w, h - 6, 8);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      this.roundRect(ctx, -w / 2 + 3, -h / 2, w - 6, 16, 7);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w - 10, 6);
    } else if (entity.kind === 'traffic_bike' || entity.kind === 'wrong_side_bike') {
      ctx.fillStyle = '#1E293B';
      this.roundRect(ctx, -5, -h / 2, 10, h, 4);
      ctx.fill();
      ctx.fillStyle = entity.kind === 'wrong_side_bike' ? '#EF4444' : entity.color;
      this.roundRect(ctx, -7, -6, 14, 14, 4);
      ctx.fill();
      ctx.fillStyle = entity.kind === 'wrong_side_bike' ? '#F8FAFC' : '#E2E8F0';
      ctx.beginPath();
      ctx.arc(0, 2, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.fillStyle = entity.color;
      this.roundRect(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      this.roundRect(ctx, -w / 2 + 4, -h / 2 + 12, w - 8, 12, 3);
      ctx.fill();
      ctx.fillRect(-w / 2 + 5, h / 2 - 16, w - 10, 8);
      if (entity.kind === 'traffic_taxi') {
        ctx.fillStyle = '#111827';
        ctx.fillRect(-w / 2 + 4, -6, w - 8, 16);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(-6, -2, 12, 5);
      }
    }

    // Headlights & brake lights
    const isBike = entity.kind === 'traffic_bike' || entity.kind === 'wrong_side_bike';
    ctx.fillStyle = isOncoming ? '#FEF08A' : '#F8FAFC';
    if (isBike) {
      ctx.fillRect(-3, -h / 2, 6, 3);
    } else {
      ctx.fillRect(-w / 2 + 4, -h / 2, 6, 3);
      ctx.fillRect(w / 2 - 10, -h / 2, 6, 3);
    }

    const npcBraking =
      entity.kind !== 'wrong_side_bike' &&
      Math.abs(entity.speedKmh) < Math.abs(entity.baseSpeedKmh) - 4;
    ctx.fillStyle = npcBraking ? '#FF1E1E' : '#991B1B';
    if (isBike) {
      ctx.fillRect(-3, h / 2 - 3, 6, 3);
    } else {
      ctx.fillRect(-w / 2 + 4, h / 2 - 3, 6, 3);
      ctx.fillRect(w / 2 - 10, h / 2 - 3, 6, 3);
    }

    // Warning tags
    if (entity.kind === 'wrong_side_bike') {
      ctx.restore();
      ctx.save();
      ctx.translate(cx, cy);
      this.drawWarningTag(ctx, 'WRONG SIDE!', '#EF4444');
    } else if (entity.kind === 'ambulance' && !entity.giveWayAwarded) {
      ctx.restore();
      ctx.save();
      ctx.translate(cx, cy);
      this.drawWarningTag(ctx, 'AMBULANCE · GIVE WAY', '#38BDF8');
    }

    ctx.restore();
  }

  private drawWarningTag(ctx: CanvasRenderingContext2D, text: string, bg: string): void {
    ctx.save();
    ctx.font = 'bold 9px "Outfit", sans-serif';
    const tw = Math.max(22, ctx.measureText(text).width + 10);
    ctx.fillStyle = bg;
    this.roundRect(ctx, -tw / 2, -32, tw, 15, 4);
    ctx.fill();
    ctx.fillStyle = '#0B0F17';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 0, -24.5);
    ctx.restore();
  }

  private drawPlayerCar(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    state: SimulationState,
    isBraking: boolean
  ): void {
    const cx = roadCenter + state.playerX;
    const cy = state.playerY;
    const car = state.car;
    const w = car.physics.width;
    const h = car.physics.height;

    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(state.playerSteerAngle);

    // Horn sound wave ripple
    if (state.hornActiveTimer > 0) {
      const progress = 1 - state.hornActiveTimer / 0.45;
      const radius = 26 + progress * 90;
      ctx.strokeStyle = `rgba(250, 204, 21, ${(1 - progress) * 0.75})`;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(0, -h * 0.35, radius, -Math.PI * 0.85, -Math.PI * 0.15);
      ctx.stroke();
    }

    // Working Headlights cones
    if (state.headlightsOn) {
      const coneLen = state.mission.weather === 'clear' ? 210 : 270;
      const spread = 66;
      for (const side of [-1, 1]) {
        const lx = side * (w * 0.3);
        const ly = -h / 2 + 2;
        const grad = ctx.createLinearGradient(lx, ly, lx, ly - coneLen);
        grad.addColorStop(0, 'rgba(254, 240, 138, 0.45)');
        grad.addColorStop(0.5, 'rgba(254, 249, 195, 0.18)');
        grad.addColorStop(1, 'rgba(254, 249, 195, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(lx - 4, ly);
        ctx.lineTo(lx + 4, ly);
        ctx.lineTo(lx + spread, ly - coneLen);
        ctx.lineTo(lx - spread, ly - coneLen);
        ctx.closePath();
        ctx.fill();
      }
    }

    // Soft shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.44)';
    this.roundRect(ctx, -w / 2 + 5, -h / 2 + 7, w, h, 9);
    ctx.fill();

    // Car chassis
    this.drawCarSpriteBody(ctx, car, w, h);

    // Front headlights lenses
    ctx.fillStyle = state.headlightsOn ? '#FEF08A' : '#E2E8F0';
    ctx.fillRect(-w / 2 + 4, -h / 2 + 1, 7, 4);
    ctx.fillRect(w / 2 - 11, -h / 2 + 1, 7, 4);

    // Red brake lights
    ctx.fillStyle = isBraking ? '#FF1E1E' : '#991B1B';
    ctx.fillRect(-w / 2 + 4, h / 2 - 4, 8, 4);
    ctx.fillRect(w / 2 - 12, h / 2 - 4, 8, 4);

    if (isBraking) {
      for (const bx of [-w / 2 + 8, w / 2 - 8]) {
        ctx.fillStyle = 'rgba(239, 68, 68, 0.28)';
        ctx.beginPath();
        ctx.arc(bx, h / 2, 16, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = 'rgba(239, 68, 68, 0.65)';
        ctx.beginPath();
        ctx.arc(bx, h / 2, 7, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Blinking L/R Indicators
    if (state.indicatorSide && Math.sin(state.indicatorBlinkPhase) > 0) {
      const ix = state.indicatorSide === 'left' ? -w / 2 + 1 : w / 2 - 5;
      ctx.fillStyle = '#F59E0B';
      // Front & rear amber blinker bulbs
      ctx.fillRect(ix, -h / 2 + 3, 4, 6);
      ctx.fillRect(ix, h / 2 - 9, 4, 6);

      ctx.fillStyle = 'rgba(245, 158, 11, 0.35)';
      ctx.beginPath();
      ctx.arc(ix + 2, -h / 2 + 6, 10, 0, Math.PI * 2);
      ctx.arc(ix + 2, h / 2 - 6, 10, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  private drawCarSpriteBody(
    ctx: CanvasRenderingContext2D,
    car: CarSpec,
    w: number,
    h: number
  ): void {
    ctx.fillStyle = car.color;
    this.roundRect(ctx, -w / 2, -h / 2, w, h, 9);
    ctx.fill();
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(-w / 2 + 5, -h / 2 + 4, w - 10, 12);

    ctx.fillStyle = '#0F172A';
    this.roundRect(ctx, -w / 2 + 4, -h / 2 + 15, w - 8, 13, 3);
    ctx.fill();
    this.roundRect(ctx, -w / 2 + 5, h / 2 - 17, w - 10, 9, 2);
    ctx.fill();

    ctx.fillStyle = car.roofColor;
    this.roundRect(ctx, -w / 2 + 5, -h / 2 + 27, w - 10, h - 43, 4);
    ctx.fill();

    if (car.id === 'kolkata-taxi') {
      ctx.fillStyle = '#111827';
      ctx.fillRect(-w / 2 + 4, -4, w - 8, 10);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-7, -8, 14, 5);
    } else if (car.id === 'desi-offroader') {
      ctx.fillStyle = '#09090B';
      ctx.fillRect(-8, h / 2 - 3, 16, 6);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 26, w - 12, 3);
    } else if (car.id === 'hyper-supercar') {
      ctx.fillStyle = '#FEF2F2';
      ctx.fillRect(-3, -h / 2 + 2, 2, h - 6);
      ctx.fillRect(1, -h / 2 + 2, 2, h - 6);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-w / 2 - 1, h / 2 - 6, w + 2, 5);
    } else if (car.id === 'desi-suv') {
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 28, 2, h - 46);
      ctx.fillRect(w / 2 - 8, -h / 2 + 28, 2, h - 46);
    } else if (car.id === 'luxury-sedan') {
      ctx.fillStyle = '#1E293B';
      this.roundRect(ctx, -w / 2 + 8, -h / 2 + 30, w - 16, 12, 2);
      ctx.fill();
    }
  }

  private drawWeatherOverlay(
    ctx: CanvasRenderingContext2D,
    logicalW: number,
    state: SimulationState,
    dt: number
  ): void {
    if (state.mission.weather === 'monsoon') {
      const darknessAlpha = state.headlightsOn ? 0.22 : 0.48;
      ctx.fillStyle = `rgba(9, 14, 24, ${darknessAlpha})`;
      ctx.fillRect(0, 0, logicalW, CANVAS_LOGICAL_HEIGHT);

      ctx.strokeStyle = 'rgba(186, 230, 253, 0.42)';
      ctx.lineWidth = 1.4;
      ctx.beginPath();
      for (const drop of this.rainPool) {
        drop.y += drop.speed * dt * (1.2 + state.speedKmh / 140);
        drop.x -= 0.14 * dt;
        if (drop.y > 1.05) {
          drop.y = -0.05;
          drop.x = Math.random();
        }
        if (drop.x < 0) drop.x = 1;
        const px = drop.x * logicalW;
        const py = drop.y * CANVAS_LOGICAL_HEIGHT;
        ctx.moveTo(px, py);
        ctx.lineTo(px - 3, py + drop.len);
      }
      ctx.stroke();
    } else if (state.mission.weather === 'fog') {
      const fogOverlayAlpha = state.headlightsOn ? 0.12 : 0.28;
      ctx.fillStyle = `rgba(203, 213, 225, ${fogOverlayAlpha})`;
      ctx.fillRect(0, 0, logicalW, CANVAS_LOGICAL_HEIGHT);

      for (const band of this.fogPool) {
        band.y += (band.speed + state.speedKmh / 350) * dt;
        if (band.y > 1.2) {
          band.y = -0.2;
          band.x = Math.random();
        }
        const bx = band.x * logicalW;
        const by = band.y * CANVAS_LOGICAL_HEIGHT;
        const grad = ctx.createRadialGradient(bx, by, 10, bx, by, band.rx);
        const alpha = state.headlightsOn ? band.alpha * 0.65 : band.alpha;
        grad.addColorStop(0, `rgba(226, 232, 240, ${alpha.toFixed(2)})`);
        grad.addColorStop(1, 'rgba(226, 232, 240, 0)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.ellipse(bx, by, band.rx, band.ry, 0, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  private drawCallouts(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    state: SimulationState
  ): void {
    for (const c of state.callouts) {
      const alpha = Math.max(0, Math.min(1, c.life / Math.min(0.4, c.maxLife)));
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.font = 'bold 14px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      const tx = roadCenter + c.x;
      ctx.lineWidth = 4;
      ctx.strokeStyle = 'rgba(11, 15, 23, 0.92)';
      ctx.strokeText(c.text, tx, c.y);
      ctx.fillStyle = c.color;
      ctx.fillText(c.text, tx, c.y);
      ctx.restore();
    }
  }

  private roundRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
  ): void {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
}
