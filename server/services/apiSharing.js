/**
 * รายชื่ออีเมลที่เจ้าของกดเปิดให้ดึงแปลงของตัวเองผ่าน /api/v1?owner=<อีเมล> ได้โดยไม่ต้องใช้คีย์
 *
 * ไม่มีคีย์ใดพิสูจน์ได้ว่าผู้เรียกเป็นเจ้าของอีเมลนั้น — ใครรู้อีเมลก็ดึงได้
 * จึงต้องให้เจ้าของยินยอมเองก่อน (กดเปิดในหน้า API ข้อมูลแปลง) ไม่เปิดให้ใครโดยอัตโนมัติ
 * ยกเว้น PUBLIC_API_OWNER ซึ่งเป็นค่าเริ่มต้นของ API อยู่แล้ว
 *
 * เก็บที่เดียวกับข้อมูลแปลง (ไฟล์ในเครื่อง หรือ GCS เมื่อตั้ง GCS_BUCKET)
 * Cloud Run อาจมีหลาย instance — สำเนาในหน่วยความจำจึงอ่านใหม่จากที่เก็บทุก ๆ REFRESH_MS
 */
import fs from 'node:fs'
import path from 'node:path'
import { DATA_DIR, GCS_BUCKET, PUBLIC_API_OWNER } from '../config.js'

const OBJECT = 'api-sharing.json'
const LOCAL_FILE = path.join(DATA_DIR, OBJECT)
const REFRESH_MS = 30 * 1000

/** อีเมล (ตัวเล็ก) → เวลาที่เปิด */
let shared = new Map()
let loadedAt = 0
let remote = null

async function gcsFile() {
  if (remote) return remote
  const { Storage } = await import('@google-cloud/storage')
  remote = new Storage().bucket(GCS_BUCKET).file(OBJECT)
  return remote
}

async function readStore() {
  if (GCS_BUCKET) {
    const file = await gcsFile()
    const [exists] = await file.exists()
    if (!exists) return {}
    const [buf] = await file.download()
    return JSON.parse(buf.toString('utf8') || '{}')
  }
  if (!fs.existsSync(LOCAL_FILE)) return {}
  return JSON.parse(fs.readFileSync(LOCAL_FILE, 'utf8') || '{}')
}

async function writeStore(obj) {
  const json = JSON.stringify(obj, null, 2)
  if (GCS_BUCKET) {
    const file = await gcsFile()
    await file.save(json, { contentType: 'application/json; charset=utf-8', resumable: false })
    return
  }
  const tmp = `${LOCAL_FILE}.tmp`
  fs.writeFileSync(tmp, json, 'utf8')
  fs.renameSync(tmp, LOCAL_FILE)
}

async function refresh(force = false) {
  if (!force && Date.now() - loadedAt < REFRESH_MS) return
  try {
    shared = new Map(Object.entries(await readStore()))
    loadedAt = Date.now()
  } catch (e) {
    // อ่านไม่ได้ = ใช้รายชื่อเดิมไปก่อน ดีกว่าเปิดหรือปิดให้ทุกคนแบบเงียบ ๆ
    console.error('อ่านรายชื่อที่เปิด API ไม่สำเร็จ:', e.message)
  }
}

const norm = (email) => String(email || '').trim().toLowerCase()

/** ดึงแปลงของอีเมลนี้ผ่าน API แบบไม่ใช้คีย์ได้ไหม */
export async function isShared(email) {
  const e = norm(email)
  if (!e) return false
  if (e === PUBLIC_API_OWNER) return true
  await refresh()
  return shared.has(e)
}

let queue = Promise.resolve()

/** เปิด / ปิดการแชร์ของอีเมลนี้ — อ่านใหม่ก่อนเขียน กันทับการเปลี่ยนจาก instance อื่น */
export function setShared(email, on) {
  const e = norm(email)
  const run = async () => {
    // อ่านตรงจากที่เก็บ (ไม่ผ่าน refresh) — ถ้าอ่านไม่ได้ต้องล้ม ไม่งั้นจะเขียนทับด้วยรายชื่อเก่า
    const next = new Map(Object.entries(await readStore()))
    if (on) next.set(e, next.get(e) || new Date().toISOString())
    else next.delete(e)
    await writeStore(Object.fromEntries(next))
    shared = next
    loadedAt = Date.now()
    return on
  }
  const p = queue.then(run, run)
  queue = p.then(
    () => {},
    () => {}
  )
  return p
}
