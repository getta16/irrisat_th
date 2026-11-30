import { colorFor, fmtArea } from '../utils.js'

export default function FieldList({
  fields,
  selectedId,
  onSelect,
  onZoom,
  drawing,
  onToggleDraw,
  onDelete,
  onDeleteAll,
  hiddenIds = [],
  onToggleHidden,
  busy,
}) {
  const hidden = new Set(hiddenIds)
  // สีต้องอิงลำดับใน fields ทั้งหมด ให้ตรงกับสีบนแผนที่ (MapView ใช้ลำดับเดียวกัน)
  const indexed = fields.map((field, i) => ({ field, color: colorFor(i) }))
  const own = indexed.filter((x) => !x.field.readOnly)
  // แปลงของ gettiraput ที่ทุกคนเห็นได้ — ดูและวิเคราะห์ได้ แต่แก้หรือลบไม่ได้
  const shared = indexed.filter((x) => x.field.readOnly)
  const sharedOwner = shared[0]?.field.ownerEmail

  const renderItem = ({ field, color }) => {
    const off = hidden.has(field.id)
    return (
      <div
        key={field.id}
        className={`field-item${field.id === selectedId ? ' active' : ''}${off ? ' is-hidden' : ''}`}
      >
        <span className="field-swatch" style={{ background: color }} />
        <button
          className="meta"
          onClick={() => {
            onSelect(field.id)
            onZoom()
          }}
        >
          <span className="name">{field.name}</span>
          <span className="sub">
            {fmtArea(field.areaRai)} · {field.centroid.lat.toFixed(4)}, {field.centroid.lon.toFixed(4)}
          </span>
        </button>
        <button
          className={`btn ghost sm field-eye${off ? ' off' : ''}`}
          title={off ? `แสดงแปลง ${field.name} บนแผนที่` : `ซ่อนแปลง ${field.name} จากแผนที่`}
          aria-pressed={!off}
          onClick={() => onToggleHidden([field.id])}
        >
          👁
        </button>
        {!field.readOnly && (
          <button
            className="btn ghost sm field-del"
            title={`ลบแปลง ${field.name}`}
            disabled={busy}
            onClick={() => onDelete(field)}
          >
            ✕
          </button>
        )}
      </div>
    )
  }

  /** ปุ่มซ่อน/แสดงทั้งกลุ่ม — ถ้าซ่อนอยู่ทุกแปลงจะกลายเป็นปุ่มแสดง */
  const groupToggle = (items) => {
    const ids = items.map((x) => x.field.id)
    const allOff = ids.every((id) => hidden.has(id))
    return (
      <button className="btn ghost sm" onClick={() => onToggleHidden(ids)}>
        {allOff ? 'แสดงทั้งหมด' : 'ซ่อนทั้งหมด'}
      </button>
    )
  }

  return (
    <div className="panel">
      <div className="panel-title">
        แปลงเพาะปลูก
        {own.length > 0 && <span className="count">{own.length}</span>}
        <span style={{ flex: 1 }} />
        {own.length > 0 && groupToggle(own)}
        {own.length > 0 && (
          <button className="btn ghost sm danger" onClick={onDeleteAll} disabled={busy} title="ลบแปลงของคุณทั้งหมด">
            🗑 ลบทั้งหมด
          </button>
        )}
      </div>

      <button className={`btn block${drawing ? ' primary' : ''}`} onClick={onToggleDraw}>
        {drawing ? '⏹ หยุดวาด (ดับเบิลคลิกเพื่อจบรูป)' : '✏️ วาดแปลงบนแผนที่'}
      </button>

      {own.length === 0 ? (
        <div className="empty-state">
          <span className="big">🌾</span>
          ยังไม่มีแปลงของคุณในระบบ
          <br />
          นำเข้าไฟล์ขอบเขต หรือวาดแปลงบนแผนที่เพื่อเริ่มต้น
        </div>
      ) : (
        <div style={{ marginTop: 8 }}>{own.map(renderItem)}</div>
      )}

      {shared.length > 0 && (
        <>
          <div className="panel-title field-group-title">
            <span className="shared-title" title={sharedOwner}>
              แปลงของ {sharedOwner}
            </span>
            <span className="count">{shared.length}</span>
            <span style={{ flex: 1 }} />
            {groupToggle(shared)}
          </div>
          <div className="hint" style={{ marginBottom: 6 }}>
            ดูและวิเคราะห์ได้ แต่แก้ไขหรือลบไม่ได้
          </div>
          <div>{shared.map(renderItem)}</div>
        </>
      )}
    </div>
  )
}
