import {
  ExtrudeGeometry, Group, Matrix4, Mesh, Path, Quaternion, ShaderMaterial, Shape, Vector2, Vector3,
  type BufferGeometry,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { checkpointRadius, toWorld, type Checkpoint, type MapPoint } from '../kouvola/map'

const visibilityByTurn = [0.62, 0.24, 0.11]
const tiltTowardsViewer = 0.85
const strokeWidth = 0.27
const hoverHeight = 1.85
const departureSeconds = 0.85
const departureRise = 3

const ribbon = { depth: 0.13, bevelEnabled: true, bevelSize: 0.015, bevelThickness: 0.02, bevelSegments: 2, curveSegments: 72 }

function chevronGeometry() {
  const [halfWidth, sweep, spacing] = [0.8, 0.6, 0.31]
  const arm = (strokeWidth * Math.hypot(halfWidth, sweep)) / halfWidth
  const chevrons = [-spacing, spacing].map((forward) => {
    const corners = [[sweep, 0], [0, halfWidth], [-arm, halfWidth], [sweep - arm, 0], [-arm, -halfWidth], [0, -halfWidth]]
    return new ExtrudeGeometry(new Shape(corners.map(([x, y]) => new Vector2(x + forward, y))), ribbon)
  })
  return mergeGeometries(chevrons).center().rotateX(-Math.PI / 2)
}

function ringGeometry() {
  const band = new Shape().absarc(0, 0, checkpointRadius, 0, Math.PI * 2, false)
  band.holes.push(new Path().absarc(0, 0, checkpointRadius - strokeWidth, 0, Math.PI * 2, true))
  return new ExtrudeGeometry(band, ribbon).center()
}

const ribbonMaterial = (flowStrength: number) => new ShaderMaterial({
  uniforms: { uVisibility: { value: 0 }, uSeconds: { value: 0 }, uFlow: { value: flowStrength } }, transparent: true, depthWrite: false,
  vertexShader: /* glsl */ `
    varying vec3 vNormalInView, vSight; varying float vForward;
    void main() {
      vec4 inView = modelViewMatrix * vec4(position, 1.0);
      vNormalInView = normalMatrix * normal; vSight = -inView.xyz; vForward = position.x;
      gl_Position = projectionMatrix * inView;
    }`,
  fragmentShader: /* glsl */ `
    varying vec3 vNormalInView, vSight; varying float vForward;
    uniform float uVisibility, uSeconds, uFlow;
    void main() {
      float facing = clamp(abs(dot(normalize(vNormalInView), normalize(vSight))), 0.0, 1.0);
      float edge = pow(1.0 - facing, 2.0);
      float flow = mix(0.45, pow(0.5 + 0.5 * sin(vForward * 2.6 - uSeconds * 5.0), 2.0), uFlow);
      vec3 colour = mix(vec3(0.95, 0.5, 0.13), vec3(1.0, 0.82, 0.46), flow);
      gl_FragColor = vec4(colour, uVisibility * clamp(0.5 + 0.4 * flow + 0.25 * edge, 0.0, 1.0));
    }`,
})

function readableOrientation(travelDirection: Vector3, towardsViewer: Vector3) {
  const face = new Vector3(0, Math.cos(tiltTowardsViewer), 0).addScaledVector(towardsViewer, Math.sin(tiltTowardsViewer)).normalize()
  const forward = travelDirection.clone().addScaledVector(face, -travelDirection.dot(face)).normalize()
  return new Quaternion().setFromRotationMatrix(new Matrix4().makeBasis(forward, face, forward.clone().cross(face)))
}

type MarkerShapes = { ring: BufferGeometry; chevrons: BufferGeometry }

function createMarker(shapes: MarkerShapes, { at, heading }: Checkpoint, groundHeight: number) {
  const [ringSurface, chevronSurface] = [ribbonMaterial(0), ribbonMaterial(1)]
  const ring = new Mesh(shapes.ring, ringSurface)
  const chevrons = new Mesh(shapes.chevrons, chevronSurface)
  const marker = new Group()
  marker.add(ring, chevrons)
  marker.visible = false
  const base = toWorld(at, groundHeight + hoverHeight)
  const travelDirection = toWorld([Math.cos(heading), Math.sin(heading)])
  let visibility = 0
  let departedFor: number | null = null

  const depart = () => { departedFor = 0 }

  const hide = () => {
    visibility = 0
    departedFor = null
    marker.visible = false
  }

  const float = (wantedVisibility: number, viewer: Vector3, seconds: number, dt: number) => {
    if (departedFor !== null) departedFor += dt
    if (departedFor !== null && departedFor >= departureSeconds) hide()
    const departure = departedFor === null ? 0 : departedFor / departureSeconds
    if (departedFor === null) visibility += (wantedVisibility - visibility) * (1 - Math.exp(-6 * dt))
    const shown = visibility * (1 - departure) ** 1.5
    marker.visible = shown > 0.004
    for (const { uniforms } of [ringSurface, chevronSurface]) {
      uniforms.uVisibility.value = shown
      uniforms.uSeconds.value = seconds
    }
    marker.position.copy(base)
    marker.position.y += 0.09 * Math.sin(seconds * 2.1 + base.x) + departureRise * departure ** 1.6
    marker.scale.setScalar(1 + 0.18 * departure)
    ring.quaternion.setFromUnitVectors(new Vector3(0, 0, 1), viewer.clone().sub(marker.position).normalize())
    chevrons.quaternion.copy(readableOrientation(travelDirection, viewer.clone().sub(marker.position).setY(0).normalize()))
  }
  return { marker, depart, hide, float }
}

export function createCheckpointMarkers(checkpoints: readonly Checkpoint[], groundHeightAt: (point: MapPoint) => number) {
  const shapes = { ring: ringGeometry(), chevrons: chevronGeometry() }
  const markers = checkpoints.map((checkpoint) => createMarker(shapes, checkpoint, groundHeightAt(checkpoint.at)))
  const group = new Group()
  group.add(...markers.map(({ marker }) => marker))
  let alreadyPassed = 0

  const update = (passed: number, total: number, viewer: Vector3, seconds: number, dt: number) => {
    if (passed < alreadyPassed) markers.forEach((marker) => marker.hide())
    if (passed > alreadyPassed) markers[(passed - 1) % markers.length].depart()
    alreadyPassed = passed
    markers.forEach((marker, i) => {
      const turnsAway = (i - (passed % markers.length) + markers.length) % markers.length
      const isStillAhead = passed + turnsAway < total
      marker.float(isStillAhead ? (visibilityByTurn[turnsAway] ?? 0) : 0, viewer, seconds, dt)
    })
  }
  const hideAll = () => {
    alreadyPassed = 0
    markers.forEach((marker) => marker.hide())
  }
  return { group, update, hideAll }
}
