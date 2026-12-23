// usage: node pty.js <count>; opens and closes <count> shells one after another
const pty = require('node-pty'); const { execSync } = require('child_process')
const n = Number(process.argv[2]); const win = process.platform === 'win32'
const fds = () => { if (win) return {}; try { const o = execSync(`lsof -p ${process.pid} 2>/dev/null || true`, { encoding: 'utf8', maxBuffer: 1 << 26 }); return { ptmx: (o.match(/ptmx/g) || []).length, kqueue: (o.match(/KQUEUE/g) || []).length } } catch (e) { return String(e) } }
const one = i => new Promise(res => {
  const mark = `READY${i}X`; let out = ''; const pid0 = { v: null }
  const p = win ? pty.spawn('cmd.exe', ['/d', '/c', `echo ${mark}& ping -n 2 127.0.0.1 >nul`], { cols: 80, rows: 24 }) : pty.spawn('/bin/sh', ['-c', `echo ${mark}; sleep 0.02`], { cols: 80, rows: 24 })
  pid0.v = p.pid; const t = setTimeout(() => { try { p.kill() } catch {} ; res({ ok: false, why: 'timeout', out }) }, 20000)
  p.onData(d => { out += d })
  p.onExit(() => { clearTimeout(t); setTimeout(() => { try { p.kill() } catch {} ; res({ ok: out.includes(mark), pid: pid0.v }) }, 20) })
})
;(async () => {
  console.log(process.platform, process.arch, 'node-pty', require('node-pty/package.json').version, 'runtime', process.versions.electron ? 'electron ' + process.versions.electron : 'node ' + process.version)
  console.log('before', JSON.stringify(fds())); let ok = 0, bad = 0, zero = 0, first = null
  if (win) { const rs = []; for (let b = 0; b < n / 10; b++) rs.push(...await Promise.all([...Array(10).keys()].map(i => one(b * 10 + i)))); for (const r of rs) { r.ok ? ok++ : bad++; if (!r.pid) zero++ } }
  else for (let i = 0; i < n; i++) { try { const r = await one(i); r.ok ? ok++ : bad++; if (!r.pid) zero++ } catch (e) { bad++; if (!first) { first = `${i + 1}: ${e.message}`; break } } if ((i + 1) % 100 === 0) console.log('after', i + 1, JSON.stringify(fds())) }
  console.log('RESULT', JSON.stringify({ asked: n, opened: ok, failed: bad, pidZeroAtSpawn: zero, firstFailure: first, end: fds() }))
  if (first) { try { execSync('python3 -c "import pty,os; print(os.openpty())"', { stdio: 'inherit' }) } catch { console.log('ANOTHER PROGRAM CANNOT OPEN A TERMINAL EITHER') } }
  process.exit(0)
})()
