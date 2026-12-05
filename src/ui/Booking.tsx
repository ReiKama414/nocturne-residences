import { useState } from 'react'
import { UNITS, formatPrice, unitById } from '../data/building'
import { useStore } from '../state/store'
import * as I from './icons'

const SLOTS = ['10:30', '13:00', '15:30', '18:00', '20:00']

export function Booking() {
  const initial = useStore((s) => s.booking.units)
  const close = useStore((s) => s.closeBooking)
  const [units, setUnits] = useState<string[]>(initial)
  const [form, setForm] = useState({ name: '', phone: '', email: '', date: '', slot: '18:00', note: '' })
  const [errors, setErrors] = useState<Record<string, string>>({})
  const [sent, setSent] = useState(false)
  const today = new Date().toISOString().slice(0, 10)
  const set = (k: keyof typeof form) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => setForm({ ...form, [k]: e.target.value })

  const submit = (e: React.FormEvent) => {
    e.preventDefault()
    const err: Record<string, string> = {}
    if (form.name.trim().length < 2) err.name = '請填寫姓名'
    if (!/^[0-9+\-\s()]{8,}$/.test(form.phone.trim())) err.phone = '請填寫有效的聯絡電話'
    if (form.email && !/^\S+@\S+\.\S+$/.test(form.email)) err.email = 'Email 格式不正確'
    if (!form.date) err.date = '請選擇日期'
    setErrors(err)
    if (Object.keys(err).length === 0) setSent(true)
  }

  const suggestions = UNITS.filter((u) => u.status === 'available' && !units.includes(u.id)).slice(0, 4)

  return (
    <div className="modal-wrap" onMouseDown={(e) => e.target === e.currentTarget && close()} role="dialog" aria-modal="true" aria-label="預約賞屋">
      <div className="modal">
        <aside className="modal-aside">
          <div className="eyebrow">Private Viewing</div>
          <h4>
            預約一場
            <br />
            <em>夜間賞屋</em>
          </h4>
          <p>由專屬顧問陪同，於黃昏與夜晚兩個時段體驗住宅的光線與城市景觀。接待中心位於信義路林蔭大道 18 號。</p>
          <p style={{ color: 'var(--muted)', fontSize: 12 }}>週一至週日 10:30 – 21:00</p>
        </aside>
        <form className="modal-form" onSubmit={submit} noValidate>
          <button type="button" className="close" onClick={close} aria-label="關閉">
            <I.Close />
          </button>
          {sent ? (
            <div className="success">
              <div className="eyebrow">Confirmed</div>
              <h5>{form.name}，期待與您見面。</h5>
              <p>
                已為您保留 {form.date} {form.slot} 的賞屋時段
                {units.length ? `，參觀戶型：${units.join('、')}` : ''}。顧問將於一個工作天內以電話 {form.phone} 與您確認。
              </p>
              <button type="button" className="btn-gold" style={{ marginTop: 18 }} onClick={close}>
                返回住宅 <I.ArrowUR />
              </button>
            </div>
          ) : (
            <>
              <div className="field">
                <label>參觀戶型 Residences</label>
                <div className="chips">
                  {units.map((id) => {
                    const u = unitById(id)!
                    return (
                      <button type="button" key={id} className="chip on" onClick={() => setUnits(units.filter((x) => x !== id))} title="移除">
                        {id} · {u.template.name} ×
                      </button>
                    )
                  })}
                  {suggestions.map((u) => (
                    <button type="button" key={u.id} className="chip" onClick={() => setUnits([...units, u.id])} title={formatPrice(u.price)}>
                      + {u.id}
                    </button>
                  ))}
                </div>
              </div>
              <div className="row2">
                <div className={`field ${errors.name ? 'err' : ''}`}>
                  <label htmlFor="bk-name">姓名 Name</label>
                  <input id="bk-name" value={form.name} onChange={set('name')} autoComplete="name" />
                  {errors.name && <div className="msg">{errors.name}</div>}
                </div>
                <div className={`field ${errors.phone ? 'err' : ''}`}>
                  <label htmlFor="bk-phone">電話 Phone</label>
                  <input id="bk-phone" value={form.phone} onChange={set('phone')} inputMode="tel" autoComplete="tel" />
                  {errors.phone && <div className="msg">{errors.phone}</div>}
                </div>
              </div>
              <div className={`field ${errors.email ? 'err' : ''}`}>
                <label htmlFor="bk-email">Email（選填）</label>
                <input id="bk-email" value={form.email} onChange={set('email')} inputMode="email" autoComplete="email" />
                {errors.email && <div className="msg">{errors.email}</div>}
              </div>
              <div className="row2">
                <div className={`field ${errors.date ? 'err' : ''}`}>
                  <label htmlFor="bk-date">日期 Date</label>
                  <input id="bk-date" type="date" min={today} value={form.date} onChange={set('date')} />
                  {errors.date && <div className="msg">{errors.date}</div>}
                </div>
                <div className="field">
                  <label>時段 Time</label>
                  <div className="chips">
                    {SLOTS.map((s) => (
                      <button type="button" key={s} className={`chip ${form.slot === s ? 'on' : ''}`} onClick={() => setForm({ ...form, slot: s })}>
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
              <div className="field">
                <label htmlFor="bk-note">備註 Notes</label>
                <textarea id="bk-note" rows={2} value={form.note} onChange={set('note')} />
              </div>
              <button type="submit" className="btn-gold" style={{ marginTop: 6 }}>
                送出預約 <I.ArrowUR />
              </button>
            </>
          )}
        </form>
      </div>
    </div>
  )
}
