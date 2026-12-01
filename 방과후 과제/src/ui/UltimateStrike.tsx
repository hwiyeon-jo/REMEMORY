import { useId } from 'react'
import type { CSSProperties } from 'react'
import type { RosterId } from '../data/roster'
import { ultimateDirection } from '../data/ultimateDirection'

type Point = { x: number; y: number; size: number }

// Coordinates are in local effect space, with the hit or recipient at the center.
const signatures: Record<(typeof ultimateDirection)[RosterId]['pattern'], readonly [string, string]> = {
  orbit: ['M10 106C85 19 222 17 247 105S99 251 26 163', 'M22 204Q145 58 254 42 M17 185Q151 81 229 57'],
  chorus: ['M12 99Q40 35 65 99T115 99T165 99T215 99T255 99', 'M0 142Q35 66 67 142T132 142T197 142T262 142 M3 174Q53 142 104 174T205 174T260 174'],
  mirror: ['M130 14L211 90L188 200L50 203L37 73Z', 'M130 14L129 129L211 90 M129 129L50 203 M129 129L188 200 M129 129L37 73 M129 129L243 156'],
  cleave: ['M8 211Q106 207 220 34', 'M3 230Q136 211 252 31 M35 202L119 167L181 155L255 104'],
  bloom: ['M130 133C16 125 47 19 130 133C111 11 204 28 130 133C240 54 263 191 130 133C201 238 62 252 130 133C29 225 10 112 130 133Z', 'M23 178Q130 221 237 178 M48 191Q130 234 212 191'],
  fall: ['M42 19Q16 76 100 115T126 231 M220 12Q239 85 167 115T136 231', 'M88 33Q123 74 83 103 M179 36Q143 74 181 105 M84 203H178'],
  pulse: ['M3 134H72L84 114L102 153L125 77L145 164L165 132H257', 'M36 166Q130 232 224 166 M64 178Q130 222 196 178'],
  wings: ['M130 158Q90 42 6 39Q51 63 55 116Q86 108 130 158Q170 42 254 39Q209 63 205 116Q174 108 130 158', 'M6 56Q71 56 93 131 M254 56Q189 56 167 131 M31 163Q130 231 229 163'],
  shot: ['M0 130H260', 'M39 114L191 123L259 130L191 137L39 146 M115 85V175 M89 130H145'],
  verdict: ['M130 0V238 M120 23H140', 'M35 171H225 M79 171L52 209H106Z M180 171L153 209H207Z M58 230H202'],
  fracture: ['M130 8L177 89L112 171L133 210L112 255 M111 171L54 155L3 184 M133 210L209 175L252 185', 'M17 211Q129 247 247 208 M54 196L32 169 M174 195L224 163'],
  chains: ['M-6 75C87 21 202 216 266 177 M-6 176C87 224 202 28 266 77', 'M24 131Q130 62 235 131Q130 210 24 131Z'],
  rewrite: ['M4 204Q84 123 251 52', 'M19 220Q107 172 237 133 M26 52L81 22L106 76L49 108Z M174 155L225 141L240 209L183 220Z'],
  vortex: ['M133 134C62 82 127 35 173 77S221 162 163 199S44 164 45 91S143 4 230 51', 'M125 127C201 77 216 179 147 202S31 107 92 54S207 35 259 96'],
  rewind: ['M130 24A106 106 0 1 1 129.9 24 M130 50V130L176 160', 'M0 166L87 111L124 150L170 94L259 81 M10 181L86 132L123 166L171 113L250 105'],
  curtain: ['M0 22Q88 92 64 231 M260 22Q172 92 196 231 M104 9L56 226 M156 9L204 226', 'M99 109Q130 90 161 109L153 155L130 174L107 155Z M106 126L122 134 M138 134L154 126'],
}

export function UltimateStrike({ owner, target, delay, impact }: {
  owner: RosterId; target: Point; delay: number; impact: boolean
}) {
  const id = useId()
  const cue = ultimateDirection[owner]
  const size = target.size * (impact ? 1.54 : 1.36)
  const [core, wake] = signatures[cue.pattern]
  const style = { '--strike-color': cue.color, '--strike-at': delay + 'ms' } as CSSProperties
  return <div className="ultimate-strike" data-pattern={cue.pattern} style={style}>
    <svg className="ultimate-strike-sigil" viewBox="0 0 260 260"
      style={{ left: target.x, top: target.y, width: size }}>
      <defs>
        <linearGradient id={id} x2="100%" y2="100%">
          <stop stopColor={cue.color} stopOpacity=".4" />
          <stop offset=".52" stopColor="#fff8ef" />
          <stop offset="1" stopColor={cue.color} />
        </linearGradient>
      </defs>
      <path className="ultimate-strike-bloom" d={core} pathLength="1" />
      <path className="ultimate-strike-core" d={core} pathLength="1" stroke={`url(#${id})`} />
      <path className="ultimate-strike-wake" d={wake} pathLength="1" />
    </svg>
  </div>
}
