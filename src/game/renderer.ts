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
  { name: 'BOOK DEPOT', bg: '#4C1D95', awning: '#38BDF8' },
];

const BILLBOARD_SIGNS = [
  'WEAR HELMET',
  'SPEED THRILLS BUT KILLS',
  'NO HONKING NEAR HOSPITAL',
  'STOP AT RED LIGHT',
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

    // Screen shake transform
    if (state.screenShake > 0.01) {
      const mag = state.screenShake * 10;
      ctx.translate((Math.random() - 0.5) * mag, (Math.random() - 0.5) * mag);
    }

    // Subtle mountain road curve sway for Darjeeling
    const curveShift =
      state.location.id === 'darjeeling' ? Math.sin(state.curveOffsetPhase) * 26 : 0;
    const roadCenter = centerX + curveShift;

    // 1. Background terrain (grass/earth/city verge)
    this.drawTerrain(ctx, logicalW, state);

    // 2. Sidewalks, Indian shopfronts, trees, streetlights, billboards
    this.drawRoadsideScenery(ctx, roadCenter, logicalW, state);

    // 3. Asphalt road, shoulders & lane markings
    this.drawRoadSurface(ctx, roadCenter, state);

    // 4. Road Zones (zebra crossings, school/hospital asphalt markings, traffic lights)
    for (const zone of state.zones) {
      this.drawZone(ctx, roadCenter, state.roadWidth, zone);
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

    // 6. Ground hazards first (potholes, speed breakers)
    for (const entity of state.entities) {
      if (entity.kind === 'pothole' || entity.kind === 'speed_breaker') {
        this.drawGroundHazard(ctx, roadCenter, entity, state.location.weather === 'monsoon');
      }
    }

    // 7. Traffic, pedestrians, stray animals
    for (const entity of state.entities) {
      if (entity.kind !== 'pothole' && entity.kind !== 'speed_breaker') {
        this.drawActorEntity(ctx, roadCenter, entity);
      }
    }

    // 8. Player Car + Headlight cones + Brake lights + Horn ripple
    this.drawPlayerCar(ctx, roadCenter, state, isBraking);

    // 9. Weather effects (Monsoon rain & dark wet vignette OR Darjeeling fog)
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
    const loc = state.location.id;
    let bg = '#1A2E1A';
    if (loc === 'expressway') bg = '#273022';
    else if (loc === 'mumbai') bg = '#132024';
    else if (loc === 'darjeeling') bg = '#142620';

    ctx.fillStyle = bg;
    ctx.fillRect(-40, -40, logicalW + 80, CANVAS_LOGICAL_HEIGHT + 80);

    // Subtle terrain bands scrolling to convey speed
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
    const sidewalkW = state.location.id === 'expressway' ? 16 : 36;

    // Concrete sidewalks
    ctx.fillStyle = state.location.shoulderTint;
    ctx.fillRect(roadCenter - halfRoad - sidewalkW, 0, sidewalkW, CANVAS_LOGICAL_HEIGHT);
    ctx.fillRect(roadCenter + halfRoad, 0, sidewalkW, CANVAS_LOGICAL_HEIGHT);

    // Curb blocks (alternating black & white/yellow Indian curb paint)
    const curbStep = 40;
    const curbOffset = state.worldScrollPx % (curbStep * 2);
    for (let y = -curbStep * 2 + curbOffset; y < CANVAS_LOGICAL_HEIGHT + curbStep; y += curbStep) {
      const idx = Math.floor((y - curbOffset) / curbStep);
      ctx.fillStyle = idx % 2 === 0 ? '#E2E8F0' : '#1E293B';
      ctx.fillRect(roadCenter - halfRoad - 6, y, 6, curbStep);
      ctx.fillRect(roadCenter + halfRoad, y, 6, curbStep);
    }

    // Repeating roadside props (trees, shopfronts, streetlights, billboards)
    const propBlock = 260;
    const baseScroll = Math.floor(state.worldScrollPx / propBlock);
    const offset = state.worldScrollPx % propBlock;

    for (let i = -1; i < 4; i++) {
      const y = i * propBlock + offset;
      const worldIndex = baseScroll - i;
      const shop = SHOP_LABELS[Math.abs(worldIndex) % SHOP_LABELS.length];

      // Left side: Indian Shopfront (in city/monsoon) or Trees/Highway barrier
      const leftPropX = roadCenter - halfRoad - sidewalkW - 76;
      if (leftPropX > -90) {
        if (state.location.id === 'kolkata' || state.location.id === 'mumbai') {
          // Shopfront building roof & colorful awning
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
          // Highway/Mountain Tree cluster
          this.drawTree(ctx, leftPropX + 36, y + 48, 28);
        }
      }

      // Right side: Trees & occasional Indian Road Safety Billboard
      const rightPropX = roadCenter + halfRoad + sidewalkW + 28;
      if (rightPropX < logicalW + 80) {
        if (Math.abs(worldIndex) % 3 === 0) {
          const sign = BILLBOARD_SIGNS[Math.abs(worldIndex) % BILLBOARD_SIGNS.length];
          ctx.fillStyle = '#0F172A';
          ctx.fillRect(rightPropX, y + 18, 86, 44);
          ctx.strokeStyle = '#F59E0B';
          ctx.lineWidth = 2;
          ctx.strokeRect(rightPropX, y + 18, 86, 44);
          ctx.fillStyle = '#FACC15';
          ctx.font = 'bold 8px "Outfit", sans-serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(sign, rightPropX + 43, y + 40, 78);
        } else {
          this.drawTree(ctx, rightPropX + 30, y + 45, 26);
        }
      }

      // Streetlights along both sidewalks
      this.drawStreetlight(ctx, roadCenter - halfRoad - 16, y + 130, 1);
      this.drawStreetlight(ctx, roadCenter + halfRoad + 16, y + 20, -1);
    }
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

  private drawStreetlight(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    dir: 1 | -1
  ): void {
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + dir * 14, y);
    ctx.stroke();

    // Warm sodium-vapor glow (fast concentric circles, zero gradient allocation)
    const lx = x + dir * 14;
    ctx.fillStyle = 'rgba(253, 224, 71, 0.14)';
    ctx.beginPath();
    ctx.arc(lx, y, 26, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(253, 224, 71, 0.38)';
    ctx.beginPath();
    ctx.arc(lx, y, 10, 0, Math.PI * 2);
    ctx.fill();
  }

  private drawRoadSurface(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    state: SimulationState
  ): void {
    const halfW = state.roadWidth / 2;

    // Asphalt base
    ctx.fillStyle = state.location.roadTint;
    ctx.fillRect(roadCenter - halfW, -20, state.roadWidth, CANVAS_LOGICAL_HEIGHT + 40);

    // Wet road sheen for Mumbai Monsoon
    if (state.location.weather === 'monsoon') {
      const sheen = ctx.createLinearGradient(roadCenter - halfW, 0, roadCenter + halfW, 0);
      sheen.addColorStop(0, 'rgba(56, 189, 248, 0.04)');
      sheen.addColorStop(0.5, 'rgba(148, 163, 184, 0.12)');
      sheen.addColorStop(1, 'rgba(56, 189, 248, 0.04)');
      ctx.fillStyle = sheen;
      ctx.fillRect(roadCenter - halfW, 0, state.roadWidth, CANVAS_LOGICAL_HEIGHT);
    }

    // Subtle asphalt texture grain lines
    const grainStep = 64;
    const grainOffset = state.worldScrollPx % grainStep;
    ctx.fillStyle = 'rgba(255,255,255,0.02)';
    for (let y = -grainStep + grainOffset; y < CANVAS_LOGICAL_HEIGHT + grainStep; y += grainStep) {
      ctx.fillRect(roadCenter - halfW + 10, y, state.roadWidth - 20, 2);
    }

    // Edge lines
    ctx.fillStyle = '#F8FAFC';
    ctx.fillRect(roadCenter - halfW + 4, 0, 3, CANVAS_LOGICAL_HEIGHT);
    ctx.fillRect(roadCenter + halfW - 7, 0, 3, CANVAS_LOGICAL_HEIGHT);

    // Dashed lane dividers
    const dashLen = 36;
    const gapLen = 34;
    const cycle = dashLen + gapLen;
    const dashOffset = state.worldScrollPx % cycle;

    ctx.fillStyle = 'rgba(248, 250, 252, 0.72)';
    for (let lane = 1; lane < state.location.lanes; lane++) {
      const lx = roadCenter - halfW + lane * state.laneWidth;
      for (let y = -cycle + dashOffset; y < CANVAS_LOGICAL_HEIGHT + cycle; y += cycle) {
        ctx.fillRect(lx - 2, y, 4, dashLen);
      }
    }
  }

  private drawZone(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    roadWidth: number,
    zone: RoadZone
  ): void {
    const leftX = roadCenter - roadWidth / 2;

    if (zone.kind === 'signal') {
      const stopLineY = zone.y + zone.height * 0.65;
      // Zebra crossing stripes
      ctx.fillStyle = 'rgba(248, 250, 252, 0.85)';
      const stripeW = 14;
      const stripeGap = 14;
      for (let x = leftX + 12; x < leftX + roadWidth - 16; x += stripeW + stripeGap) {
        ctx.fillRect(x, stopLineY - 36, stripeW, 30);
      }
      // Solid stop line
      ctx.fillStyle = '#F8FAFC';
      ctx.fillRect(leftX + 4, stopLineY, roadWidth - 8, 5);

      // Roadside traffic signal gantry & pole
      const poleX = leftX + roadWidth + 14;
      const boxY = stopLineY - 56;
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 2;
      ctx.fillRect(poleX, boxY, 22, 54);
      ctx.strokeRect(poleX, boxY, 22, 54);

      const lights: Array<{ color: string; active: boolean; dy: number }> = [
        { color: '#EF4444', active: zone.signalState === 'red', dy: 10 },
        { color: '#FACC15', active: zone.signalState === 'yellow', dy: 27 },
        { color: '#22C55E', active: zone.signalState === 'green', dy: 44 },
      ];
      for (const l of lights) {
        ctx.fillStyle = l.active ? l.color : 'rgba(255,255,255,0.12)';
        ctx.beginPath();
        ctx.arc(poleX + 11, boxY + l.dy, 6, 0, Math.PI * 2);
        ctx.fill();
        if (l.active) {
          ctx.fillStyle = l.color + '44';
          ctx.beginPath();
          ctx.arc(poleX + 11, boxY + l.dy, 14, 0, Math.PI * 2);
          ctx.fill();
        }
      }
      return;
    }

    if (zone.kind === 'school' || zone.kind === 'hospital') {
      const isSchool = zone.kind === 'school';
      ctx.fillStyle = isSchool ? 'rgba(245, 158, 11, 0.14)' : 'rgba(56, 189, 248, 0.14)';
      ctx.fillRect(leftX + 6, zone.y, roadWidth - 12, zone.height);

      // Painted road text
      ctx.save();
      ctx.fillStyle = isSchool ? 'rgba(251, 191, 36, 0.65)' : 'rgba(125, 211, 252, 0.68)';
      ctx.font = 'bold 16px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(
        isSchool ? 'SCHOOL ZONE · MAX 40' : 'HOSPITAL · NO HONK · MAX 40',
        roadCenter,
        zone.y + zone.height * 0.5
      );
      ctx.restore();

      // Roadside sign
      const signX = leftX - 38;
      const signY = zone.y + 40;
      ctx.fillStyle = isSchool ? '#FACC15' : '#0284C7';
      ctx.strokeStyle = '#FFFFFF';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(signX, signY, 16, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.fillStyle = isSchool ? '#111827' : '#FFFFFF';
      ctx.font = 'bold 10px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(isSchool ? '40' : 'H', signX, signY);
      return;
    }

    if (zone.kind === 'curve_warning') {
      ctx.fillStyle = 'rgba(245, 158, 11, 0.12)';
      ctx.fillRect(leftX + 6, zone.y, roadWidth - 12, zone.height);
      ctx.fillStyle = '#FACC15';
      ctx.font = 'bold 13px "Outfit", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('<<< SHARP MOUNTAIN CURVE >>>', roadCenter, zone.y + zone.height * 0.5);
    }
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

      if (isMonsoon) {
        ctx.fillStyle = 'rgba(56, 189, 248, 0.25)';
        ctx.beginPath();
        ctx.ellipse(-4, -2, entity.width * 0.3, entity.height * 0.25, 0.2, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    } else if (entity.kind === 'speed_breaker') {
      ctx.save();
      ctx.translate(cx, cy);
      const w = entity.width;
      const h = entity.height;
      ctx.fillStyle = '#1E293B';
      ctx.fillRect(-w / 2, -h / 2, w, h);
      ctx.fillStyle = '#FACC15';
      const seg = 22;
      for (let x = -w / 2 + 4; x < w / 2 - 12; x += seg * 2) {
        ctx.fillRect(x, -h / 2 + 2, seg, h - 4);
      }
      ctx.restore();
    }
  }

  private drawActorEntity(
    ctx: CanvasRenderingContext2D,
    roadCenter: number,
    entity: WorldEntity
  ): void {
    const cx = roadCenter + entity.x;
    const cy = entity.y;

    ctx.save();
    ctx.translate(cx, cy);

    if (entity.kind === 'drunk_pedestrian') {
      const wobble = Math.sin(entity.wobblePhase) * 0.25;
      ctx.rotate(wobble);
      // Shadow
      ctx.fillStyle = 'rgba(0,0,0,0.35)';
      ctx.beginPath();
      ctx.arc(2, 3, 9, 0, Math.PI * 2);
      ctx.fill();
      // Shoulders + head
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
      ctx.ellipse(3, 4, 17, 11, 0, 0, Math.PI * 2);
      ctx.fill();

      // White cow body + dark patches
      ctx.fillStyle = '#F5F5F4';
      ctx.beginPath();
      ctx.ellipse(0, 0, 16, 10, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.fillStyle = '#44403C';
      ctx.beginPath();
      ctx.arc(-4, -2, 5, 0, Math.PI * 2);
      ctx.arc(5, 3, 4, 0, Math.PI * 2);
      ctx.fill();
      // Head & horns
      const facing = entity.vx >= 0 ? 1 : -1;
      ctx.fillStyle = '#E7E5E4';
      ctx.beginPath();
      ctx.arc(facing * 15, 0, 6, 0, Math.PI * 2);
      ctx.fill();
      this.drawWarningTag(ctx, entity.alertedByHorn ? 'OK' : 'COW', entity.alertedByHorn ? '#10B981' : '#F59E0B');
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
      this.drawWarningTag(ctx, entity.alertedByHorn ? 'OK' : '!', entity.alertedByHorn ? '#10B981' : '#F59E0B');
      ctx.restore();
      return;
    }

    // Vehicles
    const isOncoming = entity.speedKmh < 0;
    if (isOncoming) {
      ctx.rotate(Math.PI);
    }

    const w = entity.width;
    const h = entity.height;

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.42)';
    this.roundRect(ctx, -w / 2 + 4, -h / 2 + 5, w, h, 7);
    ctx.fill();

    if (entity.kind === 'traffic_truck') {
      // Colorful Indian highway truck
      ctx.fillStyle = '#B45309';
      this.roundRect(ctx, -w / 2, -h / 2 + 24, w, h - 24, 4);
      ctx.fill();
      ctx.fillStyle = entity.color;
      this.roundRect(ctx, -w / 2 + 2, -h / 2, w - 4, 26, 6);
      ctx.fill();
      // Windshield
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 5, w - 12, 9);
      // Decorative tarpaulin stripe
      ctx.fillStyle = '#FACC15';
      ctx.fillRect(-w / 2 + 4, 8, w - 8, 5);
      ctx.fillStyle = '#10B981';
      ctx.fillRect(-w / 2 + 4, 20, w - 8, 4);
    } else if (entity.kind === 'traffic_auto' || entity.kind === 'wrong_side_auto') {
      // Indian 3-wheeler auto-rickshaw
      ctx.fillStyle = '#16A34A';
      this.roundRect(ctx, -w / 2, -h / 2 + 6, w, h - 6, 8);
      ctx.fill();
      ctx.fillStyle = '#FACC15';
      this.roundRect(ctx, -w / 2 + 3, -h / 2, w - 6, 16, 7);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      ctx.fillRect(-w / 2 + 5, -h / 2 + 5, w - 10, 6);
    } else if (entity.kind === 'wrong_side_bike') {
      // Motorcycle
      ctx.fillStyle = '#1E293B';
      this.roundRect(ctx, -5, -h / 2, 10, h, 4);
      ctx.fill();
      ctx.fillStyle = '#EF4444';
      this.roundRect(ctx, -7, -6, 14, 14, 4);
      ctx.fill();
      // Rider helmet
      ctx.fillStyle = '#F8FAFC';
      ctx.beginPath();
      ctx.arc(0, 2, 6, 0, Math.PI * 2);
      ctx.fill();
    } else {
      // Sedan or Yellow Taxi
      ctx.fillStyle = entity.color;
      this.roundRect(ctx, -w / 2, -h / 2, w, h, 8);
      ctx.fill();
      ctx.fillStyle = '#0F172A';
      this.roundRect(ctx, -w / 2 + 4, -h / 2 + 12, w - 8, 12, 3);
      ctx.fill();
      ctx.fillRect(-w / 2 + 5, h / 2 - 16, w - 10, 8);
      if (entity.kind === 'traffic_taxi') {
        // Black roof stripe & yellow taxi sign
        ctx.fillStyle = '#111827';
        ctx.fillRect(-w / 2 + 4, -6, w - 8, 16);
        ctx.fillStyle = '#FEF08A';
        ctx.fillRect(-6, -2, 12, 5);
      }
    }

    // Headlights / Tail lights
    ctx.fillStyle = isOncoming ? '#FEF08A' : '#F8FAFC';
    ctx.fillRect(-w / 2 + 4, -h / 2, 6, 3);
    ctx.fillRect(w / 2 - 10, -h / 2, 6, 3);
    ctx.fillStyle = '#EF4444';
    ctx.fillRect(-w / 2 + 4, h / 2 - 3, 6, 3);
    ctx.fillRect(w / 2 - 10, h / 2 - 3, 6, 3);

    // Oncoming headlight glow & early warning indicator
    if (isOncoming) {
      ctx.restore();
      ctx.save();
      ctx.translate(cx, cy);
      // Warning chevron above wrong-side vehicle
      this.drawWarningTag(ctx, 'WRONG SIDE!', '#EF4444');
    }

    ctx.restore();
  }

  private drawWarningTag(ctx: CanvasRenderingContext2D, text: string, bg: string): void {
    ctx.save();
    ctx.font = 'bold 9px "Outfit", sans-serif';
    const tw = Math.max(20, ctx.measureText(text).width + 10);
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

    // Working Headlights (Glowing Light Cones)
    if (state.headlightsOn) {
      const coneLen = state.location.weather === 'clear' ? 210 : 270;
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

    // Drop shadow
    ctx.fillStyle = 'rgba(0, 0, 0, 0.5)';
    this.roundRect(ctx, -w / 2 + 4, -h / 2 + 6, w, h, 9);
    ctx.fill();

    // Car body
    this.drawCarSpriteBody(ctx, car, w, h);

    // Front headlights lenses
    ctx.fillStyle = state.headlightsOn ? '#FEF08A' : '#E2E8F0';
    ctx.fillRect(-w / 2 + 4, -h / 2 + 1, 7, 4);
    ctx.fillRect(w / 2 - 11, -h / 2 + 1, 7, 4);

    // Red brake lights when braking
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

    ctx.restore();
  }

  private drawCarSpriteBody(
    ctx: CanvasRenderingContext2D,
    car: CarSpec,
    w: number,
    h: number
  ): void {
    // Base chassis
    ctx.fillStyle = car.color;
    this.roundRect(ctx, -w / 2, -h / 2, w, h, 9);
    ctx.fill();

    // Subtle body outline
    ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Hood contour
    ctx.fillStyle = 'rgba(0,0,0,0.08)';
    ctx.fillRect(-w / 2 + 5, -h / 2 + 4, w - 10, 12);

    // Windshield + rear glass
    ctx.fillStyle = '#0F172A';
    this.roundRect(ctx, -w / 2 + 4, -h / 2 + 15, w - 8, 13, 3);
    ctx.fill();
    this.roundRect(ctx, -w / 2 + 5, h / 2 - 17, w - 10, 9, 2);
    ctx.fill();

    // Roof
    ctx.fillStyle = car.roofColor;
    this.roundRect(ctx, -w / 2 + 5, -h / 2 + 27, w - 10, h - 43, 4);
    ctx.fill();

    // Car-specific iconic Indian & luxury details
    if (car.id === 'kolkata-taxi') {
      // Black heritage roof band + taxi top lamp
      ctx.fillStyle = '#111827';
      ctx.fillRect(-w / 2 + 4, -4, w - 8, 10);
      ctx.fillStyle = '#FEF08A';
      ctx.fillRect(-7, -8, 14, 5);
    } else if (car.id === 'desi-offroader') {
      // Spare tire on rear + amber roof lightbar
      ctx.fillStyle = '#09090B';
      ctx.fillRect(-8, h / 2 - 3, 16, 6);
      ctx.fillStyle = '#F59E0B';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 26, w - 12, 3);
    } else if (car.id === 'hyper-supercar') {
      // Twin white racing stripe + rear wing
      ctx.fillStyle = '#FEF2F2';
      ctx.fillRect(-3, -h / 2 + 2, 2, h - 6);
      ctx.fillRect(1, -h / 2 + 2, 2, h - 6);
      ctx.fillStyle = '#18181B';
      ctx.fillRect(-w / 2 - 1, h / 2 - 6, w + 2, 5);
    } else if (car.id === 'desi-suv') {
      // Roof rails
      ctx.fillStyle = '#93C5FD';
      ctx.fillRect(-w / 2 + 6, -h / 2 + 28, 2, h - 46);
      ctx.fillRect(w / 2 - 8, -h / 2 + 28, 2, h - 46);
    } else if (car.id === 'luxury-sedan') {
      // Sunroof glass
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
    if (state.location.weather === 'monsoon') {
      // Dark monsoon dusk / reduced visibility (lighter if headlights are on)
      const darknessAlpha = state.headlightsOn ? 0.22 : 0.48;
      ctx.fillStyle = `rgba(9, 14, 24, ${darknessAlpha})`;
      ctx.fillRect(0, 0, logicalW, CANVAS_LOGICAL_HEIGHT);

      // Pooled rain streaks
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
    } else if (state.location.weather === 'fog') {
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
