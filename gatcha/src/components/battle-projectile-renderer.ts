export type ProjectilePoint = [number, number]

export interface ProjectileRenderFrame {
  size: ProjectilePoint
  origin: ProjectilePoint
  head: ProjectilePoint
  target: ProjectilePoint
  direction: ProjectilePoint
  scale: number
  time: number
  charge: number
  flight: number
  impact: number
  intensity: number
}

const VERTEX = `#version 300 es
void main() {
  vec2 point = vec2(float((gl_VertexID << 1) & 2), float(gl_VertexID & 2));
  gl_Position = vec4(point * 2.0 - 1.0, 0.0, 1.0);
}`

export function createProjectileRenderer(canvas: HTMLCanvasElement, fragmentSource: string, label: string) {
  const gl = canvas.getContext('webgl2', { alpha: true, depth: false, antialias: false, premultipliedAlpha: true })
  if (!gl) return null

  const compile = (type: number, source: string) => {
    const shader = gl.createShader(type)
    if (!shader) return null
    gl.shaderSource(shader, source)
    gl.compileShader(shader)
    if (gl.getShaderParameter(shader, gl.COMPILE_STATUS)) return shader
    console.warn(`${label} shader:`, gl.getShaderInfoLog(shader))
    gl.deleteShader(shader)
    return null
  }
  const vertex = compile(gl.VERTEX_SHADER, VERTEX)
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource)
  const program = gl.createProgram()
  if (program && vertex && fragment) {
    gl.attachShader(program, vertex)
    gl.attachShader(program, fragment)
    gl.linkProgram(program)
  }
  gl.deleteShader(vertex)
  gl.deleteShader(fragment)
  if (!program || !gl.getProgramParameter(program, gl.LINK_STATUS)) {
    gl.deleteProgram(program)
    return null
  }

  gl.useProgram(program)
  const size = gl.getUniformLocation(program, 'uSize')
  const buffer = gl.getUniformLocation(program, 'uBuffer')
  const origin = gl.getUniformLocation(program, 'uOrigin')
  const head = gl.getUniformLocation(program, 'uHead')
  const direction = gl.getUniformLocation(program, 'uDirection')
  const target = gl.getUniformLocation(program, 'uTarget')
  const scale = gl.getUniformLocation(program, 'uScale')
  const time = gl.getUniformLocation(program, 'uTime')
  const charge = gl.getUniformLocation(program, 'uCharge')
  const flight = gl.getUniformLocation(program, 'uFlight')
  const impact = gl.getUniformLocation(program, 'uImpact')
  const seed = gl.getUniformLocation(program, 'uSeed')
  const intensity = gl.getUniformLocation(program, 'uIntensity')

  return {
    draw(frame: ProjectileRenderFrame, castSeed: number) {
      if (gl.isContextLost()) return false
      gl.viewport(0, 0, canvas.width, canvas.height)
      gl.uniform2f(size, ...frame.size)
      gl.uniform2f(buffer, canvas.width, canvas.height)
      gl.uniform2f(origin, ...frame.origin)
      gl.uniform2f(head, ...frame.head)
      gl.uniform2f(direction, ...frame.direction)
      gl.uniform2f(target, ...frame.target)
      gl.uniform1f(scale, frame.scale)
      gl.uniform1f(time, frame.time)
      gl.uniform1f(charge, frame.charge)
      gl.uniform1f(flight, frame.flight)
      gl.uniform1f(impact, frame.impact)
      gl.uniform1f(seed, castSeed)
      gl.uniform1f(intensity, frame.intensity)
      gl.drawArrays(gl.TRIANGLES, 0, 3)
      return true
    },
    clear() { gl.clear(gl.COLOR_BUFFER_BIT) },
    dispose() { gl.deleteProgram(program) },
  }
}

export function projectileAnchor(art: HTMLElement, bounds: DOMRect, size: ProjectilePoint, x: number, y: number): ProjectilePoint {
  const box = art.getBoundingClientRect()
  return [
    (box.left - bounds.left + box.width * x) * size[0] / bounds.width,
    (box.top - bounds.top + box.height * y) * size[1] / bounds.height,
  ]
}
