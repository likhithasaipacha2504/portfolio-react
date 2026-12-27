import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import gsap from 'gsap'
import { useGSAP } from '@gsap/react'
import Lenis from 'lenis'

gsap.registerPlugin(useGSAP)

const B = import.meta.env.BASE_URL
const RM = matchMedia('(prefers-reduced-motion: reduce)').matches
document.body.dataset.theme = 'light'
// shared between the scroll loop and the WebGL frame loop
const S = { p: 0, px: 0, py: 0, dark: 0 }
const R = 1.8          // px travelled forward per px scrolled
const FAR = 3200       // how far ahead things start to appear
const rnd = (i, a = 1) => { const x = Math.sin(i * 127.1 + a * 311.7) * 43758.5453; return x - Math.floor(x) }
const clamp01 = v => Math.min(1, Math.max(0, v))

const TEAM = 'Team project', OWN = 'My own build'
const PROJECTS = [
  { n: 'GovBench-Clinical', k: TEAM, d: 'A benchmark and clinician workbench that tests whether multi-agent medical AI is safe before it gets anywhere near a patient.', t: ['Python', 'Multi-agent systems', 'LLM evaluation'], l: [['View code', 'https://github.com/nikshith-nooka/GovMed-AI']] },
  { n: 'GovReason-RAG', k: TEAM, d: 'Finds the right Indian welfare scheme for you. No source, no answer: if it cannot cite one, it refuses instead of guessing.', t: ['Python', 'TypeScript', 'RAG'], l: [['View code', 'https://github.com/nikshith-nooka/GovReason-Rag']] },
  { n: 'GeoSick', k: TEAM, d: 'What around me could make me sick? Air, UV, heat and pollen, a photo hazard scan, a symptom checker and a prescription reader, all checked on your own device.', t: ['TypeScript', 'On-device AI', 'Health'], l: [['Open live', 'https://geosick.nikshith.cv'], ['View code', 'https://github.com/nikshith-nooka/GeoSick--AI']] },
  { n: 'Plastivize', k: TEAM, d: 'Point a camera at a piece of plastic and it tells you the type and how to recycle it, with rewards for sorting.', t: ['TypeScript', 'Computer vision', 'Climate'], l: [['Open live', 'https://plastivize.nikshith.cv'], ['View code', 'https://github.com/nikshith-nooka/Plastivize-AI']] },
  { n: 'Neurax', k: OWN, d: 'A live radar for the road. Incidents people report appear on a 3D globe and a Google Maps traffic layer, and Gemini writes a traffic report for any city.', t: ['React', 'Three.js', 'Google Maps', 'Express'], l: [['View code', 'https://github.com/likhithasaipacha2504/nuerax']] },
  { n: 'Artha', k: OWN, d: 'From diagnosis to doorstep. My Gemini build of GeoSick, extended with medicine delivery tracking, route analysis and partner analytics on Firebase.', t: ['React', 'TypeScript', 'Firebase'], l: [['View code', 'https://github.com/likhithasaipacha2504/ARTHA-SRM']] },
  { n: 'Student performance prediction', k: OWN, d: 'A model that predicts academic performance from behavioural and academic data, served through a Django site so anyone can read the predictions.', t: ['Python', 'Machine learning', 'Django'], l: [] },
  { n: 'KalaaBazaar', k: OWN, d: 'An online home for traditional art and handmade crafts, built with accessible navigation.', t: ['Web platform', 'Accessibility'], l: [] },
]
const SWATCH = [['#f4cfd6', '#e2d6f3'], ['#e2d6f3', '#f9e2d2'], ['#f9e2d2', '#f4cfd6'], ['#dde8dc', '#e2d6f3']]
const WINS = [
  { n: 'Paranox 2.0', place: 'First place', d: 'National hackathon, New Delhi. Duality AI, real-time object detection.', img: 'win3.webp' },
  { n: 'HACK-A-THON 1.0', place: 'Third place', d: 'International hackathon. eHRS, a medical camp assistant.', img: 'win2.webp' },
  { n: 'Darknetrix', place: 'Winner', d: 'Loyola Academy. GeoSick AI, a global health analyzer.', img: 'win1.webp' },
  { n: 'Code Surfers', place: 'Winner', d: 'GeoSick AI, environmental health.', img: 'win8.webp' },
  { n: 'Aignite', place: 'Winner', d: 'Malla Reddy University. Student performance predictor.', img: 'win4.webp' },
  { n: 'Promptathon', place: 'Winner', d: 'Ojas AI, an NLP inference engine.', img: 'win5.webp' },
  { n: 'Build With AI', place: 'Winner', d: 'VanRaksha, forest fire risk.', img: 'win6.webp' },
  { n: 'Nav Nirman', place: 'First place', d: 'Team Zen Coders. PetGuide AI.', img: 'win7.webp' },
]
const KIT = ['Python', 'TensorFlow', 'OpenCV', 'Computer vision', 'NLP', 'Generative AI', 'Gemini API', 'CNNs', 'SQL', 'Java', 'Git', 'React', 'TypeScript', 'JavaScript', 'Node', 'Express', 'Django', 'REST APIs', 'MongoDB', 'MySQL', 'Firebase', 'AWS', 'Google Cloud']
const STATS = [['8', 'hackathon wins'], ['9.04', 'CGPA out of 10'], ['300+', 'patient records on the platform I built at Swecha'], ['15+', 'languages GeoSick speaks']]
const HELLO = ['Hello', 'నమస్తే', 'नमस्ते', 'Bonjour', 'Hola', 'Ciao', 'こんにちは', 'Hello']

// where things stand along the walk, in px of depth
const Z = { about: 1500, stats: 2400, work: 3900, proj: 4700, wins: 10300, win: 11100, kit: 15700, xp: 17600, end: 20000 }
const DEPTH = Z.end
const STOPS = [['About', Z.about], ['Work', Z.work], ['Wins', Z.wins], ['Contact', Z.end]]

/* ---------- WebGL: a slow wash of colour behind the whole walk ---------- */
const VS = 'varying vec2 vUv;void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}'
const FS = `
uniform float uT,uDark,uP;uniform vec2 uM,uR;varying vec2 vUv;
float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){float a=.5,s=0.;for(int i=0;i<4;i++){s+=a*n(p);p=p*2.03+vec2(3.1,1.7);a*=.5;}return s;}
void main(){
  vec2 p=vUv;p.x*=uR.x/uR.y;p+=uM*.07;p.y+=uP*2.;
  float t=uT*.06;
  vec2 q=vec2(fbm(p*1.2+t),fbm(p*1.2-t+4.));
  float f=fbm(p*1.1+q*1.6+t*.6),g=fbm(p*.9-q*1.2-t*.4+7.);
  vec3 ivory=vec3(.98,.965,.945),blush=vec3(.975,.85,.86),lav=vec3(.91,.86,.94),peach=vec3(.995,.92,.87);
  vec3 c=mix(ivory,blush,smoothstep(.35,.75,f));
  c=mix(c,lav,smoothstep(.45,.8,g)*.8);
  c=mix(c,peach,smoothstep(.5,.9,q.x)*.5);
  c=mix(c,ivory,.62);
  vec3 d=mix(vec3(.15,.10,.17),vec3(.30,.18,.29),smoothstep(.3,.8,f));
  gl_FragColor=vec4(mix(c,d,uDark),1.);
}`
function Wash() {
  const m = useRef(), { size } = useThree()
  const uniforms = useMemo(() => ({ uT: { value: 0 }, uDark: { value: 0 }, uP: { value: 0 }, uM: { value: new THREE.Vector2() }, uR: { value: new THREE.Vector2(1, 1) } }), [])
  useFrame((_, dt) => {
    const u = m.current.uniforms, k = 1 - Math.exp(-dt * 2.5)
    if (!RM) u.uT.value += dt
    u.uM.value.x += (S.px - u.uM.value.x) * k; u.uM.value.y += (S.py - u.uM.value.y) * k
    u.uP.value += (S.p - u.uP.value) * k; u.uDark.value += (S.dark - u.uDark.value) * k
    u.uR.value.set(size.width, size.height)
  })
  return <mesh frustumCulled={false}><planeGeometry args={[2, 2]} /><shaderMaterial ref={m} uniforms={uniforms} vertexShader={VS} fragmentShader={FS} depthTest={false} /></mesh>
}
const Scene = () => <Canvas dpr={[1, 1.5]} gl={{ antialias: false }} style={{ position: 'fixed', inset: 0, width: '100vw', height: '100vh', pointerEvents: 'none' }}><Wash /></Canvas>

/* ---------- the walk ---------- */
// one thing standing in the hallway: z = depth, x = -1 left wall .. 1 right wall, y = px, ry = turn toward the viewer
const It = ({ z, x = 0, y = 0, ry = 0, c = '', children }) => <div className={'it ' + c} data-z={z} style={{ '--z': z, '--x': x, '--y': y, '--ry': ry }}>{children}</div>
const side = i => i % 2 ? 1 : -1

export default function App() {
  const root = useRef(), lenis = useRef()
  const now = () => new Date().toLocaleTimeString('en-IN', { timeZone: 'Asia/Kolkata', hour: '2-digit', minute: '2-digit' })
  const [time, setTime] = useState(now)
  useEffect(() => { const t = setInterval(() => setTime(now()), 20000); return () => clearInterval(t) }, [])

  useEffect(() => {
    const move = e => { S.px = e.clientX / innerWidth * 2 - 1; S.py = 1 - e.clientY / innerHeight * 2 }
    addEventListener('pointermove', move)
    if (RM) return () => removeEventListener('pointermove', move)
    const l = lenis.current = new Lenis()
    const tick = t => l.raf(t * 1000)
    gsap.ticker.add(tick); gsap.ticker.lagSmoothing(0)
    return () => { removeEventListener('pointermove', move); gsap.ticker.remove(tick); l.destroy() }
  }, [])

  useGSAP(() => {
    const q = gsap.utils.selector(root)
    if (RM) { gsap.set('.pre', { display: 'none' }); return }

    const hi = q('.pre b')[0]
    gsap.timeline({ defaults: { ease: 'power4.out' } })
      .to({}, { duration: 1.9, onUpdate() { hi.textContent = HELLO[Math.min(HELLO.length - 1, Math.floor(this.progress() * HELLO.length))] } })
      .to('.pre', { yPercent: -130, duration: 1.1, ease: 'power4.inOut' })
      .from('.hero > *', { y: 50, opacity: 0, duration: 1.2, stagger: .12 }, '-=.6')
      .from('nav, .bar', { opacity: 0, duration: 1 }, '-=.8')

    // scrolling walks the camera forward; everything fades in ahead and slips past behind
    const world = q('.world')[0], its = q('.it').map(el => [el, +el.dataset.z, el.classList.contains('frame') ? FAR : 1500]), bar = q('.bar i')[0]
    let sx = 0, sy = 0, dark = false
    const loop = () => {
      const cam = Math.min(DEPTH, scrollY * R)
      S.p = cam / DEPTH; S.dark = clamp01((cam - (DEPTH - 1700)) / 1000)
      if ((S.dark > .5) !== dark) { dark = !dark; document.body.dataset.theme = dark ? 'dark' : 'light' }
      sx += (S.px - sx) * .06; sy += (S.py - sy) * .06
      world.style.transform = `translate3d(${-sx * 34}px,${sy * 20}px,${cam}px)`
      for (const [el, z, far] of its) {
        const d = z - cam, o = clamp01((far - d) / 600) * clamp01((d + 380) / 300)
        el.style.opacity = o; el.style.visibility = o < .01 ? 'hidden' : 'visible'
      }
      bar.style.transform = `scaleX(${S.p})`
    }
    gsap.ticker.add(loop)

    q('.mag').forEach(el => {
      const x = gsap.quickTo(el, 'x', { duration: .6, ease: 'power3' }), y = gsap.quickTo(el, 'y', { duration: .6, ease: 'power3' })
      el.onpointermove = e => { const r = el.getBoundingClientRect(); x((e.clientX - r.left - r.width / 2) * .3); y((e.clientY - r.top - r.height / 2) * .3) }
      el.onpointerleave = () => { x(0); y(0) }
    })
    const cur = q('.cursor')[0], cx = gsap.quickTo(cur, 'x', { duration: .2, ease: 'power3' }), cy = gsap.quickTo(cur, 'y', { duration: .2, ease: 'power3' })
    const onMove = e => { cx(e.clientX); cy(e.clientY); cur.classList.toggle('big', !!e.target.closest?.('a,button')) }
    addEventListener('pointermove', onMove)
    return () => { gsap.ticker.remove(loop); removeEventListener('pointermove', onMove) }
  }, { scope: root })

  const go = z => lenis.current ? lenis.current.scrollTo(z / R, { duration: 2.2 }) : scrollTo(0, z / R)

  return <div ref={root} className={RM ? 'flat' : ''}>
    <Scene />
    <div className="cursor" aria-hidden />
    <div className="pre" aria-hidden><b>Hello</b><div className="round" /></div>

    <nav>
      <button className="logo" onClick={() => go(0)}>Likhitha Pacha</button>
      <div>{STOPS.map(([n, z]) => <button key={n} onClick={() => go(z)}>{n}</button>)}<a className="pill mag" href={B + 'resume.pdf'}>Resume</a></div>
    </nav>
    <div className="bar" aria-hidden><i /></div>

    <main className="stage"><div className="world">
      {Array.from({ length: Math.floor(DEPTH / 700) }, (_, i) => <It key={i} z={(i + 1) * 700} c="frame" />)}

      <It z={0} c="hero">
        <div className="arch"><img src={B + 'photo.jpg'} alt="Portrait of Likhitha Sai Pacha" /></div>
        <h1>Likhitha Sai Pacha</h1>
        <p className="role">AI/ML engineer and full-stack developer, Hyderabad</p>
        <p className="cue">Scroll to walk in<i /></p>
      </It>

      <It z={Z.about} c="say"><p>I train models that look at the world, then build the web apps that put them in people's hands.</p></It>
      {STATS.map(([v, t], i) => <It key={t} z={Z.stats + i * 280} x={side(i) * .75} y={i % 2 ? 40 : -40} c="stat"><b>{v}</b><p>{t}</p></It>)}

      <It z={Z.work} c="title"><h2>Selected work</h2><p>Eight projects. The first four were built as a team with Nikshith Nooka and Namburi Rishika.</p></It>
      {PROJECTS.map((p, i) => <It key={p.n} z={Z.proj + i * 650} x={side(i)} ry={-side(i) * 14} c="card">
        <div className="sw" style={{ '--a': SWATCH[i % 4][0], '--b': SWATCH[i % 4][1] }} aria-hidden><span>{p.n[0]}</span></div>
        <p className="kind">{p.k}</p>
        <h3>{p.n}</h3>
        <p>{p.d}</p>
        <p className="tags">{p.t.join(', ')}</p>
        {p.l.length > 0 && <p className="links">{p.l.map(([a, u]) => <a key={u} href={u}>{a}</a>)}</p>}
      </It>)}

      <It z={Z.wins} c="title"><h2>Eight wins</h2><p>National and international hackathons, won as a team with Nikshith Nooka and Namburi Rishika.</p></It>
      {WINS.map((w, i) => <It key={w.n} z={Z.win + i * 520} x={side(i)} y={i % 2 ? 30 : -30} ry={-side(i) * 14} c="shot">
        <img src={B + w.img} alt={'Team photo from ' + w.n} />
        <h3>{w.n}<i>{w.place}</i></h3>
        <p>{w.d}</p>
      </It>)}

      <It z={Z.kit} c="title"><h2>What I work with</h2></It>
      {KIT.map((t, i) => <It key={t} z={Z.kit + 500 + i * 45} x={(rnd(i) - .5) * 2.2} y={(rnd(i, 2) - .5) * 460} c={'word' + (i % 2 ? ' alt' : '')}>{t}</It>)}

      <It z={Z.xp} x={-1} ry={14} c="card list">
        <h3>Work</h3>
        <ul>
          <li><b>Full stack developer intern, Studlyf</b><span>Aug to Sep 2026. Built features end to end: responsive front ends, REST APIs and database workflows.</span></li>
          <li><b>Full stack developer intern, Swecha</b><span>Sep to Nov 2025. Built an open-source MERN healthcare platform managing 300+ patient records.</span></li>
        </ul>
      </It>
      <It z={Z.xp + 600} x={1} ry={-14} c="card list">
        <h3>Study</h3>
        <ul>
          <li><b>B.Tech, Artificial Intelligence and Machine Learning</b><span>Malla Reddy University, Hyderabad. 2023 to 2027. CGPA 9.04 out of 10.</span></li>
          <li><b>Intermediate (MPC)</b><span>Resonance Junior College, Khammam. 2021 to 2023. 930 out of 1000.</span></li>
        </ul>
      </It>
      <It z={Z.xp + 1200} x={-1} ry={14} c="card list">
        <h3>Community</h3>
        <ul>
          <li><b>Microsoft Learn Student Ambassador</b><span>Alpha</span></li>
          <li><b>Google Campus Ambassador</b></li>
          <li><b>Wing lead</b><span>MLSC Idea Forge and Research Hub</span></li>
          <li><b>Open source contributor</b><span>Swecha Foundation</span></li>
        </ul>
      </It>

      <It z={Z.end} c="end">
        <div className="together"><img src={B + 'photo.jpg'} alt="" /><h2>Let's work together</h2></div>
        <div className="line"><a className="circle mag" href="mailto:likhithapacha4@gmail.com">Get in touch</a></div>
        <div className="go">
          <a className="btn mag" href="mailto:likhithapacha4@gmail.com">likhithapacha4@gmail.com</a>
          <a className="btn mag" href="https://www.linkedin.com/in/likhitha-pacha-ml-engineer/">LinkedIn</a>
          <a className="btn mag" href="https://github.com/likhithasaipacha2504">GitHub</a>
          <a className="btn mag" href={B + 'resume.pdf'}>Resume</a>
        </div>
        <footer><span>Local time, Hyderabad: {time} IST</span><span>You have reached the end of the walk.</span></footer>
      </It>
    </div></main>
    <div className="spacer" style={{ height: `calc(${DEPTH / R}px + 100vh)` }} />
  </div>
}
